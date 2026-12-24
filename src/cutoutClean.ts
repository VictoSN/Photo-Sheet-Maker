/**
 * Speckle cleanup for a cutout alpha channel.
 *
 * The AI remover (and occasionally the backdrop flood fill) leaves
 * small islands of partial alpha floating in the removed background.
 * Over the chosen background colour they show up as pale dots and
 * mottled patches, which is most visible on a strong colour such as
 * red. Those islands are disconnected from the subject, so they can
 * be found by connected component labelling and deleted.
 *
 * Labelling runs on a coarse grid sampled from block centres (long
 * side capped at 1200 px) so the label arrays stay small on phone
 * sized photos. A component survives when it is the largest one or
 * when it covers at least 0.05 percent of the sampled image, which
 * keeps a second person or a large held object while dropping dots.
 * Pixels in a dropped component lose their alpha outright. Pixels
 * whose block sampled as background keep strong alpha (thin hair
 * strands narrower than a block) and lose weak alpha. Surviving
 * alpha is then remapped so faint haze at or below 32 collapses to
 * zero while mid alpha stays near its original value.
 */
export function cleanCutoutAlpha(data: Uint8ClampedArray, w: number, h: number): void {
  if (w <= 0 || h <= 0 || data.length < w * h * 4) return;
  const scale = Math.max(1, Math.ceil(Math.max(w, h) / 1200));
  const sw = Math.ceil(w / scale);
  const sh = Math.ceil(h / scale);
  const labels = new Int32Array(sw * sh);
  const sizes: number[] = [0];
  const queue = new Int32Array(sw * sh);
  const sampled = (bx: number, by: number): boolean => {
    const x = Math.min(w - 1, bx * scale + (scale >> 1));
    const y = Math.min(h - 1, by * scale + (scale >> 1));
    return data[(y * w + x) * 4 + 3] >= 40;
  };
  for (let by = 0; by < sh; by++) {
    for (let bx = 0; bx < sw; bx++) {
      const start = by * sw + bx;
      if (labels[start] !== 0 || !sampled(bx, by)) continue;
      const id = sizes.length;
      let head = 0;
      let tail = 0;
      let size = 0;
      queue[tail++] = start;
      labels[start] = id;
      while (head < tail) {
        const p = queue[head++];
        size++;
        const x = p % sw;
        const y = Math.floor(p / sw);
        const visit = (q: number, qx: number, qy: number): void => {
          if (labels[q] !== 0 || !sampled(qx, qy)) return;
          labels[q] = id;
          queue[tail++] = q;
        };
        if (x > 0) visit(p - 1, x - 1, y);
        if (x < sw - 1) visit(p + 1, x + 1, y);
        if (y > 0) visit(p - sw, x, y - 1);
        if (y < sh - 1) visit(p + sw, x, y + 1);
      }
      sizes.push(size);
    }
  }
  if (sizes.length < 2) return;
  let largest = 0;
  for (let i = 1; i < sizes.length; i++) {
    if (sizes[i] > sizes[largest]) largest = i;
  }
  const keepMin = Math.max(24, Math.floor(sw * sh * 0.0005));
  const keep = new Uint8Array(sizes.length);
  for (let i = 1; i < sizes.length; i++) {
    keep[i] = sizes[i] === sizes[largest] || sizes[i] >= keepMin ? 1 : 0;
  }
  for (let y = 0; y < h; y++) {
    const by = Math.min(sh - 1, Math.floor(y / scale));
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = data[i + 3];
      if (a === 0) continue;
      const bx = Math.min(sw - 1, Math.floor(x / scale));
      const id = labels[by * sw + bx];
      if (id > 0 && !keep[id]) {
        data[i + 3] = 0;
        continue;
      }
      if (id === 0 && a < 128) {
        data[i + 3] = 0;
        continue;
      }
      data[i + 3] = a <= 32 ? 0 : Math.round(((a - 32) / 223) * 255);
    }
  }
}
