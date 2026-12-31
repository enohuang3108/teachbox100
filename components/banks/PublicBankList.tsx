"use client";

import { IconTips } from "@/components/atoms/IconButton";
import { Button } from "@/components/atoms/shadcn/button";
import { Input } from "@/components/atoms/shadcn/input";
import { ReportDialog } from "@/components/banks/ReportDialog";
import { BankFacts } from "@/components/molecules/BankFacts";
import { GradeSubject } from "@/components/molecules/GradeSubject";
import { PlayCount } from "@/components/molecules/PlayCount";
import { Empty, MyShell } from "@/components/my/MyPage";
import { BankViewer } from "@/components/organisms/BankViewer";
import { bankCodeFrom, type BankPage, type SharedBank } from "@/lib/library/bank-code";
import { BankCodeError, joinBank, lookUpBank, previewBank } from "@/lib/library/follow";
import { MAX_QUERY, NO_GRADE, placeLabel, UNSORTED, type PublicBank, type PublicPage, type PublicSearch } from "@/lib/library/public";
import { findPublic, keepPage, keptPage } from "@/lib/library/public-client";
import { useSyncState } from "@/lib/library/state";
import { activeQuestions, useQuestionLibrary } from "@/lib/questions/library";
import { DIFFICULTIES, difficultyOf } from "@/lib/questions/types";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";
import { Check, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/** 按了才載入 */
const FindToolsDialog = dynamic(() => import("@/components/organisms/FindToolsDialog").then((m) => m.FindToolsDialog), { ssr: false });

const PRESS = "transition-[background-color,transform] duration-hover ease-out active:scale-[0.97]";
const SORTS = [
  { value: "plays", label: "最多人玩" },
  { value: "new", label: "最新" },
] as const;
/** 官方題庫是一次放齊的，照先後排沒有意義；老師會先找自己教的年級 */
const OFFICIAL_SORTS = [{ value: "grade", label: "依年級" }, SORTS[0]] as const;
const KINDS = [
  { official: false, label: "全部" },
  { official: true, label: "108 課綱" },
];
type Filter = Omit<PublicSearch, "after">;

/** 用代碼查到的整份題庫，排成清單上的一列。局數要從清單才拿得到 */
const listed = ({ id, code, title, author, grade, subject, questions }: SharedBank): PublicBank => ({
  id, code, title, author,
  grade: grade ?? NO_GRADE,
  subject: subject ?? UNSORTED,
  counts: Object.fromEntries(DIFFICULTIES.map((d) => [d, questions.filter((q) => difficultyOf(q) === d).length])) as PublicBank["counts"],
  plays: 0,
});

/**
 * 共享題庫：左欄找，右欄清單；手機由上往下排。遊戲設定的對話框（SharedBanksDialog）給 onUse：
 * 搜尋固定在上面、清單自己捲，加入就直接選用。
 */
export function PublicBankList({ onUse }: { onUse?: (id: string) => void }) {
  const [typed, setTyped] = useState("");
  const [filter, setFilter] = useState<Filter>({ query: "", grade: null, subject: null, official: false, sort: "plays" });
  /** 結果記著是哪一組條件的：條件一改，舊結果就當成還在找 */
  const [found, setFound] = useState<{ filter: Filter; page: PublicPage | null }>();
  /** 打的字像題庫代碼時查到的那一份，或查不到的原因；記著是哪個代碼的，改了字就不算 */
  const [byCode, setByCode] = useState<{ code: string; bank?: PublicBank; error?: string; missing?: boolean }>();
  const code = bankCodeFrom(typed);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(false);
  const [dialog, setDialog] = useState<{ kind: "view" | "report"; bank: PublicBank } | { kind: "play" } | null>(null);
  /** 預覽過的題目，一批一批接上去；關掉再開不用重拿 */
  const [read, setRead] = useState<Record<string, BankPage>>({});
  const fetching = useRef(new Set<string>());
  const readMore = useCallback(async (bank: Pick<PublicBank, "id" | "code">, from: number) => {
    const key = `${bank.id}:${from}`;
    if (fetching.current.has(key)) return;
    fetching.current.add(key);
    try {
      const got = await previewBank(bank.code, from);
      setRead((all) => {
        const have = all[bank.id];
        // 看到一半作者改了：前後兩批對不起來，從頭來
        if (from && have?.version !== got.version) return Object.fromEntries(Object.entries(all).filter(([id]) => id !== bank.id));
        return { ...all, [bank.id]: { ...got, questions: [...(from ? have.questions : []), ...got.questions] } };
      });
    } finally {
      fetching.current.delete(key);
    }
  }, []);
  const [joining, setJoining] = useState<string | null>(null);
  const banks = useQuestionLibrary((s) => s.banks);
  const mine = useSyncState((s) => s.sharing.banks);

  // 像代碼的先查那一份。搜尋條件會留在網址與紀錄裡，能用的代碼不能進去；沒有這個代碼才當一般的字去找名稱
  useEffect(() => {
    if (!code) return;
    let alive = true;
    const timer = setTimeout(() => {
      lookUpBank(code)
        .then((bank) => {
          if (!alive) return;
          setRead((all) => ({ ...all, [bank.id]: { ...bank, total: bank.questions.length } }));
          setByCode({ code, bank: listed(bank) });
        })
        .catch((error) => {
          if (!alive) return;
          const missing = error instanceof BankCodeError && error.missing;
          setByCode({ code, missing, error: error instanceof BankCodeError ? error.message : "暫時查不到，請稍後再試" });
          if (missing) setFilter((f) => ({ ...f, query: typed.trim().slice(0, MAX_QUERY) }));
        });
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [code, typed]);

  // 打字停下來才找
  useEffect(() => {
    if (code) return;
    const query = typed.trim().slice(0, MAX_QUERY);
    const timer = setTimeout(() => setFilter((f) => (f.query === query ? f : { ...f, query })), 400);
    return () => clearTimeout(timer);
  }, [typed, code]);

  useEffect(() => {
    const kept = keptPage(filter);
    // 記成目前的結果：留的那份過期後，畫面上這份還在
    if (kept) return setFound({ filter, page: kept });
    let alive = true;
    findPublic({ ...filter, after: null })
      .then((page) => {
        keepPage(filter, page);
        if (alive) setFound({ filter, page });
      })
      .catch(() => alive && setFound({ filter, page: null }));
    return () => {
      alive = false;
    };
  }, [filter, attempt]);

  const kept = keptPage(filter);
  const now = found?.filter === filter ? found : kept ? { filter, page: kept } : null;
  const page = now?.page;
  const coded = byCode?.code === code ? byCode : undefined;
  /** 正在看代碼查到的那一份，不是搜尋結果 */
  const onlyCode = code !== null && !coded?.missing;
  const shown = onlyCode ? (coded?.bank ? [coded.bank] : []) : (page?.banks ?? []);
  const waiting = onlyCode ? !coded : !now;
  const searching = filter.query !== "" || filter.grade !== null || filter.subject !== null || filter.official;

  const loadMore = async () => {
    if (!now || !page?.next) return;
    setLoading(true);
    try {
      const more = await findPublic({ ...filter, after: page.next });
      // 局數寫回時順序會動，換頁可能又遇到看過的
      const seen = new Set(page.banks.map((b) => b.id));
      const all = { banks: [...page.banks, ...more.banks.filter((b) => !seen.has(b.id))], next: more.next };
      keepPage(filter, all);
      setFound({ filter, page: all });
    } catch {
      toast.error("暫時拿不到更多，請稍後再試");
    }
    setLoading(false);
  };

  const join = async (bank: PublicBank) => {
    setJoining(bank.id);
    try {
      const got = await lookUpBank(bank.code);
      const id = joinBank(got);
      if (id) {
        track("join-bank", { questions: got.questions.length });
        toast(`已加入「${got.title}」`);
        onUse?.(id);
      }
    } catch (error) {
      toast.error(error instanceof BankCodeError ? error.message : "沒有加入，請稍後再試");
    }
    setJoining(null);
  };

  const isMine = (bank: PublicBank) => Object.values(mine).some((m) => m.code === bank.code);
  const isJoined = (bank: PublicBank) => banks.some((b) => b.id === bank.id);

  /** 自己的那份就在這台，不用跟伺服器拿 */
  const ownQuestions = (bank: PublicBank) => {
    const own = banks.find((b) => mine[b.id]?.code === bank.code);
    return own && activeQuestions(own);
  };
  const viewed = dialog?.kind === "view" ? dialog.bank : null;
  const got = viewed && read[viewed.id];
  const local = viewed && ownQuestions(viewed);
  const [viewId, viewCode, have] = [viewed?.id, viewed?.code, got?.questions.length ?? 0];
  // 點開、或看到一半作者改了要從頭來：拿第一批
  useEffect(() => {
    if (!viewId || !viewCode || have || local) return;
    readMore({ id: viewId, code: viewCode }, 0).catch((error) => {
      setDialog((d) => (d?.kind === "view" && d.bank.id === viewId ? null : d));
      toast.error(error instanceof BankCodeError ? error.message : "暫時打不開，請稍後再試");
    });
  }, [viewId, viewCode, have, local, readMore]);
  const total = got?.total ?? 0;
  const onMore = useCallback(() => {
    if (viewId && viewCode && have < total) readMore({ id: viewId, code: viewCode }, have).catch(() => toast.error("後面的題目暫時拿不到，請稍後再試"));
  }, [viewId, viewCode, have, total, readMore]);

  /** 還沒加入是「加入我的題庫」，加過的開目錄選遊戲 */
  const action = (bank: PublicBank, long = false) => {
    const own = isMine(bank) ? banks.find((b) => mine[b.id]?.code === bank.code)?.id : isJoined(bank) ? bank.id : undefined;
    if (isMine(bank) && !(onUse && own)) return null;
    const pill = cn("h-11 shrink-0 rounded-full px-4 text-base font-extrabold", PRESS);
    if (onUse && own)
      return (
        <Button aria-label={`使用${bank.title}`} onClick={() => onUse(own)} className={cn(pill, "bg-ink text-paper hover:bg-ink/85")}>
          使用
        </Button>
      );
    return isJoined(bank) ? (
      <Button aria-label={`去玩${bank.title}`} onClick={() => setDialog({ kind: "play" })} className={cn(pill, "bg-paper text-ink ring-ink/15 hover:bg-sand ring-1")}>
        去玩
      </Button>
    ) : (
      <Button disabled={joining !== null} aria-label={`把${bank.title}加入我的題庫`} onClick={() => void join(bank)} className={cn(pill, "bg-ink text-paper hover:bg-ink/85")}>
        <Plus className="size-4" aria-hidden />
        {joining === bank.id ? "加入中…" : long ? "加入我的題庫" : <span>加入<span className="max-sm:hidden">我的題庫</span></span>}
      </Button>
    );
  };

  const search = (
    <div className="space-y-2">
      <Input
        type="search"
        aria-label="找題庫或輸入題庫代碼"
        placeholder="找題庫或輸入題庫代碼"
        value={typed}
        maxLength={200}
        onChange={(e) => setTyped(e.target.value)}
        className="bg-paper ring-ink/15 h-12 rounded-full border-0 px-5 text-base ring-1 md:text-base"
      />
      <GradeSubject any={["全部年級", "全部科目"]} unsorted grade={filter.grade} subject={filter.subject} onChange={(next) => setFilter((f) => ({ ...f, ...next }))} />
    </div>
  );
  const tabs = (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div role="group" aria-label="分類" className="bg-sand inline-flex rounded-full p-[3px]">
        {KINDS.map(({ official, label }) => (
          <button
            key={label}
            type="button"
            aria-pressed={filter.official === official}
            onClick={() => setFilter((f) => (f.official === official ? f : { ...f, official, sort: official ? "grade" : "plays" }))}
            className={cn("focus-visible:ring-ring h-9 cursor-pointer rounded-full px-4 text-sm font-extrabold outline-none focus-visible:ring-2", PRESS, filter.official === official ? "bg-ink text-paper" : "hover:bg-ink/8")}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="group" aria-label="排序" className="flex gap-1">
        {(filter.official ? OFFICIAL_SORTS : SORTS).map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter.sort === value}
            onClick={() => setFilter((f) => ({ ...f, sort: value }))}
            className={cn("focus-visible:ring-ring h-9 cursor-pointer rounded-full px-4 text-sm font-bold outline-none focus-visible:ring-2", PRESS, filter.sort === value ? "bg-sand text-ink" : "text-ink-soft hover:bg-ink/5")}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
  const list = (
    <div aria-busy={waiting}>
      {waiting ? (
        <ul className="space-y-2.5" aria-label="讀取中">
          {[0, 1, 2].map((i) => (
            <li key={i} className="bg-paper/60 ring-ink/5 h-[5.75rem] rounded-2xl ring-1" />
          ))}
        </ul>
      ) : !page && !coded ? (
        <div className="py-10 text-center">
          <p className="text-body text-ink-soft">現在連不上公開題庫。</p>
          <Button
            variant="outline"
            onClick={() => {
              setFound(undefined);
              setAttempt((n) => n + 1);
            }}
            className={cn("mt-4 h-11 rounded-full px-6 font-bold", PRESS)}
          >
            再試一次
          </Button>
        </div>
      ) : shown.length === 0 ? (
        <Empty image="/images/covers/cutout/question-bank.webp" title={coded?.error ?? (searching ? "沒有符合的題庫" : "還沒有公開的題庫")} />
      ) : (
        <>
          <ul className="space-y-2.5">
            {shown.map((bank) => (
              <li key={bank.id} className="bg-paper ring-ink/10 has-[button:first-child:hover]:ring-ink/30 duration-hover flex items-center gap-2 rounded-2xl pr-3 ring-1 transition-shadow md:pr-4">
                <button
                  type="button"
                  aria-label={`預覽${bank.title}`}
                  onClick={() => setDialog({ kind: "view", bank })}
                  className="focus-visible:ring-ring min-w-0 flex-1 cursor-pointer rounded-2xl py-4 pl-5 text-left outline-none focus-visible:ring-2 md:pl-6"
                >
                  <span className="text-h3 line-clamp-2">{bank.title}</span>
                  <span className="text-caption text-ink-soft mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                    <span className="max-w-full truncate">{bank.author}</span>
                    <span>{placeLabel(bank.grade, bank.subject)}</span>
                    <BankFacts counts={bank.counts} />
                    <PlayCount n={bank.plays} />
                    {isMine(bank) && <span className="text-ink font-bold">你的題庫</span>}
                    {isJoined(bank) && (
                      <span className="text-success-ink flex items-center gap-1 font-bold">
                        <Check className="size-3.5" aria-hidden />
                        已加入
                      </span>
                    )}
                  </span>
                </button>
                {action(bank)}
              </li>
            ))}
          </ul>
          {!onlyCode && page?.next && (
            <Button variant="outline" disabled={loading} onClick={() => void loadMore()} className={cn("bg-paper mt-5 h-12 w-full rounded-full font-bold", PRESS)}>
              {loading ? "讀取中…" : "看更多"}
            </Button>
          )}
        </>
      )}
    </div>
  );
  const dialogs = (
    <>
      {dialog?.kind === "view" && (
        <BankViewer
          title={dialog.bank.title}
          description={`${dialog.bank.author}，${placeLabel(dialog.bank.grade, dialog.bank.subject)}`}
          questions={local || got?.questions || null}
          total={local ? undefined : got?.total}
          onMore={have < total ? onMore : undefined}
          onClose={() => setDialog(null)}
          actions={
            <>
              {!isMine(dialog.bank) && (
                <Button variant="ghost" onClick={() => setDialog({ kind: "report", bank: dialog.bank })} className={cn("text-muted-foreground mr-auto h-11 rounded-full", PRESS)}>
                  檢舉
                </Button>
              )}
              {isJoined(dialog.bank) && <span className="text-success-ink px-2 text-sm font-bold">已加入</span>}
              {action(dialog.bank, true)}
            </>
          }
        />
      )}
      {dialog?.kind === "play" && <FindToolsDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === "report" && <ReportDialog bank={dialog.bank} onClose={() => setDialog(null)} />}
    </>
  );

  if (onUse)
    return (
      <>
        <div className="space-y-4 px-5 pb-4 md:px-8">
          {search}
          {tabs}
        </div>
        <div className="bg-muted/40 border-border min-h-0 flex-1 overflow-y-auto border-t px-5 py-4 md:px-8">
          <IconTips>{list}</IconTips>
        </div>
        {dialogs}
      </>
    );
  return (
    <MyShell actions={search}>
      <div className="mb-4">{tabs}</div>
      {list}
      {dialogs}
    </MyShell>
  );
}
