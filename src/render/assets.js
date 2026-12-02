// Loads every image listed in data/assets.js. A missing file doesn't crash the
// game: the renderer draws a magenta square instead, so the gap is obvious.
export async function loadAssets(manifest) {
  const images = {};
  await Promise.all(Object.entries(manifest).map(([name, src]) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { images[name] = img; resolve(); };
    img.onerror = () => { console.warn('Missing asset', name, src); images[name] = null; resolve(); };
    img.src = src;
  })));
  return images;
}
