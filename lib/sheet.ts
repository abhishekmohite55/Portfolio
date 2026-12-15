// Pixel size of one sprite sheet: cols x rows of frames, each frame with its padding on every side.
export const sheetSize = (m: { perSheet: number; cols: number; w: number; h: number; pad: number }) => ({
  w: m.cols * (m.w + 2 * m.pad),
  h: Math.ceil(m.perSheet / m.cols) * (m.h + 2 * m.pad),
});

// Whether the graphics chip can load a sheet. Most Android phones stop at 4096px; iPhones and PCs go higher (15 Dec).
export const sheetFits = (m: Parameters<typeof sheetSize>[0], maxTexture: number) => {
  const { w, h } = sheetSize(m);
  return w <= maxTexture && h <= maxTexture;
};
