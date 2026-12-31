"use client";

import { Button } from "@/components/atoms/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/atoms/shadcn/dialog";
import {
  renewCode,
  useBuzzStore,
} from "@/lib/scoreboard/buzz";
import { RelayNote, RoomInvite } from "@/components/organisms/RoomInvite";
import { useEffect, useState } from "react";

/** 已經自動彈過 QR 的房號 */
let shownFor: string | null = null;

/** 開了連線之後才出現：QR、房號、已報到的名單 */
export function BuzzPanel() {
  const code = useBuzzStore((s) => s.code);
  const enabled = useBuzzStore((s) => s.enabled);
  const players = useBuzzStore((s) => s.players);
  const raised = useBuzzStore((s) => s.raised);
  const relay = useBuzzStore((s) => s.relay);
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    if (!code) return;
    // 只有「剛開好房」才自動攤開 QR。這個面板每次開設定都重新掛載，
    // 用模組層級的 shownFor 記住已經彈過哪個房號，才不會每次進設定都跳一次。
    if (shownFor !== code) {
      shownFor = code;
      setShowQr(true);
    }
  }, [code]);

  if (!enabled || !code) return null;

  return (
    <div className="flex flex-col gap-3">
      {/* QR 開在對話框裡：投影出去要讓最後一排也掃得到，塞在側邊欄太小 */}
      <Dialog open={showQr} onOpenChange={setShowQr}>
        <DialogTrigger asChild>
          <Button className="self-start">秀出 QR code</Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>掃描加入搶答</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 pb-2">
            <RoomInvite what="搶答" path="/scoreboard/join" code={code} relay={relay} players={players} raised={raised} />
          </div>
        </DialogContent>
      </Dialog>

      <RelayNote relay={relay} />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-ink text-lg font-bold tracking-[0.2em] tabular-nums">
          {code}
        </span>
        {/* 換班上課才需要：舊房號作廢，已連著的學生要重掃 */}
        <button
          type="button"
          onClick={renewCode}
          className="text-ink-soft hover:text-ink text-sm underline underline-offset-4 transition-colors duration-150 ease-out"
        >
          重新建立房間
        </button>
      </div>

      <div className="text-ink-soft text-sm leading-[1.75]">
        已加入 {players.length} 人
        {players.length > 0 && (
          <span className="text-ink">
            ：{players.map((p) => p.name).join("、")}
          </span>
        )}
      </div>
    </div>
  );
}
