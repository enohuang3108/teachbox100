import { JOINED } from "@/lib/library/bank-code";
import { countPlay, refreshJoined } from "@/lib/library/follow";
import { useQuestionLibrary } from "@/lib/questions/library";
import { useEffect, useState } from "react";

/** 等最新版最多多久；學校網路不通時不能讓全班等 */
const WAIT = 2_500;

/**
 * 出題遊戲的設定卡：用別人的題庫（題庫代碼）時，打開設定與按開始都先拿作者的最新版。
 * 回傳的直接展開給 StepSetup。resuming 是「繼續這一局」：題目不能換，什麼都不抓。
 */
export function useFreshBank({ bankId, resuming, startsLater = false, blocker, startLabel, onStart }: {
  bankId: string | null;
  resuming: boolean;
  /** 按了還沒真的開局（全線通車多人要先等學生加入）：由那邊開局時自己算 */
  startsLater?: boolean;
  blocker: string | null | undefined;
  startLabel: string;
  onStart: () => void;
}) {
  const [step, setStep] = useState<"idle" | "waiting" | "ready">("idle");

  useEffect(() => {
    if (!resuming) void refreshJoined();
  }, [resuming]);

  // 題庫換新之後要等畫面重畫，onStart 才是帶著新題目的那一個
  useEffect(() => {
    if (step !== "ready") return;
    setStep("idle");
    // 新版可能題數不夠，這時留在設定卡上說明原因
    if (blocker != null) return;
    // 等的時候才知道這份下架了：先讓老師看到換成內建題庫，不要直接開始
    if (bankId?.startsWith(JOINED) && !useQuestionLibrary.getState().banks.some((b) => b.id === bankId)) return;
    onStart();
    if (!startsLater) countPlay(bankId);
  }, [step, blocker, onStart, startsLater, bankId]);

  return {
    blocker: step === "idle" ? blocker : "",
    startLabel: step === "idle" ? startLabel : "拿最新的題目…",
    onStart: () => {
      const bank = useQuestionLibrary.getState().banks.find((b) => b.id === bankId);
      if (resuming || !bank?.from) {
        onStart();
        if (!resuming && !startsLater) countPlay(bankId);
        return;
      }
      setStep("waiting");
      void refreshJoined(WAIT).then(() => setStep("ready"));
    },
  };
}
