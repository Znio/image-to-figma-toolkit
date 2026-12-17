figma.showUI(__html__, { width: 360, height: 460 });

figma.ui.onmessage = (message) => {
  if (message.type !== 'import-structure') return;

  const structure = message.payload;
  const frame = figma.createFrame();
  frame.name = structure.frame.name || 'Imported screen';
  frame.resize(
    Math.max(1, structure.frame.width || 1),
    Math.max(1, structure.frame.height || 1)
  );

  for (const component of structure.components || []) {
    if (component.id === 'frame' || component.id === 'content') continue;

    const node = figma.createRectangle();
    node.name = `${component.name} (${component.type})`;
    node.resize(
      Math.max(1, component.width || 1),
      Math.max(1, component.height || 1)
    );
    node.fills = [];

    // Append first, then assign coordinates so x/y are frame-relative.
    frame.appendChild(node);
    node.x = component.x || 0;
    node.y = component.y || 0;
  }

  figma.currentPage.selection = [frame];
  figma.viewport.scrollAndZoomIntoView([frame]);
};
