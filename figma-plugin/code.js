figma.showUI(__html__, { width: 360, height: 460 });

figma.ui.onmessage = (message) => {
  if (message.type !== 'import-structure') return;

  try {
    const structure = message.payload || {};
    const frame = figma.createFrame();
    frame.name = structure.frame?.name || 'Imported screen';
    frame.resize(
      Math.max(1, structure.frame?.width || 1),
      Math.max(1, structure.frame?.height || 1)
    );

    if (structure.imageDataUrl) {
      const comma = structure.imageDataUrl.indexOf(',');
      const base64 = comma >= 0
        ? structure.imageDataUrl.slice(comma + 1)
        : structure.imageDataUrl;
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const image = figma.createImage(bytes);

      const screenshot = figma.createRectangle();
      screenshot.name = 'Source screenshot';
      screenshot.resize(frame.width, frame.height);
      screenshot.fills = [{ type: 'IMAGE', imageHash: image.hash, scaleMode: 'FILL' }];
      frame.appendChild(screenshot);
      screenshot.x = 0;
      screenshot.y = 0;
    }

    for (const component of structure.components || []) {
      if (component.id === 'frame' || component.id === 'content') continue;

      const node = figma.createRectangle();
      node.name = `${component.name} (${component.type})`;
      node.resize(
        Math.max(1, component.width || 1),
        Math.max(1, component.height || 1)
      );
      node.fills = [];
      frame.appendChild(node);
      node.x = component.x || 0;
      node.y = component.y || 0;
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
