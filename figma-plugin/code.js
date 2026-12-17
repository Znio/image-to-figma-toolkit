figma.showUI(__html__, { width: 360, height: 460 });
figma.ui.onmessage = (message) => {
  if (message.type !== 'import-structure') return;
  const structure = message.payload;
  const frame = figma.createFrame();
  frame.name = structure.frame.name || 'Imported screen';
  frame.resize(structure.frame.width, structure.frame.height);
  for (const component of structure.components || []) {
    if (component.id === 'frame' || component.id === 'content') continue;
    const node = figma.createRectangle();
    node.name = `${component.name} (${component.type})`;
    node.x = component.x; node.y = component.y;
    node.resize(Math.max(1, component.width), Math.max(1, component.height));
    node.fills = [];
    frame.appendChild(node);
  }
  figma.currentPage.selection = [frame];
  figma.viewport.scrollAndZoomIntoView([frame]);
};

