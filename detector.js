/** Trace connected contrast edges, including outlines nested inside panels. */
function detectComponents({ data, width, height }, sourceWidth = width, sourceHeight = height) {
  const edges = new Uint8Array(width * height);
  const queue = new Int32Array(edges.length);
  const boxes = [];
  function changed(a, b) {
    return Math.max(Math.abs(data[a] - data[b]), Math.abs(data[a+1] - data[b+1]),
      Math.abs(data[a+2] - data[b+2])) >= 22;
  }
  for (let i = 0; i < edges.length; i++) {
    const p = i * 4;
    if (i % width && changed(p, p-4)) edges[i] = edges[i-1] = 1;
    if (i >= width && changed(p, p-4*width)) edges[i] = edges[i-width] = 1;
  }

  for (let start = 0; start < edges.length; start++) {
    if (!edges[start]) continue;
    let left = width, right = 0, top = height, bottom = 0, count = 1;
    queue[0] = start;
    edges[start] = 0;
    for (let j = 0; j < count; j++) {
      const i = queue[j], x = i % width, y = Math.floor(i / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const k = i + dy * width + dx;
          if (x+dx >= 0 && x+dx < width && edges[k]) {
            edges[k] = 0;
            queue[count++] = k;
          }
        }
      }
    }
    if (count < 10) continue;
    // Remove the exterior pixel added on both sides of a transition.
    const x = left + Number(left > 0), y = top + Number(top > 0);
    const w = right + Number(right === width-1) - x;
    const h = bottom + Number(bottom === height-1) - y;
    if (w < 1 || h < 1 || w*h > width*height*.97) continue;
    boxes.push({x, y, w, h, count});
    if (boxes.length >= 12000) break;
  }

  const results = [], lines = [];
  const unit = Math.max(.6, Math.min(width / 375, width / 1000 + .5));
  for (const box of boxes) {
    const {x,y,w,h,count} = box;
    if (Math.max(w,h) <= 25*unit && Math.min(w,h) < 17*unit) {
      lines.push(box);
      continue;
    }
    let type = 'Region';
    if (Math.min(w,h) <= 3*unit) type = 'Divider';
    else if (w >= width*.8 && y < height*.04 && h < height*.22) type = 'Header';
    else if (w <= 52*unit && h <= 52*unit && w/h > .65 && w/h < 1.5) type = 'Icon';
    else if (count > w*h*.48) type = 'Image';
    else if (w > h*1.35 && h <= 76*unit) {
      const p = (Math.floor(y+h/2)*width + Math.floor(x+w*.12))*4;
      const outside = (Math.floor(y+h/2)*width + Math.max(0,x-3))*4;
      type = changed(p, outside) ? 'Button' : 'Input';
    } else if (h > 76*unit) type = 'Card';
    // Inner and outer edges of a thick stroke describe one control.
    if (!results.some(b => Math.abs(x-b.x)<=5 && Math.abs(y-b.y)<=5 &&
        Math.abs(x+w-b.x-b.w)<=5 && Math.abs(y+h-b.y-b.h)<=5)) {
      results.push({...box,type});
    }
    if (results.length >= 300) break;
  }

  // Join glyphs with similar baselines and small inter-word gaps.
  const runs = [];
  for (const b of lines.sort((a,b) => a.x-b.x)) {
    const run = runs.find(r => r.x+r.w >= b.x-12*unit &&
      Math.abs(r.y+r.h-b.y-b.h) <= 5*unit && b.y < r.y+r.h && r.y < b.y+b.h);
    if (!run) {
      runs.push({...b, letters:1});
      continue;
    }
    run.w = Math.max(run.w, b.x+b.w-run.x);
    const end = Math.max(run.y+run.h, b.y+b.h);
    run.y = Math.min(run.y,b.y);
    run.h = end-run.y;
    run.letters++;
  }
  for (const r of runs) {
    if (r.letters >= 2 && r.w > r.h*1.3) results.push({...r,type:'Text'});
    else if (Math.min(r.w,r.h) >= 10*unit) results.push({...r,type:'Icon'});
  }
  const sx = sourceWidth/width, sy = sourceHeight/height;
  const counts = {};
  return results.slice(0,300).sort((a,b) => a.y-b.y || a.x-b.x).map(({type,x,y,w,h},i) => {
    counts[type] = (counts[type] || 0)+1;
    const cx = Math.min(width - 1, Math.max(0, Math.floor(x + w / 2)));
    const cy = Math.min(height - 1, Math.max(0, Math.floor(y + h / 2)));
    const pixel = (cy * width + cx) * 4;
    return {id:'layer-'+i, name:type+' '+counts[type], type,
      x:Math.round(x*sx), y:Math.round(y*sy),
      width:Math.round((x+w)*sx)-Math.round(x*sx),
      height:Math.round((y+h)*sy)-Math.round(y*sy),
      color: { r: data[pixel] / 255, g: data[pixel + 1] / 255, b: data[pixel + 2] / 255 }};
  });
}

if (typeof module !== 'undefined') module.exports = detectComponents;

