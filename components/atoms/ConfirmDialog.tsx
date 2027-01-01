"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * 會弄丟進度的動作先問一次。用原生 dialog：放在 #game-stage 裡，全螢幕時也看得到，Esc 等於取消。
 */
export function ConfirmDialog({
  open,
  title,
  description,
  cancel,
  confirm,
  onCancel,
  onDismiss = onCancel,
  onConfirm,
  extra,
  danger = false,
  disabled = false,
  children,
}: {
  open: boolean;
  title: string;
  description: string;
  cancel: string;
  confirm: string;
  onCancel: () => void;
  /** 按 Esc、點外面；沒給就跟取消一樣。取消鈕會做別的事時才要分開 */
  onDismiss?: () => void;
  onConfirm: () => void;
  /** 說明下面要勾選的東西 */
  extra?: ReactNode;
  /** 救不回來的動作：確認鈕是紅的 */
  danger?: boolean;
  /** 還不能按確認 */
  disabled?: boolean;
  /** 第三個選項的按鈕，排在取消與確認中間 */
  children?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!open) return dialog.current?.close();
    dialog.current?.showModal();
    // 後面開著的 Radix 視窗會把其他東西都對報讀軟體藏起來，這個疊在最上面，要看得到
    dialog.current?.removeAttribute("aria-hidden");
  }, [open]);
  // 沒打開過就不放內容：關著的 dialog 文字也在伺服器的 HTML 裡，每頁開頭都會多出「要登出嗎？」給搜尋引擎讀。
  // 打開過就留著，關閉那一刻字才不會先消失
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      // 後面有設定卡時，Esc 會先被它攔下來，原生的 cancel 就不會來
      onKeyDown={(event) => event.key === "Escape" && event.defaultPrevented && onDismiss()}
      onClick={(event) => event.target === event.currentTarget && onDismiss()}
      // 後面開著 Radix 的視窗時，它把整頁的滑鼠都關掉了，這裡要自己打開
      className="bg-card text-foreground pointer-events-auto backdrop:bg-ink/40 m-auto w-[min(26rem,calc(100vw-1.5rem))] rounded-2xl"
    >
      {opened && <div className="p-6">
        <p className="text-h3 text-ink">{title}</p>
        <p className="text-body text-ink-soft mt-2">{description}</p>
        {extra}
        <div className="mt-6 flex justify-end gap-2 max-sm:[&>button]:flex-1 max-sm:[&>button]:px-3">
          <Button variant="outline" size="lg" onClick={onCancel}>
            {cancel}
          </Button>
          {children}
          <Button size="lg" variant={danger ? "destructive" : "default"} disabled={disabled} onClick={onConfirm}>
            {confirm}
          </Button>
        </div>
      </div>}
    </dialog>
  );
}

/** 編輯到一半要關掉：題庫與名單的視窗共用 */
export const DiscardDialog = ({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) => (
  <ConfirmDialog open title="還沒儲存，要放棄嗎？" description="剛才改的內容不會留下來。" danger cancel="繼續編輯" confirm="放棄" onCancel={onStay} onConfirm={onLeave} />
);

/** 改了別人正在用的東西，儲存時問一次：現在就給別人看，還是先存自己的 */
export const AskUpdate = ({ where, onLater, onUpdate, onBack }: { where: string; onLater: () => void; onUpdate: () => void; /** 回去繼續改；沒給就跟先不要一樣 */ onBack?: () => void }) => (
  <ConfirmDialog open title="要讓別人也看到新內容嗎？" description={where} cancel="先不要" confirm="更新" onCancel={onLater} onDismiss={onBack} onConfirm={onUpdate} />
);
