"use client";

import { RosterPicker } from "@/components/organisms/RosterPicker";
import { MAX_TEAMS, MIN_TEAMS, flagColor } from "@/lib/scoreboard/rules";
import { DUEL_NAMES, useScoreboardStore, type Mode } from "@/lib/scoreboard/store";
import { OptionPills } from "@/components/molecules/OptionPills";
import { Switch } from "@/components/atoms/shadcn/switch";
import { Badge } from "@/components/atoms/shadcn/badge";
import { DialogDescription } from "@/components/atoms/shadcn/dialog";
import { StepSetup } from "@/components/organisms/StepSetup";
import { parseNames } from "@/lib/rosters/library";
import { Users } from "lucide-react";
import { Input } from "@/components/atoms/shadcn/input";
import { useState } from "react";
import { BuzzPanel } from "./BuzzPanel";
import { closeRoom, openRoom, useBuzzStore } from "@/lib/scoreboard/buzz";

const MODES: { value: Mode; label: string; hint: string }[] = [
  { value: "groups", label: "多組", hint: "每組一格，點一下就加分，領先的那格變黃。" },
  { value: "duel", label: "兩隊 PK", hint: "左右兩隊用一塊大的翻頁記分牌，0 到 99 分。" },
];

/** 設定卡：多組還是兩隊 PK、幾組、組名、要不要連線搶答。設定頁與計分中共用，改了馬上生效 */
export function SetupPanel({ startLabel, onStart }: { startLabel: string; onStart: () => void }) {
  const { mode, duel, teams, step, setMode, setDuelName, setTeamCount, setNames } = useScoreboardStore();
  const [draft, setDraft] = useState(() => teams.map((t) => t.name).join("\n"));
  const pk = mode === "duel";
  const linked = useBuzzStore((s) => s.enabled);
  const [linking, setLinking] = useState(false);
  /** 開房失敗（連線模組載不下來）。不講的話開關只會自己彈回去，老師不知道發生什麼事 */
  const [linkError, setLinkError] = useState(false);

  const [countText, setCountText] = useState(String(teams.length));
  const applyCount = (n: number) => {
    setTeamCount(n);
    const next = useScoreboardStore.getState().teams;
    setCountText(String(next.length));
    setDraft(next.map((t) => t.name).join("\n"));
  };

  const applyNames = (text = draft) => {
    setDraft(text);
    const names = parseNames(text);
    if (names.length < MIN_TEAMS) return;
    setNames(names);
    setCountText(String(useScoreboardStore.getState().teams.length));
  };

  return (
    <StepSetup
      tabs
      title="計分板設定"
      startLabel={startLabel}
      share={{
        unit: "scoreboard",
        // 分享的是框裡正在打的名單，還沒失焦套用的也算
        setup: { mode, names: pk ? duel.map((t) => t.name) : parseNames(draft), step },
      }}
      onStart={() => {
        // textarea 沒失焦就直接按開始，名單也要吃進去
        if (!linked && !pk) applyNames();
        onStart();
      }}
      steps={[
        {
          key: "teams",
          label: "組別",
          icon: Users,
          summary: pk ? "兩隊 PK" : linked ? "連線搶答" : `${teams.length} 組`,
          content: (
            <section className="space-y-6">
              <header className="space-y-3">
                <h3 className="text-h3 text-ink">怎麼計分？</h3>
                <OptionPills name="scoreboard-mode" value={mode} onChange={setMode} options={MODES} />
                <DialogDescription>{MODES.find((m) => m.value === mode)!.hint}</DialogDescription>
              </header>

              {pk && (
                <fieldset className="grid grid-cols-2 gap-3">
                  <legend className="mb-3 text-sm font-semibold text-ink">隊名</legend>
                  {duel.map((t, i) => (
                    <label key={t.id} className="flex items-center gap-2">
                      <span aria-hidden className="size-4 shrink-0 rounded-[0.3rem]" style={{ background: flagColor(i) }} />
                      <Input
                        aria-label={i ? "右邊隊名" : "左邊隊名"}
                        value={t.name}
                        maxLength={12}
                        onChange={(e) => setDuelName(t.id, e.target.value)}
                        onBlur={() => !t.name.trim() && setDuelName(t.id, DUEL_NAMES[i])}
                        className="bg-background text-base"
                      />
                    </label>
                  ))}
                </fieldset>
              )}

              <div className="flex flex-col gap-3 rounded-2xl border border-border bg-background px-4 py-3.5">
                <label
                  htmlFor="scoreboard-buzz"
                  className="flex cursor-pointer items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                      連線搶答
                      <Badge variant="secondary">BETA</Badge>
                    </div>
                    <span className="mt-0.5 block text-caption text-muted-foreground">
                      {pk
                        ? "學生掃 QR 加入，手機上只有一顆搶答鈕；誰先按，名字就排在記分牌上面。"
                        : linked
                          ? "格數由連線人數決定，學生的名字就是格名。"
                          : "學生掃 QR 加入，手機上只有一顆搶答鈕；組數改由連線人數決定。"}
                    </span>
                  </div>
                  <Switch
                    id="scoreboard-buzz"
                    checked={linked}
                    disabled={linking}
                    className="mt-0.5"
                    onCheckedChange={async (v) => {
                      if (!v) {
                        setLinkError(false);
                        return closeRoom();
                      }
                      setLinking(true);
                      setLinkError(false);
                      // 連線模組是動態載入的，老師電腦離線或網路不穩就會失敗
                      await openRoom()
                        .catch(() => setLinkError(true))
                        .finally(() => setLinking(false));
                    }}
                  />
                </label>
                {linkError && (
                  <p className="rounded-xl bg-danger-soft px-3 py-2 text-caption text-danger-ink">
                    連線功能載入失敗，請確認這台電腦連得上網路，再打開一次。
                  </p>
                )}
                <BuzzPanel />
              </div>

              {!linked && !pk && (
                <>
                  <fieldset className="flex flex-col gap-3">
                    <legend className="text-sm font-semibold text-ink">
                      幾組計分
                    </legend>
                    <div className="flex items-center gap-3">
                      <Input
                        type="number"
                        inputMode="numeric"
                        aria-label="組數"
                        min={MIN_TEAMS}
                        max={MAX_TEAMS}
                        value={countText}
                        onChange={(e) => {
                          setCountText(e.target.value);
                          const n = Number(e.target.value);
                          // 打「12」的途中會先出現「1」，不到下限先不套用，失焦再夾回範圍
                          if (Number.isInteger(n) && n >= MIN_TEAMS)
                            applyCount(n);
                        }}
                        onBlur={() =>
                          applyCount(Number(countText) || MIN_TEAMS)
                        }
                        className="w-24 bg-background text-base tabular-nums"
                      />
                      <span className="text-caption text-muted-foreground tabular-nums">
                        組，{MIN_TEAMS}–{MAX_TEAMS}
                      </span>
                    </div>
                  </fieldset>
                  <fieldset className="flex flex-col gap-3">
                    <legend className="text-sm font-semibold text-ink">
                      組名／姓名
                    </legend>
                    <p className="text-caption text-muted-foreground">
                      一行一個，貼上全班名單就會一人一格。分數不會被清掉。
                    </p>
                    <RosterPicker
                      text={draft}
                      // 預設的「第 1 組…」不是名單
                      starter={teams.every((t, i) => t.name === `第 ${i + 1} 組`) ? draft : ""}
                      onPick={applyNames}
                    />
                    <textarea
                      aria-label="組名，一行一個"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => applyNames()}
                      rows={Math.min(12, Math.max(4, teams.length))}
                      spellCheck={false}
                      className="w-full resize-y rounded-2xl border border-border bg-background px-4 py-3 text-base leading-[1.75] text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    />
                  </fieldset>
                </>
              )}
            </section>
          ),
        },
      ]}
    />
  );
}
