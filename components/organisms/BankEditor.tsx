"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AskUpdate, DiscardDialog } from "@/components/atoms/ConfirmDialog";
import { IconButton, IconTips } from "@/components/atoms/IconButton";
import { QuestionText } from "@/components/atoms/QuestionText";
import { Button } from "@/components/atoms/shadcn/button";
import { Checkbox } from "@/components/atoms/shadcn/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/atoms/shadcn/dialog";
import { Input } from "@/components/atoms/shadcn/input";
import { GradeSubject } from "@/components/molecules/GradeSubject";
import { DifficultyTabs } from "@/components/molecules/DifficultyTabs";
import { useEditorSharing } from "@/components/organisms/EditorSharing";
import { blankRow, rowErrors, toBank, toRows, type DraftRow } from "@/lib/questions/bank-draft";
import { BLANK, blankParts } from "@/lib/questions/blank";
import { hasOptions } from "@/lib/questions/types";
import type { BankDraft } from "@/lib/questions/library";
import { cn } from "@/lib/utils";

const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";
const SELECT = "min-h-10 rounded-xl border border-border bg-card px-3 py-1.5 text-sm text-ink";
const LETTERS = ["A", "B", "C", "D"];
/** 第一題的灰字：老師一看就知道要填什麼，但不會被存進去 */
const EXAMPLE = {
  choice: { text: "例如：臺灣最高的山是？", options: ["玉山", "雪山", "合歡山", "阿里山"] },
  boolean: { text: "例如：臺北是臺灣的首都" },
  blank: { text: `例如：祝大家${BLANK}年快樂！`, options: ["新", "心", "欣", "辛"] },
  short: { text: "例如：臺灣最高的山是？", answer: "玉山" },
};

/**
 * 在瀏覽器裡編修一份題庫：改題目、勾選要出的題。open 時才掛載，關掉就丟掉草稿。
 * 每個出題遊戲與「我的教材」都用這一個。題庫各遊戲共用：不收簡答的遊戲不提供新增簡答，但既有的簡答題照樣保留可改。
 */
export function BankEditor({
  initial,
  allowShort,
  onSave,
  onDelete,
  onClose,
}: {
  initial: BankDraft;
  allowShort: boolean;
  /** 回存好的 id；沒存成是 null */
  onSave: (draft: BankDraft) => string | null;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [rows, setRows] = useState<DraftRow[]>(() => (initial.questions.length ? toRows(initial.questions, initial.off) : [blankRow()]));
  const [place, setPlace] = useState({ grade: initial.grade ?? null, subject: initial.subject ?? null });
  const sharing = useEditorSharing(initial, { title, ...toBank(rows) });
  const [tried, setTried] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const errors = rowErrors(rows);
  const titleError = !title.trim() ? "題庫名稱還沒填" : null;
  const used = rows.filter((r) => r.on).length;
  const allOn = rows.length > 0 && used === rows.length;

  const patch = (i: number, change: Partial<DraftRow>) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...change } : r)));

  /** 空格放在游標的位置，選起來的字換成空格 */
  function insertBlank(i: number) {
    const input = document.getElementById(`bank-text-${rows[i].id}`) as HTMLInputElement;
    const at = input.selectionStart ?? input.value.length;
    const text = input.value.slice(0, at) + BLANK + input.value.slice(input.selectionEnd ?? at);
    patch(i, { text });
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(at + BLANK.length, at + BLANK.length);
    });
  }

  /** 別的老師看得到的有沒有改；沒改就不用問 */
  const seen = (name: string, at: typeof place, list: DraftRow[]) => JSON.stringify([name.trim(), at.grade, at.subject, toBank(list)]);
  const [asking, setAsking] = useState(false);
  // 打了字才問：按到視窗外、Esc、取消都一樣，不能一碰就全部不見
  const now = JSON.stringify([title, place, rows.map((r) => ({ ...r, id: "" }))]);
  const [start] = useState(now);
  const [leaving, setLeaving] = useState(false);
  const close = () => (now === start ? onClose() : setLeaving(true));

  /** behind：先存自己的，別人看到的還是舊的 */
  function save(answer?: "update" | "later") {
    setTried(true);
    if (titleError || errors.some(Boolean) || used === 0) return;
    const changed = seen(title, place, rows) !== seen(initial.title, { grade: initial.grade ?? null, subject: initial.subject ?? null }, toRows(initial.questions, initial.off));
    if (!answer && sharing.where && changed) return setAsking(true);
    const id = onSave({ id: initial.id, title: title.trim(), grade: place.grade ?? undefined, subject: place.subject ?? undefined, ...(answer === "later" || sharing.closing || (!changed && initial.behind) ? { behind: true as const } : {}), ...toBank(rows) });
    if (id) void sharing.apply(id, answer === "update");
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !sharing.confirm && !asking && !leaving && close()}>
      <DialogContent className="flex max-h-[min(860px,94dvh)] max-w-5xl flex-col gap-0 overflow-hidden p-0 sm:rounded-[1.5rem]">
        <header className="space-y-3 border-b border-border px-5 py-4 pr-12 md:px-8">
          <DialogTitle className="text-h3 text-ink">{initial.id || initial.questions.length ? "編輯題庫" : "新增題庫"}</DialogTitle>
          <DialogDescription className="sr-only">修改題目，勾選這次要出的題目</DialogDescription>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_18rem]">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-ink">題庫名稱</span>
              <Input value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} placeholder="例如：三年級自然・太陽" />
              {tried && titleError && <span className="text-caption text-danger-ink">{titleError}</span>}
            </label>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-ink">分類</span>
              <GradeSubject any={["選年級", "選科目"]} {...place} onChange={setPlace} />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
              <Checkbox
                checked={allOn}
                onCheckedChange={(on) => setRows((rs) => rs.map((r) => ({ ...r, on: on === true })))}
                aria-label="全選"
              />
              使用 {used} / {rows.length} 題
            </label>
            {tried && used === 0 && <span className="text-caption text-danger-ink">至少勾選一題</span>}
            {sharing.control}
          </div>
        </header>

        <ol className="[&_input]:placeholder:text-ink/40 min-h-0 space-y-3 overflow-y-auto bg-muted/40 px-5 py-4 md:px-8">
          <IconTips>
          {rows.map((r, i) => (
            <li
              key={r.id}
              aria-label={`第 ${i + 1} 題`}
              className={cn(
                "space-y-3 rounded-2xl border bg-card p-4 transition-opacity duration-hover",
                tried && errors[i] ? "border-danger" : "border-border",
                !r.on && "opacity-60",
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
                  <Checkbox checked={r.on} onCheckedChange={(on) => patch(i, { on: on === true })} aria-label={`使用第 ${i + 1} 題`} />
                  第 {i + 1} 題
                </label>
                <select
                  aria-label={`第 ${i + 1} 題題型`}
                  value={r.type}
                  onChange={(e) => {
                    const type = e.target.value as DraftRow["type"];
                    patch(i, { type, answer: hasOptions(type) ? (hasOptions(r.type) ? r.answer : "0") : type === "boolean" ? "是" : "" });
                  }}
                  className={SELECT}
                >
                  <option value="choice">選擇</option>
                  <option value="boolean">是非</option>
                  <option value="blank">填空</option>
                  {(allowShort || r.type === "short") && <option value="short">簡答</option>}
                </select>
                <DifficultyTabs label={`第 ${i + 1} 題難度`} value={r.difficulty} onChange={(difficulty) => patch(i, { difficulty })} />
                <IconButton tip="刪除這題" label={`刪除第 ${i + 1} 題`} className="ml-auto" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" aria-hidden />
                </IconButton>
              </div>
              <Input
                id={`bank-text-${r.id}`}
                aria-label={`第 ${i + 1} 題題目`}
                value={r.text}
                onChange={(e) => patch(i, { text: e.target.value })}
                placeholder={i === 0 ? EXAMPLE[r.type].text : "題目"}
              />
              {r.type === "blank" && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <Button type="button" variant="outline" size="sm" className={cn("rounded-full", PRESS)} aria-label={`第 ${i + 1} 題插入空格`} onClick={() => insertBlank(i)}>
                    <Plus className="size-4" aria-hidden />
                    插入空格
                  </Button>
                  <p className="text-caption text-muted-foreground min-w-0 break-words">
                    {blankParts(r.text).length > 1 ? <>學生看到：<QuestionText type="blank" text={r.text} /></> : `或直接打「${BLANK}」「（　）」`}
                  </p>
                </div>
              )}
              {hasOptions(r.type) ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {r.options.map((o, k) => (
                    <label key={k} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`answer-${r.id}`}
                        aria-label={`第 ${i + 1} 題正確答案 ${LETTERS[k]}`}
                        checked={r.answer === String(k)}
                        onChange={() => patch(i, { answer: String(k) })}
                        className="size-4 accent-primary"
                      />
                      <Input
                        aria-label={`第 ${i + 1} 題選項 ${LETTERS[k]}`}
                        value={o}
                        onChange={(e) => patch(i, { options: r.options.map((x, j) => (j === k ? e.target.value : x)) })}
                        placeholder={i === 0 ? EXAMPLE[r.type === "blank" ? "blank" : "choice"].options[k] : `選項 ${LETTERS[k]}`}
                      />
                    </label>
                  ))}
                  <p className="text-caption text-muted-foreground sm:col-span-2">圓點選的是正確答案{r.type === "blank" && "，答完會填進空格"}</p>
                </div>
              ) : r.type === "short" ? (
                <Input
                  aria-label={`第 ${i + 1} 題答案`}
                  value={r.answer}
                  onChange={(e) => patch(i, { answer: e.target.value })}
                  placeholder={i === 0 ? EXAMPLE.short.answer : "答案"}
                />
              ) : (
                <div className="flex gap-4" role="radiogroup" aria-label={`第 ${i + 1} 題正確答案`}>
                  {["是", "否"].map((a) => (
                    <label key={a} className="flex cursor-pointer items-center gap-2 text-sm text-ink">
                      <input
                        type="radio"
                        name={`answer-${r.id}`}
                        checked={r.answer === a}
                        onChange={() => patch(i, { answer: a })}
                        className="size-4 accent-primary"
                      />
                      {a}
                    </label>
                  ))}
                </div>
              )}
              {tried && errors[i] && <p role="alert" className="text-caption text-danger-ink">{errors[i]}</p>}
            </li>
          ))}
          </IconTips>
          <li>
            <Button variant="outline" className={cn("w-full rounded-2xl border-dashed", PRESS)} onClick={() => setRows((rs) => [...rs, blankRow()])}>
              <Plus className="size-4" aria-hidden />
              新增題目
            </Button>
          </li>
        </ol>

        {sharing.confirm}
        {leaving && <DiscardDialog onStay={() => setLeaving(false)} onLeave={onClose} />}
        {asking && sharing.where && <AskUpdate where={sharing.where} onLater={() => save("later")} onUpdate={() => save("update")} onBack={() => setAsking(false)} />}
        <footer className="flex flex-wrap items-center gap-2 border-t border-border bg-card px-5 py-3 md:px-8">
          {onDelete && (
            <Button
              variant="ghost"
              className={cn("rounded-full text-danger-ink", PRESS)}
              onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
            >
              {confirmDelete ? "再按一次確定刪除" : "刪除這份題庫"}
            </Button>
          )}
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" className={cn("rounded-full", PRESS)} onClick={close}>取消</Button>
            <Button className={cn("rounded-full px-6 font-bold", PRESS)} onClick={() => save()}>儲存</Button>
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
