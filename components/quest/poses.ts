// 怪物、招式與山谷裡會動的東西每一格擺成什麼樣。只碰位置、旋轉、縮放與可見，不管是誰畫的：
// three.js 版（guardians.js、combat.js、valley.js 建好關節）與自己的引擎（匯出的節點樹）用同一份。
import { clamp, mix, outBack, smooth, type FoeKey } from "./route";

interface Triple { x: number; y: number; z: number; set(x: number, y: number, z: number): unknown }
/** three.js 的 Object3D 或 lib/gl/node.ts 的 Node */
export interface Joint {
  name: string;
  visible: boolean;
  position: Triple;
  rotation: Triple;
  scale: Triple & { setScalar(s: number): unknown };
  userData: Record<string, unknown>;
}
type Tree<T> = Joint & { traverse(fn: (o: T) => void): void };
export type Joints<T extends Joint = Joint> = ((name: string) => T) & { root: T };

/** 照名字找關節：有名字的就是會動的，沒名字的都是跟著它走的零件 */
export function jointsOf<T extends Joint>(root: T & Tree<T>): Joints<T> {
  const all = new Map<string, T>();
  root.traverse((o) => { if (o.name) all.set(o.name, o); });
  const get = (name: string) => { const o = all.get(name); if (!o) throw new Error(`找不到關節 ${name}`); return o; };
  return Object.assign(get, { root: root as T });
}

const sides = [-1, 1];
/** wake 從 0 到 1 展開關節，收起時露出原本的木料、樹、水輪或石頭；strike 是反擊的力道 */
export type Pose = (wake: number, t: number, strike: number) => void;

/** 核心歪著轉（ZXY 順序的歐拉角 0.64、turn、0.42）換成預設的 XYZ 順序，兩邊的節點都吃 */
export function turnCore(core: Joint, turn: number) {
  const [sx, cx, sy, cy, sz, cz] = [Math.sin(0.64), Math.cos(0.64), Math.sin(turn), Math.cos(turn), Math.sin(0.42), Math.cos(0.42)];
  core.rotation.set(Math.atan2(cz * sx * cy - sz * sy, cx * cy), Math.asin(clamp(cz * sy + sz * sx * cy, -1, 1)), Math.atan2(sz * cx, cz * cy - sz * sx * sy));
  core.userData.turn = turn;
}

export const poses: Record<FoeKey, (get: Joints) => Pose> = {
  sheep(get) {
    const ram = get("ram"), body = get("body"), neck = get("neck"), mane = get("mane"), face = get("face"), features = get("features"), bell = get("bell");
    const legs = sides.flatMap((s, i) => sides.map((front, k) => ({ foot: get(`foot${i * 2 + k}`), front })));
    return (wake, t, strike) => {
      ram.scale.setScalar(mix(0.55, 1, wake));
      ram.rotation.y = 1.2 * (1 - wake);
      body.position.y = 1.15 + 0.038 * Math.sin(t * 3.4) - 0.18 * strike;
      neck.rotation.x = (1 - wake) * (0.81 + 0.16 * Math.sin(t * 2)) + strike * 0.66;
      face.scale.setScalar(mix(0.58, 1, wake));
      features.visible = wake > 0.24;
      mane.scale.setScalar(wake);
      bell.rotation.z = 0.16 * Math.sin(t * 3.4) + 0.49 * strike;
      for (const { foot, front } of legs) foot.rotation.x = front * (0.85 * Math.sin(wake * Math.PI) - 0.53 * strike);
    };
  },
  crab(get) {
    const { root } = get, pile = get("pile"), limbs = get("limbs"), eyes = get("eyes");
    const claws = sides.map((s, k) => ({ s, arm: get(`arm${k}`), palm: get(`palm${k}`), legs: [0, 1, 2].map((i) => get(`leg${k}${i}`)) }));
    return (wake, t, strike) => {
      limbs.scale.setScalar(Math.max(0.001, wake));
      eyes.visible = wake > 0.58;
      pile.position.y = (0.65 + 0.026 * Math.cos(t * 4)) * wake;
      root.position.x = wake * (0.13 * Math.sin(2 * t) + 0.28 * strike);
      for (const { s, arm, palm, legs } of claws) {
        arm.rotation.z = s * (s * 0.32 + 0.22 * Math.sin(t * 3 + s) + strike * 0.65);
        palm.rotation.z = -s * 0.68;
        legs.forEach((leg, i) => { leg.rotation.z = s * 0.19 * Math.max(0, Math.sin(t * 6 + i * 3 + s)); });
      }
    };
  },
  tree(get) {
    const trunk = get("trunk"), eyes = get("eyes"), crown = get("crown");
    const limbs = sides.map((s, k) => ({ s, foot: get(`foot${k}`), arm: get(`arm${k}`) }));
    return (wake, t, strike) => {
      const step = Math.sin(t * 3.2) * wake;
      eyes.visible = wake > 0.2;
      trunk.rotation.z = -0.085 * step + wake * 0.055;
      crown.rotation.z = 0.11 * wake - 0.05 * step;
      trunk.position.y = 0.49 + 0.047 * Math.abs(step);
      for (const { s, foot, arm } of limbs) {
        foot.rotation.x = -Math.max(0, step * s) * 0.79;
        foot.position.x = s * (0.164 + wake * 0.115);
        arm.rotation.z = s * wake * (0.97 + strike);
        arm.rotation.x = 0.49 * step * s;
      }
    };
  },
  wheel(get) {
    const { root } = get, rotor = get("rotor"), eyes = get("eyes"), drops = [0, 1, 2].map((i) => get(`drop${i}`)), fins = [0, 1].map((i) => get(`fin${i}`));
    return (wake, t, strike) => {
      eyes.visible = wake > 0.4;
      rotor.rotation.z = t * 0.54 + wake * 5.8 + strike * 2.6;
      root.rotation.y = mix(0, 0.31 + 0.09 * Math.sin(t * 2), wake);
      root.rotation.z = -0.16 * Math.sin(t * 2) * wake;
      root.position.x = 1.23 * Math.sin(root.rotation.z);
      drops.forEach((drop, i) => {
        const u = (t * 0.93 + i / drops.length) % 1;
        const s = 0.078 * Math.sin(u * Math.PI) * wake;
        drop.scale.set(s, s * 1.38, s);
        drop.position.set(0.59 + u * 0.86, 0.096 + 0.55 * Math.sin(Math.PI * u), 0.27);
        drop.rotation.z = u - 0.8;
        drop.visible = wake > 0.1;
      });
      fins.forEach((fin, i) => {
        fin.visible = wake > 0.56;
        fin.rotation.z = (i ? 1 : -1) * (0.39 * Math.sin(t * 5) - strike);
      });
    };
  },
  pebble(get) {
    const eyes = get("eyes"), rock = get("rock");
    return (wake, t, strike) => {
      eyes.visible = wake > 0.48;
      rock.position.y = wake * (0.31 + 0.052 * Math.sin(t * 2.2)) - strike * 0.2;
      rock.rotation.y = wake * 0.25 * Math.sin(t * 1.5);
    };
  },
  gate(get) {
    const lintel = get("lintel"), eyes = get("eyes"), legs = sides.map((s, k) => ({ s, leg: get(`leg${k}`), knee: get(`knee${k}`) }));
    return (wake, t, strike) => {
      const step = wake * Math.sin(t * 2.7);
      eyes.visible = wake > 0.33;
      lintel.rotation.z = step * 0.083;
      for (const { leg, knee, s } of legs) {
        const lift = Math.max(0, step * s);
        leg.rotation.x = -0.73 * lift;
        leg.rotation.z = s * wake * 0.08;
        knee.rotation.x = lift * 0.39;
        leg.position.y = 2.35 + s * step * 0.068;
      }
      lintel.position.y = 2.74 - strike * 0.33;
    };
  },
  // 巨人伏在山裡，醒來時兩臂撐地、頭轉正，胸口與肩膀一起升起。
  giant(get) {
    const rise = get("rise"), head = get("head"), torso = get("torso"), open = get("open"), plate = get("plate"), socket = get("socket"), core = get("core");
    const hands = sides.map((s, k) => ({ s, arm: get(`arm${k}`), hand: get(`hand${k}`) })), chips = Array.from({ length: 8 }, (_, i) => get(`chip${i}`));
    const molten = (t: number) => {
      socket.visible = !plate.visible;
      if (!socket.visible) return;
      core.position.y = 0.12 * Math.sin(t * 2.6);
      turnCore(core, 0.72 + 0.24 * Math.sin(t * 1.3));
      core.scale.setScalar(0.97 + 0.04 * Math.sin(t * 4));
      chips.forEach((chip, i) => {
        const k = (t * 0.47 + 0.382 * i) % 1;
        const x = 0.84 + 0.36 * Math.sin(i + k * 3);
        chip.position.set(i % 2 ? x : -x, -1.18 + k * 2.68, 1.51);
        chip.scale.setScalar(Math.sin(k * Math.PI));
        chip.rotation.z = i + t * 1.88;
      });
    };
    return (wake, t, strike) => {
      const breath = Math.sin(t * 1.42) * 0.06;
      rise.position.y = mix(-2.54, 1.56, wake) + breath;
      head.rotation.z = 0.325 * (1 - wake);
      head.rotation.x = -0.075 * (1 - wake);
      head.position.z = 1.18 - wake;
      head.scale.setScalar(1.19 - 0.19 * wake);
      torso.visible = wake > 0.08;
      molten(t);
      open.visible = wake > 0.46;
      for (const { arm, hand, s } of hands) {
        const lift = s > 0 ? strike : 0;
        arm.position.y = 1.52 + wake * 3.13 + breath;
        arm.rotation.x = -lift * 1.38;
        hand.position.set(0, -0.32 - wake * 1.56, 3.56 - wake * 1.6);
        hand.rotation.y = -s * 0.28;
        hand.rotation.x = -0.04 + wake * 0.59;
      }
    };
  },
};

// ---------- 山谷 ----------
/** 河口與瀑布往下流的水花：前 6 條在河口，後 6 條在瀑布 */
export function flow(streaks: Joint[], t: number) {
  streaks.forEach((o, i) => {
    const u = (t * 0.57 + i * 0.38) % 1;
    o.position.y = i < 6 ? -0.68 - 3.53 * u : 5.62 - 5.5 * u;
  });
}
/** 小火車煙囪冒的煙 */
export function puff(smoke: Joint[], [x, y, z]: readonly number[], t: number) {
  smoke.forEach((p, i) => {
    const u = (t * 0.52 + i / 3) % 1;
    p.position.set(x - 0.79 * u, y + 1.83 * u, z + 0.45 * u);
    p.scale.setScalar((0.21 + u * 0.59) * Math.min(1, (1 - u) * 4));
  });
}
/** 寶箱打開、愛心飄出來。回傳愛心多亮；sinceOpen 是開了幾毫秒 */
export function chestPose(lid: Joint, heart: Joint, open: boolean, sinceOpen: number) {
  const k = clamp(sinceOpen / 900);
  lid.rotation.x = open ? -1.9 * outBack(k) : 0;
  heart.position.y = 0.8 + k * 1.6;
  return open && k < 1 ? Math.sin(k * Math.PI) : 0;
}

// ---------- 招式與命中 ----------
/** 出一招：weapon 是空的就是怪物反擊；ms 是離打中多久（負的是還沒打到） */
export interface Strike { weapon: string | false; ms: number; heavy: boolean; side: number }
const TINT: Record<string, string> = { light: "#51e3ef", ice: "#72bcff", heavy: "#ffad27", thunder: "#ffd531" };
/** 刀光分成幾段 */
export const BLADE_STEPS = 40;
/** 兩頭漸尖的弧線。每一段兩個三角形，照順序排，掃過時只畫其中幾段 */
export function bladeShape(width: number, bend: number) {
  const pos: number[] = [], index: number[] = [];
  for (let i = 0; i <= BLADE_STEPS; i++) {
    const x = i / (BLADE_STEPS / 2) - 1, w = (1 - x * x) * width;
    const y = x * x * bend;
    pos.push(x, y + w, 0, x, y - w, 0);
    const a = i * 2;
    if (i) index.push(a - 2, a - 1, a, a - 1, a + 1, a);
  }
  return { pos, index };
}
/** 四道刀光：寬、彎 */
export const BLADES = [[0.104, 0.32], [0.079, 0.32], [0.037, 0.32], [0.015, 0.21]] as const;

/** 材質的事由各版自己做：fade 改透明度、tint 換顏色、sweep 只畫刀光的第 start 段起 count 段 */
export interface Brush<T> { fade(o: T, opacity: number): void; tint(o: T, color: string): void; sweep(o: T, start: number, count: number): void }

export function strikePose<T extends Joint>(get: Joints<T>, { fade, tint, sweep }: Brush<T>) {
  const list = (name: string, n: number) => Array.from({ length: n }, (_, i) => get(`${name}${i}`));
  const slash = get("slash"), stone = get("stone"), burst = get("burst"), ice = get("ice"), thunder = get("thunder");
  const spears = list("spear", 3), bolts = list("bolt", 6), cuts = list("cut", 4), sigil = get("sigil");
  const ember = get("ember"), flame = get("flame"), tail = get("tail"), wave = get("wave"), flash = get("flash");
  const rays = list("ray", 14).map((o, i) => {
    const a = i * Math.PI * 2 / 14 + 0.14 * Math.sin(8 * i);
    o.rotation.z = a - Math.PI / 2;
    return { o, x: Math.cos(a), y: Math.sin(a), length: 0.65 + 0.35 * Math.sin(i * 7) };
  });

  // 一長兩短三枚冰晶從下方匯聚，槍尖先刺中，側翼和碎冰稍晚才散開。
  const lances = (ms: number) => spears.forEach((spear, i) => {
    const wing = i - 1;
    const age = ms - Math.abs(wing) * 50;
    const fly = smooth((age + 260) / 260);
    const scale = smooth((age + 440) / 160) * (1 - smooth(age / 105));
    spear.scale.setScalar(scale * (wing ? 0.67 : 1));
    spear.position.set(wing * (0.65 - fly * 0.54), -0.51 + fly * 0.56, 0);
  });
  // 閃電沿折線一次落下，細支線跟主幹同時回閃。
  const lightning = (ms: number) => {
    const charge = smooth((ms + 520) / 380);
    sigil.scale.setScalar(0.66 * charge);
    sigil.position.y = 0.91 - charge * 0.17;
    fade(sigil, 1 - smooth((ms + 45) / 120));
    const remaining = 1 - smooth((ms + 128) / 128);
    for (const o of bolts) {
      o.position.y = remaining * 1.7;
      o.scale.x = ms > 78 ? -0.81 : 1;
      fade(o, (1 - smooth((ms - 115) / 120)) * (ms > 42 && ms < 78 ? 0.14 : 1));
    }
  };
  // 用 sweep 掃過，刀尖和殘影錯開。
  const cut = (ms: number, side: number) => {
    slash.rotation.z = side * 0.63;
    slash.scale.x = -side;
    cuts.forEach((o, i) => {
      const t = ms - (i === 3 ? 55 : 0);
      const start = Math.floor(BLADE_STEPS * smooth((t - 18) / 135));
      const end = Math.floor(BLADE_STEPS * smooth((t + 122) / 216));
      sweep(o, start, Math.max(0, end - start));
      fade(o, (i === 0 ? 0.69 : 1) * (1 - smooth((t - 20) / 145)));
    });
  };
  const meteor = (ms: number) => {
    const charge = smooth((ms + 620) / 230), t = clamp((ms + 390) / 390);
    const distance = 1 - (0.24 * t + 0.76 * t * t * t);
    stone.position.set(0.92 * distance, 0.91 * distance + 0.09 * charge * (1 - t), 0);
    stone.rotation.z = -0.78;
    stone.scale.setScalar(charge * (0.22 + 0.086 * t + 0.012 * Math.sin(ms * 0.04)));
    tail.scale.y = smooth(t * 1.5);
    ember.rotation.z = ms * 0.009;
    flame.rotation.y = ms * 0.017;
  };

  return ({ weapon, ms, heavy, side }: Strike) => {
    ice.visible = weapon === "ice" && ms < 155;
    thunder.visible = weapon === "thunder" && ms < 240;
    slash.visible = weapon === "light" && ms < 230;
    stone.visible = weapon === "heavy" && ms < 0;
    burst.visible = ms >= 0;
    if (ice.visible) lances(ms);
    if (thunder.visible) lightning(ms);
    if (slash.visible) cut(ms, side);
    if (stone.visible) meteor(ms);
    if (!burst.visible) return;
    const t = clamp(ms / (heavy ? 410 : 300)), radius = 1 - (1 - t) ** 3;
    const color = weapon ? TINT[weapon] : "#ff724a";
    tint(wave, color);
    fade(wave, (1 - t) ** 2);
    wave.scale.setScalar((heavy ? 1.18 : 0.83) * radius + 0.09);
    fade(flash, 1 - smooth(ms / (heavy ? 165 : 110)));
    rays.forEach(({ o, x, y, length }, i) => {
      const reach = (0.18 + radius * (heavy ? 1.25 : 0.95)) * length, size = (1 - t) * (heavy ? 1.3 : 1);
      o.position.set(x * reach, y * reach - 0.25 * t * t, 0);
      o.scale.set((weapon === "ice" ? 0.095 : 0.035) * size, mix(0.1, 0.38, length) * size, 0.02 * size);
      tint(o, i % 3 ? color : "#ffffff");
      fade(o, 1 - t);
    });
  };
}
