import sharp from "sharp";

// Small enough to ignore JPEG noise and sensor flicker, large enough that a
// person walking into view moves the number.
const DELTA_WIDTH = 64;
const DELTA_HEIGHT = 36;

async function thumbnail(jpeg: Uint8Array) {
  return sharp(jpeg)
    .resize(DELTA_WIDTH, DELTA_HEIGHT, { fit: "fill" })
    .greyscale()
    .raw()
    .toBuffer();
}

// The mean absolute brightness change between two frames, from 0 (identical)
// to 1 (every pixel flipped between black and white).
export async function pixelDelta(previous: Uint8Array, current: Uint8Array) {
  const [a, b] = await Promise.all([thumbnail(previous), thumbnail(current)]);
  let total = 0;
  for (let i = 0; i < a.length; i++) {
    total += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
  }
  return total / (a.length * 255);
}
