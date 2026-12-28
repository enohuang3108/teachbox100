import { sound, song, rand, saw } from "walzerjs";

// 轉盤真正的減速：4.2 秒，走過的比例是 1 - (1 - k)^3.6；36 根小柱，最後一根在 2.85 秒
const COUNT = 36, LEFT = 0.6, STEPS = 600;
const at = Array.from({ length: COUNT }, (_, i) => 4.2 * (1 - ((COUNT - 1 - i + LEFT) / COUNT) ** (1 / 3.6)));
const grid = (name, from = 0) => {
  const steps = Array(STEPS).fill("~");
  at.forEach((t, i) => { if (i >= from) steps[Math.round((t / 3) * STEPS)] = name; });
  return steps.join(" ");
};

// 木片撥過木柱：前面密的時候輕，慢下來每一下比較清楚
const tick = sound(grid("woodblock")).speed(rand.seed(3).range(0.38, 0.41)).attack(0.008).lpf(2000).hpf(200)
  .gain(saw.range(0.2, 0.44)).gate(12).release(0.05).humanize(0.2).postgain(7);
// 木片彈回去，很輕
const back = sound(grid("woodblock:1", 24)).speed(0.36).nudge(0.035).attack(0.003).lpf(1800)
  .gain(0.1).gate(10).release(0.04).postgain(7);

export default song({ title: "wheel-wood", bpm: 80, bars: 1, loop: false, tail: 0 }, { tick, back });
