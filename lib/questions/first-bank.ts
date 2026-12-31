import { useEffect } from "react";
import { activeQuestions, useQuestionLibrary } from "./library";
import type { Question } from "./types";

const KEY = "bank-chosen";
/** 大部分遊戲至少要這麼多題才能開始 */
const ENOUGH = 6;

function read(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/** 這個遊戲的題庫已經有人決定過；回傳是不是第一次 */
export function noteBankChosen(game: string) {
  const chosen = read();
  if (chosen.includes(game)) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify([...chosen, game]));
  } catch {
    return false; // 記不住就不要選，不然每次打開都會換掉老師選的
  }
  return true;
}

/**
 * 有自己題庫的老師第一次打開這個遊戲：直接選清單最上面、題數夠的那份，不用先看到示範題庫。
 * 只做一次：之後自己選了示範題庫、或把題庫刪了，都不再替他選。
 */
export function useFirstBank({ game, bankId, playing, playable, onSelect }: {
  game: string;
  bankId: string | null;
  playing: boolean;
  playable: (questions: Question[]) => Question[];
  onSelect: (id: string) => void;
}) {
  const banks = useQuestionLibrary((s) => s.banks);
  useEffect(() => {
    if (playing) return;
    const first = banks.find((b) => playable(activeQuestions(b)).length >= ENOUGH);
    if (first && noteBankChosen(game) && bankId === null) onSelect(first.id);
  }, [game, bankId, playing, playable, onSelect, banks]);
}
