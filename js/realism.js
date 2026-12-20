const processedMaps = new WeakSet();

// 地形の既存の粒子を大小の斑にまとめる。端をまたいで補間して継ぎ目を消す。
// 同じ CanvasTexture を使うので、マップ再生成後も同じ質感が残る。
function variegateGround(map) {
  if (!map?.isCanvasTexture || processedMaps.has(map)) return;
  const canvas = map.image;
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d');
  const grain = ctx.getImageData(0, 0, width, height).data;
  const image = ctx.createImageData(width, height);
  const out = image.data;
  const mean = 234.5; // render.js の grainTexture() は sRGB の 215〜254
  const smooth = t => t * t * (3 - 2 * t);
  function noise(x, y, step) {
    const x0 = x - x % step, y0 = y - y % step;
    const x1 = (x0 + step) % width, y1 = (y0 + step) % height;
    const u = smooth((x - x0) / step), v = smooth((y - y0) / step);
    const a = grain[(y0 * width + x0) * 4], b = grain[(y0 * width + x1) * 4];
    const c = grain[(y1 * width + x0) * 4], d = grain[(y1 * width + x1) * 4];
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v - mean;
  }

  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const patch = noise(x, y, 16);
    const value = mean + 0.7 * patch + 0.55 * noise(x, y, 4) + 0.4 * (grain[i] - mean);
    // 明るい部分は少し暖かく。草・砂・岩の区別は元の頂点色に任せる。
    out[i] = value + 0.22 * patch;
    out[i + 1] = value;
    out[i + 2] = value - 0.18 * patch;
    out[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  map.repeat.set(0.2, 0.2); // 5 マスで一周。格子と模様の向きをずらす
  map.rotation = 0.37;
  map.needsUpdate = true;
  processedMaps.add(map);
}

/** 初回の view.setState() 直後、最初の描画前に一度だけ呼ぶ。 */
export function applyRealism(view) {
  const { sun, hemi, terrMat, waterMat, treeMats } = view;

  // 影の浮きを抑える。解像度が低いときは自己影の縞を避けるため余裕を残す。
  const shadow = sun.shadow;
  const coarse = shadow.mapSize.x <= 1024;
  shadow.bias = coarse ? -0.0003 : -0.00018;
  shadow.normalBias = coarse ? 0.032 : 0.018;
  shadow.radius = coarse ? 1 : 1.25;

  // 空からの青い光に対して、軒下や壁の下側には土色の照り返しを残す。
  hemi.groundColor.setHex(0x74644f);
  variegateGround(terrMat.map);

  // 水は単層の非金属。既存の波の法線で太陽の反射を少し広げ、浅瀬を透かす。
  waterMat.clearcoat = 0;
  waterMat.metalness = 0;
  waterMat.ior = 1.333;
  waterMat.roughness = 0.2;
  waterMat.opacity = 0.68;

  // 鉱脈は鏡面反射に偏らせず、日陰でも金色が読めるようにする。
  treeMats.ore.metalness = 0.65;
  treeMats.ore.roughness = 0.34;
}
