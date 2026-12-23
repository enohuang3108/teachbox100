"use client";

import { SponsorScene } from "@/components/sponsor/SponsorScene";
import { amountOf, CUP_OPTIONS, NAME_MAX, type Cups } from "@/lib/sponsor";
import { useEffect, useState, type FormEvent } from "react";

const FAILED = "付款沒有完成，可以再試一次。";
const FIELD_RING = "focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none";

/** PAYUNi 只收表單 POST，不能用網址跳過去 */
function sendTo({ action, fields }: { action: string; fields: Record<string, string> }) {
  const form = Object.assign(document.createElement("form"), { method: "post", action, hidden: true });
  for (const [name, value] of Object.entries(fields)) form.append(Object.assign(document.createElement("input"), { type: "hidden", name, value }));
  document.body.append(form);
  form.submit();
}

export function SponsorPage({ failed }: { failed: boolean }) {
  const [cups, setCups] = useState<Cups>(1);
  const [name, setName] = useState("");
  const [step, setStep] = useState<"choose" | "sending" | "leaving">("choose");
  const [notice, setNotice] = useState(failed ? FAILED : "");
  const busy = step !== "choose";

  // 在付款頁按上一頁回來，瀏覽器會還原離開時的畫面：把火車放回站裡
  useEffect(() => {
    const back = (e: PageTransitionEvent) => e.persisted && setStep("choose");
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setNotice("");
    setStep("sending");
    try {
      const res = await fetch("/api/sponsor/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cups, name }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const form = await res.json();
      // 付款頁還在載入的時候，火車就在畫面上開走，不另外等動畫
      setStep("leaving");
      sendTo(form);
    } catch (error) {
      setStep("choose");
      setNotice(error instanceof Error && error.message === "429" ? "按太多次了，等一分鐘再試。" : "現在連不上付款頁，請稍後再試。還沒有扣款。");
    }
  };

  return (
    <>
      <form className="sponsor-copy" onSubmit={submit}>
        <h1>
          買杯咖啡
          <br />
          支持專案
        </h1>
        <p className="sponsor-lead">
          所有教材免費，由一個人開發與維護。
          <br />
          <span>如果它幫上了你的課，</span>
          <span>歡迎請我喝杯咖啡。</span>
        </p>
        <output className={notice ? "bg-warning-soft text-warning-ink text-body mt-5 block rounded-lg px-4 py-2.5 font-bold" : "sr-only"}>{notice}</output>
        <fieldset disabled={busy} className="mt-6 w-full min-w-0">
          <legend className="sr-only">要請幾杯</legend>
          <div className="grid grid-cols-4 gap-2">
            {CUP_OPTIONS.map((n) => (
              <label
                key={n}
                className="border-ink/15 has-checked:border-ink has-checked:bg-paper has-focus-visible:ring-ring duration-press relative cursor-pointer rounded-xl border-2 px-1 py-3 text-center transition-[transform,border-color,background-color] ease-out hover:border-ink/40 has-checked:hover:border-ink has-focus-visible:ring-2 has-focus-visible:ring-offset-2 active:scale-[0.97]"
              >
                <input type="radio" name="cups" value={n} checked={cups === n} onChange={() => setCups(n)} className="absolute inset-0 cursor-pointer opacity-0" />
                <span className="text-h3 block whitespace-nowrap">{n} 杯</span>
                <span className="text-caption text-ink-soft mt-0.5 block tabular-nums">{amountOf(n)} 元</span>
              </label>
            ))}
          </div>
          <label htmlFor="sponsor-name" className="text-caption mt-4 block">
            贊助者<span className="text-ink-soft font-medium">（選填，會公開在專案中）</span>
          </label>
          <input
            id="sponsor-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={NAME_MAX}
            autoComplete="off"
            enterKeyHint="done"
            placeholder="例如：三年二班林老師"
            className={`border-ink/15 placeholder:text-ink-soft/80 focus-visible:border-ink bg-paper mt-1.5 block w-full rounded-xl border-2 px-4 py-2.5 text-base ${FIELD_RING}`}
          />
        </fieldset>
        <button
          type="submit"
          disabled={busy}
          className={`bg-ink text-paper duration-press mt-4 w-full cursor-pointer rounded-full px-7 py-4 text-[19px] leading-normal font-extrabold tabular-nums transition-transform ease-out active:scale-[0.97] disabled:cursor-default ${FIELD_RING}`}
        >
          {busy ? "正在前往付款⋯⋯" : `贊助 ${amountOf(cups)} 元`}
        </button>
        <p className="text-caption text-ink-soft mt-4 font-medium">
          按下後將會導到統一金流 PAYUNi 的頁面，
          <br />
          請放心，TeachBox100 不會儲存任何卡片資訊。
        </p>
      </form>
      <SponsorScene page="sponsor" cups={cups} away={step === "leaving"} />
    </>
  );
}
