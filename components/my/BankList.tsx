"use client";

import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { Input } from "@/components/atoms/shadcn/input";
import { IconButton } from "@/components/atoms/IconButton";
import { MyPage, toastRemoved } from "@/components/my/MyPage";
import { Pill } from "@/components/my/Pill";
import { BankAccess } from "@/components/my/BankAccess";
import { OnlyHere } from "@/components/my/AccessMenu";
import { AuthorName } from "@/components/my/AuthorName";
import { SIDE_ACTION, SideRow } from "@/components/my/SideRow";
import { BankFacts } from "@/components/molecules/BankFacts";
import { BankEditor } from "@/components/organisms/BankEditor";
import { JoinBankDialog } from "@/components/organisms/JoinBankDialog";
import { JoinedBankViewer, saveAsOwn } from "@/components/organisms/JoinedBankViewer";
import { saveBank, saveEdited, useBankTools } from "@/components/organisms/useBankTools";
import { BANK_REF, bankCodeFrom } from "@/lib/library/bank-code";
import { refreshJoined } from "@/lib/library/follow";
import { useMyPlays } from "@/lib/library/my-plays";
import { noteRestored, useSync, useSyncState } from "@/lib/library/state";
import { bankFull } from "@/lib/library/full";
import { copyTitle, MAX_BANKS, useQuestionLibrary, type BankDraft, type SavedBank } from "@/lib/questions/library";
import { DIFFICULTIES, difficultyOf, type Difficulty } from "@/lib/questions/types";
import { cn } from "@/lib/utils";
import { Copy, Download, Plus, Search, Trash2, Upload } from "lucide-react";
import { Link } from "next-view-transitions";
import { useEffect, useState } from "react";

/** 超過這個數才需要找 */
const SEARCH_FROM = 8;

export function BankList() {
  const { banks, removeBank } = useQuestionLibrary();
  const [editing, setEditing] = useState<BankDraft | null>(null);
  /** 只會開一個：看別人的、輸入代碼 */
  const [viewing, setViewing] = useState<string | null>(null);
  /** 別人正在用的，刪除前先問 */
  const [removing, setRemoving] = useState<SavedBank | null>(null);
  const [joining, setJoining] = useState<string | null>(null);
  const shares = useSyncState((s) => s.sharing.banks);
  const signedIn = useSyncState((s) => s.user !== null);
  const over = useSync((s) => s.over);
  const [query, setQuery] = useState("");
  const [dragging, setDragging] = useState(false);
  const { errors, importFile, copied, downloadTemplate } = useBankTools({ allowShort: true, templateName: "教學箱子 題庫範本.xlsx" });
  const word = banks.length > SEARCH_FROM ? query.trim().toLowerCase() : "";
  const shown = banks.filter((b) => b.title.toLowerCase().includes(word));

  useEffect(() => {
    void refreshJoined();
    // 從 /b/<代碼> 進來：代碼用完就從網址拿掉
    const code = location.hash.startsWith(`#${BANK_REF}`) && bankCodeFrom(location.hash);
    if (!code) return;
    history.replaceState(null, "", location.pathname + location.search);
    setJoining(code);
  }, []);

  const viewed = banks.find((b) => b.id === viewing);

  const remove = (bank: SavedBank) => {
    removeBank(bank.id);
    toastRemoved(bank.title, () => useQuestionLibrary.setState((s) => ({ banks: [noteRestored("bank", bank), ...s.banks] })));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void importFile(e.dataTransfer.files[0]);
      }}
      className={cn("rounded-3xl outline-offset-[1rem]", dragging && "outline-ink outline-2 outline-dashed")}
    >
      <MyPage
        what="題庫"
        count={banks.length}
        max={MAX_BANKS}
        unit="份"
        empty={{
          image: "/images/covers/cutout/question-bank.webp",
          title: "還沒有題庫",
          action: (
            <Pill asChild soft>
              <Link href="/my/shared">
                <Search className="size-5" aria-hidden />
                搜尋公開題庫
              </Link>
            </Pill>
          ),
        }}
        actions={
          <>
            <Pill onClick={() => bankFull() || setEditing({ title: "", questions: [], off: [] })}>
              <Plus className="size-5" aria-hidden />
              新增題庫
            </Pill>
            <Pill asChild soft className="focus-within:ring-ring cursor-pointer focus-within:ring-2">
              <label className="relative">
                <Upload className="size-5" aria-hidden />
                匯入 Excel
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  className="sr-only"
                  onChange={(e) => {
                    void importFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </Pill>
          </>
        }
        more={
          <>
            {signedIn && <AuthorName />}
            <SideRow label="AI 出題">
              <button type="button" onClick={downloadTemplate} className={SIDE_ACTION}>
                {copied ? "已複製提示詞" : "下載範本和提示詞"}
                <Download aria-hidden />
              </button>
            </SideRow>
          </>
        }
      >
        {banks.length > SEARCH_FROM && (
          <Input
            type="search"
            aria-label="找題庫"
            placeholder="找題庫"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="bg-paper ring-ink/15 mb-3 h-12 rounded-full border-0 px-5 text-base ring-1"
          />
        )}
        {shown.length === 0 && <p className="text-body text-ink-soft py-10 text-center">沒有符合「{query.trim()}」的題庫。</p>}
        <ul className="space-y-2.5">
          {shown.map((bank) => (
            <li key={bank.id} className="bg-paper ring-ink/10 has-[button:first-child:hover]:ring-ink/30 duration-hover flex flex-wrap items-center rounded-2xl ring-1 transition-shadow">
              <button
                type="button"
                aria-label={`${bank.from ? "查看" : "編輯"}${bank.title}`}
                onClick={() => (bank.from ? setViewing(bank.id) : setEditing(bank))}
                className="focus-visible:ring-ring min-w-0 flex-1 cursor-pointer rounded-2xl py-4 pl-5 text-left outline-none focus-visible:ring-2 md:pl-6"
              >
                <span className="text-h3 line-clamp-2">
                  {bank.title} {over.includes(`bank:${bank.id}`) && <OnlyHere />}
                </span>
                <span className="text-caption text-ink-soft mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                  <BankFacts counts={Object.fromEntries(DIFFICULTIES.map((d) => [d, bank.questions.filter((q) => difficultyOf(q) === d).length])) as Record<Difficulty, number>} />
                  {bank.off.length > 0 && <span>停用 {bank.off.length}</span>}
                  <MyPlays id={bank.id} />
                  {bank.from && (
                    <span>
                      來自{bank.from.author}
                      {bank.from.closed && "，已停止更新"}
                    </span>
                  )}
                </span>
              </button>
              <IconButton
                tip={bank.from ? "另存成我的題庫" : "複製"}
                label={bank.from ? `把${bank.title}另存成我的題庫` : `複製${bank.title}`}
                className="size-11"
                onClick={() => (bank.from ? saveAsOwn(bank) : saveBank({ title: copyTitle(bank.title, banks), questions: bank.questions, off: bank.off, grade: bank.grade, subject: bank.subject }))}
              >
                <Copy className="size-5" aria-hidden />
              </IconButton>
              <IconButton tip="刪除" label={`刪除${bank.title}`} className="mr-2 size-11" onClick={() => (!bank.from && shares[bank.id]?.open ? setRemoving(bank) : remove(bank))}>
                <Trash2 className="size-5" aria-hidden />
              </IconButton>
              {!bank.from && shares[bank.id] && <BankAccess bank={bank} share={shares[bank.id]} />}
            </li>
          ))}
        </ul>
      </MyPage>
      {errors.length > 0 && (
        <ul role="alert" className="bg-danger-soft text-danger-ink mt-6 max-h-40 overflow-y-auto rounded-2xl px-5 py-4 text-sm leading-[1.75]">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      {removing && (
        <ConfirmDialog
          open
          title={`要刪除「${removing.title}」嗎？`}
          description="別人正在用這份題庫，連結和代碼會一起失效。已經加入的人，會留著最後一版。"
          cancel="取消"
          confirm="刪除"
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            setRemoving(null);
            remove(removing);
          }}
        />
      )}
      {joining !== null && <JoinBankDialog initial={joining} onClose={() => setJoining(null)} />}
      {viewed && (
        <JoinedBankViewer
          bank={viewed}
          onClose={() => setViewing(null)}
          onRemove={() => {
            setViewing(null);
            remove(viewed);
          }}
        />
      )}
      {editing && (
        <BankEditor
          initial={editing}
          allowShort
          onClose={() => setEditing(null)}
          onSave={(draft) => {
            const id = saveEdited(draft);
            if (id) setEditing(null);
            return id;
          }}
        />
      )}
    </div>
  );
}

/** 自己用這份玩過幾次 */
function MyPlays({ id }: { id: string }) {
  const n = useMyPlays(id);
  return n > 0 && <span>用過 {n} 次</span>;
}
