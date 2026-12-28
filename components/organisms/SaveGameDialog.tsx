"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/atoms/shadcn/dialog";
import { Input } from "@/components/atoms/shadcn/input";
import { gameFull, MAX_GAMES, MAX_GAME_TITLE, sameNamed, useGameLibrary, type Game } from "@/lib/games/library";
import { gameDraft } from "@/lib/games/setup";
import { MAX_ITEM_BYTES } from "@/lib/library/items";
import { useSyncState } from "@/lib/library/state";
import type { ShareConfig } from "@/lib/share/units";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";

const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";
const NO_ROOM = "這台裝置的瀏覽器存不下了，先到「我的教材」刪掉用不到的遊戲";

/** 遊戲取名字的視窗：設定卡存一場、「我的教材」改名共用。按了才掛載 */
export function GameNameDialog({ heading, description, initial, check, submit, onSave, onClose }: {
  heading: string;
  description: string;
  initial: string;
  /** 打字時就看：這個名字存進去會怎樣，或為什麼不能存 */
  check: (title: string) => { note?: string; error?: string };
  submit: (title: string) => string;
  /** 沒存成回原因 */
  onSave: (title: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const id = useId();
  const { note, error } = check(title);
  const problem = failed ?? error;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-card max-w-md rounded-2xl">
        <DialogTitle className="text-h3 text-ink">{heading}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            // portal 出來的表單，送出事件仍會往設定卡冒泡
            event.stopPropagation();
            if (busy || error || !title.trim()) return;
            setBusy(true);
            setFailed(await onSave(title.trim()));
            setBusy(false);
          }}
        >
          <div className="space-y-1.5">
            <label htmlFor={id} className="text-ink text-sm font-semibold">
              遊戲名稱
            </label>
            <Input
              id={id}
              value={title}
              maxLength={MAX_GAME_TITLE}
              placeholder="例如：三年二班數學"
              autoComplete="off"
              aria-invalid={!!problem}
              aria-describedby={`${id}-note`}
              onChange={(e) => {
                setTitle(e.target.value);
                setFailed(null);
              }}
              className="h-12 text-base"
            />
            <p id={`${id}-note`} aria-live="polite" className={cn("min-h-6 text-sm leading-[1.7]", problem ? "text-danger-ink" : "text-muted-foreground")}>
              {problem ?? note}
            </p>
          </div>
          <div className="flex justify-end">
            <Button type="submit" size="lg" className={cn("rounded-full px-6 font-bold", PRESS)} disabled={busy || !title.trim() || !!error}>
              {busy ? "存檔中…" : submit(title)}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** 設定卡「存成我的遊戲」。名字跟這個單元存過的一樣就是更新那一場 */
export function SaveGameDialog({ config, onClose }: { config: ShareConfig; onClose: () => void }) {
  const { games, opened, saveGame } = useGameLibrary();
  const router = useRouter();
  // 取打開那一刻的設定
  const [snapshot] = useState(config);
  const { unit } = snapshot;
  const last = games.find((g) => g.id === opened[unit]);
  const target = (title: string) => (last && last.title === title.trim() ? last : sameNamed(games, unit, title));

  const save = async (title: string) => {
    const draft = await gameDraft(snapshot, title).catch(() => null);
    if (!draft) return "這份設定存不起來，請檢查每一欄再試一次";
    const old = target(title);
    // 伺服器收不下的一份會讓整個帳號都不能同步，這裡先擋；多留的是 id 與時間
    if (JSON.stringify(draft).length + 200 > MAX_ITEM_BYTES) return unit === "memory" ? "圖片過大，請減少照片再存" : "內容過大，請減少一些再存";
    if (!saveGame({ ...draft, id: old?.id })) return NO_ROOM;
    track("save-game", { unit });
    // 骰子、計時器這些頁面沒有題庫與名單，同步還沒開始
    if (useSyncState.getState().user) void import("@/lib/library/sync").then((m) => m.watch()).catch(() => {});
    toast.success(old ? `已更新「${title}」` : `已存成「${title}」`, { position: "top-center", duration: 6_000, action: { label: "看我的遊戲", onClick: () => router.push("/my/games") } });
    onClose();
    return null;
  };

  return (
    <GameNameDialog
      heading="存成我的遊戲"
      description="記住現在的設定，下次從「我的教材」點一下就打開。"
      initial={last?.title ?? ""}
      submit={(title) => (target(title) ? "更新" : "儲存")}
      check={(title) => {
        if (title.trim() && target(title)) return { note: "這場存過了，會換成現在的設定。" };
        if (gameFull(games)) return { error: `我的遊戲最多 ${MAX_GAMES} 場，先到「我的教材」刪掉用不到的` };
        return { note: snapshot.bankId ? "之後改了題庫，這場會用新的題目。" : undefined };
      }}
      onSave={save}
      onClose={onClose}
    />
  );
}

export function RenameGameDialog({ game, onClose }: { game: Game; onClose: () => void }) {
  const { games, saveGame } = useGameLibrary();
  return (
    <GameNameDialog
      heading="改名"
      description="設定和題庫都不變。"
      initial={game.title}
      submit={() => "儲存"}
      check={(title) => {
        const same = sameNamed(games, game.unit, title);
        return same && same.id !== game.id ? { error: `已經有「${title.trim()}」了，換一個名稱` } : {};
      }}
      onSave={async (title) => {
        // 開著視窗時可能同步到新的內容，拿現在的那份改
        const now = useGameLibrary.getState().games.find((g) => g.id === game.id) ?? game;
        if (title !== now.title && !saveGame({ ...now, title })) return NO_ROOM;
        onClose();
        return null;
      }}
      onClose={onClose}
    />
  );
}
