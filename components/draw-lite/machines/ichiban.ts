// 一番賞的抽籤攤：照 components/draw/ichiban-board.js（台上的籤、拿下來飛、放回去）與 ticket.js（會撕開的票）。
// 棚子與斜台是匯出的（role: "stall"）；籤的排法、時間在 lib/ichiban/board.ts，票色與燈在場景檔的 extra.ichiban。
// 獎項的字由主執行緒畫（words/ichiban.ts）。整座攤子在看彈珠台時會縮小收掉，那段在 worker.ts。
import { HALF_FOV, sunOf, ticketWidth } from "@/components/draw/layout";
import type { IchibanView } from "@/components/draw/types";
import { BRAND } from "@/lib/design-tokens";
import { morphGeo, parseGlb } from "@/lib/gl/glb";
import { aimAt, physicalMat, revealMat, type StudioLights } from "@/lib/gl/materials";
import { identity, multiply, type V3 } from "@/lib/gl/math";
import { Node } from "@/lib/gl/node";
import { decompose } from "@/lib/gl/obj";
import { planeGeo } from "@/lib/gl/quantize";
import { quatFromEuler, quatFromMatrix, quatMul, quatSlerp, rotate } from "@/lib/gl/quat";
import type { BasicMat, Draw } from "@/lib/gl/renderer";
import { linear } from "@/lib/gl/toon-color";
import { BOARD_MAX, BOARD_MS, boardLayout, boardPlaces, FACE, TICKET } from "@/lib/ichiban/board";
import { hitInstance, type Triangles } from "@/lib/ichiban/pick";
import { peelWeights } from "@/lib/ichiban/tear";
import { clamp, mix, smooth } from "./ease";
import type { DrawFile, MakeMachine } from "./types";

/** prize 的字由主執行緒畫好另外送（words/ichiban.ts） */
export type IchibanMessage = { type: "ichiban" } & Omit<IchibanView, "prize"> & { hasPrize: boolean };
/** 拿下來的那一張：第幾張、原本的編號、台上第幾格、從什麼時候開始往哪裡去 */
interface Held { index: number; slot: number; place: number; at: number; way: keyof typeof BOARD_MS; written: boolean; /** 停在鏡頭前的那一格畫過了 */ rested?: boolean }

const SHEET = "/images/ichiban/tickets.webp";
/** 票拿到鏡頭前往後仰一點 */
const TILT = quatFromEuler([-0.06, 0, 0]);
const along = (p: V3, d: V3, k: number): V3 => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];

export const ichibanMachine: MakeMachine = ({ stage, textures, still, frame, post, redraw }) => {
  let board: Node | null = null, holes: Draw, hole: Triangles, info: DrawFile["extra"]["ichiban"], sheets: Draw[] = [];
  let view: IchibanMessage = { type: "ichiban", total: 0, slots: [], chosen: null, hasPrize: false }, layout = boardLayout(1, ...FACE.area), places: number[] = [], lift: number | null = null, key = "";
  let held: Held | null = null, torn = 0;
  // 影子不用算：平面朝著太陽，three.js 版的影子也只投背面，台上的籤投不出影子
  const drawing = (geo: Draw["geo"], mat: Draw["mat"], order?: number): Draw => ({ geo, mat, model: identity(), cast: false, receive: false, order });
  const paper: BasicMat = { k: "basic", color: [1, 1, 1], map: textures.slotOf("tickets"), alphaTest: 0.5 };

  // ---------- 台上的籤 ----------
  const spot = new Float32Array(16);
  /** 第幾格的位置（斜面的座標）；up 是浮起多少 */
  function spotOf(place: number, up = 0) {
    const { x, y } = layout.spots[place], s = layout.scale * (1 + up * 0.12);
    spot.set([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, x, y + FACE.mid, 0.2 + up, 1]);
    return spot;
  }
  function lay() {
    layout = boardLayout(view.total, ...FACE.area); places = boardPlaces(view.total, view.slots);
    const at = holes.instances!, s = layout.scale;
    at.count = layout.spots.length; holes.dirty = true;
    layout.spots.forEach(({ x, y }, i) => at.matrices.set([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, x, y + FACE.mid, 0.13, 1], i * 16));
    for (const d of sheets) { d.instances!.count = 0; d.dirty = true; }
    places.forEach((place, i) => {
      if (held?.index === i) return;
      const to = sheets[view.slots[i] % sheets.length].instances!;
      to.matrices.set(spotOf(place, i === lift ? 0.45 : 0), to.count++ * 16);
    });
    redraw();
  }
  const many = (d: Draw) => { d.instances = { count: 0, matrices: new Float32Array(BOARD_MAX * 16), colors: null }; d.bounds = undefined; return d; };

  /** 籤的貼圖。分類頁也看得到台上的籤，所以第一次知道有幾張就抓，不等 ticket-load；抓不到之後可以再試 */
  let picture: Promise<boolean> | null = null;
  const loadSheet = (url: string) => (picture ??= fetch(url).then(async (res) => {
    if (!res.ok) throw new Error(`${url} ${res.status}`);
    textures.take({ type: "texture", name: "tickets", image: await createImageBitmap(await res.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none" }) });
    return true;
  }).catch(() => { picture = null; return false; }));

  // ---------- 拿下來的那一張：只做一份，換票只換顏色 ----------
  const ticket = new Node(), flat = new Node(), root = new Node(), model = new Node(), label = new Node(), veil = new Node();
  const shade: BasicMat = { k: "basic", color: linear(BRAND.ink), transparent: true, opacity: 0 }, words = revealMat(textures.slotOf("prize"));
  const lights: StudioLights = { uUp: [0, 1, 0], uSky: [0, 0, 0], uGround: [0, 0, 0], uKeyDir: [0, 1, 0], uKey: [0, 0, 0], uSunDir: sunOf("ichiban:play").position, uSun: [1, 1, 1] };
  let paints: { mat: ReturnType<typeof physicalMat>; name: string; own: V3 }[] = [], strips: { node: Node; blend: (weights: number[]) => void }[] = [];
  let loading: Promise<boolean> | null = null, real = false, cut = 0, warm = 0;
  const weights: number[] = [];

  function setup() {
    ticket.add(flat, root); root.add(model); model.add(label); ticket.visible = veil.visible = root.visible = false;
    root.rotation.x = Math.PI / 2; model.position.y = -0.05;
    flat.draws.push(drawing(sheets[0].geo, paper));
    label.position.set(0, 0.122, 0); label.rotation.x = -Math.PI / 2; label.draws.push(drawing(planeGeo(5.25, 1.58), words, 2));
    veil.draws.push(drawing(planeGeo(1, 1), shade, 1));
    for (const node of [ticket, veil]) stage().spawn(node, identity());
  }
  /** 會撕開的模型到了：做好形狀，票還在天上飛就換上去 */
  function build(file: ArrayBuffer) {
    const { sky, ground, key: front } = info.lights; lights.uSky = sky; lights.uGround = ground; lights.uKey = front;
    for (const part of parseGlb(file)) {
      const { geo, blend } = morphGeo(part), node = new Node(), { name, color, roughness, specular } = part.material, mat = physicalMat({ color, roughness, specular }, lights);
      node.position.set(...part.at); node.draws.push(drawing(geo, mat)); model.add(node); paints.push({ mat, name, own: color });
      if (part.targets.length) { strips.push({ node, blend }); weights.length = part.targets.length; }
    }
    weights.fill(0); cut = 0; real = true; root.visible = true; flat.visible = false;
    // 舞台只認 spawn 當下有的繪製：加了模型要重放一次
    stage().despawn(ticket, ticket.drawsDeep()); stage().spawn(ticket, identity());
    if (held) dress(); else warm = 2;
    redraw();
  }
  const loadModel = (url: string) => (loading ??= fetch(url).then((res) => { if (!res.ok) throw new Error(`${url} ${res.status}`); return res.arrayBuffer(); }).then((file) => { build(file); return true; }).catch(() => { loading = null; return false; }));

  function dress() {
    held!.written = false; warm = 0; ticket.visible = true;
    if (!real) { flat.draws[0].geo = sheets[held!.slot % sheets.length].geo; return; }
    const tints = info.tints[held!.slot % info.tints.length];
    for (const { mat, name, own } of paints) mat.uniforms.uColor = Object.entries(tints).find(([start]) => name.startsWith(start))?.[1] ?? own;
  }
  const drop = () => { held = null; ticket.visible = veil.visible = false; lay(); };
  function tear() {
    if (cut === torn) return;
    cut = torn; words.uniforms.uReveal = torn; peelWeights(torn, weights);
    for (const { node, blend } of strips) { node.visible = torn < 0.985; if (node.visible) blend(weights); }
  }

  return {
    roles: {
      stall({ node, draws }, file) {
        info = file.extra.ichiban; board = node.getObjectByName("board")!;
        for (let i = 0; i < 3; i++) { const [sign] = node.getObjectByName(`sign${i}`)!.draws; sign.mat = { ...(sign.mat as BasicMat), map: textures.slotOf(`sign${i}`) }; }
        holes = many(node.getObjectByName("holes")!.draws[0]);
        const { min, max, arrays } = holes.geo;
        hole = { pos: Array.from(arrays!.pos, (q, i) => min[i % 3] + (q / 65535) * (max[i % 3] - min[i % 3])), idx: arrays!.idx };
        // 一套票色一張圖的一段；掛在斜面底下，跟著攤子一起收
        const n = info.tints.length, on = new Node();
        sheets = info.tints.map((_, i) => many(drawing(planeGeo(TICKET.w, TICKET.h, (n - 1 - i) / n, (n - i) / n), paper)));
        on.draws.push(...sheets); draws.push(...sheets); board.add(on);
        setup();
      },
    },
    on: {
      /** 總共幾張、剩哪幾張（原本的編號）、拿下第幾張、獎項寫好了沒 */
      ichiban(next: IchibanMessage) {
        const was = view; view = next;
        if (next.slots.length) void loadSheet(new URL(SHEET, self.origin).href);
        if (next.chosen !== was.chosen) {
          if (next.chosen !== null) { if (held) drop(); torn = 0; held = { index: next.chosen, slot: next.slots[next.chosen], place: boardPlaces(next.total, next.slots)[next.chosen], at: performance.now(), way: "pick", written: false }; dress(); }
          // 還在台上就放回去，抽走了就往下收
          else if (held) { held.way = next.total === was.total && next.slots.includes(held.slot) ? "back" : "gone"; held.at = performance.now(); if (held.way === "gone") held.index = -1; }
        }
        const now = `${next.total}|${next.slots.join()}|${next.chosen}`; if (now !== key) { key = now; lift = null; lay(); }
      },
      /** 要玩了：抓會撕開的模型（籤的貼圖多半已經在路上）；少一樣就改用文字版 */
      "ticket-load": ({ model, sheet }: { model: string; sheet: string }) => void Promise.all([loadModel(model), loadSheet(sheet)]).then((ok) => { if (ok.includes(false)) post({ type: "ticket-fail" }); }),
      /** 撕開幾成 */
      peel: ({ k }: { k: number }) => { torn = k; },
    },
    /** 拿下來的那張跟著鏡頭走。動的都不投影子，自己叫 redraw，不回報在動（回報會重算整張陰影圖） */
    follow({ now }, eye) {
      if (warm) { // 模型剛到：縮成一點畫一格，把 shader 編好、形狀送上去，第一次拿票才不會卡
        ticket.visible = label.visible = warm === 2; ticket.scale.setScalar(0); warm--; redraw();
      }
      if (!held) return false;
      const t = still() ? 1 : clamp((now - held.at) / BOARD_MS[held.way]), k = held.way === "pick" ? smooth(t) : held.way === "back" ? 1 - smooth(t) : 1;
      if (t === 1 && held.way !== "pick") { drop(); return false; }
      if (real && view.hasPrize) held.written = true;
      label.visible = held.written; words.uniforms.uMap = textures.slotOf("prize"); tear();
      aimAt(lights.uUp, eye.world, [0, 0, 1]); aimAt(lights.uKeyDir, eye.world, info.lights.keyDir);
      const from = decompose(multiply(identity(), board!.matrixWorld, spotOf(held.place))), size = frame(), cam = quatFromMatrix(eye.world);
      const d = eye.far * 0.45, room = (ticketWidth(size) / size.height) * 2 * HALF_FOV, out = rotate([0, 0, -1], cam), up = rotate([0, 1, 0], cam);
      const to = along(along(eye.position, out, d), up, held.way === "gone" ? -d * 0.6 * t * t : 0);
      // 飄過來：先離開台面再往前，路上左右輕輕擺一下
      const air = Math.sin(k * Math.PI);
      ticket.position.set(...along([mix(from.p[0], to[0], k), mix(from.p[1], to[1], k), mix(from.p[2], to[2], k)], up, air * d * 0.05));
      ticket.setQuaternion(quatMul(quatSlerp(from.q, quatMul(cam, TILT), k), quatFromEuler([air * 0.22, air * -0.16, Math.sin(k * Math.PI * 2) * 0.09])));
      ticket.scale.setScalar(Math.exp(mix(Math.log(from.s[0]), Math.log((room * d) / TICKET.w), k)));
      // 後面壓暗，票才跳出來
      veil.visible = true; shade.opacity = 0.38 * (held.way === "gone" ? 1 - t : k);
      veil.position.set(...along(eye.position, out, d * 1.25)); veil.setQuaternion(cam); veil.scale.setScalar(d * 6);
      if (t < 1 || !held.rested) redraw();
      held.rested = t === 1;
      return false;
    },
    /** 點到的是籤底下的影子，跟 three.js 版一樣；空著的格子不算 */
    pick(from, dir) {
      if (!board) return null;
      const place = hitInstance(hole, board.matrixWorld, holes.instances!.matrices, holes.instances!.count, from, dir), i = place < 0 ? -1 : places.indexOf(place);
      return i < 0 ? null : i;
    },
    lift(index) { if (index === lift) return; lift = index; if (board && view.total) lay(); },
  };
};
