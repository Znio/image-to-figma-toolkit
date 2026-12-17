const state = { image: null, imageUrl: null, frame: null, components: [], selectedId: null };
const $ = (id) => document.getElementById(id);

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));

const dropzone = $('dropzone');
const input = $('imageInput');
dropzone.addEventListener('click', (event) => { if (event.target.tagName !== 'BUTTON') input.click(); });
$('browseButton').addEventListener('click', (event) => { event.stopPropagation(); input.click(); });
input.addEventListener('change', (event) => handleFile(event.target.files[0]));
['dragenter', 'dragover'].forEach((eventName) => dropzone.addEventListener(eventName, (event) => { event.preventDefault(); dropzone.classList.add('dragging'); }));
['dragleave', 'drop'].forEach((eventName) => dropzone.addEventListener(eventName, (event) => { event.preventDefault(); dropzone.classList.remove('dragging'); }));
dropzone.addEventListener('drop', (event) => handleFile(event.dataTransfer.files[0]));
$('exportButton').addEventListener('click', exportStructure);
$('sendButton').addEventListener('click', sendToFigma);
$('replaceButton')?.addEventListener('click', () => input.click());
$('promptForm').addEventListener('submit', (event) => { event.preventDefault(); applyPrompt($('promptInput').value.trim()); });

function handleFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  state.image = file;
  state.imageUrl = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => analyseImage(image);
  image.src = state.imageUrl;
}

function analyseImage(image) {
  state.frame = { name: state.image.name.replace(/\.[^/.]+$/, ''), width: image.naturalWidth, height: image.naturalHeight };
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 900 / Math.max(image.naturalWidth, image.naturalHeight));
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  canvas.getContext('2d', { willReadFrequently: true }).drawImage(image, 0, 0, canvas.width, canvas.height);
  const detected = detectComponents(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height), state.frame.width, state.frame.height);
  state.components = [{ id: 'frame', name: 'Screen frame', type: 'Frame', x: 0, y: 0, width: state.frame.width, height: state.frame.height }, ...detected];
  const bounds = detected.reduce((b, c) => ({ x: Math.min(b.x, c.x), y: Math.min(b.y, c.y), r: Math.max(b.r, c.x+c.width), b: Math.max(b.b, c.y+c.height) }), { x: state.frame.width, y: state.frame.height, r: 0, b: 0 });
  if (detected.length) state.components.splice(1, 0, { id: 'content', name: 'Content area', type: 'Layout region', x: bounds.x, y: bounds.y, width: bounds.r-bounds.x, height: bounds.b-bounds.y });
  state.selectedId = 'frame';
  render();
}

function render() {
  $('dropzone').classList.add('hidden'); $('workspace').classList.remove('hidden'); $('exportButton').disabled = false; $('sendButton').disabled = false; $('replaceButton')?.classList.remove('hidden');
  $('frameTitle').textContent = state.frame.name; $('frameSize').textContent = `${state.frame.width} x ${state.frame.height}`; $('componentCount').textContent = state.components.length;
  const stage = $('previewStage'); stage.innerHTML = ''; stage.style.width = `${state.frame.width}px`; stage.style.height = `${state.frame.height}px`;
  const available = Math.max(220, stage.parentElement.clientWidth - 24); const scale = Math.min(1, available / state.frame.width); stage.style.setProperty('--stage-scale', scale); stage.style.marginLeft = `${Math.max(0, (available - state.frame.width * scale) / 2)}px`;
  const image = document.createElement('img'); image.src = state.imageUrl; image.alt = 'Uploaded interface screenshot'; stage.appendChild(image);
  state.components.slice(1).forEach((component) => { const overlay = document.createElement('div'); overlay.className = `overlay ${component.id === state.selectedId ? 'selected' : ''}`; Object.assign(overlay.style, { left: `${component.x}px`, top: `${component.y}px`, width: `${component.width}px`, height: `${component.height}px` }); stage.appendChild(overlay); });
  $('componentList').innerHTML = state.components.map((component) => `<button class="component-item ${component.id === state.selectedId ? 'selected' : ''}" data-id="${component.id}"><span class="component-name">${component.name}</span><span class="component-meta">${component.type} � ${component.width} x ${component.height}px</span></button>`).join('');
  document.querySelectorAll('.component-item').forEach((button) => button.addEventListener('click', () => { state.selectedId = button.dataset.id; render(); }));
  const selected = state.components.find((item) => item.id === state.selectedId) || state.components[0]; $('selection').textContent = `${selected.name} � ${selected.type}`;
  $('frameProperties').innerHTML = `<dt>Canvas width</dt><dd>${state.frame.width}px</dd><dt>Canvas height</dt><dd>${state.frame.height}px</dd><dt>Aspect ratio</dt><dd>${(state.frame.width / state.frame.height).toFixed(2)}</dd><dt>Source type</dt><dd>${state.image.type.split('/')[1].toUpperCase()}</dd><dt>Detection mode</dt><dd>Pixel edges</dd><dt>Selected x / y</dt><dd>${selected.x}px / ${selected.y}px</dd>`;
}

function exportStructure() {
  const payload = { version: '0.1.0', source: { name: state.image.name, type: state.image.type }, frame: state.frame, components: state.components, next: 'figma-plugin-import' };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `${state.frame.name}-structure.json`; link.click(); URL.revokeObjectURL(url);
}

async function sendToFigma() {
  const imageDataUrl = await fileToDataUrl(state.image);
  const payload = { version: '0.1.0', source: { name: state.image.name, type: state.image.type }, imageDataUrl, frame: state.frame, components: state.components };
  if (window.desktopApp?.sendStructure) {
    const result = await window.desktopApp.sendStructure(payload);
    addMessage(result.connected ? 'Sent the structure to the Figma plugin.' : `Bridge is offline. Start it on ws://127.0.0.1:${result.port}.`, 'assistant');
    return;
  }
  try {
    const socket = new WebSocket('ws://127.0.0.1:4876');
    socket.addEventListener('open', () => { socket.send(JSON.stringify({ type: 'import-structure', payload })); addStatusMessage('Sent the structure to the Figma plugin.', 'success'); setTimeout(() => socket.close(), 100); });
    socket.addEventListener('error', () => addStatusMessage('Bridge is offline. Start the local bridge on port 4876.', 'error'));
  } catch (_) { addStatusMessage('Bridge is unavailable in this browser.', 'error'); }
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function applyPrompt(prompt) {
  if (!prompt) return;
  addMessage(prompt, 'user');
  let reply = 'Try changing the frame name, width, height, or content-area size.';
  const nameMatch = prompt.match(/(?:rename|name)\s+(?:the\s+)?frame\s+(?:to\s+)?["']?(.+?)["']?$/i);
  const widthMatch = prompt.match(/(?:frame\s+)?(?:width|wide)\s+(?:to\s+)?(\d+)\s*px/i);
  const heightMatch = prompt.match(/(?:frame\s+)?(?:height|high)\s+(?:to\s+)?(\d+)\s*px/i);
  const increaseContent = prompt.match(/(?:increase|add)\s+(?:the\s+)?content(?:\s+area)?\s+height\s+by\s+(\d+)\s*px/i);
  if (nameMatch && state.frame) { state.frame.name = nameMatch[1].trim(); reply = `Renamed the frame to "${state.frame.name}".`; }
  else if (widthMatch && state.frame) { const value = Number(widthMatch[1]); state.frame.width = value; state.components[0].width = value; reply = `Set the frame width to ${value}px.`; }
  else if (heightMatch && state.frame) { const value = Number(heightMatch[1]); state.frame.height = value; state.components[0].height = value; reply = `Set the frame height to ${value}px.`; }
  else if (increaseContent && state.frame) { const value = Number(increaseContent[1]); const content = state.components.find((item) => item.id === 'content'); if (content) { content.height += value; reply = `Increased the content area height by ${value}px.`; } else reply = 'No content area was detected in this screenshot.'; }
  addMessage(reply, 'assistant');
  if (state.frame) render();
  $('promptInput').value = '';
}

function addMessage(text, role) {
  const message = document.createElement('div'); message.className = `chat-message ${role}`; message.textContent = text; $('chatMessages').appendChild(message); $('chatMessages').scrollTop = $('chatMessages').scrollHeight;
}

function addStatusMessage(text, status) {
  document.querySelectorAll('.bridge-status').forEach((item) => item.remove());
  const message = document.createElement('div'); message.className = `chat-message assistant bridge-status ${status}`; message.textContent = text; $('chatMessages').appendChild(message); $('chatMessages').scrollTop = $('chatMessages').scrollHeight;
}

