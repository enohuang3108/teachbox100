// 腿根與頭頸的樞軸都用模型座標，乘 scale 才是地景的單位。
export const proportions = {
  sheep: { scale: 1.18, hip: 1.02, legX: 0.62, neck: [1.12, 1.92], dip: [.95, .55] },
  duck: { swims: true, scale: 1.25, hip: 0, legX: 0 },
  rabbit: { scale: 1.05, hip: 0.5, legX: 0.5, neck: [.58,1.51], dip: [.88,.55], r: [.85,1.38], z: [.28,.44], color: "#825c43" },
  pig: { scale: 1.1, hip: 0.76, legX: 0.72, neck: [1.16,1.66], dip: [.72,.48], r: [1.48,1.56], z: [.5,.5], color: "#aa5e54", hoof: true },
  fox: { scale: 1.1, hip: 1.02, legX: 0.78, neck: [.97,2.02], dip: [.84,.59], r: [.93,1.06], z: [.32,.33], color: "#503429" },
  cow: { scale: 1.24, hip: 1.2, legX: 1.02, neck: [1.51,2.61], dip: [.91,.94], r: [1.47,1.54], z: [.56,.58], color: "#513b32", hoof: true },
  deer: { scale: 1.14, hip: 1.72, legX: 0.8, neck: [.88,2.56], dip: [1.91,.43], r: [.91,1], z: [.34,.35], color: "#805035", hoof: true },
  otter: { swims: true, scale: 1, hip: 0, legX: 0, neck: [.71,.63], dip: [.31,.09] },
  frog: { scale: 1, hip: 0.36, legX: 0.46, neck: [.42,.81], dip: [.42,.15], r: [.82,1.16], z: [.42,.57], color: "#55753f" },
  squirrel: { scale: 1, hip: 0.46, legX: 0.45, neck: [.57,1.38], dip: [.77,.51], r: [.74,1], z: [.25,.35], color: "#7b412c" },
  pony: { scale: 1.08, hip: 1.24, legX: 0.78, neck: [.93,2.42], dip: [1.79,.62], r: [1.23,1.36], z: [.39,.42], color: "#633c30", hoof: true },
  egret: { scale: 1.04, hip: 1.52, legX: 0, neck: [.57,2.14], dip: [1.56,.12], r: [.58], z: [.19], color: "#53493b" },
  bear: { scale: 1.5, hip: 1.15, legX: 0.92, neck: [1.39,2.16], dip: [.65,.67], r: [2.49,2.63], z: [.68,.69], color: "#70503f" },
} as const;

export type AnimalKind = keyof typeof proportions;

/** 腳掌伸過腳踝，腿的軸長要扣掉離地間距。 */
export const legLength = (body: { hip: number }) => body.hip - 0.02;
