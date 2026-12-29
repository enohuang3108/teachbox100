"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Axe, LocateFixed } from "lucide-react";
import RailLite, { RailLiteCanvas } from "@/components/rail-rush-lite/RailLite";
import { setFirstMap } from "@/components/rail-rush-lite/unit";
import { STAGE_COLORS } from "@/components/home/stage";
import { ZhuyinFontController } from "@/components/atoms/ZhuyinFontController";
import { ConnectionNote, JoinGate } from "@/components/organisms/JoinGate";
import { TeamQuestion, TeamQuestionCard } from "@/components/organisms/TeamQuestionCard";
import { UnitFont } from "@/components/templates/UnitFont";
import { warmSignaling } from "@/lib/live-room";
import type { Cell, Game } from "@/lib/rail-rush/game";
import { joinRoom, sendAnswer, sendPull, sendTap, setNoteHandler, stayInRoom, useRailRoom, type Ask, type Verdict } from "@/lib/rail-rush/room";
import { colorOf, gameKey, unpackGame, type Snapshot } from "@/lib/rail-rush/team";
import { PLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { MapGrid, SupplyMarks } from "./MapGrid";
import { ResourceHint } from "./ResourceHint";
import { CHIP, Materials, SpokenStatus } from "./StageStatus";
import { HALF_W, VIEW_ASPECT, cellOffset } from "./view";

/** 平板上一格至少多寬：手指點得準 */
const MIN_CELL = 64;
/** 手指移動超過這麼多才算拖，不然是點 */
const DRAG_PX = 8;
/** 答錯停久一點，看得完正確答案 */
const FEEDBACK_MS = { correct: 900, wrong: 2500 };
/** 進場的鏡頭搖到定位要多久：這段時間按鈕格對不上 */
const CRANE_MS = 2700;
const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

/** 全線通車多人：學生的平板。整個場景看得到、拖得動，點樹或石頭在下半部答自己的題目 */
export function TabletPage() {
  return (
    <>
      <UnitFont />
      <JoinGate title="加入全線通車" image="/images/covers/cutout/rail-rush.webp" warm={warmSignaling} onJoin={joinRoom}>
        {(name, code) => <Tablet name={name} code={code} />}
      </JoinGate>
    </>
  );
}

function Tablet({ name, code }: { name: string; code: string }) {
  const { connected, relay, player, snapshot } = useRailRoom();
  useEffect(stayInRoom, []);
  const board = snapshot && gameKey(snapshot);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 倒數每秒都換一份 snapshot，局面沒變就沿用同一個 game
  const game = useMemo(() => snapshot && unpackGame(snapshot), [board]);
  const waiting = !snapshot || snapshot.scene === "lobby" || !game;

  return (
    <main className="relative h-svh overflow-clip overscroll-none select-none">
      {snapshot && <ZhuyinFontController forced={snapshot.zhuyin} />}
      {!waiting && <TabletStage snapshot={snapshot} game={game} color={colorOf(Math.max(0, player))} live={connected} />}
      {(waiting || !connected) && (
        <div className={cn("absolute inset-0 z-10 grid place-items-center p-6", !waiting && "bg-paper/80")} style={waiting ? { backgroundColor: STAGE_COLORS[0] } : undefined}>
          <div className="flex max-w-sm flex-col items-center gap-4 text-center">
            {connected && player >= 0 ? (
              <>
                <Axe aria-hidden className="size-20 rounded-3xl border-2 border-ink p-4" style={{ backgroundColor: colorOf(player) }} />
                <h1 className="text-h1 text-ink">{name}，已經加入了</h1>
                <p className="text-body-lg text-ink-soft">這是你的工具顏色。等老師按開始。</p>
              </>
            ) : (
              <ConnectionNote relay={relay} code={code} />
            )}
          </div>
        </div>
      )}
    </main>
  );
}

function TabletStage({ snapshot, game, color, live }: { snapshot: Snapshot; game: Game; color: string; live: boolean }) {
  const { scene, countdown, hold, paused, ended } = snapshot;
  const frame = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  // 畫布要接手的第一張地圖，只在掛上那一刻給
  useState(() => setFirstMap(game));

  // ---------- 看哪裡 ----------
  const unit = Math.max(MIN_CELL, size.width / (2 * HALF_W));
  const [look, setLook] = useState({ x: 0, y: 0 });
  const lookNow = useRef(look);
  lookNow.current = look;
  const gliding = useRef(0);
  const clamp = useCallback(
    (p: { x: number; y: number }) => {
      // 最外圈的樹石也要拖得進畫面；答題時往下多讓四分之一個畫面，題目才不會蓋住最下排
      const x = Math.max(unit * 11, unit * 15.5 - size.width / 2), up = Math.max(unit * 7, unit * 11.5 - size.height / 2);
      const down = asking.current ? unit * 10.5 + size.height / 4 : up;
      return { x: Math.max(-x, Math.min(x, p.x)), y: Math.max(-up, Math.min(down, p.y)) };
    },
    [unit, size],
  );
  const glideTo = useCallback(
    (point: { x: number; y: number }) => {
      cancelAnimationFrame(gliding.current);
      const from = lookNow.current, to = clamp(point);
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches, since = performance.now();
      const step = (now: number) => {
        const k = still ? 1 : Math.min(1, (now - since) / 350), e = 1 - (1 - k) ** 3;
        setLook({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e });
        if (k < 1) gliding.current = requestAnimationFrame(step);
      };
      gliding.current = requestAnimationFrame(step);
    },
    [clamp],
  );
  /** 滑過去看某一格；lift 是往上讓多少，題目才不會蓋住它 */
  const glide = useCallback(
    (cell: Cell, lift = 0) => {
      const at = cellOffset(cell, unit);
      glideTo({ x: at.x, y: at.y + lift });
    },
    [glideTo, unit],
  );
  useEffect(() => () => cancelAnimationFrame(gliding.current), []);

  useEffect(() => {
    const el = frame.current!;
    const observer = new ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const end = game.path[game.path.length - 1];
  const measured = size.width > 0;
  // 換地圖、轉方向時回到軌道盡頭
  useEffect(() => {
    if (measured) glide(end, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measured, game.goal, unit]);

  const drag = useRef<{ x: number; y: number; from: { x: number; y: number }; moved: boolean } | null>(null);
  /** 剛拖完放手的那一下不算點 */
  const dragged = useRef(false);

  // ---------- 題目 ----------
  const [ask, setAsk] = useState<Ask | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [late, setLate] = useState(false);
  const asking = useRef(ask);
  asking.current = ask;
  useEffect(() => {
    setNoteHandler((note) => {
      if (note.type === "ask") {
        setVerdict(null);
        setLate(false);
        setAsk(note);
      } else if (note.type === "verdict") {
        if (asking.current?.id === note.id) setVerdict(note);
      } else if (note.type === "drop" && asking.current?.id === note.id) {
        setAsk(null);
        setLate(true);
      }
    });
    return () => setNoteHandler(null);
  }, []);
  useEffect(() => {
    if (!verdict) return;
    const id = setTimeout(() => {
      setAsk(null);
      setVerdict(null);
    }, FEEDBACK_MS[verdict.correct ? "correct" : "wrong"]);
    return () => clearTimeout(id);
  }, [verdict]);
  useEffect(() => {
    if (!late) return;
    const id = setTimeout(() => setLate(false), 2500);
    return () => clearTimeout(id);
  }, [late]);
  // 斷線時老師那邊已經放開這一格
  useEffect(() => {
    if (live) return;
    setAsk(null);
    setVerdict(null);
  }, [live]);

  const target = ask && game.obstacles.find((o) => o.id === ask.id);
  const targetCell = target?.cell;
  useEffect(() => {
    if (targetCell) glide(targetCell, size.height / 4);
    // 題目收起來：看到地圖外面的空地就滑回來
    else if (!ask && clamp(lookNow.current).y !== lookNow.current.y) glideTo(lookNow.current);
    // 只在換題時對準一次，之後學生可以自己拖開
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask?.id]);

  const jobKey = JSON.stringify(snapshot.jobs);
  const work = useMemo(() => (JSON.parse(jobKey) as Snapshot["jobs"]).map(([id, player]) => ({ id, color: colorOf(player) })), [jobKey]);
  const busy = useMemo(() => new Set(work.map((w) => w.id)), [work]);

  // 進場的鏡頭還在搖，格子先不出現；每一關都有倒數，中途加入的才需要另外等
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSettled(true), CRANE_MS);
    return () => clearTimeout(id);
  }, []);

  const onTap = useCallback((cell: Cell) => {
    if (dragged.current) return;
    sendTap(cell);
  }, []);
  const onPull = useCallback((cell: Cell) => {
    if (!dragged.current) sendPull(cell);
  }, []);

  const width = Math.round(2 * HALF_W * unit), height = Math.round(width / VIEW_ASPECT);
  const left = Math.round((size.width - width) / 2 - look.x), top = Math.round((size.height - height) / 2 - look.y);
  const playing = scene === "play";
  const shown = playing && settled && countdown === 0;

  return (
    <div
      ref={frame}
      className="absolute inset-0 touch-none"
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        cancelAnimationFrame(gliding.current);
        dragged.current = false;
        drag.current = { x: e.clientX, y: e.clientY, from: lookNow.current, moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !e.isPrimary) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.moved && Math.hypot(dx, dy) < DRAG_PX) return;
        d.moved = dragged.current = true;
        setLook(clamp({ x: d.from.x - dx, y: d.from.y - dy }));
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <RailLiteCanvas started />
      {/* 地圖框的位置就是鏡頭的位置：3D 照它對齊 */}
      <div className="absolute inset-0" inert={paused || !live}>
        <div ref={map} className="@container absolute" style={{ left, top, width, height }}>
          {shown && <SupplyMarks game={game} />}
          <MapGrid game={game} visible={shown} busy={busy} onTap={onTap} onPull={onPull} />
          <ResourceHint game={game} active={shown && !paused} busy={!!ask} />
        </div>
      </div>
      {measured && (
        <RailLite
          game={game}
          stepMs={snapshot.stepMs}
          scene={scene === "lobby" ? "ready" : scene}
          work={work}
          paused={paused}
          play={map}
          insets={NO_INSETS}
          at={`${left},${top},${width}`}
        />
      )}

      {playing && (
        <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-10 flex flex-wrap justify-center gap-2 px-3">
          <p className={cn(CHIP, "inline-flex items-center gap-2")}>
            <span aria-hidden className="size-5 rounded-full border-2 border-ink" style={{ backgroundColor: color }} />
            我的顏色
          </p>
          <Materials game={game} />
          <SpokenStatus game={game} countdown={countdown} hold={hold} />
          {late && <p role="status" className={CHIP}>時間到，這一格放開了</p>}
        </div>
      )}

      {playing && !ask && settled && (
        <button type="button" aria-label="回到軌道盡頭" className={cn(PLAY_BTN, "absolute right-4 bottom-4 z-10")} onClick={() => glide(end)}>
          <LocateFixed aria-hidden size={22} />
        </button>
      )}

      {ask && playing && (
        <div
          className="@container absolute inset-x-0 bottom-0 z-10 max-h-[55%] touch-auto overflow-y-auto p-3 pt-6"
          // 題目上的手指不要拖動地圖
          onPointerDown={(e) => e.stopPropagation()}
          inert={paused || !live}
        >
          <TeamQuestionCard side="red" color={color} name="我的" hideName className="mx-auto max-w-3xl shadow-lg">
            <TeamQuestion
              side="red"
              color={color}
              name=""
              question={{ ...ask.question, answer: verdict?.answer, explanation: verdict?.explanation }}
              options={ask.question.options}
              disabled={verdict !== null}
              feedback={verdict}
              message={verdict?.correct ? "答對了！" : "答錯了，再點一次換一題"}
              onAnswer={(choice) => sendAnswer(ask.id, choice)}
            />
          </TeamQuestionCard>
        </div>
      )}

      {playing && countdown > 0 && (
        <p key={countdown} className="territory-count pointer-events-none absolute inset-0 z-10 m-auto grid size-40 place-items-center rounded-3xl bg-paper/80 font-display text-8xl font-extrabold text-ink">
          {countdown}
        </p>
      )}
      {(paused || ended) && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-paper/60">
          <p role="status" className={cn(CHIP, "px-8 py-3 text-h2")}>
            {ended ? (snapshot.status === "won" ? "全線通車！" : "闖關失敗，等老師再開一次") : "暫停中"}
          </p>
        </div>
      )}
    </div>
  );
}
