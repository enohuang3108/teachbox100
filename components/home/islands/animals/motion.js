import { legLength } from "./proportions";

// 只讀關節與時間，首頁的輕量節點也能直接用同一套動作。
export function moveAnimal(a, u, step, look, cheer) {
  const { neck, dip, swims } = a.rest;
  const hop = a.kind === "rabbit" || a.kind === "frog" || a.kind === "squirrel";
  const pace = Math.sin(u * (hop ? 5 : 7)), stride = pace * step;
  const graze = Math.max(0, Math.min(1, .5 + Math.sin(u * .55) * 1.4)) * (1 - a.near) * (1 - step);
  a.neck.rotation.set(0, look * .5, -graze * dip[0] + a.near * .14 + Math.sin(u * 5) * .04 * graze);
  a.neck.position.y = neck[1] - graze * dip[1] + a.near * .14;
  const jump = Math.abs(Math.sin(u * 6)) * .35 * cheer;
  if (swims) {
    a.body.position.y = Math.sin(u * 1.8) * .04 + jump;
    a.body.rotation.x = Math.sin(u * 1.3) * .06;
    return;
  }
  a.body.position.y = Math.abs(stride) * (hop ? .4 : .05) + jump;
  for (let i = 0; i < a.legs.length; i++) {
    const leg = a.legs[i], side = hop ? (i < 2 ? 1 : -1) : (i === 0 || i === 3 ? 1 : -1);
    leg.rotation.z = side * stride * .4;
    leg.scale.y = legLength(a.rest) * (1 - .12 * Math.max(0, side * stride));
  }
}
