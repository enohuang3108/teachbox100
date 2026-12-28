"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Input } from "@/components/atoms/shadcn/input";
import { ReportDialog } from "@/components/banks/ReportDialog";
import { BankFacts } from "@/components/molecules/BankFacts";
import { GradeSubject } from "@/components/molecules/GradeSubject";
import { PlayCount } from "@/components/molecules/PlayCount";
import { BankViewer } from "@/components/organisms/BankViewer";
import { BankCodeError, joinBank, lookUpBank } from "@/lib/library/follow";
import { MAX_QUERY, placeLabel, type PublicBank, type PublicPage, type PublicSearch } from "@/lib/library/public";
import { findPublic } from "@/lib/library/public-client";
import { useSyncState } from "@/lib/library/state";
import { useQuestionLibrary } from "@/lib/questions/library";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";
import { Check, Plus } from "lucide-react";
import { Link } from "next-view-transitions";
import Image from "next/image";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const PRESS = "transition-[background-color,transform] duration-hover ease-out active:scale-[0.97]";
const LINK = "text-ink focus-visible:ring-ring rounded font-bold underline decoration-1 underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-2";
const SORTS = [
  { value: "plays", label: "最多人玩" },
  { value: "new", label: "最新" },
] as const;
type Filter = Omit<PublicSearch, "after">;

/** 共享題庫：左欄找，右欄清單；手機由上往下排 */
export function PublicBankList() {
  const [typed, setTyped] = useState("");
  const [filter, setFilter] = useState<Filter>({ query: "", grade: null, subject: null, sort: "plays" });
  /** 結果記著是哪一組條件的：條件一改，舊結果就當成還在找 */
  const [found, setFound] = useState<{ filter: Filter; page: PublicPage | null }>();
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(false);
  const [dialog, setDialog] = useState<{ kind: "view" | "report"; bank: PublicBank } | null>(null);
  const [joining, setJoining] = useState<string | null>(null);
  const banks = useQuestionLibrary((s) => s.banks);
  const mine = useSyncState((s) => s.sharing.banks);

  // 打字停下來才找
  useEffect(() => {
    const query = typed.trim();
    const timer = setTimeout(() => setFilter((f) => (f.query === query ? f : { ...f, query })), 400);
    return () => clearTimeout(timer);
  }, [typed]);

  useEffect(() => {
    let alive = true;
    findPublic({ ...filter, after: null })
      .then((page) => alive && setFound({ filter, page }))
      .catch(() => alive && setFound({ filter, page: null }));
    return () => {
      alive = false;
    };
  }, [filter, attempt]);

  const now = found?.filter === filter ? found : null;
  const page = now?.page;
  const searching = filter.query !== "" || filter.grade !== null || filter.subject !== null;

  const loadMore = async () => {
    if (!now || !page?.next) return;
    setLoading(true);
    try {
      const more = await findPublic({ ...filter, after: page.next });
      // 局數寫回時順序會動，換頁可能又遇到看過的
      const seen = new Set(page.banks.map((b) => b.id));
      setFound((f) => (f === now ? { filter, page: { banks: [...page.banks, ...more.banks.filter((b) => !seen.has(b.id))], next: more.next } } : f));
    } catch {
      toast.error("暫時拿不到更多，請稍後再試");
    }
    setLoading(false);
  };

  const join = async (bank: PublicBank) => {
    setJoining(bank.id);
    try {
      const whole = await lookUpBank(bank.code);
      if (joinBank(whole)) {
        track("join-bank", { questions: whole.questions.length });
        toast(`已加入「${whole.title}」`);
      }
    } catch (error) {
      toast.error(error instanceof BankCodeError ? error.message : "沒有加入，請稍後再試");
    }
    setJoining(null);
  };

  const isMine = (bank: PublicBank) => Object.values(mine).some((m) => m.code === bank.code);
  const isJoined = (bank: PublicBank) => banks.some((b) => b.id === bank.id);

  /** 還沒加入是「加入我的題庫」，加過的帶去選遊戲 */
  const action = (bank: PublicBank, long = false) => {
    if (isMine(bank)) return null;
    const pill = cn("h-11 shrink-0 rounded-full px-4 text-base font-extrabold", PRESS);
    return isJoined(bank) ? (
      <Button asChild className={cn(pill, "bg-paper text-ink ring-ink/15 hover:bg-sand ring-1")}>
        <Link href="/#games">去玩</Link>
      </Button>
    ) : (
      <Button disabled={joining !== null} aria-label={`把${bank.title}加入我的題庫`} onClick={() => void join(bank)} className={cn(pill, "bg-ink text-paper hover:bg-ink/85")}>
        <Plus className="size-4" aria-hidden />
        {joining === bank.id ? "加入中…" : long ? "加入我的題庫" : <span>加入<span className="max-sm:hidden">我的題庫</span></span>}
      </Button>
    );
  };

  return (
    <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
      {/* 手機把這一層攤平，補充才排得到清單後面 */}
      <div className="contents lg:sticky lg:top-28 lg:block lg:self-start">
        <div>
          <h1 className="text-hero">共享題庫</h1>
          <p className="text-body text-ink-soft mt-5 text-pretty">老師們出的題庫，加入後每個出題遊戲都能用。</p>
          <div className="mt-5 space-y-2">
            <Input
              type="search"
              aria-label="找題庫"
              placeholder="找題庫"
              value={typed}
              maxLength={MAX_QUERY}
              onChange={(e) => setTyped(e.target.value)}
              className="bg-paper ring-ink/15 h-12 rounded-full border-0 px-5 text-base ring-1 md:text-base"
            />
            <GradeSubject any={["全部年級", "全部科目"]} unsorted grade={filter.grade} subject={filter.subject} onChange={(next) => setFilter((f) => ({ ...f, ...next }))} />
          </div>
        </div>
        <p className="text-muted-foreground order-last text-sm leading-[1.75] lg:mt-10">
          題目由老師自己出，沒有先審過。看到有問題的，打開那份按檢舉。
          <Link href="/my/banks" className={cn(LINK, "mt-1 flex h-9 w-fit items-center")}>
            看我的題庫
          </Link>
        </p>
      </div>
      <div className="min-w-0" aria-busy={!now}>
        <div role="group" aria-label="排序" className="mb-4 flex gap-1">
          {SORTS.map(({ value, label }) => (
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
        {!now ? (
          <ul className="space-y-2.5" aria-label="讀取中">
            {[0, 1, 2].map((i) => (
              <li key={i} className="bg-paper/60 ring-ink/5 h-[5.75rem] rounded-2xl ring-1" />
            ))}
          </ul>
        ) : !page ? (
          <div className="py-10 text-center">
            <p className="text-body text-ink-soft">現在連不上共享題庫。</p>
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
        ) : page.banks.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-6 text-center lg:min-h-[50svh] lg:justify-center">
            <Image src="/images/covers/cutout/question-bank.webp" alt="" width={320} height={240} className="h-auto w-56 md:w-72" />
            <p className="text-h2 mt-4">{searching ? "沒有符合的題庫" : "還沒有共享的題庫"}</p>
            <p className="text-body text-ink-soft mt-2">{searching ? "換個關鍵字，或放寬年級和科目。" : "登入後出一份，就會出現在這裡。"}</p>
          </div>
        ) : (
          <>
            <ul className="space-y-2.5">
              {page.banks.map((bank) => (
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
            {page.next && (
              <Button variant="outline" disabled={loading} onClick={() => void loadMore()} className={cn("bg-paper mt-5 h-12 w-full rounded-full font-bold", PRESS)}>
                {loading ? "讀取中…" : "看更多"}
              </Button>
            )}
          </>
        )}
      </div>
      {dialog?.kind === "view" && (
        <BankViewer
          title={dialog.bank.title}
          description={`${dialog.bank.author}，${placeLabel(dialog.bank.grade, dialog.bank.subject)}`}
          questions={dialog.bank.sample}
          total={Object.values(dialog.bank.counts).reduce((a, b) => a + b, 0)}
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
      {dialog?.kind === "report" && <ReportDialog bank={dialog.bank} onClose={() => setDialog(null)} />}
    </div>
  );
}
