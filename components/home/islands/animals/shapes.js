// 只有匯出與 three.js 對照版會做頂點。沿著背脊排橢圓截面，胸、腰、臀和口鼻可以各自收放。
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const BLACK = "#211917", DARK = "#432f29", CREAM = "#fdefd2", WHITE = "#ffffff";
const both = (make) => [-1, 1].flatMap(make);
const ink = new THREE.Color();
const geometry = (vertices, colors) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
};

// 異色區沿著三角形的邊切開，共用切點，轉頭和遠看時都不會有兩層皮搶深度。
function skin(base, patch, field) {
  const vertices = [], colors = [];
  const face = (color, a, b, c) => {
    if (a === b || b === c || c === a) return;
    vertices.push(...a, ...b, ...c);
    ink.set(color);
    for (let i = 0; i < 3; i++) colors.push(ink.r, ink.g, ink.b);
  };
  const triangle = (a, b, c) => {
    if (!field) return face(base, a, b, c);
    const points = [a, b, c], values = points.map((p) => field(...p));
    const n = values.filter((v) => v > 0).length;
    if (!n || values.every((v) => v >= 0)) return face(n ? patch : base, a, b, c);
    const i = values.findIndex((v) => (v > 0) === (n === 1)), j = (i + 1) % 3, k = (i + 2) % 3;
    // 斑紋的邊界有弧度，直接內插色值會把弧線削成多邊形。
    const cut = (t) => {
      if (!values[i] || !values[t]) return points[values[i] ? t : i];
      let lo = points[values[i] > 0 ? t : i], hi = points[values[i] > 0 ? i : t];
      for (let k = 0; k < 14; k++) {
        const mid = lo.map((v, l) => (v + hi[l]) / 2);
        if (field(...mid) > 0) hi = mid;
        else lo = mid;
      }
      return lo;
    };
    const u = cut(j), v = cut(k), rest = n === 1 ? base : patch;
    face(n === 1 ? patch : base, points[i], u, v);
    face(rest, u, points[j], points[k]);
    face(rest, u, points[k], v);
  };
  return { triangle, finish: () => geometry(vertices, colors) };
}

// 用三次 B 樣條接截面，兩頭鏡射半徑，讓背線繞過臀部時有垂直切線。
function profile(rows, samples) {
  const controls = rows.map(([x, y, h = 0, w = h]) => [x, y, h, w]);
  if (!samples) return controls;
  const last = controls.length - 1, rings = [];
  const mirror = ([x, y, h, w]) => [x, y, -h, -w];
  for (const i of [0, last]) {
    const adjacent = controls[i ? last - 1 : 1];
    for (const k of [0, 1]) controls[i][k] += (controls[i][k] - adjacent[k]) / 2;
  }
  for (let i = 0; i < last; i++) {
    const b = controls[i], c = controls[i + 1];
    const a = controls[i - 1] ?? mirror(c), d = controls[i + 2] ?? mirror(b);
    for (let j = 0; j < samples; j++) {
      const t = j / samples, u = 1 - t;
      const left = 4 - 6*t*t + 3*t**3, right = 4 - 6*u*u + 3*u**3;
      rings.push(b.map((v, k) => (u**3 * a[k] + left * v + right * c[k] + t**3 * d[k]) / 6));
    }
  }
  rings.push([rows[last][0], rows[last][1], 0, 0]);
  return rings;
}

// 每列依序是前後、高度、上下半徑、左右半徑。截面偏移和轉向讓捲尾也可以一筆成形。
function form(color, rows, patch, field, sides = 16, samples = 3, bend) {
  const out = skin(color, patch, field);
  let prev, wide;
  for (const [x, y, h, w] of profile(rows, samples)) {
    const next = Array.from({ length: sides }, (_, i) => {
      const a = i * 2 * Math.PI / sides;
      const p = [x, y + h * Math.cos(a), w * Math.sin(a)];
      return bend ? bend(...p) : p;
    });
    if (prev) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      if (wide) out.triangle(prev[i], prev[j], next[i]);
      if (h) out.triangle(next[i], prev[j], next[j]);
    }
    prev = next;
    wide = h;
  }
  return out.finish();
}

function painted(g, color) {
  const pos = g.toNonIndexed().attributes.position, colors = new Float32Array(pos.count * 3);
  ink.set(color);
  for (let i = 0; i < pos.count; i++) ink.toArray(colors, i * 3);
  return geometry(pos.array, colors);
}
const oval = (color, x, y, z, h, w = h, d = h, tilt = 0, n = 9) =>
  painted(new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(h, w, d).rotateZ(tilt).translate(x, y, z), color);
const eyes = (x, y, z, r = 0.077) => both((s) => oval(BLACK, x, y, s * z, r));
const nose = (x, y, r) => oval(BLACK, x, y, 0, r, r * 0.85, r * 1.25, 0, 11);
const taper = (color, a, b, r, tip) => {
  const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), h = v.length();
  return painted(new THREE.CylinderGeometry(tip, r, h, 8).translate(0, h / 2, 0)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())).translate(...a), color);
};
const ear = (color, x, y, z, len, width, lean, spread, inside = color) => both((s) =>
  form(color, [[0,0], [len*.22,0,width*.85,width*.45], [len*.5,0,width,width*.5], [len*.82,0,width*.77,width*.385], [len,0]],
    inside, inside === color ? null : (x, y, z) => z - width*.32, 12, 2)
    .rotateX(Math.PI/2).rotateZ(Math.PI/2+lean).rotateX(s*spread).translate(x,y,s*z));
// 頸側的黑色往肩上回彎。斑塊沿著肋骨拉長，左右兩側錯開。
function hide(x, y, z) {
  const u = x + .072 * Math.sin(4*y + 2*z), v = y + .074 * Math.sin(3.5*x - z);
  return Math.max(
    x - 1.39 + .27 * (y - 2.4) + .16 * Math.sin(3*y),
    .86 - Math.hypot(u+1.22, v-3.04, z-.52),
    .69 - Math.hypot((u-.03)*.96, (v-1.96)*.91, z-1.08),
    .75 - Math.hypot(u-.48, v-3.27, z+.16),
    .79 - Math.hypot(u+1.04, v-1.85, z+.88),
  );
}

const bunny = "#b78a63", pink = "#efa299", rose = "#c76d65", rust = "#da793e", tawny = "#b8743f";
const cocoa = "#70503f", tan = "#d9ad82", bay = "#b16a49", moss = "#829d50";
const shapes = {
  rabbit: {
    body: () => [
      form(bunny, [[-1.08,1.04],[-1.05,1.04,.52,.51],[-.65,1.08,.93,.85],[-.14,1.11,.93,.83],[.32,1.1,.81,.68],[.68,1.17,.8,.63],[1.02,1.32,.56,.49],[1.31,1.49]], CREAM, (x,y) => .43+.45*x-y, 20),
      ...both((s) => oval(bunny,-.53,.78,s*.49,.54,.61,.35,-.48,14)),
      oval(CREAM,-1.09,1.13,0,.32,.33,.32,0,12),
    ],
    head: () => [
      form(bunny,[[-.45,.2],[-.31,.23,.37,.39],[.09,.26,.56,.54],[.42,.2,.51,.49],[.76,.1,.35,.41],[.91,.12]], CREAM,(x,y,z) => .31-Math.hypot(x-.87,y-.035,z*.96), 20),
      ...ear("#855d45",-.09,.5,.23,1.68,.235,.29,.19,"#edc6a7"), ...eyes(.56,.37,.39), nose(.87,.18,.078),
    ],
  },
  pig: {
    body: () => [
      form(pink,[[-1.55,1.65],[-1.44,1.62,.57,.6],[-1.11,1.63,.95,.94],[-.55,1.62,1.1,1.1],[.23,1.59,1.11,1.08],[.9,1.61,1,.98],[1.33,1.68,.77,.76],[1.62,1.72]],null,null,24,4),
      painted(new THREE.TorusGeometry(.19,.065,7,19,5.5).rotateY(.42).translate(-1.71,1.95,0),rose),
      taper(rose,[-1.4,1.76,0],[-1.575,1.83,-.071],.08,.06),
    ],
    head: () => [
      form(pink,[[-.57,.1],[-.24,.09,.73,.71],[.17,.1,.8,.79],[.54,0,.64,.65],[.81,-.08,.39,.45],[.94,-.11]], null, null, 20),
      form(rose,[[.64,-.1],[.76,-.1,.32,.39],[1.01,-.08,.36,.43],[1.13,-.06,.29,.37],[1.15,-.06]],null,null,20,2),
      ...both((s) => oval(DARK,1.14,-.04,s*.17,.042,.109,.078)),
      ...ear(rose,-.07,.53,.4,.75,.305,-.34,.5), ...eyes(.63,.27,.49,.083),
    ],
  },
  fox: {
    body: () => [
      form(rust,[[-1.32,1.58],[-1.23,1.57,.56,.56],[-.77,1.56,.8,.73],[-.15,1.61,.66,.59],[.38,1.67,.77,.68],[.8,1.79,.82,.71],[1.19,1.85,.67,.56],[1.56,1.96]],CREAM,(x,y,z)=> x*1.29+.38-y-.59*z*z,20,3),
      form(rust,[[0,0],[.26,-.13,.52,.39],[.61,-.2,.56,.51],[1.12,-.46,.82,.67],[1.6,-.84,.93,.68],[2.11,-1.29,.59,.5],[2.34,-1.62]],
        CREAM,(x,y,z)=>x-1.6-.55*(y+.94)**2-.38*(y+.94)+.15*z*z,20,4).rotateZ(Math.PI).translate(-.59,1.55,0),
    ],
    head: () => [
      form(rust,[[-.51,.2],[-.29,.19,.48,.51],[.1,.19,.64,.71],[.39,.14,.55,.66],[.67,.04,.36,.43],[1.06,-.02,.19,.23],[1.27,.02]],CREAM,(x,y,z)=> x-.82-y*1.37-.85*z*z,20),
      ...both((s)=> taper(DARK,[-.03,.58,s*.4],[-.18,1.41,s*.65],.34,.028)),
      ...eyes(.6,.32,.423,.082), nose(1.24,.035,.123),
    ],
  },
  cow: {
    body: () => [
      form(CREAM,[[-1.8,2.24],[-1.67,2.25,.7,.68],[-1.33,2.28,1,.94],[-.84,2.23,1.12,1.07],[-.13,2.13,1.11,1.08],[.56,2.15,1.13,1.04],[1.05,2.28,1.11,.99],[1.45,2.43,.91,.78],[1.83,2.62,.62,.57],[2.06,2.64]],
        DARK,hide,24),
      oval("#e9a699",-.82,1.16,0,.47,.32,.47),
      taper(DARK,[-1.59,2.81,0],[-2.07,1.65,0],.09,.06), oval(DARK,-2.12,1.47,0,.16,.32,.16,-.22),
    ],
    head: () => [
      form(DARK,[[-.45,0],[-.16,.02,.61,.58],[.31,.04,.74,.67],[.65,-.06,.6,.55],[.98,-.24,.39,.46],[1.19,-.28]],CREAM,(x,y,z)=>1-((x-.62)/.34)**2-((y-.48)/.37)**2-(z/.168)**2,20),
      oval("#e9a699",1,-.32,0,.42,.36,.55,0,13), ...eyes(.72,.19,.46,.087),
      ...both((s)=>[oval(DARK,1.375,-.22,s*.21,.052,.083,.069,0,8),taper("#e4c48c",[.12,.49,s*.36],[.05,1.06,s*.76],.167,.027)]),
      ...ear(DARK,.02,.28,.47,.87,.222,.17,1.41),
    ],
  },
  deer: {
    body: () => [
      form(tawny,[[-1.36,2.35],[-1.17,2.32,.56,.54],[-.82,2.32,.85,.72],[-.46,2.38,.74,.64],[.2,2.42,.62,.56],[.73,2.4,.8,.67],[1.08,2.5,.71,.56],[1.32,2.68]]),
      oval(CREAM,-1.25,2.63,0,.32,.2,.27,-.76),
      ...both((s)=>[[-.94,2.76,.57],[-.53,2.89,.48],[-.2,2.73,.53],[-.7,2.46,.69],[-.34,2.48,.62]].map(([x,y,z])=>oval(CREAM,x,y,s*z,.115,.114,.084,0,7))),
    ],
    head: () => [
      form(tawny,[[-.59,0],[-.24,0,.49,.48],[.14,0,.53,.45],[.76,.05,.37,.33],[1.43,.02,.31,.28],[1.68,0]]).rotateZ(1.19),
      form(tawny,[[.26,1.48],[.46,1.52,.36,.35],[.78,1.53,.46,.42],[1.1,1.44,.34,.31],[1.45,1.36,.22,.24],[1.59,1.37]],CREAM,(x,y)=>x-y+.11),
      nose(1.54,1.39,.126), ...eyes(1.04,1.62,.33), ...ear("#8e5832",.5,1.68,.26,.76,.196,.34,1.02),
      ...both((s)=> {
        const fork = [.19,2.46,s*.58], end = [.25,3.18,s*.79], c = "#73503a";
        return [taper(c,[.61,1.76,s*.17],fork,.108,.086),oval(c,...fork,.09,.09,.09,0,7),taper(c,fork,end,.09,.048),
          taper(c,[.37,2.15,s*.4],[.89,2.72,s*.56],.079,.046),taper(c,[.22,2.61,s*.63],[-.34,2.99,s*.77],.081,.046)];
      }),
    ],
  },
  bear: {
    body: () => [
      form(cocoa,[[-1.79,1.6],[-1.64,1.69,.69,.65],[-1.28,1.76,1.07,.98],[-.8,1.79,1.22,1.14],[-.16,1.88,1.2,1.15],[.39,1.94,1.3,1.19],[.8,2,1.33,1.16],[1.23,2.04,1.17,1.04],[1.57,2.14,.91,.89],[1.91,2.22]],null,null,20),
      oval(cocoa,-1.69,1.97,0,.25),
      ...both((s)=>[oval(cocoa,-.97,1.39,s*.75,.61,.84,.39,-.32,10),oval(cocoa,.88,1.5,s*.76,.58,.93,.42,.23,10)]),
    ],
    head: () => [
      form(cocoa,[[-.59,0],[-.42,.05,.56,.64],[.03,.08,.85,.9],[.39,.07,.79,.86],[.75,-.04,.56,.65],[1.08,-.16,.38,.44],[1.3,-.1]],tan,(x,y,z)=>x-.78-y*.35-z*z*.64,20),
      ...both((s)=>[oval("#5e4032",.07,.67,s*.71,.215,.299,.29,0,12),oval("#c1936d",.247,.71,s*.725,.062,.145,.14,0,9)]),
      nose(1.21,.03,.187),...eyes(.77,.25,.49,.092),
    ],
  },
  otter: {
    body: () => [
      form("#8c6144",[[-2.05,.03],[-1.55,.07,.1,.12],[-.98,.11,.2,.23],[-.54,.19,.41,.47],[-.08,.26,.51,.54],[.32,.4,.57,.51],[.71,.59,.59,.53],[1.18,.69]],"#edcf9f",(x,y)=>.65*x-.065-y,24,4),
      ...both((s)=>oval("#674734",.42,.16,.49*s,.28,.12,.135,-.36,14)),
    ],
    head: () => [
      form("#8c6144",[[-.57,-.05],[-.17,.035,.45,.51],[.2,.085,.48,.56],[.52,.01,.32,.46],[.74,-.03,.19,.27],[.82,0]],"#edcf9f",(x,y,z)=>.55*x-.13-y-.6*z*z,24,4),
      ...both((s)=>oval("#684534",-.07,.35,s*.41,.125,.173,.15,0,12)), ...eyes(.46,.23,.405),nose(.78,.078,.109),
    ],
  },
  frog: {
    body: () => [
      form(moss,[[-.88,.55],[-.71,.56,.32,.36],[-.54,.56,.39,.49],[-.07,.6,.51,.61],[.38,.66,.56,.68],[.75,.71]],CREAM,(x,y)=>.34+.15*x-y),
      ...both((s) => form("#658644", [[-.97,.27],[-.91,.34,.29,.21],[-.65,.45,.42,.29],[-.38,.51,.48,.3],[-.14,.67,.34,.24],[.09,.79]],
        null,null,16).translate(0,0,.54*s)),
    ],
    head: () => [
      form(moss,[[-.49,0],[-.34,.02,.31,.46],[-.15,.03,.45,.68],[.27,.01,.45,.77],[.57,-.03,.34,.63],[.7,-.05,.2,.42],[.76,-.07]],"#efe8ad",(x,y)=>-.14-y),
      ...both((s)=>oval(moss,.24,.34,s*.42,.253,.27,.241,0,16)), ...eyes(.431,.447,.482,.103),
    ],
  },
  squirrel: {
    body: () => [
      form("#ac5e37",[[-.91,.78],[-.74,.85,.52,.44],[-.35,.89,.72,.61],[0,.91,.63,.52],[.4,1.04,.54,.45],[.72,1.2,.44,.4],[.87,1.21]],tan,(x,y)=>.41+.74*x-y),
      form("#8c4931",[[0,0],[.32,0,.34,.26],[.92,0,.52,.44],[1.65,0,.66,.54],[2.52,0,.63,.51],[3.39,0,.54,.46],[4.23,0,.4,.33],[4.72,0,.25,.23],[4.93,0]],
        null,null,18,4,(x,y,z) => {
          const a = 3.36 - x, r = .7 + .104*a + .021*a*a + .019*a**3 + y;
          return [-.91 - r*Math.sin(a), 2.41 + r*Math.cos(a), z];
        }),
      ...both((s)=>oval("#ac5e37",-.38,.57,.39*s,.41,.43,.26,.4,12)),
    ],
    head: () => [
      form("#ac5e37",[[-.47,0],[-.14,.06,.45,.45],[.17,.06,.48,.49],[.48,-.02,.36,.39],[.83,-.09]],"#f3c996",(x,y,z)=>.275-Math.hypot(x-.74,y+.133,z*.87),20),
      ...ear("#83432b",-.1,.31,.22,.49,.138,.34,.27), ...eyes(.417,.142,.368,.089),nose(.76,-.05,.083),
    ],
  },
  pony: {
    body: () => [
      form(bay,[[-1.44,1.89],[-1.26,1.93,.61,.62],[-.86,1.95,.85,.81],[-.24,1.85,.8,.8],[.39,1.9,.8,.76],[.79,2,.87,.74],[1.11,2.17,.74,.59],[1.33,2.38]]),
      form(DARK,[[0,0],[.22,.07,.22],[.83,-.15,.26],[1.37,-.25,.29],[1.88,-.46]]).rotateZ(-1.86).translate(-1.16,2.44,0),
    ],
    head: () => [
      form(bay,[[-.91,0],[-.54,.02,.63,.57],[-.1,.03,.71,.64],[.43,.08,.61,.49],[1,.09,.5,.4],[1.55,.09]],
        null,null,16).rotateZ(1.15),
      form(DARK,[[-.47,.46],[-.19,.51,.17,.18],[.29,.69,.235,.23],[.79,.93,.26,.25],[1.13,1.04,.36,.31],[1.41,.95,.36,.36],[1.58,.78,.21,.24],[1.61,.67]],
        null,null,16).rotateZ(Math.PI/4),
      form(bay,[[-.32,1.23],[.08,1.28,.49,.42],[.46,1.17,.56,.48],[.79,.97,.39,.37],[1.16,.71,.34,.38],[1.37,.68]],tan,(x,y)=>x-y*.31-.7,20),
      ...ear(bay,.19,1.51,.215,.58,.15,.2,.24),
      ...eyes(.662,1.32,.352), ...both((s)=>oval(DARK,1.265,.81,.21*s,.066)),
    ],
  },
  egret: {
    body: () => [
      form(CREAM,[[-1.46,2.19],[-.96,2.12,.23,.28],[-.31,1.94,.5,.53],[.29,1.91,.6,.55],[.68,1.99,.46,.42],[.92,2.13]],"#fffae9",
        (x,y,z)=>1-((x+.21)/.89)**2-((y-1.965+.16*x)/.39)**2-(.3-Math.abs(z))*.8,24,4),
    ],
    head: () => [
      form(CREAM,[[-.34,0],[0,-.04,.32],[.39,-.21,.28],[.84,-.14,.218],[1.31,.06,.188],[1.7,.03,.195],[1.96,-.13,.24],[2.17,-.18]],null,null,18,4).rotateZ(Math.PI/2),
      oval(CREAM,.32,1.99,0,.49,.326,.31,.04,16),
      taper("#e5a341",[.68,1.97,0],[1.99,1.86,0],.152,.019), ...eyes(.525,2.084,.257,.07),
    ],
  },
};

export const animalPart = (kind, part) => mergeGeometries(shapes[kind][part]());

// 腳踝在 -1，腳掌往前伸，蹄在下端略張。腿的粗細與顏色由每隻動物自己決定。
export function foot(style) {
  const rows = style === "paw"
    ? [[-.4,0],[0,0,.18,.158],[.4,-.026,.15,.132],[.8,-.026,.103,.11],[.91,.026,.154,.126],[.98,.053,.168,.13],[1.046,.056,.146,.12],[1.082,.054,.099,.09],[1.094,.054]]
    : [[-.39,0],[-.23,0,.128],[0,0,.145],[.38,0,.115],[.81,0,.081],[.94,.018,.114],[1.04,.018,.108],[1.08,.018]];
  return form(WHITE,rows,"#ae9991",style === "wool" ? null : (x) => x - (style === "hoof" ? .81 : .8),style === "paw" ? 12 : style === "hoof" ? 10 : 8,0).rotateZ(-Math.PI/2);
}
