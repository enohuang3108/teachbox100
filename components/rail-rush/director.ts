// 鋪軌大作戰的導演：局面換成場景裡誰在哪、鏡頭與光怎麼擺。只算數字，不畫：
// engine.ts（three.js）與 components/rail-rush-lite/worker.ts（自己的引擎）各接一份畫法，動畫與運鏡只有這一份。
import type { Insets } from "@/lib/hooks/useInsets";
import { quatAxisAngle, quatMul, type Quat } from "@/lib/gl/quat";
import { goalStation, goalTrack, isWater, obstacleAt, passed, startStation, key, type Cell, type Game } from "@/lib/rail-rush/game";
import { along, arrowModel, at, bridgeModel, cargoModel, cartModel, gateArm, gatePost, guideFloor, guideModel, markModel, plantModel, railModel, stationModel, toolModel, type Part } from "./models";
import { wallModel } from "./terrain";
import type { Work } from "./RailScene";
import { THEMES, type Theme } from "./themes";
import { blend, clamp01, easeOut, eyeOf, mix, pose, smooth, type Pose } from "./shots";
import { OVERVIEW, createTour } from "./tour";
import { AZIMUTH, CENTER_Z, ELEVATION, HALF_H, HALF_W, IMPACT_MS, arriveMs, type Scene } from "./view";
import { Vec, v3 } from "./vec";

const FILL = 1.1;
const LEVEL: Quat = [0, 0, 0, 1];
const UP: [number, number, number] = [0, 1, 0];

/** 會動的東西：位置、方向、大小、看不看得到。畫的那一邊每格照抄 */
export interface Body {
  position: Vec; quaternion: Quat; scale: number; visible: boolean;
  /** 往另一個顏色淡過去幾成 */
  fade?: { to: string; k: number };
}
const body = (position = new Vec()): Body => ({ position, quaternion: LEVEL, scale: 1, visible: true });
/** 一格樹或石頭；shown 是這顆鏡頭裡要不要露出來 */
export interface Plant extends Body { id: number; debris: string; layered: boolean; shown: number; /** 山和村子佔好幾格：每一格的位置 */ spots?: Vec[] }
/** 碎塊：一邊往前翻（turn）一邊掉 */
export interface Chip { position: Vec; turn: number; size: number; color: string; velocity: Vec; age: number }

/** 正在敲的工具；t 是敲了幾秒 */
export interface Tool extends Body { plant: Plant; tree: boolean; color?: string; t: number }

/** 敲一下幾秒；到第幾成時敲到 */
const SWING = 0.8, HIT = 0.72;
/** 舉起時往外傾、敲到時倒向樹石的角度（從直立算起） */
const RAISED = -0.2, STRUCK = { tree: 1.5, rock: 1.95 };
/** 握柄尾端浮在樹石右前方、比隔壁的石頭高：連成一塊的石頭才不會把工具埋住 */
const GRIP = { tree: v3(1.4, 0.75, 0.75), rock: v3(1.3, 1.45, 0.8) };
/** 比樹石大一號，投影到教室後面也看得出在敲 */
const TOOL_SCALE = 1.45;
/** 車站上的箭頭離地多高；上下飄一輪多久 */
const ARROW_Y = 2;
const PULSE_MS = 2000;

/** 畫的那一邊：東西出現、消失時通知 */
export interface Host {
  /** 換地圖：樹石、鐵軌、車站全部收掉 */
  clear(): void;
  /** 換場景配色：地面、天空、霧 */
  theme(t: Theme): void;
  plant(p: Plant, parts: Part[]): void;
  unplant(p: Plant): void;
  /** 不會動、換地圖才收的：車站、終點站前的軌道 */
  fixed(parts: Part[], position: Vec): void;
  /** 會動或會收起來的擺設：箭頭、柵欄、黃格；換地圖才收 */
  prop(b: Body, parts: Part[], cast: boolean): void;
  /** 接一格鐵軌 */
  rail(parts: Part[]): void;
  /** 只留前 n 格鐵軌 */
  trimRails(n: number): void;
  tool(t: Tool, parts: Part[]): void;
  untool(t: Tool): void;
  chip(c: Chip): void;
  unchip(c: Chip): void;
}
/** 畫布鋪滿整塊；play 是地圖按鈕格在畫布裡的位置，鏡頭讓棋盤剛好對上它 */
export interface Layout { width: number; height: number; play: { left: number; top: number; width: number }; insets: Insets }

const NONE: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
const flat = Math.cos(ELEVATION) * 30;
/** 遊戲中的平行鏡頭 */
export const PLAY_CAMERA = {
  eye: v3(flat * Math.sin(AZIMUTH), Math.sin(ELEVATION) * 30, CENTER_Z + flat * Math.cos(AZIMUTH)),
  look: v3(0, 0, CENTER_Z),
  near: 0.1,
  far: 100,
};
/** 太陽從主角的哪邊照過來；陰影範圍的高是寬的幾成 */
export const SUN = { offset: v3(-9, 18, 7), tall: 0.78 };

export function createDirector(host: Host, { reducedMotion, now: clock }: { reducedMotion: boolean; now: () => number }) {
  // ---------- 鏡頭與光：frame() 回傳哪個鏡頭，這裡是它的數字 ----------
  let size = { width: 1, height: 1 };
  /** 平行鏡頭的四邊：按鈕格才對得準 */
  const ortho = { left: -HALF_W, right: HALF_W, top: HALF_H, bottom: -HALF_H };
  /** 近拍時陰影範圍縮到主角附近，影子才不會糊成一塊一塊 */
  const sun = { center: v3(0, 0, 0), reach: 18 };
  const lightUp = (center: Vec, reach: number) => { sun.center.copy(center); sun.reach = reach; };
  /** 運鏡時從鏡頭旁邊補光，逆光的車頭才看得清楚 */
  const fill = { intensity: 0, position: v3(0, 1, 0), target: v3(0, 0, 0) };
  /** 設定頁裡頂列、設定卡與標題蓋住的四邊：巡禮照剩下那塊取景，按開始後隨著搖鏡慢慢還原 */
  let inset = NONE;
  let framed = NONE;
  const frameIn = (around: Insets, k = 1) => {
    framed = { top: around.top * k, right: around.right * k, bottom: around.bottom * k, left: around.left * k };
    const { width, height } = frameBox();
    return width / height;
  };
  /** 扣掉被蓋住的四邊後的取景框 */
  const frameBox = () => ({
    width: Math.max(1, size.width - framed.left - framed.right), height: Math.max(1, size.height - framed.top - framed.bottom),
    x: -framed.left, y: -framed.top,
  });
  let tour: ReturnType<typeof createTour> | null = null;
  let toured = 0;

  // ---------- 狀態同步 ----------
  const train = [body(), body(), body()];
  const puffs = reducedMotion ? [] : [body(), body(), body()];
  let obstacles = new Map<number, Plant>();
  /** 高山與村子：拆不掉，但擋到運鏡一樣要讓開 */
  let lands: Plant[] = [];
  const spotsOf = (g: Plant) => g.spots ?? [g.position];
  let rails = 0;
  // 目標的指示：箭頭、中途站前的淡黃鐵軌、終點柵欄、補給車旁的黃格。沒有的關卡是 null
  type Guide = Body & { fade: NonNullable<Body["fade"]> };
  let signs: { goal: Body; shut: Body; midway: Body | null; guide: Guide | null; floor: Body | null; arm: Body | null; marks: Body | null } | null = null;
  let cargo: Plant | null = null;
  /** 中途站過了沒（沒有中途站也算過）；柵欄升到幾成 */
  let open = true;
  let raised = 1;
  let path: Cell[] = [];
  let goal = "";
  let shown = 0;
  let from = 0;
  let to = 0;
  let movedAt = 0;
  let stepMs = 1;
  let debris: Chip[] = [];
  const tools = new Map<number, Tool>();
  let paused = false;
  let theme = THEMES.summer;
  let current: Scene = "play";
  let sceneAt = 0;
  let last: Pose | null = null;
  /** 上一個場景結束時的鏡頭，從那裡接著搖過來 */
  let before: Pose | null = null;
  let beforeInset = NONE;
  let cut = "";
  let goalCell: Cell = { x: 0, y: 0 };
  let run = { from: 0, ms: 1 };
  /** 軌道盡頭正前方擋著的東西；沒有就是衝出軌道 */
  let wall: { solid: boolean; tree: Plant | null; rock: Plant | null; land?: Plant } = { solid: false, tree: null, rock: null };
  /** 鏡頭在軌道的哪一側，火車也往這側翻：先挑空的，都一樣就挑向陽面 */
  let lit = 1;
  let boomed = false;

  const reset = (game: Game) => {
    host.clear();
    tools.forEach(host.untool);
    tools.clear();
    theme = THEMES[game.theme];
    host.theme(theme);
    rails = 0;
    obstacles = new Map();
    const rocks = new Map(game.obstacles.filter((o) => o.kind === "rock").map((o) => [key(o.cell), o]));
    for (const o of game.obstacles) {
      const pull = new Vec();
      let besideLayered = false;
      if (o.kind === "rock")
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const beside = rocks.get(key({ x: o.cell.x + dx, y: o.cell.y + dy }));
          if (!beside) continue;
          const joined = (o.id * beside.id + o.id + beside.id) % 5 < 3; // 兩邊算出來一樣；約六成靠在一起，其餘留縫
          pull.addScaledVector(v3(dx, 0, dy), joined ? 0.15 : -0.07);
          besideLayered ||= !!obstacles.get(beside.id)?.layered;
        }
      const { position, parts, layered } = plantModel(o, pull, besideLayered, theme);
      const plant: Plant = { ...body(position), id: o.id, layered, shown: 1, debris: o.kind === "tree" ? "#e0b07c" : theme.dye["#d3cde9"] ?? "#cfc8e6" };
      obstacles.set(o.id, plant);
      host.plant(plant, parts);
    }
    for (const { position, parts } of [stationModel(startStation, "#3f6fc4", "#f2c14e"), stationModel(goalStation(game.goal), "#e2583a", "#e2583a")])
      host.fixed(parts, position);
    lands = [];
    game.walls.forEach((w, i) => {
      const parts = wallModel(w, theme);
      if (w.kind === "water") return host.fixed(parts, new Vec());
      // 從自己的中心縮放，收起來才不會往場地中央飛
      const spots = w.cells.map(at), center = spots.reduce((sum, p) => sum.addScaledVector(p, 1 / spots.length), new Vec());
      for (const p of parts) p.p = [p.p[0] - center.x, p.p[1], p.p[2] - center.z];
      const land: Plant = { ...body(center), id: -1 - i, layered: false, shown: 1, debris: "", spots };
      lands.push(land);
      host.plant(land, parts);
    });
    // 補給車：鏡頭要拍後面時跟山一樣讓開
    const load = (parts: Part[]) => {
      const plant: Plant = { ...body(at(game.supply!)), quaternion: quatAxisAngle(UP, 0.25), id: -1 - game.walls.length, layered: false, shown: 1, debris: "#e0b07c", spots: [at(game.supply!)] };
      lands.push(plant);
      host.plant(plant, parts);
      return plant;
    };
    if (game.supply) load(cartModel());
    cargo = game.supply && !game.supplied ? load(cargoModel()) : null;
    const prop = <B extends Body>(b: B, parts: Part[], cast = false) => { host.prop(b, parts, cast); return b; };
    /** 箭頭正對遊戲中的鏡頭 */
    const arrow = (cell: Cell, color: string) =>
      prop({ ...body(at(cell).add(v3(0.5, ARROW_Y, -1.1))), quaternion: quatMul(quatAxisAngle(UP, AZIMUTH), quatAxisAngle([1, 0, 0], -ELEVATION)), visible: false }, arrowModel(color));
    const { midway, supply } = game;
    open = passed(game);
    raised = open ? 1 : 0;
    signs = {
      goal: arrow(game.goal, "#e2583a"), shut: arrow(game.goal, "#a9a49b"),
      midway: midway && arrow(midway, "#f8b003"),
      guide: midway && prop({ ...body(), fade: { to: theme.ground.light, k: 0 } }, guideModel(goalTrack(midway))),
      floor: midway && prop(body(), guideFloor(goalTrack(midway))),
      arm: midway && prop(body(at(game.goal).add(v3(-0.65, 0.68, 0.55))), gateArm(), true),
      marks: supply && prop(body(), [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([dx, dy]) => markModel({ x: supply.x + dx, y: supply.y + dy }))),
    };
    if (midway) {
      const { position, parts } = stationModel(goalStation(midway), "#f2b52e", "#f2b52e");
      host.fixed(parts, position);
      host.fixed([gatePost()], at(game.goal).add(v3(-0.65, 0, 0.55)));
    }
    // 終點站前的軌道一開始就在
    for (const i of [0, 1]) host.fixed(railModel([game.goal, { x: game.goal.x + 1, y: game.goal.y }], i), new Vec());
    path = [];
    shown = from = to = game.head;
  };

  const burst = (center: Vec, color: string, count = 10) => {
    for (let i = 0; i < count; i++) {
      const size = 0.07 + Math.random() * 0.09, spread = () => Math.random() * 0.5 - 0.25;
      const chip: Chip = {
        size, color, turn: 0, age: 0,
        position: v3(center.x + spread(), 0.4 + spread(), center.z + spread()),
        velocity: v3(Math.random() * 4 - 2, 2 + Math.random() * 2.5, Math.random() * 4 - 2),
      };
      debris.push(chip);
      host.chip(chip);
    }
  };

  const sync = (game: Game, next: { stepMs: number; fresh: boolean; scene: Scene; work?: Work[]; paused?: boolean }) => {
    const id = `${key(game.goal)}`;
    if (next.fresh || id !== goal) {
      goal = id;
      reset(game);
    }
    const alive = new Set(game.obstacles.map((o) => o.id));
    obstacles.forEach((plant, obstacle) => {
      if (alive.has(obstacle)) return;
      if (!reducedMotion) burst(plant.position, plant.debris);
      host.unplant(plant);
      obstacles.delete(obstacle);
    });
    const working = new Map((next.work ?? []).map((w) => [w.id, w]));
    tools.forEach((tool, id) => {
      const w = working.get(id);
      if (w && w.color === tool.color && obstacles.has(id)) return;
      tool.plant.quaternion = LEVEL;
      host.untool(tool);
      tools.delete(id);
    });
    working.forEach(({ color }, id) => {
      const plant = obstacles.get(id);
      if (!plant || tools.has(id)) return;
      const tree = game.obstacles.find((o) => o.id === id)!.kind === "tree";
      const tool: Tool = { ...body(plant.position.clone().add(GRIP[tree ? "tree" : "rock"])), scale: TOOL_SCALE, plant, tree, color, t: 0 };
      tools.set(id, tool);
      host.tool(tool, toolModel(tree ? "tree" : "rock", color ?? theme.tool));
    });
    paused = !!next.paused;
    if (game.path !== path) {
      // 拆掉又鋪可能一次送來，從第一格不一樣的開始；它的前一格可能從直線變成轉彎，一起重畫
      let kept = 0;
      while (kept < path.length && kept < game.path.length && key(path[kept]) === key(game.path[kept])) kept++;
      if (!reducedMotion) for (const c of path.slice(kept)) burst(at(c), "#a8744c", 8);
      const start = kept === path.length && kept === game.path.length ? kept : Math.max(0, kept - 1);
      if (rails > start) host.trimRails((rails = start));
      path = game.path;
      for (let i = start; i < path.length; i++) { host.rail(isWater(game, path[i]) ? [...bridgeModel(path[i]), ...railModel(path, i)] : railModel(path, i)); rails++; }
    }
    open = passed(game);
    if (cargo && game.supplied) {
      if (!reducedMotion) { burst(cargo.position, "#b57c4e", 8); burst(cargo.position, "#c9bfe4", 8); }
      host.unplant(cargo);
      lands = lands.filter((g) => g !== cargo);
      cargo = null;
    }
    if (game.head !== to) {
      from = shown;
      to = game.head;
      movedAt = clock();
      stepMs = next.stepMs;
    }
    if (next.fresh || next.scene !== current) {
      before = next.fresh ? (next.scene === "play" ? docked() : null) : (last ?? playPose());
      beforeInset = next.fresh ? NONE : framed;
      tour = null;
      toured = 0;
      current = next.scene;
      sceneAt = clock();
      cut = "";
      boomed = false;
      goalCell = game.goal;
      run = { from: shown, ms: arriveMs(path.length - 1 - game.head) };
      if (current === "crash") {
        const a = path[path.length - 2], b = path[path.length - 1];
        const ahead = { x: 2 * b.x - a.x, y: 2 * b.y - a.y };
        const hit = obstacleAt(game, ahead);
        const blocker = (hit && obstacles.get(hit.id)) ?? null;
        const house = [...startStation, ...goalStation(game.goal), ...(game.midway ? goalStation(game.midway) : [])].some((c) => key(c) === key(ahead));
        const spot = at(ahead), land = lands.find((g) => g.spots!.some((p) => p.x === spot.x && p.z === spot.z));
        wall = { land, solid: !!hit || house || !!land, tree: hit?.kind === "tree" ? blocker : null, rock: hit?.kind === "rock" ? blocker : null };
        const dx = b.x - a.x, dy = b.y - a.y;
        const crowd = (side: number) =>
          [0, 1, 2].filter((i) => obstacleAt(game, { x: b.x + dx * i - dy * side, y: b.y + dy * i + dx * side })).length;
        const sunny = dy * 9 + dx * 7 > 0 ? 1 : -1;
        lit = crowd(sunny) <= crowd(-sunny) ? sunny : -sunny;
      }
    }
  };

  const place = (o: Body, t: number) => {
    const clamped = Math.max(-0.4, Math.min(path.length - 0.6, t));
    const i = Math.max(0, Math.min(path.length - 1, Math.round(clamped)));
    const { position, heading } = along(path, i, clamped - i + 0.5);
    o.position.copy(position);
    o.quaternion = quatAxisAngle(UP, -Math.atan2(heading.z, heading.x));
  };

  // ---------- 運鏡 ----------
  /** 跟平行鏡頭畫面幾乎一樣的超長鏡頭，運鏡的起點與終點 */
  const playPose = (): Pose => {
    const right = v3(Math.cos(AZIMUTH), 0, -Math.sin(AZIMUTH));
    const up = v3(-Math.sin(ELEVATION) * Math.sin(AZIMUTH), Math.cos(ELEVATION), -Math.sin(ELEVATION) * Math.cos(AZIMUTH));
    return {
      look: v3(0, 0, CENTER_Z)
        .addScaledVector(right, (ortho.left + ortho.right) / 2)
        .addScaledVector(up, (ortho.top + ortho.bottom) / 2),
      azimuth: AZIMUTH,
      elevation: ELEVATION,
      height: ortho.top - ortho.bottom,
      fov: 2,
    };
  };
  /** 軌道上第 t 格；超過盡頭就沿最後的方向延伸 */
  const onTrack = (t: number) => {
    const i = Math.max(0, Math.min(path.length - 1, Math.round(t)));
    const { position, heading } = along(path, i, clamp01(t - i + 0.5));
    const over = t - (path.length - 0.5);
    return { position: over > 0 ? position.addScaledVector(heading, over) : position, heading };
  };
  /** width：鏡頭到主角之間要淨空多寬 */
  type Shot = { name: string; eye: Vec; look: Vec; fov: number; width?: number };

  /** 進站：鏡頭在車頭前方的軌道上倒退著拍，最後切到月台盡頭等它開過來停下 */
  const arriveShot = (seconds: number): Shot => {
    const end = path.length - 1;
    const engine = train[0].position;
    // 從右邊接上的是反方向進站：鏡頭換到另一頭，照樣拍到車頭
    const way = path[end].x < path[end - 1].x ? -1 : 1;
    if (end - shown < 4.2 && seconds > 2.6) {
      const stop = onTrack(end).position;
      const k = easeOut((seconds - run.ms / 1000) / 2 + 1);
      return {
        name: "platform",
        eye: stop.clone().add(v3(way * mix(4.6, 3.5, k), mix(0.7, 1, k), mix(1.5, 1.9, k))),
        look: engine.clone().lerp(stop, 0.55).add(v3(-0.2 * way, 0.75, -0.35)),
        fov: 38,
      };
    }
    // 取前方一小段的平均，過彎時鏡頭才不會急轉
    const ahead = v3(0, 0, 0), heading = v3(0, 0, 0);
    for (let i = 0; i < 9; i++) {
      const p = onTrack(shown + 2.4 + i * 0.35);
      ahead.addScaledVector(p.position, 1 / 9);
      heading.add(p.heading);
    }
    heading.normalize();
    // 反方向進站時車站的房子在火車右手邊，快到站前鏡頭移到左手邊才不會被擋住
    const beside = way < 0 ? 1 - 2 * smooth(clamp01((shown - end + 8) / 3)) : 1;
    ahead.add(v3(-heading.z, 0, heading.x).multiplyScalar(0.9 * beside));
    const away = ahead.clone().sub(engine).setY(0);
    if (away.length() < 2.8) ahead.copy(engine).addScaledVector(away.lengthSq() > 0.01 ? away.normalize() : heading, 2.8);
    return { name: "chase", eye: ahead.setY(1), look: engine.clone().add(v3(0, 0.7, 0)), fov: 42 };
  };

  /** 換一關的第一個鏡頭：跟上一關進站停妥時同一個角度看火車，接起來只有四周的場景換掉 */
  const docked = (): Pose => {
    train.forEach((o, i) => place(o, shown - i * 1.02));
    const engine = train[0].position;
    const shot = { name: "docked", eye: engine.clone().add(v3(3.5, 1, 1.9)), look: engine.clone().add(v3(-0.2, 0.75, -0.35)), fov: 38 };
    clearView(shot, 0, true);
    framed = NONE;
    return pose(shot.eye, shot.look, shot.fov, size.width / size.height);
  };

  /** 工具一直敲：慢慢舉起、快快落下，敲到時樹晃一下、噴一點碎屑 */
  const chop = (dt: number) =>
    tools.forEach((tool) => {
      const was = tool.t % SWING;
      tool.t += dt;
      const p = (reducedMotion ? HIT : tool.t % SWING) / (reducedMotion ? 1 : SWING);
      const k = p < 0.55 ? 1 - smooth(p / 0.55) : p < HIT ? ((p - 0.55) / (HIT - 0.55)) ** 2 : 1;
      // 柄往樹石裡面斜一點，刃才落在它身上
      tool.quaternion = quatMul(quatAxisAngle(UP, -0.5), quatAxisAngle([0, 0, 1], mix(RAISED, STRUCK[tool.tree ? "tree" : "rock"], k)));
      if (reducedMotion) return;
      const at = p * SWING, struck = HIT * SWING;
      if (tool.tree) {
        const since = (at - struck + SWING) % SWING;
        const shake = tool.t > struck ? Math.sin(since * 38) * Math.exp(-since * 9) * 0.09 : 0;
        tool.plant.quaternion = quatAxisAngle([0, 0, 1], shake);
      }
      if (dt > 0 && was < struck && at >= struck) burst(tool.plant.position, tool.plant.debris, 3);
    });

  /** 軌道盡頭的位置與方向 */
  const brink = () => {
    const { position, heading } = onTrack(path.length - 1);
    return { position, heading, side: v3(-heading.z, 0, heading.x) };
  };
  /** 出事：貼地低角度看它衝過來 → 慢動作翻覆或撞上 → 升高看整個現場 */
  const crashShot = (seconds: number): Shot => {
    const { position, heading, side } = brink();
    const wreck = position.clone().addScaledVector(heading, wall.solid ? 0 : 0.9);
    if (seconds < 3.5) {
      const k = easeOut(seconds / 3.5);
      const [front, beside] = wall.solid ? [1.5, 3.4] : [4.1, 2.1];
      return {
        name: "ground",
        eye: position.clone().addScaledVector(heading, front).addScaledVector(side, lit * mix(beside + 0.7, beside, k)).setY(mix(0.4, 0.7, k)),
        look: train[0].position.clone().lerp(wreck, 0.6).setY(0.6),
        fov: 40,
        width: 1.8,
      };
    }
    const k = smooth((seconds - 3.5) / 3.2);
    return {
      name: "aftermath",
      eye: wreck.clone().addScaledVector(heading, -mix(1.2, 2.2, k)).addScaledVector(side, lit * mix(3.2, 4.6, k)).setY(mix(2.4, 5.2, k)),
      look: train[0].position.clone().lerp(position, 0.4).setY(0.3),
      fov: 46,
      width: 1.8,
    };
  };
  /** 把一節車放到 t 格、偏 off，再繞著地上的 pivot 側翻（roll）或翹起（pitch） */
  const wreck = (o: Body, t: number, off: number, yaw: number, roll: number, pitch: number, pivot: Vec) => {
    const { position, heading } = onTrack(t);
    const level = quatAxisAngle(UP, -Math.atan2(heading.z, heading.x) + yaw);
    const tip = quatMul(quatMul(level, quatAxisAngle([1, 0, 0], roll)), quatAxisAngle([0, 0, 1], pitch)); // YXZ
    o.quaternion = tip;
    o.position
      .copy(position)
      .add(v3(-heading.z, 0, heading.x).multiplyScalar(off))
      .add(pivot.clone().applyQuaternion(level))
      .sub(pivot.clone().applyQuaternion(tip));
  };
  const crash = (seconds: number) => {
    const end = path.length - 1;
    const impact = IMPACT_MS / 1000;
    const back = Math.min(2.6, end - 1.7);
    if (seconds < impact) {
      // 倒回前幾格再衝一次，看得到它怎麼出事
      shown = end + 0.1 - back * (1 - seconds / impact);
      train.forEach((o, i) => place(o, shown - i * 1.02));
      return;
    }
    const { position, heading } = brink();
    const q = clamp01((seconds - impact) / 1.7), slide = easeOut(q);
    if (wall.solid) {
      const jolt = Math.sin(Math.min(1, q * 2.2) * Math.PI) * 0.22;
      const climb = (wall.tree ? 0.16 : 0.34) * easeOut(q * 2) + jolt;
      wreck(train[0], end + 0.1 + 0.12 * slide, 0, lit * 0.22 * slide, 0, climb, v3(-0.4, 0, 0));
      wreck(train[1], end - 0.92 + 0.14 * slide, lit * 0.3 * slide, -lit * 0.75 * slide, lit * jolt * 0.8, 0, v3(0, 0, lit * 0.34));
      wreck(train[2], end - 1.94 + 0.2 * slide, -lit * 0.12 * slide, lit * 0.4 * slide, 0, 0, v3(0, 0, 0));
      if (wall.tree) wall.tree.quaternion = quatAxisAngle([heading.z, 0, -heading.x], 1.2 * clamp01(q * 1.5) ** 2);
    } else {
      const fall = clamp01((q - 0.12) / 0.5) ** 2;
      const bounce = Math.sin(clamp01((q - 0.62) / 0.3) * Math.PI) * 0.12;
      wreck(train[0], end + 0.1 + 1.35 * slide, lit * 0.4 * slide, -lit * 0.6 * slide, lit * (1.5 * fall - bounce), 0, v3(0, 0, lit * 0.26)); // 翻倒後稍微陷進草地
      wreck(train[1], end - 0.92 + 1.15 * slide, -lit * 0.1 * slide, lit * 0.45 * slide, lit * Math.sin(q * Math.PI) * 0.35, 0, v3(0, 0, lit * 0.34));
      wreck(train[2], end - 1.94 + 1.05 * slide, 0, -lit * 0.14 * slide, 0, 0, v3(0, 0, 0));
      // 滑過去的路上有樹石就撞碎，不會穿過去
      obstacles.forEach((g) => {
        if (!g.visible || Math.hypot(g.position.x - train[0].position.x, g.position.z - train[0].position.z) > 0.8) return;
        burst(g.position, g.debris);
        g.scale = 0;
        g.visible = false;
      });
    }
    if (!boomed) {
      boomed = true;
      const point = position.clone().addScaledVector(heading, 0.55);
      burst(point, "#a8825c", 16);
      burst(point, "#f3ead8", 12);
      if (wall.tree) burst(point, "#62b56c", 12);
      if (wall.rock) burst(point, "#cfc8e6", 12);
    }
  };

  /** 擋在鏡頭和主角中間的樹石先收起來；換鏡頭時直接切，跟拍時慢慢縮 */
  const clearView = (shot: Shot | null, dt: number, instant: boolean) => {
    [...obstacles.values(), ...lands].forEach((g) => {
      let show = 1;
      if (shot && g !== wall.tree && g !== wall.rock && g !== wall.land) for (const spot of spotsOf(g)) {
        const dx = shot.look.x - shot.eye.x, dz = shot.look.z - shot.eye.z;
        const u = clamp01(((spot.x - shot.eye.x) * dx + (spot.z - shot.eye.z) * dz) / (dx * dx + dz * dz));
        const gap = Math.hypot(shot.eye.x + dx * u - spot.x, shot.eye.z + dz * u - spot.z);
        if (gap < Math.max(1.1, 0.75 * (shot.width ?? 1)) * mix(1, 0.7, u) && mix(shot.eye.y, shot.look.y, u) < 2.4) show = 0;
      }
      if (shot && !instant) show = Math.min(show, g.shown); // 同一顆鏡頭裡收掉的不會又冒出來
      g.shown = show;
      const k = instant ? show : mix(g.scale, show, Math.min(1, dt * 9));
      g.scale = Math.abs(k - show) < 0.01 ? show : k;
      g.visible = g.scale > 0.01;
    });
  };
  /** 這一幀用哪個鏡頭：運鏡的姿勢，或 null（遊戲中的平行鏡頭） */
  const shoot = (now: number, dt: number): Pose | null => {
    const seconds = (now - sceneAt) / 1000;
    const craning = before && seconds < 2.6;
    if (current === "ready") {
      const aspect = frameIn(inset);
      if (!tour) {
        const route = (tour = createTour(train[0].position, at(goalCell), aspect));
        [...obstacles.values(), ...lands].forEach((g) => {
          g.visible = !spotsOf(g).some((p) => route.blocks(p));
          g.scale = g.visible ? 1 : 0;
        });
        lightUp(v3(0, 0, 0), 18);
      }
      toured = reducedMotion ? OVERVIEW : tour.advance(toured, dt);
      last = tour.at(toured);
      cut = "ready";
      fill.intensity = FILL;
      fill.position.copy(eyeOf(last)).setY(eyeOf(last).y + 2);
      fill.target.copy(last.look);
      return last;
    }
    if (reducedMotion || (current === "play" && !craning)) {
      if (cut !== "play") {
        cut = "play";
        wall = { solid: false, tree: null, rock: null };
        lightUp(v3(0, 0, 0), 18);
        clearView(null, 0, true);
      }
      fill.intensity = 0;
      last = null;
      framed = NONE;
      return null;
    }
    if (current === "play") {
      const k = smooth(seconds / 2.6);
      if (k > 0.35) clearView(null, dt, false); // 鏡頭升高了才讓收掉的樹石長回來，不會擋在眼前
      fill.intensity = FILL * (1 - k);
      last = blend(before!, playPose(), k);
      frameIn(beforeInset, 1 - k);
      return last;
    }
    const aspect = frameIn(NONE);
    const shot = current === "arrive" ? arriveShot(seconds) : crashShot(seconds);
    const swoop = current === "arrive" && before && seconds < 2.4;
    clearView(shot, dt, cut !== shot.name && !swoop);
    cut = shot.name;
    lightUp(shot.look.clone().setY(0), 9);
    last = pose(shot.eye, shot.look, shot.fov, aspect);
    if (swoop) last = blend(before!, last, smooth(seconds / 2.4));
    // 手持感的微晃；撞擊那一刻大力震一下
    const hit = current === "crash" ? seconds - IMPACT_MS / 1000 : -1;
    const shake = hit > 0 ? Math.exp(-hit * 4) * 0.16 : 0;
    last.look.add(v3(0, Math.sin(now / 900) * 0.012 + Math.sin(now / 23) * shake, Math.sin(now / 1300) * 0.015 + Math.sin(now / 31) * shake));
    fill.intensity = FILL * (swoop ? smooth(seconds / 2.4) : 1);
    fill.position.copy(shot.eye).setY(shot.eye.y + 2);
    fill.target.copy(shot.look);
    return last;
  };
  /** 起步加速、中段等速、後段慢慢煞停 */
  const cruise = (u: number) => {
    const a = 0.2, b = 0.5, peak = 1 / (1 - a / 2 - b / 2);
    if (u < a) return (peak * u * u) / (2 * a);
    if (u < 1 - b) return peak * (u - a / 2);
    return 1 - (peak * (1 - Math.min(1, u)) ** 2) / (2 * b);
  };
  /** 箭頭上下飄、淡黃鐵軌一明一暗、柵欄升降。只有遊戲中指路，運鏡時收起來 */
  const guideFrame = (now: number, dt: number) => {
    if (!signs) return;
    const seconds = (now - sceneAt) / 1000, wave = reducedMotion ? 0 : 0.5 - Math.cos((now / PULSE_MS) * Math.PI * 2) / 2;
    // 鏡頭升到定位才冒出來
    const shown = current !== "play" ? 0 : reducedMotion ? 1 : clamp01((seconds - 2.2) / 0.3);
    const arrow = (b: Body | null, on: boolean, bob: number) => {
      if (!b) return;
      b.visible = on && shown > 0;
      b.scale = shown;
      b.position.y = ARROW_Y + bob * 0.36;
    };
    arrow(signs.goal, open, wave);
    arrow(signs.shut, !open, 0);
    arrow(signs.midway, !open, wave);
    if (signs.guide) {
      signs.guide.visible = signs.floor!.visible = !open;
      signs.guide.fade.k = wave * 0.85;
    }
    raised = reducedMotion ? +open : clamp01(raised + (open ? dt : -dt) / 0.5);
    if (signs.arm) signs.arm.quaternion = quatAxisAngle([1, 0, 0], smooth(raised) * 1.35);
    if (signs.marks) signs.marks.visible = !!cargo;
  };
  let lastFrame = clock();
  /** 走一格；回傳運鏡的姿勢，null 是遊戲中的平行鏡頭 */
  const frame = (now: number) => {
    const seconds = (now - sceneAt) / 1000;
    let dt = Math.min(0.05, (now - lastFrame) / 1000);
    if (paused) movedAt += now - lastFrame; // 暫停時火車停在半路，繼續時從那裡接著開
    lastFrame = now;
    chop(paused ? 0 : dt);
    guideFrame(now, dt);
    if (path.length > 1) {
      if (current === "crash") crash(reducedMotion ? 99 : seconds);
      else {
        if (reducedMotion) shown = to;
        else if (current === "arrive") shown = mix(run.from, path.length - 1, cruise((now - sceneAt) / run.ms));
        else shown = from + (to - from) * Math.min(1, (now - movedAt) / stepMs);
        train.forEach((o, i) => place(o, shown - i * 1.02));
      }
      const wrecked = current === "crash" && seconds >= IMPACT_MS / 1000;
      puffs.forEach((puff, i) => {
        puff.visible = !wrecked; // 出軌或撞上就熄火，不再冒蒸汽
        const age = (now / 900 + i / 3) % 1;
        const { heading } = onTrack(shown);
        puff.position.copy(train[0].position).addScaledVector(heading, 0.29 - age * 0.9).setY(train[0].position.y + 1.25 + age * 1.1);
        puff.scale = (0.4 + age) * (1 - age ** 4);
      });
    }
    const view = shoot(now, dt);
    if (current === "crash" && seconds > IMPACT_MS / 1000 && seconds < 2.9) dt *= 0.35; // 慢動作
    debris = debris.filter((d) => {
      d.velocity.y -= 12 * dt;
      d.position.addScaledVector(d.velocity, dt);
      d.turn += dt * 6;
      d.age += dt;
      if (d.age < 0.7) return true;
      host.unchip(d);
      return false;
    });
    return view;
  };
  return {
    sync, frame, train, puffs, ortho, sun, fill,
    get window() { return frameBox(); },
    get obstacles() { return obstacles.values(); },
    get tools() { return tools.values(); },
    get debris() { return debris; },
    resize: ({ width, height, play, insets }: Layout) => {
      const unit = (2 * HALF_W) / play.width;
      ortho.left = -HALF_W - play.left * unit;
      ortho.right = ortho.left + width * unit;
      ortho.top = HALF_H + play.top * unit;
      ortho.bottom = ortho.top - height * unit;
      size = { width, height };
      inset = insets;
      tour = null;
    },
  };
}
export type Director = ReturnType<typeof createDirector>;
