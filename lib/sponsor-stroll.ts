/** 自己那塊草地上的位置：x 0 最左、1 最右；y 0 最遠、1 最近 */
export type Spot = { x: number; y: number };
/** 散步的一小段。from 與 to 一樣就是站著。face 1 朝右、-1 朝左；back 是往遠處走、看到背影。time 是秒 */
export type Step = { from: Spot; to: Spot; face: 1 | -1; back?: boolean; time: number; sip?: boolean };

/** 舉杯到放下要這麼久 */
export const SIP_TIME = 2.6;
/** 鏡頭斜斜往下看，往遠處走 1 單位，在畫面上只有這麼高 */
const SQUASH = 0.617;

/**
 * 替一個人排一趟散步，前後左右都走，走完剛好回到原點、可以一直重播。每個人的路線、快慢、停多久都不一樣，
 * 總長也不同，所以不會越走越整齊。first 是一開始往左還是往右，由外面輪流給，才不會大家同一個方向。
 * wide、deep：這塊草地在畫面上多寬、多高（單位是地面 1 單位，人約 4.6 高）；sip：手上只有一杯，停下來時會喝
 */
export function stroll({ wide, deep, sip = false, first, rand = Math.random }: { wide: number; deep: number; sip?: boolean; first: 1 | -1; rand?: () => number }): Step[] {
  const between = (a: number, b: number) => a + rand() * (b - a);
  const speed = between(1.1, 2.1), steps: Step[] = [];
  const start: Spot = { x: first > 0 ? between(0, 0.45) : between(0.55, 1), y: rand() };
  let at = start, face = first;
  const walk = (to: Spot) => {
    const right = (to.x - at.x) * wide, near = ((to.y - at.y) * deep) / SQUASH;
    // 幾乎直直往前或往後走時，維持原本朝左或朝右
    if (Math.abs(right) > 0.25 * Math.abs(near)) face = right > 0 ? 1 : -1;
    steps.push({ from: at, to, face, time: Math.hypot(right, near) / speed, ...(near < -0.45 * Math.abs(right) && { back: true }) });
    at = to;
  };
  const stand = (time: number, extra?: Partial<Step>) => steps.push({ from: at, to: at, face, time, ...extra });
  /** 沿一個方向走出去至少 0.35；前面沒路就換邊 */
  const along = (from: number, dir: number) => {
    const way = (dir > 0 ? 1 - from : from) < 0.35 ? -dir : dir;
    return from + way * between(0.35, way > 0 ? 1 - from : from);
  };

  const legs = 6 + Math.floor(rand() * 4);
  for (let i = 0; i < legs; i++) {
    const kind = i === 0 ? 0 : rand(), side = i === 0 ? first : rand() < 0.62 ? -face : face, depth = rand() < 0.5 ? -1 : 1;
    // 四成左右走、三成斜走、三成前後走
    if (kind < 0.4) walk({ x: along(at.x, side), y: Math.min(1, Math.max(0, at.y + between(-0.2, 0.2))) });
    else if (kind < 0.7) walk({ x: along(at.x, side), y: along(at.y, depth) });
    else walk({ x: Math.min(1, Math.max(0, at.x + between(-0.12, 0.12))), y: along(at.y, depth) });
    // 只有一杯的至少喝一口：第一次停下來一定喝
    if (sip && (i === 0 || rand() < 0.4)) {
      stand(between(0.3, 0.8));
      stand(SIP_TIME, { sip: true });
      stand(between(0.3, 1.2));
    } else if (rand() < 0.35) stand(between(0.2, 0.7));
    else {
      stand(between(1, 3.4));
      // 轉頭看看另一邊
      if (rand() < 0.4) {
        face = face > 0 ? -1 : 1;
        stand(between(0.8, 2));
      }
    }
  }
  if (at.x !== start.x || at.y !== start.y) walk(start);
  stand(between(0.4, 1.6));
  return steps;
}
