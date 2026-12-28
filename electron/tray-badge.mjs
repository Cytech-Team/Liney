/** Draw a red dot in the top-right corner of a square BGRA bitmap (returns a copy). */
export function drawUnreadDot(bitmap, size) {
  const out = Buffer.from(bitmap);
  const radius = size * 0.22;
  const centerX = size - radius;
  const centerY = radius;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (Math.hypot(x + 0.5 - centerX, y + 0.5 - centerY) > radius) continue;
      out.set([0x30, 0x3b, 0xff, 0xff], (y * size + x) * 4);
    }
  }
  return out;
}
