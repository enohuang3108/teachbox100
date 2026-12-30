"use client";

import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { Button } from "@/components/atoms/shadcn/button";
import { PlayCount } from "@/components/molecules/PlayCount";
import { AccessMenu, AccessRow, ROW_ACTION } from "@/components/my/AccessMenu";
import { LinkCard } from "@/components/organisms/LinkCard";
import { levelOf, MIN_SHARED, type Level, type Sharing } from "@/lib/library/bank-code";
import { changeSharing } from "@/lib/library/follow";
import { updateBank } from "@/lib/lessons/publish";
import type { SavedBank } from "@/lib/questions/library";
import { cn } from "@/lib/utils";
import { QrCode } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type Share = Sharing["banks"][string];
export const BANK_LEVELS: Level[] = ["private", "link", "public"];
/** 題目不夠時不能公開；給朋友的不限 */
export const FEW = { public: `滿 ${MIN_SHARED} 題才能公開` };
/** 要等管理者，自己打不開 */
export const LOCKED: Record<string, string> = { hidden: "有人檢舉，管理者還在看", removed: "內容有問題，不能公開或分享" };

/** 公開之前問一次：公開的是所有人，題目裡不能有個資 */
export const AskPublic = ({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) => (
  <ConfirmDialog
    open
    title="要公開這份題庫嗎？"
    description="所有人都能搜尋和使用。請先確認題目裡沒有學生姓名、電話等個人資料。"
    cancel="先不要"
    confirm="公開"
    onCancel={onCancel}
    onConfirm={onConfirm}
  />
);

/** 一份題庫給誰用：問完再改。清單與分享視窗共用 */
function useBankAccess(bank: SavedBank, share: Share) {
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState<Level | null>(null);
  const level = levelOf(share);
  const change = async (next: Level) => {
    setAsking(null);
    setSaving(true);
    try {
      const now = levelOf((await changeSharing({ bankId: bank.id, level: next })).banks[bank.id]);
      if (now !== next) toast.error("這份內容被檢舉或下架，現在不能公開或分享");
    } catch {
      toast.error("沒有改成，請檢查網路再試一次");
    }
    setSaving(false);
  };
  return {
    level,
    menu: (
      <AccessMenu
        name={bank.title}
        level={level}
        levels={BANK_LEVELS}
        why={bank.questions.length - bank.off.length < MIN_SHARED ? FEW : {}}
        busy={saving}
        // 只給連結的不用問；公開、收回都會影響別人
        onPick={(next) => (next === "link" ? void change(next) : setAsking(next))}
      />
    ),
    confirm:
      asking === "public" ? (
        <AskPublic onCancel={() => setAsking(null)} onConfirm={() => void change("public")} />
      ) : (
        asking === "private" && (
          <ConfirmDialog
            open
            title="要改成只有自己嗎？"
            description="連結和代碼馬上不能用。已經加入的人，會留著最後一版。"
            cancel="取消"
            confirm="只有自己"
            onCancel={() => setAsking(null)}
            onConfirm={() => void change("private")}
          />
        )
      ),
  };
}

/** 清單上每一份題庫最下面那一列 */
export function BankAccess({ bank, share }: { bank: SavedBank; share: Share }) {
  const { level, menu, confirm } = useBankAccess(bank, share);
  const [showing, setShowing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const update = () => {
    setUpdating(true);
    void updateBank(bank.id).finally(() => setUpdating(false));
  };
  const behind = level !== "private" && !!share.behind;
  const locked = LOCKED[share.reason ?? ""];
  if (locked)
    return (
      <AccessRow>
        <span className="text-ink-soft pl-3 font-bold md:pl-3">{share.reason === "removed" ? "已下架" : "已隱藏"}</span>
        <span className="text-warning-ink">{locked}</span>
      </AccessRow>
    );
  return (
    <AccessRow
      actions={
        share.open && (
          <>
            {behind && (
              <Button variant="ghost" disabled={updating} onClick={update} className={cn(ROW_ACTION, "text-warning-ink")}>
                更新內容
              </Button>
            )}
            <Button variant="ghost" aria-label={`${bank.title}的 QR code 與連結`} onClick={() => setShowing(true)} className={ROW_ACTION}>
              <QrCode className="size-4" aria-hidden />
              QR code
            </Button>
          </>
        )
      }
    >
      {menu}
      {share.open && <PlayCount n={share.plays} className="text-ink-soft font-bold" />}
      {confirm || (showing && level !== "private" && <BankLinkCard bank={bank} share={share} access={menu} busy={updating} onUpdate={behind ? update : undefined} onClose={() => setShowing(false)} />)}
    </AccessRow>
  );
}

const BankLinkCard = ({ bank, share, access, ...rest }: { bank: SavedBank; share: Share; access: React.ReactNode; busy: boolean; onUpdate?: () => void; onClose: () => void }) => (
  <LinkCard
    {...rest}
    note={rest.onUpdate && "內容改過了，別人看到的還是舊的。"}
    title={bank.title}
    facts={[{ label: "題庫代碼", value: <span className="font-mono text-base tracking-widest select-all">{share.code}</span> }]}
    qr="題庫的 QR code"
    link={{ state: "ok", url: `${location.origin}/b/${share.code}` }}
    access={access}
  />
);
