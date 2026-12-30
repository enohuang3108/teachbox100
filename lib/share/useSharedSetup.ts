"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { SHARE_KEY } from "./codec";
import { lessonIdFrom, useLessonLibrary } from "@/lib/lessons/library";
import { useLessonAsk } from "@/lib/lessons/ask";
import { lostNotice, openLesson } from "@/lib/lessons/setup";
import { NO_SPACE } from "@/lib/library/full";
import { noteBankChosen } from "@/lib/questions/first-bank";
import { NoSpaceError, receiveSharedBank, useQuestionLibrary } from "@/lib/questions/library";
import { shareRefFrom } from "./short-code";
import { decodeFor, questionsIn, type SetupOf, type ShareUnit } from "./units";

const dateLabel = (ms: number) =>
  new Date(ms).toLocaleDateString("zh-TW", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

/** 找不到回 null；連不上會丟錯 */
async function fetchShare<K extends ShareUnit>(unit: K, id: string) {
  const res = await fetch(`/api/share/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(String(res.status));
  const share = (await res.json()) as { unit: string; hash: string; expiresAt: number | null };
  const setup = share.unit === unit ? await decodeFor(unit, share.hash) : null;
  return setup && { setup, expiresAt: share.expiresAt };
}

interface OwnLesson<T> {
  /** 打開這堂課會弄丟的進度，例如「玩到一半的進度」；沒有就回 null，直接打開 */
  losing: (setup: T) => string | null;
  /** 重整後會自己接著玩的單元：先離開那一局、回到設定頁 */
  leave?: () => void;
}

/**
 * 網址帶著這個單元的分享設定時，交給 apply 寫進 store 並打開設定視窗，
 * 再跳 toast、清掉網址上的 hash（重新整理不會又蓋掉一次）。
 * bankId 是要選的題庫：連結帶來的先存進清單，課程直接選那一份；內建與不出題的單元是 null。
 * `#lesson=<id>` 是「課程」點過來的，內容在這台裝置。上次的還沒結束就先問（own.losing），own 在 apply 裡是 true；
 * `#share=<代碼>` 是 /s/<代碼> 導過來的。`#setup=` 是 2026-12 以前內容全在網址裡的完整連結，不再支援，只說明原因。
 */
export function useSharedSetup<K extends ShareUnit>(
  unit: K,
  apply: (setup: SetupOf<K>, bankId: string | null, own: boolean) => void,
  own?: OwnLesson<SetupOf<K>>,
) {
  // 不用 useEffectEvent：Next 15 內建的 React 沒有它，build 過得了、執行時才 500
  const applyRef = useRef(apply);
  const ownRef = useRef(own);
  const hashRef = useRef<string | null>(null);
  useEffect(() => {
    applyRef.current = apply;
    ownRef.current = own;
  });

  useEffect(() => {
    let alive = true;
    const clearHash = () => history.replaceState(null, "", location.pathname);
    const loaded = (setup: SetupOf<K>, expiresAt?: number | null) => {
      const quiz = questionsIn(setup as object);
      applyRef.current(setup, quiz && receiveSharedBank(quiz.questions, quiz.title), false);
      toast.success("已載入分享連結", {
        // 預設 4 秒；設定視窗同時打開，老師視線不在提示上，留久一點
        duration: 6_000,
        description: !!expiresAt && `這個連結會在 ${dateLabel(expiresAt)} 過期`,
      });
    };

    // 讀了就從網址拿掉，統計與錄影才不會記到；記在 ref，dev 的 StrictMode 跑第二次時還在
    hashRef.current ??= location.hash;
    const hash = hashRef.current;
    const id = shareRefFrom(hash);
    const lessonId = lessonIdFrom(hash);
    const old = hash.startsWith(`#${SHARE_KEY}`);
    if (id || lessonId || old) clearHash();
    // 用哪份題庫由連結或課程決定，不要再替他選
    if (id || lessonId) noteBankChosen(unit);
    if (old) toast.error("這種舊的分享連結不能用了", { id: "old-link", duration: 8_000, description: "請對方重新分享一次，給你新的連結。" });
    if (lessonId) {
      const lesson = useLessonLibrary.getState().lessons.find((g) => g.id === lessonId);
      void (lesson ? openLesson(unit, lesson, useQuestionLibrary.getState().banks) : Promise.resolve(null)).then((opened) => {
        if (!alive) return;
        if (!lesson || !opened) return void toast.error("這堂課打不開，可能已經刪除");
        const open = () => {
          ownRef.current?.leave?.();
          applyRef.current(opened.setup, opened.bankId, true);
          useLessonLibrary.setState((s) => ({ opened: { ...s.opened, [unit]: lessonId } }));
          if (opened.lost === null) toast.success(`已打開「${lesson.title}」`);
          else toast.warning(`已打開「${lesson.title}」`, { duration: 8_000, description: lostNotice(opened.lost) });
        };
        const lost = ownRef.current?.losing(opened.setup);
        if (lost) useLessonAsk.setState({ ask: { title: lesson.title, lost, open } });
        else open();
      });
    }
    if (id) {
      const open = () =>
        void fetchShare(unit, id)
          .then((share) => {
            if (!alive) return;
            if (share) loaded(share.setup, share.expiresAt);
            else toast.error("這個連結已經停止分享或過期了");
          })
          .catch((error) => {
            if (alive && error instanceof NoSpaceError) toast.error(NO_SPACE, { duration: 8_000 });
            else if (alive)
              toast.error("分享的設定沒有載入", { duration: Infinity, action: { label: "再試一次", onClick: open } });
          });
      open();
    }
    return () => {
      alive = false;
    };
  }, [unit]);
}
