// 下游四層的佈景：小丘、樹石、營帳、鋪軌的工地。跟開場那一角（valley.js）同一套語彙與大小。
// 開場的畫面出來之後才在背景蓋（scene.js 的 furnish），不佔首頁載入的時間。
// 座標是格，高度是 land 的單位。高的放軌道後面、矮的放前面，才不會擋住火車。
import * as THREE from "three";
import { CELL, terraces } from "./valley";

/** @param {number} drop 每一層比上一層低多少 */
export function scenery(K, land, scale, drop) {
  const { box, cyl, mesh, m, slab } = K, root = new THREE.Group(), moving = [];
  land.add(root);
  const tier = (i) => { const g = new THREE.Group(); g.position.y = -i * drop; root.add(g); return g; };
  const group = (g, x, z, y = 0, turn = 0) => { const o = new THREE.Group(); o.position.set(x * CELL, y, z * CELL); o.rotation.y = turn; g.add(o); return o; };
  const hills = (g, list) => { const add = terraces(K, g, scale); for (const [x, z, w, d, from, to, r = 2.6] of list) add(x, z, w, d, from, to, r); };
  const pines = (g, list) => { for (const [x, z, s, y = 0] of list) K.pine(g, x * CELL, z * CELL, s, y); };
  const rocks = (g, list) => { for (const [x, z, s, y = 0] of list) K.rock(g, x * CELL, z * CELL, s, y); };
  // 一疊圓木，軸沿 x
  const logs = (g, x, z, turn, rows = 3) => {
    const o = group(g, x, z, 0, turn);
    for (let row = 0; row < rows; row++) for (let i = 0; i < rows - row; i++) {
      const at = [0, .75 + row * 1.28, (i - (rows - row - 1) / 2) * 1.5];
      cyl(.74, .74, 6.2, "#a8744c", o, ...at, 12).rotation.z = Math.PI / 2;
      cyl(.6, .6, 6.3, "#e0b98a", o, ...at, 12).rotation.z = Math.PI / 2;
    }
  };
  const tent = (g, x, z, color, turn) => {
    const o = group(g, x, z, 0, turn), shape = new THREE.Shape();
    shape.moveTo(-2.3, 0); shape.lineTo(0, 3.5); shape.lineTo(2.3, 0); shape.closePath();
    mesh(new THREE.ExtrudeGeometry(shape, { depth: 4.6, bevelEnabled: false }).translate(0, 0, -2.3), m(color), o);
    const door = new THREE.Shape(); door.moveTo(-.85, 0); door.lineTo(0, 2.3); door.lineTo(.85, 0); door.closePath();
    mesh(new THREE.ExtrudeGeometry(door, { depth: .06, bevelEnabled: false }), m("#4a3028"), o, 0, 0, 2.31);
    box(.28, .28, 5.2, "#fff3dc", o, 0, 3.5, 0);
  };
  const flag = (g, x, z, color, h = 7.5) => {
    const o = group(g, x, z);
    cyl(.16, .2, h, "#3b4560", o, 0, h / 2, 0, 8); mesh(new THREE.IcosahedronGeometry(.36, 1), m("#f2c14e"), o, 0, h + .2, 0);
    const cloth = new THREE.Group(); cloth.position.y = h - 1.2; o.add(cloth); box(2.9, 1.8, .14, color, cloth, 1.5, 0, 0);
    moving.push(cloth);
  };

  // 城堡戰：後面的山丘靠崖壁，前面是兩隊的營地
  const A = tier(0), RED = "#e2583a", BLUE = "#4a86c9";
  hills(A, [[-6.5, -4, 4, 2.4, 0, 3.2, 3], [-6.5, -4, 2, 1.4, 3.2, 5.4], [4, 4.9, 5.2, 2.1, 0, 1.7, 2.4]]);
  pines(A, [[-5.5, -3.2, 2.2, 5.4], [-3.7, -3.1, 2.1, 3.2], [-2.9, -2.4, 1.5, 3.2], [-1.4, -2.9, 1.9], [1.2, -3.2, 1.9], [-5.8, 2.2, 1.7],
    [8, .4, 2.3], [8.5, 1.7, 1.7], [6.9, 6, 2, 1.7], [8.4, 6.2, 1.9, 1.7], [-1.2, 6.4, 1.3]]);
  rocks(A, [[-5.7, -1.2, 1.7], [-1.2, -1.6, 1.3], [1.3, -1.3, 1.5], [1.4, 1.9, 1.1], [7.9, 3.1, 1.5], [5.9, 6.5, 1.3, 1.7], [-5.2, 6.2, 1.2], [1.3, 6.4, 1.3], [8.7, -.8, 1.2]]);
  tent(A, -4.9, 4, RED, .45); tent(A, 6.7, 3.95, BLUE, -.35);
  flag(A, -.95, 4.3, RED); flag(A, 7.7, 4.5, BLUE);

  // 鋪軌大作戰：左邊是伐木場，山洞前是工地的吊車，右後方是水塔與車站
  const B = tier(1);
  hills(B, [[-4.4, 7, 3.9, 2.2, 0, 2.8, 3], [-4.4, 7, 2, 1.3, 2.8, 4.8], [5.6, 7, 5.1, 3.3, 0, 2.4, 3], [8, 7, 2.7, 1.9, 2.4, 4.6], [-6.5, 15.8, 4, 1.7, 0, 1.7, 2.4], [1, 15.2, 5, 2.3, 0, 1.7, 2.4]]);
  pines(B, [[-3.7, 7.6, 2.1, 4.8], [-1.9, 7.9, 2.2, 2.8], [-1.1, 8.6, 1.5, 2.8], [.9, 7.7, 1.8], [8.7, 7.9, 2.2, 4.6], [9.9, 8.2, 1.7, 4.6], [9.8, 9.6, 1.8, 2.4], [10, 11.4, 2.1],
    [-5.5, 16.6, 2.1, 1.7], [-4.3, 16.9, 1.5, 1.7], [-1.1, 16.4, 1.8], [1.8, 15.8, 1.9, 1.7], [3.9, 15.9, 1.4, 1.7], [5.5, 16, 1.8, 1.7], [7.7, 16.6, 1.6]]);
  rocks(B, [[-4, 11.2, 1.9], [-3.8, 12.5, 1.3], [4.6, 8.2, 1.6], [7.4, 9.7, 1.5, 2.4], [2.9, 16, 1.2, 1.7], [-2.2, 16.6, 1.5], [7, 11.4, 1.5], [1, 14.4, 1.4], [6.7, 15.9, 1.4], [-3.2, 16.7, 1.1, 1.7]]);
  logs(B, -1.35, 13, .25); logs(B, -1.1, 14.7, -.15, 2);
  // 水塔
  const W = group(B, 6.5, 8.4, 2.4);
  for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) box(.42, 4.4, .42, "#935d40", W, x, 2.2, z);
  box(4, .4, 4, "#a8744c", W, 0, 4.4, 0);
  cyl(2.2, 2.2, 3.6, "#c58a5f", W, 0, 6.3, 0, 16); for (const y of [5.2, 7.4]) cyl(2.28, 2.28, .3, "#3b4560", W, 0, y, 0, 16);
  mesh(new THREE.ConeGeometry(2.6, 1.9, 16), m(RED), W, 0, 9.05, 0);
  // 吊車：吊著一節鐵軌慢慢轉
  const rail = (o, x, y, z) => { for (const s of [-1, 1]) box(5, .28, .34, "#3b4560", o, x, y + .3, z + s * 1.6); for (let i = -1; i <= 1; i++) box(.56, .24, 4.3, "#a8744c", o, x + i * 1.66, y, z); };
  const C = group(B, 2.2, 13.2);
  mesh(slab(5, 5, .9, 1), m("#cdc6dd"), C);
  box(2.6, 1, 2.6, "#3b4560", C, 0, 1.4, 0);
  const top = new THREE.Group(); top.position.y = 1.9; C.add(top);
  box(1.3, 8.2, 1.3, "#f2b632", top, 0, 4.1, 0); box(2.2, 2, 2, "#f2b632", top, .3, 1.5, 0); box(1.3, 1, 2.04, "#7fc4e8", top, .85, 1.7, 0);
  box(10.4, .9, .9, "#f2b632", top, 2.5, 8.2, 0); box(1.8, 1.5, 1.5, "#3b4560", top, -2.4, 7.8, 0);
  box(.12, 3.6, .12, "#3b4560", top, 6.6, 6, 0); box(.3, .3, 3.4, "#3b4560", top, 6.6, 4.2, 0);
  rail(top, 6.6, 3.4, 0);
  K.bake(top, []); moving.push(top);
  // 疊好待鋪的鐵軌
  const R = group(B, 3.9, 14.2, 0, .2); for (let i = 0; i < 3; i++) rail(R, 0, .12 + i * .62, 0);

  // 大富翁、抽籤：對岸只留幾棵樹石，主角是棋盤與扭蛋機
  const D = tier(2);
  hills(D, [[-6, 17.5, 4.5, 3, 0, 2.6, 3], [-6, 17.5, 2.4, 1.6, 2.6, 4.6]]);
  pines(D, [[-5.1, 18.2, 2.2, 4.6], [-3, 18.7, 2.1, 2.6], [-2.3, 19.7, 1.5, 2.6], [-4.9, 22.6, 2.2], [-3.8, 23.4, 1.6], [-1.3, 25.6, 1.7], [-1.4, 21.6, 1.5]]);
  rocks(D, [[-4.8, 19.8, 1.5, 2.6], [-2.4, 22.4, 1.7], [-4.6, 25.2, 1.8], [-2.6, 24.9, 1.2], [-1.4, 18, 1.3]]);
  const E = tier(3);
  hills(E, [[-3.7, 29.5, 3, 2.2, 0, 2.4, 2.6]]);
  pines(E, [[-2.9, 30.4, 2.1, 2.4], [-1.6, 30.8, 1.5, 2.4], [-2.6, 34.6, 2], [-1.4, 33, 1.6], [8.8, 38.2, 1.8]]);
  rocks(E, [[-1.6, 35.4, 1.6], [-2.9, 32.8, 1.3], [7.6, 38.4, 1.4]]);

  K.bake(root, moving);
  return {
    root,
    tick(t) { moving.forEach((o, i) => { o.rotation.y = o === top ? Math.sin(t * .35) * .4 : Math.sin(t * 2.6 + i) * .3; }); },
    // 匯出給自己的引擎用
    moving, top,
  };
}
