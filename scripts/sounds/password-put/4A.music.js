import { song, sound } from "walzerjs";
// 石頭卡進去：喀！
const l0 = sound("rimclick ~!49").speed("0.55 ~!49").gain("0.9 ~!49").gate(12).release(0.02).lpf(3600);
const l1 = sound("cajon:2 ~!49").speed("1.3 ~!49").gain("0.35 ~!49").gate(10).release(0.02).hpf(160).lpf(1300);
const l2 = sound("white ~!49").speed("1 ~!49").gain("0.25 ~!49").gate(6).release(0.003).adsr(0.0005, 0.012, 0, 0.003).hpf(1200).lpf(5000);
export default song({ title: "password-put-a", bpm: 960, bars: 1, loop: false, tail: 0 }, { l0, l1, l2 });
