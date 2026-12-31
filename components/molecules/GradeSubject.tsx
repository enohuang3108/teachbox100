import { GRADES, NO_GRADE, SUBJECTS, UNSORTED } from "@/lib/library/public";

const SELECT = "border-border bg-card text-ink focus-visible:ring-ring h-10 w-full cursor-pointer rounded-xl border px-3 text-base outline-none focus-visible:ring-2";

/** 年級與科目兩個選單。any 是沒選時的字；找題庫時多一個「未分類」 */
export function GradeSubject({ any, unsorted, grade, subject, onChange }: { any: [grade: string, subject: string]; unsorted?: boolean; grade: number | null; subject: string | null; onChange: (value: { grade: number | null; subject: string | null }) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <select aria-label="年級" value={grade ?? ""} onChange={(e) => onChange({ subject, grade: e.target.value === "" ? null : Number(e.target.value) })} className={SELECT}>
        <option value="">{any[0]}</option>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => (
          <option key={n} value={n}>
            {GRADES[n]}
          </option>
        ))}
        {unsorted && <option value={NO_GRADE}>{UNSORTED}</option>}
      </select>
      <select aria-label="科目" value={subject ?? ""} onChange={(e) => onChange({ grade, subject: e.target.value || null })} className={SELECT}>
        <option value="">{any[1]}</option>
        {[...SUBJECTS, ...(unsorted ? [UNSORTED] : [])].map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </div>
  );
}
