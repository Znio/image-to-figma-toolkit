figma.showUI(__html__, { width: 360, height: 460 });

figma.ui.onmessage = async (message) => {
  if (message.type !== 'import-structure') return;

  try {
    const structure = message.payload || {};
    const frame = figma.createFrame();
    frame.name = structure.frame?.name || 'Imported screen';
    frame.resize(
      Math.max(1, structure.frame?.width || 1),
      Math.max(1, structure.frame?.height || 1)
    );
    frame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];

    if (structure.imageDataUrl) {
      const comma = structure.imageDataUrl.indexOf(',');
      const base64 = comma >= 0
        ? structure.imageDataUrl.slice(comma + 1)
        : structure.imageDataUrl;
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const image = figma.createImage(bytes);

      const reference = figma.createRectangle();
      reference.name = 'Reference screenshot (hidden)';
      reference.resize(frame.width, frame.height);
      reference.fills = [{ type: 'IMAGE', imageHash: image.hash, scaleMode: 'FILL' }];
      reference.visible = false;
      frame.appendChild(reference);
      reference.x = 0;
      reference.y = 0;
    }

    await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });

    for (const component of structure.components || []) {
      if (component.id === 'frame' || component.id === 'content') continue;

      const type = String(component.type || '').toLowerCase();
      const width = Math.max(1, component.width || 1);
      const height = Math.max(1, component.height || 1);
      const x = component.x || 0;
      const y = component.y || 0;

      if (type.includes('text') || type.includes('header')) {
        const text = figma.createText();
        text.name = `${component.name} (editable text)`;
        text.fontSize = Math.max(8, Math.min(72, Math.round(Math.max(10, height) * 0.85)));
        text.characters = component.name;
        text.fills = [{ type: 'SOLID', color: component.color || { r: 0.12, g: 0.14, b: 0.18 } }];
        text.resize(width, height);
        frame.appendChild(text);
        text.x = x;
        text.y = y;
        continue;
      }

      const node = figma.createFrame();
      node.name = `${component.name} (editable ${component.type})`;
      node.resize(width, height);
      node.layoutMode = 'NONE';
      node.fills = [{
        type: 'SOLID',
        color: component.color || (type.includes('card')
          ? { r: 0.96, g: 0.97, b: 0.99 }
          : { r: 0.91, g: 0.93, b: 0.97 })
      }];
      node.strokes = [{ type: 'SOLID', color: { r: 0.42, g: 0.46, b: 0.55 } }];
      node.strokeWeight = 1;
      frame.appendChild(node);
      node.x = x;
      node.y = y;
    }

    figma.currentPage.selection = [frame];
    figma.viewport.scrollAndZoomIntoView([frame]);
    figma.ui.postMessage({ type: 'import-complete', count: (structure.components || []).length });
  } catch (error) {
    figma.ui.postMessage({
      type: 'import-error',
      message: error && error.message ? error.message : String(error)
    });
  }
};
