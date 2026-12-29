import QRCode from "qrcode";
import { expect, it } from "vitest";
import { qrSvg } from "./qr";

it("每一個黑格都畫在原本的位置，三個角另外畫成框", () => {
  const { modules } = QRCode.create("https://teachbox100.com/s/abcdEFGH");
  const n = modules.size;
  const [, dots, frames] = [...qrSvg(modules, "#000").matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
  const cells = dots.split("z").filter(Boolean).map((d) => {
    const [, x, y] = d.match(/^M([\d.]+) ([\d.]+)/)!;
    return `${Math.floor(Number(x))},${Math.floor(Number(y))}`;
  });
  const want: string[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (modules.get(y, x) && !((x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7))) want.push(`${x},${y}`);
  expect(cells).toEqual(want);
  expect(frames.split("z").filter(Boolean)).toHaveLength(9);
});
