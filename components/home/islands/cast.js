// 誰站在哪裡、在做什麼。人與羊的造型與動作在 folk.js，這裡只有位置。
// 座標是格；站得離軌道至少大半格，火車才不會擦到人。
import * as THREE from "three";
import { CELL } from "./valley";
import { folk } from "./folk";
import { blob } from "./look";

const FRONT = -Math.PI / 2;
const TAN = "#e2aa84", BROWN = "#a66f4c", DEEP = "#6a5138";

/** @param theme themes.js 的一套 @param {number} drop 每一層低多少 @param {THREE.Vector3} heroAt 開場那一角的中心 */
export function cast(K, theme, land, drop, heroAt) {
  const { red: CORAL, orange: ORANGE, yellow: GOLD, blue: TEAL, green: GREEN, forest: FOREST, cream: CREAM, night: NIGHT } = theme.people;
  const F = folk(K, land);
  const on = (tier) => (x, z, y = 0) => (tier < 0 ? [heroAt.x + x * CELL, heroAt.y + y, heroAt.z + z * CELL] : [x * CELL, y - tier * drop, z * CELL]);
  const to = (at) => new THREE.Vector3(...at);

  // 開場：牧羊人在溪邊看火車，有個孩子想推動那顆大骰子
  const H = on(-1);
  F.person(H(-.55, 3.75), FRONT - .5, { coat: TEAL, scarf: CORAL, skin: DEEP, cap: GOLD });
  F.sheep(H(.35, 3.3), FRONT + .7); F.sheep(H(-.75, 4.55), FRONT - .9, { size: .86 });
  F.sheep(H(-.2, .75), FRONT - .8); F.sheep(H(-4.1, -.9), FRONT + .4, { size: .9 });
  F.person(H(1, 4.35), -.5, { coat: ORANGE, scarf: FOREST, skin: TAN, cap: NIGHT, pose: "up", size: .92 });
  F.duck(H(-2.45, -.35, -1.2), FRONT + .4); F.duck(H(-2.7, .25, -1.2), FRONT - .2, .72);

  // 城堡戰：兩隊各有砲手與啦啦隊，羊群在中間照樣吃草
  const A = on(0);
  F.person(A(-2.55, 4.45), FRONT + .7, { coat: CORAL, scarf: GOLD, skin: TAN, cap: NIGHT }); F.person(A(-4, 4.75), FRONT, { coat: CORAL, scarf: CREAM, skin: DEEP, cap: GOLD, pose: "up", size: .88 });
  F.person(A(4.75, 4.45), FRONT - .6, { coat: TEAL, scarf: CREAM, skin: BROWN, cap: FOREST }); F.person(A(5.75, 4.5), FRONT - .2, { coat: TEAL, scarf: GOLD, skin: TAN, cap: CORAL, pose: "up", size: .88 });
  F.sheep(A(1.25, .5), FRONT - .5); F.sheep(A(1.3, 2.9), FRONT + .6, { size: .9 }); F.sheep(A(1.15, 4), FRONT - 1.1);
  F.sheep(A(4.9, 6, 1.7), FRONT - .6); F.sheep(A(-4.4, 6.35), 0, { to: to(A(-2, 6.35)) });
  F.duck(A(.05, 3.2, -1.2), FRONT); F.duck(A(-.15, 3.8, -1.2), FRONT + .3, .72);

  // 鋪軌大作戰：工頭指揮吊車、有人在木堆上休息、月台上等車
  const B = on(1);
  F.person(B(1.2, 13.75), FRONT + .7, { coat: GOLD, scarf: CORAL, skin: BROWN, cap: CORAL, pose: "up" }); F.person(B(3, 14.65), FRONT - .3, { coat: ORANGE, scarf: FOREST, skin: TAN, cap: GOLD });
  F.person(B(-1.15, 14.75, 2.75), FRONT - .5, { coat: CORAL, scarf: FOREST, skin: DEEP, cap: CREAM, size: .9 });
  F.person(B(7.15, 12.75, 1.15), FRONT, { coat: TEAL, scarf: CORAL, skin: TAN, cap: NIGHT }); F.person(B(7.85, 12.8, 1.15), FRONT - .2, { coat: GOLD, scarf: GREEN, skin: BROWN, cap: FOREST, size: .78 });
  F.sheep(B(-3.95, 13.4), FRONT - .4); F.sheep(B(1.15, 12), FRONT + .5, { size: .9 }); F.sheep(B(8.9, 9.6, 2.4), FRONT - .8); F.sheep(B(6, 9.75, 2.4), FRONT + .4, { size: .88 });
  F.sheep(B(2.1, 16.9, 1.7), 0, { to: to(B(4.6, 16.9, 1.7)) });
  F.duck(B(0, 12.4, -1.2), FRONT - .3); F.duck(B(.2, 13, -1.2), FRONT + .2, .72);

  // 大富翁：對岸的人帶著羊散步過來看棋
  const C = on(2);
  F.person(C(-1.1, 23.9), FRONT + .9, { coat: ORANGE, scarf: FOREST, skin: BROWN, cap: CREAM }); F.person(C(-1.75, 24.2), FRONT + .6, { coat: TEAL, scarf: CORAL, skin: BROWN, cap: GOLD, size: .74 });
  F.sheep(C(-3.4, 21.2), FRONT - .5); F.sheep(C(-2.5, 20.9), FRONT + .6, { size: .88 }); F.sheep(C(-5.1, 24), FRONT + .9, { to: to(C(-3.2, 24.4)) });
  F.sheep(C(-3.7, 19.8, 2.6), FRONT + .3, { size: .9 });

  // 抽籤：排隊等著轉扭蛋
  const D = on(3), FLOOR = 2.2;
  F.person(D(5.75, 35.35, FLOOR), FRONT - .5, { coat: CORAL, scarf: CREAM, skin: TAN, cap: FOREST, pose: "up" });
  F.person(D(3.5, 35.2, FLOOR), FRONT + .9, { coat: GOLD, scarf: CORAL, skin: DEEP, cap: NIGHT }); F.person(D(2.75, 35.5, FLOOR), FRONT + .8, { coat: TEAL, scarf: GOLD, skin: TAN, cap: CORAL, size: .8 });
  F.sheep(D(-2.5, 35.9), FRONT + .5); F.sheep(D(-1.7, 34.2), FRONT - .7, { size: .88 });
  F.duck(D(0, 34, -1.2), FRONT);

  ground(K, theme, land, { H, A, B, C, D });
  return F.build();
}

/** 草地上的沙地、深一階的草斑，還有樹下的落葉：都是貼地的一片，打破棋盤格 */
function ground(K, theme, land, { H, A, B, C, D }) {
  const root = new THREE.Group(); land.add(root);
  const flat = (seed) => blob(seed, 2, .07).scale(1, .02, 1), shapes = [flat(1), flat(4)];
  const patch = (color, [x, y, z], w, d, turn = 0) => {
    const o = K.mesh(shapes[Math.abs(Math.round(x + z)) % 2], K.m(color, { top: color, right: color }), root, x, y + .02, z);
    o.scale.set(w, 1, d); o.rotation.y = turn; o.castShadow = false;
  };
  const { sand: SAND, moss: MOSS } = theme.ground, [GREEN, CORAL, GOLD] = theme.trees; // 落葉跟頭上那棵樹同色
  for (const [at, w, d, turn, color] of [
    [H(-.1, 4), 4.6, 2.4, .1, MOSS], [H(-.4, .8), 4, 2, .1, MOSS], [H(1.5, 4.3), 4.2, 1.9, .1, SAND], [H(-4.1, -.6), 2.6, 1.8, 0, SAND],
    [A(-3.2, 4.2), 7, 2.5, .05, SAND], [A(5.3, 4.1), 6.2, 2, -.05, SAND], [A(1.2, 2.2), 1.7, 6, 0, MOSS], [A(7.9, 2), 3, 5, 0, MOSS], [A(-3.4, 6.35), 5, 1.2, .05, MOSS], [A(-5.7, .6), 2, 4.4, 0, MOSS],
    [B(3, 13.4), 7.6, 4.2, .05, SAND], [B(-1.2, 13.8), 2.6, 5, 0, SAND], [B(7.9, 13.5), 5.6, 1.6, 0, SAND], [B(-4, 12.6), 2.2, 5.4, 0, MOSS], [B(9.6, 12.6), 2.6, 5, 0, MOSS],
    [C(-2.9, 21.6), 7, 4, .2, MOSS], [C(-1.7, 24.2), 4.4, 2.2, .1, SAND], [C(-4.4, 24.4), 4, 2.6, 0, MOSS],
    [D(-2, 35.2), 4.6, 4, .1, MOSS],
  ]) patch(color, at, w, d, turn);
  // 落葉：一叢五到七片，大小不一
  let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spots = [[H(3.7, 1.9), GOLD], [H(-5, 4.6, 1.7), GREEN], [H(3.3, 4.4), GREEN],
    [A(8.4, .9), CORAL], [A(-3.4, -2.6, 3.2), GOLD], [A(7, 6.3, 1.7), CORAL], [A(3, 6.3), GREEN],
    [B(-1.6, 8.5, 2.8), CORAL], [B(9.4, 11.8), GOLD], [B(-5.1, 17, 1.7), CORAL], [B(5.6, 16.6, 1.7), GOLD], [B(.9, 14.9), GREEN],
    [C(-4.6, 23), GOLD], [C(-2, 20.2, 2.6), CORAL], [D(-2.4, 30.9, 2.4), CORAL], [D(-3, 34.9), GREEN]];
  for (const [[x, y, z], color] of spots) for (let i = 0; i < 6; i++) { const a = rnd() * 6.28, r = 1 + rnd() * 2, s = .22 + rnd() * .34; patch(color, [x + Math.cos(a) * r, y + .02, z + Math.sin(a) * r * .8], s, s * .85); }
  K.bake(root, []);
}
