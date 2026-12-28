"use client";

import { useEffect, useState } from "react";
import type { Member, RelayStatus } from "@/lib/live-room";

/**
 * 房間到底有沒有真的開起來。trystero 的 joinRoom() 不等配對伺服器回應就回傳，
 * 所以房號和 QR 一定會出現 —— 連不上時老師只會看到「已加入 0 人」，
 * 分不出是學生還沒掃、還是自己這邊根本沒開成。這一行就是講出差別。
 *
 * 也別再叫老師「連到同一個 Wi-Fi」：學校的 Wi-Fi 常開用戶端隔離，
 * 同網段反而互通不了，那時候正確的指示是相反的（改用行動網路）。
 */
export function RelayNote({ relay }: { relay: RelayStatus }) {
  if (relay === "up") return null;
  return relay === "connecting" ? (
    <p className="text-ink-soft text-center text-sm leading-[1.6]">
      正在連上配對伺服器…
    </p>
  ) : (
    <p className="bg-danger-soft text-danger-ink rounded-xl px-3 py-2 text-center text-sm leading-[1.6]">
      連不上配對伺服器，學生現在加不進來。請確認這台電腦的網路，
      或改用手機熱點再打開一次。
    </p>
  );
}

const NOBODY: string[] = [];

/** 給全班掃的 QR、房號，與已經加入的名單。放在對話框裡 */
export function RoomInvite({
  what,
  path,
  code,
  seal,
  relay,
  players,
  raised = NOBODY,
}: {
  /** 加入什麼，例如「搶答」 */
  what: string;
  /** 學生加入頁的路徑 */
  path: string;
  code: string;
  /** 只放進 QR 的驗證碼；下面給人打字的網址不帶，太長 */
  seal?: string | null;
  relay: RelayStatus;
  players: Member[];
  /** 舉手的人（uid） */
  raised?: string[];
}) {
  const [qr, setQr] = useState<string | null>(null);
  const url = `${location.origin}${path}#${code}`;
  const scanned = seal ? `${url}.${seal}` : url;
  useEffect(() => {
    let alive = true;
    // qrcode 只有開連線才用得到，動態載入不佔首屏
    import("qrcode").then(({ toDataURL }) =>
      toDataURL(scanned, {
        margin: 1,
        width: 640,
        color: { dark: "#2b2622", light: "#ffffff" },
      }).then((d) => alive && setQr(d)),
    );
    return () => {
      alive = false;
    };
  }, [scanned]);

  return (
    <>
      <RelayNote relay={relay} />
      {/* 投影時左邊給全班掃，右邊讓老師確認誰進來了，兩件事同時看得到。
          手機或窄視窗堆疊成一欄，QR 仍然在最上面。 */}
      <div className="flex flex-col gap-6 sm:flex-row sm:gap-8">
        <div className="flex shrink-0 flex-col items-center gap-1 sm:flex-1">
          {/* 先佔滿位子，QR 生好再淡入，對話框不會先小後大跳一下 */}
          <div className="bg-ink/[0.04] mb-3 aspect-square w-full max-w-[min(60vh,22rem)] overflow-hidden rounded-2xl">
            {qr && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={qr}
                data-join-url={scanned}
                alt={`加入${what}的 QR code，房號 ${code}`}
                className="animate-in fade-in size-full duration-200 ease-out"
              />
            )}
          </div>
          <span className="text-ink-soft text-sm">
            掃不到就直接開網址、輸入房號
          </span>
          <span className="text-ink text-4xl leading-none font-bold tracking-[0.25em] tabular-nums">
            {code}
          </span>
          <span className="text-ink-soft/70 text-xs break-all">{url}</span>
        </div>

        {/* 老師開著 QR 等人進來，就是盯這個數字 */}
        <div className="border-ink/10 flex min-w-0 flex-col gap-3 border-t pt-4 sm:flex-1 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-8">
          <span className="text-ink text-center text-xl font-semibold tabular-nums sm:text-left">
            已加入 {players.length} 人
          </span>
          {players.length === 0 ? (
            <p className="text-ink-soft text-center text-sm leading-[1.75] sm:text-left">
              還沒有人加入。請學生掃左邊的 QR code，填名字後按加入。
            </p>
          ) : (
            /* 40 人的名單在對話框裡放不下，超過就讓它自己捲 */
            <ul className="grid max-h-[min(50vh,22rem)] grid-cols-2 gap-x-4 gap-y-1 overflow-y-auto">
              {players.map((p, i) => (
                <li
                  key={p.uid}
                  className="text-ink flex min-w-0 items-baseline gap-2 text-base leading-[1.75]"
                >
                  <span className="text-ink-soft/70 shrink-0 text-xs tabular-nums">
                    {i + 1}
                  </span>
                  <span className="truncate">{p.name}</span>
                  {/* 開始前按鈴＝舉手：老師一眼確認這支手機按下去有用 */}
                  {raised.includes(p.uid) && (
                    <span
                      role="img"
                      aria-label="舉手"
                      className="animate-in fade-in zoom-in-75 shrink-0 duration-150 ease-out"
                    >
                      ✋
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
