import { cn } from "@/lib/utils";

export interface ClockTime {
  hour: number;
  minute: number;
  second: number;
}

/** 時針紅、分針藍：跟教具鐘一樣，數字與作答欄用同一個顏色對起來 */
export const HAND_COLOR = { hour: "#cf4a2c", minute: "#2f6fae" };

/** 所有尺寸都是鐘面寬度的比例，外面給多大就畫多大 */
const HANDS = "absolute top-1/2 left-1/2 z-10 origin-bottom -translate-x-1/2 -translate-y-full rounded-full";
const TURN = "transition-transform duration-300 ease-in-out motion-reduce:transition-none";
const on = (deg: number, radius: number) => ({
  transform: `rotate(${deg}deg) translateY(-${radius}cqw) rotate(-${deg}deg)`,
});

/** 唯讀的鬧鐘。鐘面外圈是 0、5、10…分鐘提示，可以關掉 */
export default function Clock({
  time: { hour, minute },
  showAmPm = false,
  showMinuteNumbers = true,
  dragging = false,
  className,
}: {
  time: ClockTime; // hour 是 0–23
  showAmPm?: boolean;
  showMinuteNumbers?: boolean;
  /** 正在拖滑桿：針直接跟著走。有轉場的話 55 分到 0 分會倒轉一整圈 */
  dragging?: boolean;
  className?: string;
}) {
  const twelve = Array.from({ length: 12 }, (_, i) => i);
  return (
    <div className={cn("relative aspect-square", className)}>
      <AlarmBody />
      {/* 針要排在最前面兩個：e2e 靠順序讀時針與分針的角度。疊在數字上面靠 z */}
      <div id="clock" className="absolute inset-[11%] rounded-full bg-[#fffaf0] [container-type:inline-size]">
        <div
          className={cn(HANDS, !dragging && TURN, "h-[25%] w-[4.2%]")}
          style={{ backgroundColor: HAND_COLOR.hour, transform: `rotate(${(hour % 12) * 30 + minute * 0.5}deg)` }}
        />
        <div
          className={cn(HANDS, !dragging && TURN, "h-[38%] w-[2.4%]")}
          style={{ backgroundColor: HAND_COLOR.minute, transform: `rotate(${minute * 6}deg)` }}
        />
        <span className="absolute top-1/2 left-1/2 z-10 size-[7%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#3b4560]" />
        {Array.from({ length: 60 }, (_, i) => (
          <span
            key={i}
            className={cn(
              "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#3b4560]",
              i % 5 ? "h-[2.2%] w-[0.6%] opacity-55" : "h-[3.6%] w-[1.3%]",
            )}
            style={{ transform: `rotate(${i * 6}deg) translateY(-${i % 5 ? 41.4 : 40.7}cqw)` }}
          />
        ))}
        {twelve.map((i) => (
          <span
            key={`h${i}`}
            className="font-display absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[9cqw] leading-none font-extrabold text-[#3b4560] select-none"
            style={on(i * 30, 32.4)}
          >
            {i || 12}
          </span>
        ))}
        {showMinuteNumbers &&
          twelve.map((i) => (
            <span
              key={`m${i}`}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[4.4cqw] leading-none font-bold tabular-nums select-none"
              style={{ color: HAND_COLOR.minute, ...on(i * 30, 46.2) }}
            >
              {i * 5}
            </span>
          ))}
        {showAmPm && (
          // 掛在鐘殼下緣，針轉到哪都不會蓋住
          <span className="absolute top-[101%] left-1/2 z-10 -translate-x-1/2 rounded-full bg-[#3b4560] px-[4.5cqw] py-[1.4cqw] text-[6.4cqw] leading-[1.3] font-bold text-[#fffaf0] select-none">
            {hour < 12 ? "上午" : "下午"}
          </span>
        )}
      </div>
    </div>
  );
}

/** 鬧鐘外殼：每一塊只有正面與背光面兩色，跟首頁浮島同一種平塗 */
function AlarmBody() {
  return (
    <svg viewBox="0 0 400 400" aria-hidden className="absolute inset-0 size-full overflow-visible">
      <g strokeLinecap="round">
        <path d="M112 332 84 384M288 332l28 52" stroke="#2f3850" strokeWidth="24" />
        <path d="M108 332 80 382M284 332l28 50" stroke="#3b4560" strokeWidth="18" />
      </g>
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(200 200) rotate(${side * 36}) translate(0 -182)`}>
          <path d="M-52 12a52 50 0 0 1 104 0Z" fill="#e2583a" />
          <path d="M20-34A52 50 0 0 1 52 12H28Q38-10 20-34Z" fill="#bb3f28" />
          <circle cy="-40" r="9" fill="#3b4560" />
        </g>
      ))}
      <circle cx="200" cy="200" r="184" fill="#d99a1d" />
      <circle cx="195" cy="196" r="179" fill="#f2b632" />
      <circle cx="200" cy="200" r="160" fill="#d99a1d" />
    </svg>
  );
}
