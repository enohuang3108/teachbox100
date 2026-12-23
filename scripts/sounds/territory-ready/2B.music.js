import { note, song } from "walzerjs";
// 往上一個全音，沒有結束的感覺：還在等另一隊
const thumb = note("d5 e5 ~!3").sound("kalimba_tanzania").gain("0.4 0.3 ~!3").release(0.15).lpf(3500).room(0.12);
export default song({ title: "ready kalimba", bpm: 480, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { thumb });
