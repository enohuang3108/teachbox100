// 皮影偶的動作：零件位置來自 build.py 產生的 layout.js，動作全部是時間的純函數。
// rig.html（單隻）與 preview.html（多隻並排）共用。

const MOTION = {
  // 獸人：3 秒呼吸一輪；頭晚一點跟上並微微點頭
  orc: { period: 3000, stretch: 0.016, squeeze: 0.005, faceLag: 0.35, nod: 1.6 },
  // 史萊姆：幅度跟獸人差不多；鍋子跟身體頂端同步上下，只輕輕搖
  slime: { period: 2800, stretch: 0.018, squeeze: 0.008, faceLag: 0.25, nod: 0, hatLag: 0, hatTilt: 1.5, hatTiltLag: 1.2, hatHop: 0 },
};

// 擊飛的時間軸（毫秒）：被打縮一下 → 轉著飛進遠方變小消失 → 停一下 → 從原地長回來
const HIT = 120;
const FLY = 650;
const GONE = 1500;
const BACK = 400;

const easeOut = (p) => 1 - (1 - p) ** 3;

/** 擊飛時整隻的變形；不在擊飛中回傳 null。dir = -1 往左後方飛 */
function knockPose(k, dir) {
  if (k < 0 || k > GONE + BACK) return null;
  if (k < HIT) {
    const p = k / HIT;
    return { x: -dir * 10 * p, y: 0, sx: 1 + 0.1 * p, sy: 1 - 0.12 * p, r: 0, o: 1, pop: 0 };
  }
  if (k < HIT + FLY) {
    const p = (k - HIT) / FLY;
    const e = easeOut(p);
    const s = 1 - 0.94 * e;
    return { x: dir * 120 * e, y: -230 * e, sx: s, sy: s, r: dir * 540 * e, o: p < 0.85 ? 1 : 1 - (p - 0.85) / 0.15, pop: e };
  }
  if (k < GONE) return { x: 0, y: 0, sx: 0, sy: 0, r: 0, o: 0, pop: 0 };
  const e = easeOut((k - GONE) / BACK);
  return { x: 0, y: 0, sx: 0.6 + 0.4 * e, sy: 0.6 + 0.4 * e, r: 0, o: e, pop: 0 };
}

/**
 * 在 root 裡排出一隻皮影偶。root 底下要有一個 .stage（全身圖的座標，1024 寬）。
 * dir：零件圖檔的資料夾（結尾不含 /）；zoom：.stage 的 CSS zoom（擊飛的位移是畫面像素，要換回全身圖座標）。
 * 回傳 { pose(t), knock(t) }。
 */
function createPuppet(root, L, dir, kind, zoom = 0.45) {
  const stage = root.querySelector(".stage");
  const part = (name) => {
    const box = L[name];
    if (!box) return null;
    const img = Object.assign(document.createElement("img"), { src: `${dir}/${name}.png` });
    Object.assign(img.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    stage.append(img);
    return img;
  };
  const shadow = document.createElement("div");
  shadow.className = "shadow";
  stage.append(shadow);
  // 疊的順序：身體在最下面，臉（頭）在上面，帽子最上面
  const body = part("body");
  const face = part("open");
  const closed = part("closed");
  const hat = part("hat");
  closed.style.visibility = "hidden";

  const B = L.body;
  const bottom = B.y + B.h;
  const centerX = B.x + B.w / 2;
  const low = Math.max(...["body", "open", "hat"].filter((k) => L[k]).map((k) => L[k].y + L[k].h));
  Object.assign(shadow.style, { top: `${low - 32}px`, left: `${B.x + B.w * 0.1}px`, width: `${B.w * 0.8}px` });
  body.style.transformOrigin = `${B.w / 2}px ${B.h}px`;
  // 擊飛時整隻（不含地影）以身體中心為軸轉
  const actor = [body, face, closed, hat].filter(Boolean);

  // 跟著身體縮放的某一點：身體以底部中心縮放時，這一點會移多少
  const follow = (x, y, sx, sy) => [(x - centerX) * (sx - 1), (y - bottom) * (sy - 1)];
  const m = MOTION[kind];
  let knockedAt = -Infinity;

  function pose(t) {
    const wave = (lag = 0) => Math.sin((2 * Math.PI * t) / m.period - lag);
    const at = (lag) => [1 - m.squeeze * wave(lag), 1 + m.stretch * wave(lag)];
    const [sx, sy] = at(0);
    const parts = new Map();
    parts.set(body, `scale(${sx}, ${sy})`);

    const F = L.open;
    const [fx, fy] = follow(F.x + F.w / 2, F.y + F.h, ...at(m.faceLag));
    const faceMove = `translate(${fx}px, ${fy}px) rotate(${m.nod * wave(0.9)}deg)`;
    face.style.transformOrigin = closed.style.transformOrigin = `${F.w * 0.35}px ${F.h * 0.9}px`;
    parts.set(face, faceMove).set(closed, faceMove);

    const k = knockPose(t - knockedAt, kind === "orc" ? -1 : 1);
    if (hat) {
      const H = L.hat;
      const [hx, hy] = follow(H.x + H.w / 2, H.y + H.h, ...at(m.hatLag));
      const hop = m.hatHop ? m.hatHop * Math.max(0, wave(0.4)) ** 2 : 0;
      hat.style.transformOrigin = `${H.w / 2}px ${H.h}px`;
      parts.set(hat, `translate(${hx}px, ${hy - hop}px) rotate(${m.hatTilt * wave(m.hatTiltLag ?? m.hatLag + 0.6)}deg)`);
    }

    // 擊飛疊在最外層：每片都先做自己的待命動作，再整隻一起飛
    const cx = centerX;
    const cy = B.y + B.h * 0.55;
    for (const el of actor) {
      const own = parts.get(el) ?? "";
      // 帽子被打掉：飛得比身體更高、更遠、轉得更快，跟身體分開
      const k2 = k && el === hat ? { ...k, x: k.x * 1.6 - k.pop * 60 * Math.sign(k.x || 1), y: k.y * 1.7, r: k.r * 1.5 } : k;
      if (!k2) {
        el.style.transform = own;
        el.style.opacity = "";
        continue;
      }
      // 以整隻的中心為軸：這片的 transform-origin 到整隻中心的向量，先移過去、變形、再移回來
      const origin = el.style.transformOrigin.split(" ").map(parseFloat);
      const px = cx - parseFloat(el.style.left) - (origin[0] || 0);
      const py = cy - parseFloat(el.style.top) - (origin[1] || 0);
      el.style.transform = `translate(${k2.x / zoom}px, ${k2.y / zoom}px) translate(${px}px, ${py}px) rotate(${k2.r}deg) scale(${k2.sx}, ${k2.sy}) translate(${-px}px, ${-py}px) ${own}`;
      el.style.opacity = k2.o;
    }
    shadow.style.opacity = k ? Math.min(1, k.o * (k.sx || 0)) : "";

    // 3.7 秒眨一次，閉眼 130ms
    const blink = t % 3700 < 130;
    face.style.visibility = blink ? "hidden" : "visible";
    closed.style.visibility = blink ? "visible" : "hidden";
  }

  return { pose, knock: (t) => (knockedAt = t) };
}
