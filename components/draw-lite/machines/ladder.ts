// 爬格子的彈珠台（three.js 版是 components/draw/ladder-tubes.js）。演到哪裡在 lib/ladder/table.ts、形狀在 lib/ladder/shapes.ts，兩版共用；
// 這裡只照著擺。拉桿、木牌、彈珠從場景檔來，板子、玻璃管、走過的路每局重蓋：形狀原地換掉，緩衝不會越來越多。
import { openHeight, openWidth } from "@/components/draw/layout";
import type { LadderView } from "@/components/draw/types";
import { flatGeo } from "@/lib/gl/shapes";
import { glassMat } from "@/lib/gl/materials";
import { transform, type V3 } from "@/lib/gl/math";
import { Node } from "@/lib/gl/node";
import { geoOf, planeGeo } from "@/lib/gl/quantize";
import { quatAxisAngle } from "@/lib/gl/quat";
import type { BasicMat, Draw, Geo, Mat } from "@/lib/gl/renderer";
import { MAX_PLAYERS as MAX, parseNames, STARTER_NAMES } from "@/lib/ladder/game";
import { plateShape, trailShape, tubeShape } from "@/lib/ladder/shapes";
import { tagOf } from "@/lib/ladder/sign";
import { BANDS, BODIES, createTable, FACE, ROPE_Y, SIGN_Y, SPRING, STROKE } from "@/lib/ladder/table";
import { TUBE } from "@/lib/ladder/tubes";
import type { MakeMachine } from "./types";

export interface LadderMessage { type: "ladder"; view: LadderView | null }

/** 先放一個小三角形佔位，第一次蓋的時候整個換掉 */
const nothing = (nor?: number[]) => geoOf({ pos: [0, 0, 0, 1, 0, 0, 0, 1, 0], nor, idx: new Uint32Array([0, 1, 2]) });
/** 平面著色的形狀原地換掉 */
const refill = (geo: Geo, pos: number[]) => Object.assign(geo, flatGeo(pos), { version: geo.version! + 1 });

export const ladderMachine: MakeMachine = ({ post, still, frame, textures }) => {
  const table = createTable();
  // 名單還沒送來之前先照預設名單的人數擺，跟沒改過名單的老師看到的一樣
  let players = parseNames(STARTER_NAMES).length, play: LadderView | null = null, dirty = true, rolling = false, was = "", built = 0;
  let root: Node, lever: Node, rod: Node, spring: Node, funnel: Node, balls: Draw, bands: Draw, collars: Draw, signs: Draw[];
  let edge: Node, board: Node, stand: Node, glass: Geo, trails: Node[], words: Node[];

  /** 第 i 份擺在 (x, y, z)、三軸一樣大 */
  function put(d: Draw, i: number, x: number, y: number, z: number, size = 1) {
    const m = d.instances!.matrices, o = i * 16;
    m.fill(0, o, o + 16); m[o] = m[o + 5] = m[o + 10] = size; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1; d.dirty = true;
  }
  /** 場景檔裡只有匯出時那幾份，換成裝得下最多人的 */
  function roomFor(d: Draw, colors: V3[] | null = null) {
    d.instances = { count: 0, matrices: new Float32Array(MAX * 16), colors: colors && Float32Array.from(colors.flat()) }; d.bounds = undefined;
    return d;
  }

  /** 換了一張格子：照新的大小重蓋 */
  function build() {
    const { layout, routes } = table, { plate: { x, y, w, h }, collars: mouths } = layout, n = routes.length;
    built = table.builds; root.scale.setScalar(layout.k); root.visible = true;
    refill(edge.draws[0].geo, plateShape(w + 0.9, h + 0.9, 0.9, 1)); edge.position.set(x, y, -0.75);
    refill(board.draws[0].geo, plateShape(w, h, 0.06, 0.65)); board.position.set(x, y, 0.12);
    refill(stand.draws[0].geo, plateShape(w + 1.6, 3, 0.6, 0.7)); stand.position.set(x, 0, 0);
    lever.position.set(...layout.lever, FACE); funnel.position.set(...layout.funnel, FACE);
    geoOf(tubeShape(layout.tubes, TUBE), glass);
    for (const d of [balls, bands, collars, ...signs]) { d.instances!.count = n; d.dirty = true; }
    for (let i = 0; i < MAX; i++) {
      trails[i].visible = words[i].visible = i < n;
      if (i >= n) continue;
      geoOf(trailShape(routes[i].points, TUBE), trails[i].draws[0].geo);
      put(collars, i, ...mouths[i], FACE, TUBE);
      for (const [k, dx] of [-0.5, 0.5].entries()) put(signs[2 + k], i, layout.signs[i] + dx, ROPE_Y, FACE);
    }
  }

  /** 照這一刻擺好 */
  function place() {
    if (built !== table.builds) build();
    rod.position.y = -STROKE * table.plunge; spring.scale.y = 1 - (STROKE * table.plunge) / SPRING;
    table.balls.forEach(({ x, y, scale: s, q: [a, b, c, d] }, i) => {
      put(balls, i, x, y, FACE, s);
      const m = balls.instances!.matrices, o = i * 16;
      m[o] = (1 - 2 * (b * b + c * c)) * s; m[o + 1] = 2 * (a * b + c * d) * s; m[o + 2] = 2 * (a * c - b * d) * s;
      m[o + 4] = 2 * (a * b - c * d) * s; m[o + 5] = (1 - 2 * (a * a + c * c)) * s; m[o + 6] = 2 * (b * c + a * d) * s;
      m[o + 8] = 2 * (a * c + b * d) * s; m[o + 9] = 2 * (b * c - a * d) * s; m[o + 10] = (1 - 2 * (a * a + b * b)) * s;
    });
    bands.instances!.matrices.set(balls.instances!.matrices); bands.dirty = true;
    table.trails.forEach(({ start, count, z, color }, i) => { const { draws: [d], position } = trails[i]; d.range = { start, count }; (d.mat as BasicMat).color = color; position.z = z; });
    table.layout.signs.forEach((x, i) => {
      const { text, angle } = table.sign(i), c = Math.cos(angle), s = Math.sin(angle), word = words[i];
      if (text !== null) (word.draws[0].mat as BasicMat).map = textures.slotOf(tagOf(text));
      word.position.set(x, SIGN_Y - s * 0.3, FACE + c * 0.3); word.setQuaternion(quatAxisAngle([1, 0, 0], angle));
      // 木牌與它的面：繞著 x 軸一起翻
      for (const [k, dz] of [0, 0.14].entries()) { put(signs[k], i, x, SIGN_Y - s * dz, FACE + c * dz); const m = signs[k].instances!.matrices, o = i * 16; m[o + 5] = m[o + 10] = c; m[o + 6] = s; m[o + 9] = -s; }
    });
  }
  const world = (points: [V3, V3]) => points.map((p) => transform(root.matrixWorld, p)) as [V3, V3];

  return {
    roles: {
      ladder({ node, draws }, file) {
        root = node; root.visible = false; // 蓋好才看得到
        const find = (name: string) => node.getObjectByName(name)!, mat = (name: string) => file.mats[file.named[name]];
        const add = (geo: Geo, m: Mat, more: Partial<Draw> = {}) => {
          const o = new Node(), d: Draw = { geo, mat: m, model: o.matrixWorld, cast: false, receive: false, ...more };
          o.draws.push(d); draws.push(d); root.add(o); return o;
        };
        const solid = (name: string) => add({ ...flatGeo([0, 0, 0, 1, 0, 0, 0, 1, 0]), version: 0 }, mat(name), { cast: true, receive: true });
        lever = find("lever"); rod = find("rod"); spring = find("spring"); funnel = find("funnel");
        balls = roomFor(find("balls").draws[0], BODIES); bands = roomFor(find("bands").draws[0], BANDS);
        collars = roomFor(find("collars").draws[0]); signs = [0, 1, 2, 3].map((k) => roomFor(find(`sign${k}`).draws[0]));
        edge = solid("ladderFrame"); board = solid("ladderBoard"); stand = solid("ladderStand");
        stand.rotation.x = -Math.PI / 2; // 底座是躺著的板子
        // 先只寫深度再上色：只留最前面那層玻璃，兩條管子交會的地方才是通的，看不到裡面的管壁
        glass = nothing([0, 0, 1, 0, 0, 1, 0, 0, 1]);
        add(glass, { k: "basic", color: [1, 1, 1], transparent: true, depthOnly: true }, { order: 1 }).position.z = FACE;
        add(glass, glassMat(), { order: 2 }).position.z = FACE;
        trails = Array.from({ length: MAX }, () => add(nothing(), { k: "basic", color: [1, 1, 1], double: true }));
        const card = planeGeo(1.6, 0.88);
        words = Array.from({ length: MAX }, () => add(card, { k: "basic", color: [1, 1, 1], transparent: true, map: textures.slotOf(tagOf("？")) }));
      },
    },
    on: {
      /** 還沒開始時擺幾個人 */
      players: ({ count }: { count: number }) => { players = count; dirty = true; },
      /** 遊戲中：started 要發射的、done 已經揭曉的；null 是沒在玩 */
      ladder: ({ view }: LadderMessage) => { play = view; dirty = true; },
      /** 手拉了彈簧幾成；變成 0 就是放開 */
      pull: ({ k }: { k: number }) => { table.pull(k, performance.now()); dirty = true; },
    },
    /** 分支跟 engine.js 的 render 一樣：設定頁一直示範、遊戲中有動才算、其他時候擺著不動 */
    step({ now, shot }) {
      const size = frame(), aspect = Math.max(80, openWidth(size)) / Math.max(80, openHeight(size)), state = `${shot}|${aspect}`;
      if (state !== was) { was = state; dirty = true; }
      const fresh = dirty; dirty = false;
      if (shot === "ladder:setup" && !still()) { const moved = table.demo(players, now); if (moved || fresh) place(); return moved || fresh; }
      if (shot === "ladder:play" && play) {
        if (!fresh && !rolling) return false;
        const { busy, landed } = table.play(play, aspect, now, still());
        rolling = busy; place(); if (landed.length) post({ type: "land", players: landed });
        return true;
      }
      if (!fresh) return false;
      table.demo(players); place();
      return true;
    },
    /** 人多時鏡頭跟著彈珠走 */
    focus: () => (play ? table.frame : null),
    handle: () => (play && table.frame ? { lever: world(table.lever()), mouth: world(table.mouth()) } : null),
  };
};
