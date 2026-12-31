"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/atoms/shadcn/button";
import { STAGE_COLORS } from "@/components/home/stage";
import { claimDevice, type RelayStatus } from "@/lib/live-room";

/** 網址 # 後面：房號，QR 掃的還有「.驗證碼」 */
const scannedRoom = () => location.hash.slice(1).toUpperCase().split(".") as [string, string?];

const FIELD = "border-ink/25 bg-paper text-ink focus-visible:border-ink focus-visible:ring-ink/20 h-14 w-full rounded-2xl border px-4 text-xl font-bold outline-none transition-[border-color,box-shadow] duration-150 ease-out focus-visible:ring-4";
const SUBMIT = "bg-ink text-paper hover:bg-ink/85 mt-2 h-14 w-full cursor-pointer rounded-full text-lg font-extrabold transition-[background-color,opacity,transform] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40";

/** 學生打開的第一個畫面：左上角站名、單元的圖、一張表單。直的上下排，橫的（平板）左圖右表單，鍵盤彈出來才放得下 */
function Frame({ image, title, children }: { image: string; title: string; children: ReactNode }) {
  return (
    <main data-beige className="min-h-dvh" style={{ backgroundColor: STAGE_COLORS[0] }}>
      <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 p-6 landscape:max-w-4xl landscape:flex-row landscape:items-center landscape:gap-12">
        <p className="text-ink absolute top-4 left-4 flex items-center gap-2 text-base font-extrabold md:top-6 md:left-6">
          <Image src="/icons/box.svg" alt="" width={28} height={28} unoptimized />
          教學箱子
        </p>
        <div className="flex flex-col items-center landscape:flex-1">
          <Image src={image} alt="" width={640} height={480} unoptimized priority className="h-auto w-52 landscape:w-full landscape:max-w-80" />
        </div>
        <div className="flex flex-col gap-4 landscape:flex-1">
          <h1 className="text-h1 text-ink text-center landscape:text-left">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}

/**
 * 學生加入房間的那一頁：填房號與名字、一台裝置只准一個分頁、重新整理自動回來。
 * 加入之後畫 children。計分板搶答與全線通車多人共用。
 */
export function JoinGate({
  title,
  image,
  warm,
  onJoin,
  children,
}: {
  title: string;
  /** 單元的去背封面 */
  image: string;
  /** 先下載連線模組 */
  warm: () => void;
  /** seal：QR 網址裡跟在房號後面的驗證碼，自己打房號的沒有 */
  onJoin: (code: string, name: string, seal?: string) => Promise<void>;
  children: (name: string, code: string) => ReactNode;
}) {
  // 房號走 hash 不走 query：不必包 Suspense，也不會被當成兩個不同網址收錄
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const codeInput = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [joined, setJoined] = useState(false);
  const [busy, setBusy] = useState(false);
  /** 這台裝置已經有另一個分頁加入了 */
  const [taken, setTaken] = useState(false);

  useEffect(() => {
    // Android Chrome 等支援此屬性的瀏覽器會直接關掉頂端下拉重新整理。
    // 設在根節點，才涵蓋整個學生頁的捲動範圍。
    const root = document.documentElement;
    const previous = root.style.overscrollBehaviorY;
    root.style.overscrollBehaviorY = "none";
    return () => {
      root.style.overscrollBehaviorY = previous;
    };
  }, []);

  useEffect(() => {
    // 有些手機瀏覽器不支援 overscroll-behavior。已經加入時，
    // 以瀏覽器原生確認視窗作最後防線；文案由瀏覽器決定，不能自訂。
    if (!joined) return;
    const confirmLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", confirmLeaving);
    return () => window.removeEventListener("beforeunload", confirmLeaving);
  }, [joined]);

  const join = async (c = code, n = name) => {
    const room = c.trim().toUpperCase();
    const who = n.trim();
    if (!room || !who) return;
    setBusy(true);
    // 一台裝置只准一個分頁進去：兩個分頁同時連著會互相擠掉，
    // 被擠掉的那個按了老師端不會有反應，學生完全看不出哪裡不對。
    if (!(await claimDevice())) {
      setBusy(false);
      setTaken(true);
      return;
    }
    localStorage.setItem("buzz-name", who);
    const [scanned, seal] = scannedRoom();
    await onJoin(room, who, scanned === room ? seal : undefined).finally(() => setBusy(false));
    setJoined(true);
  };

  useEffect(() => {
    // QR 頁一打開就預載；使用者填名字時連線模組已經在路上。
    warm();
    // 平板慢時，學生會在這段程式載好之前就先打字，不能蓋掉他打的
    const typedCode = codeInput.current?.value.toUpperCase(), typedName = nameInput.current?.value;
    const c = typedCode || scannedRoom()[0];
    const n = typedName || (localStorage.getItem("buzz-name") ?? "");
    setCode(c);
    setName(n);
    // 掃過一次之後，重新整理就直接回到遊戲 —— 手機斷線時最快的復原方式。正在打字就等他自己按加入
    if (c && n && !typedCode && !typedName) join(c, n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (taken) {
    return (
      <Frame image={image} title="已經在另一個分頁加入了">
        <p className="text-body-lg text-ink-soft text-center landscape:text-left">
          一台裝置只能加入一個人。請回到原本那個分頁，或把它關掉再重新加入。
        </p>
        <button type="button" onClick={() => location.reload()} className={SUBMIT}>
          重新加入
        </button>
      </Frame>
    );
  }

  if (!joined) {
    return (
      <Frame image={image} title={title}>
        <label className="text-ink flex flex-col gap-1.5 text-base font-bold">
          房號
          <input
            ref={codeInput}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className={`${FIELD} tracking-[0.2em]`}
          />
        </label>
        <label className="text-ink flex flex-col gap-1.5 text-base font-bold">
          你的名字
          <input
            ref={nameInput}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={12}
            enterKeyHint="go"
            onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && join()}
            className={FIELD}
          />
        </label>
        <button type="button" onClick={() => join()} disabled={busy || !code.trim() || !name.trim()} className={SUBMIT}>
          {busy ? "連線中…" : "加入"}
        </button>
      </Frame>
    );
  }

  return <>{children(name, code)}</>;
}

const RETRY_WAIT_S = 10;

/**
 * 沒連上老師時顯示。斷線通常幾秒內自己接回來；接不回來時，講出最可能的原因跟下一步，
 * 不然學生只能一直盯著同一句話等。只在沒連上時掛上，計時從掛上那一刻算。
 */
export function ConnectionNote({ relay, code }: { relay: RelayStatus; code: string }) {
  /**
   * 配對伺服器通了、卻一直連不上老師。多半是兩邊的網路擋掉了裝置直連
   * （學校網路常見），光說「正在連上老師」學生只會一直等。
   */
  const [slow, setSlow] = useState(false);
  /** 重新連線鈕一出現學生就會馬上按，反而打斷正在進行的自動重連，所以先倒數才給按 */
  const [retryIn, setRetryIn] = useState(RETRY_WAIT_S);
  useEffect(() => {
    const late = setTimeout(() => setSlow(true), 15000);
    const timer = setInterval(() => setRetryIn((s) => Math.max(0, s - 1)), 1000);
    return () => {
      clearTimeout(late);
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-2">
      {relay === "down" ? (
        <p className="bg-danger-soft text-danger-ink rounded-xl px-3 py-2 text-center text-base leading-[1.75]">
          連不上配對伺服器。這個網路可能擋住了，改用手機的行動網路試試。
        </p>
      ) : slow ? (
        <p className="bg-warning-soft text-warning-ink rounded-xl px-3 py-2 text-center text-base leading-[1.75]">
          一直連不到老師。先確認房號 {code} 沒打錯、老師已經打開連線；
          都對的話改用手機的行動網路試試。
        </p>
      ) : (
        <p className="text-ink-soft text-center text-base leading-[1.75]">
          正在連上老師…斷線會自動重連
        </p>
      )}
      <Button
        variant="outline"
        disabled={retryIn > 0}
        onClick={() => location.reload()}
        className="tabular-nums"
      >
        {retryIn > 0 ? `${retryIn} 秒後可重新連線` : "重新連線"}
      </Button>
    </div>
  );
}
