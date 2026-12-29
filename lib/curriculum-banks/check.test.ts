import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { SavedBank } from "@/lib/questions/library";
import type { Question } from "@/lib/questions/types";
import { bankTitle, checkAcross, checkBank, checkCatalog, tooSimilar, wordingProblems, type BankMeta, type CatalogBank } from "./check";

const DIR = join(import.meta.dirname, "../../content/banks");
const read = <T>(path: string) => JSON.parse(readFileSync(join(DIR, path), "utf8")) as T;
const catalog = read<{ sources: Record<string, unknown>; banks: CatalogBank[] }>("catalog.json");
// 只查自己那幾份：BANKS=g2-math,g3-math pnpm vitest run lib/curriculum-banks
const only = process.env.BANKS?.split(",");
const done = catalog.banks.filter((b) => (only ? only.includes(b.id) || existsSync(join(DIR, `meta/${b.id}.json`)) : b.status === "done"));
const mine = only ? done.filter((b) => only.includes(b.id)) : done;

describe("content/banks 的官方題庫", () => {
  it("catalog 合規格", () => expect(checkCatalog(catalog.banks, catalog.sources)).toEqual([]));

  it.skipIf(!!only)("檔案與 catalog 一一對應", () => {
    const ids = done.map((b) => `${b.id}.json`).sort();
    expect(readdirSync(DIR).filter((f) => f.endsWith(".json") && f !== "catalog.json").sort()).toEqual(ids);
    expect(readdirSync(join(DIR, "meta")).sort()).toEqual(ids);
  });

  it.each(mine.map((b) => [b.title, b] as const))("%s", (_, entry) => {
    expect(checkBank(read(`${entry.id}.json`), entry, read<BankMeta>(`meta/${entry.id}.json`))).toEqual([]);
  });

  it("不同題庫之間沒有重複的題目", () => {
    const banks = done.filter((b) => existsSync(join(DIR, `${b.id}.json`))).map((b) => read<SavedBank>(`${b.id}.json`));
    const all = checkAcross(banks);
    expect(only ? all.filter((line) => only.some((id) => line.includes(id))) : all).toEqual([]);
  }, 30_000); // 近 5 千題兩兩比，機器忙時不只 5 秒
});

/** 一份剛好合格的題庫，下面每個測試弄壞一個地方 */
const NOUNS = Array.from("山水火木金土日月星雲風雨雷電花草鳥魚牛羊馬豬狗貓兔虎龍蛇猴雞象鹿熊狼鯨蝶蜂蟻蛙龜松竹梅蘭菊荷桃李杏梨米麥豆瓜茶鹽糖油醋醬刀叉碗盤杯壺桌椅床燈門窗牆瓦橋路車船琴鼓笛鐘筆墨紙硯書畫棋球帽鞋衣褲傘包繩針線布棉絲");
function sample() {
  const questions: Question[] = Array.from({ length: 100 }, (_, i) => {
    const id = `g5-math-${String(i + 1).padStart(3, "0")}`;
    const noun = NOUNS[i];
    const difficulty = i % 5 < 2 ? "easy" : i % 5 < 4 ? "normal" : "hard";
    if (i >= 76) return { id, type: "boolean", difficulty, text: `${noun}${NOUNS[i - 40]}${NOUNS[i - 60]}對嗎？`, answer: i % 2 ? "是" : "否", explanation: "說明。" };
    const options = ["甲", "乙", "丙", "丁"].map((o) => `${o}${noun}`);
    return { id, type: "choice", difficulty, text: `${noun}${NOUNS[(i * 7 + 3) % 100]}${NOUNS[(i * 11 + 5) % 100]}是哪個？`, options, answer: options[i % 4], explanation: "說明。" };
  });
  const entry: CatalogBank = {
    id: "g5-math", title: "108 課綱 5 年級數學", grade: 5, subject: "數學", batch: 1, status: "done",
    basis: "依據", sources: ["s"], topics: [{ name: "全部", codes: ["N-5-1"], count: 100 }],
  };
  const bank: SavedBank = { id: entry.id, title: entry.title, grade: 5, subject: "數學", questions, off: [], updatedAt: 1 };
  const meta: BankMeta = { questions: Object.fromEntries(questions.map((q) => [q.id, { topic: "全部" }])) };
  return { bank, entry, meta };
}
type Sample = ReturnType<typeof sample>;
const problems = (breakIt: (s: Sample) => void) => {
  const s = sample();
  breakIt(s);
  return checkBank(s.bank, s.entry, s.meta).join("\n");
};
const setChoice = (s: Sample, options: string[], answer: string, check?: string) => {
  Object.assign(s.bank.questions[0], { options, answer });
  s.meta.questions[s.bank.questions[0].id].check = check;
};

describe("檢查規則會抓到錯", () => {
  it("合格的題庫沒有問題", () => expect(problems(() => {})).toBe(""));

  it.each<[string, string, (s: Sample) => void]>([
    ["答案不在選項", "isBank", (s) => (s.bank.questions[0].answer = "沒有這個")],
    ["少一題", "99 題", (s) => s.bank.questions.pop()],
    ["id 重複", "id 重複", (s) => (s.bank.questions[1].id = s.bank.questions[0].id)],
    ["名稱不同", "名稱是", (s) => (s.bank.title = "五年級數學")],
    ["附帶資料塞進題目", "多了欄位", (s) => Object.assign(s.bank.questions[0], { topic: "全部" })],
    ["題目一樣", "太像", (s) => (s.bank.questions[1].text = s.bank.questions[0].text)],
    ["只換數字", "只換數字", (s) => s.bank.questions.slice(0, 5).forEach((q, i) => (q.text = `${i} 加 ${i} 是多少？`))],
    ["選項重複", "選項重複", (s) => setChoice(s, ["1 個", "1個", "2 個", "3 個"], "2 個", "2")],
    ["選項不是四個", "3 個選項", (s) => setChoice(s, ["甲", "乙", "丙"], "甲")],
    ["選項太長", "超過 10 字", (s) => setChoice(s, ["一二三四五六七八九十一", "乙", "丙", "丁"], "乙")],
    ["以上皆是", "以上皆是", (s) => setChoice(s, ["甲", "乙", "丙", "以上皆是"], "甲")],
    ["題幹太長", "題幹", (s) => (s.bank.questions[0].text = "長".repeat(53))],
    ["沒有解析", "沒有解析", (s) => (s.bank.questions[0].explanation = "")],
    ["簡答題", "只能用選擇與是非", (s) => (s.bank.questions[99].type = "short")],
    ["是非題問法", "嗎？", (s) => (s.bank.questions[99].text = "山是高的。")],
    ["難度失衡", "難度 hard", (s) => s.bank.questions.forEach((q) => (q.difficulty = "easy"))],
    ["是非都答是", "答「是」", (s) => s.bank.questions.slice(76).forEach((q) => (q.answer = "是"))],
    ["答案都在第一個", "答案在第 1 個", (s) => s.bank.questions.slice(0, 76).forEach((q) => (q.answer = q.options![0]))],
    ["正確答案總是最長", "最長的選項", (s) => s.bank.questions.slice(0, 76).forEach((q) => {
      const at = q.options!.indexOf(q.answer);
      q.answer = q.options![at] += "很長";
    })],
    ["反向問法太多", "反向問法", (s) => s.bank.questions.slice(0, 16).forEach((q) => (q.text = `不是${q.text}`))],
    ["主題配額不符", "catalog 要 100", (s) => (s.entry.topics[0].count = 100, s.entry.topics.push({ name: "別的", codes: [], count: 0 }), (s.meta.questions["g5-math-001"].topic = "別的"))],
    ["簡體字", "簡體字", (s) => (s.bank.questions[0].explanation = "这是说明。")],
    ["中國用語", "中國用語", (s) => (s.bank.questions[0].explanation = "看視頻學習。")],
    ["提到出版社", "出版社", (s) => (s.bank.questions[0].explanation = "康軒的說法。")],
    ["台與臺", "臺", (s) => (s.bank.questions[0].explanation = "台灣很美。")],
    ["數字沒有空格", "空一格", (s) => (s.bank.questions[0].explanation = "共有3個。")],
    ["驗算不符", "驗算", (s) => setChoice(s, ["11", "12", "13", "14"], "13", "7+5")],
    ["兩個選項等值", "也等於", (s) => setChoice(s, ["1/2", "0.5", "1/3", "1/4"], "1/2", "2/4")],
    ["是非題驗算不符", "驗算", (s) => (s.meta.questions["g5-math-100"].check = "3>5")],
    ["數值題沒有驗算式", "要附驗算式", (s) => setChoice(s, ["1", "2", "3", "4"], "1")],
  ])("%s", (_, expected, breakIt) => expect(problems(breakIt)).toContain(expected));

  it("繁體也有的字與正常用語不誤判", () => {
    expect(wordingProblems("子曰：后羿、皇后、公里、里長、面積、波谷、質量、程序、數據、茶几、干支、水平、范仲淹、划船、夸父、交通網絡、拮据、臺灣")).toEqual([]);
  });

  it("跨題庫抓得到換句話說的同一題；同一份裡的不歸它管", () => {
    const q = (id: string, text: string): Question => ({ id, type: "choice", text, answer: "根", options: ["根"] });
    const [a, b, c] = [q("a", "植物用哪個部位吸收水分？"), q("b", "植物是用哪個部位吸收水分？"), q("c", "哪一種動物會飛？")];
    expect(checkAcross([{ id: "x", questions: [a, c] }, { id: "y", questions: [b] }])).toHaveLength(1);
    expect(checkAcross([{ id: "x", questions: [a, b, c] }])).toEqual([]);
  });

  it("名稱格式：108、課綱、年級之間各一個半形空格", () => expect(bankTitle(9, "國文")).toBe("108 課綱 9 年級國文"));

  it("換了說法還是同一題會抓到，換了數字的計算題不會", () => {
    const q = (text: string, answer: string): Question => ({ id: text, type: "choice", text, answer, options: [answer] });
    expect(tooSimilar(q("植物用哪個部位吸收水分？", "根"), q("植物是用哪個部位吸收水分？", "根"))).toBe(true);
    expect(tooSimilar(q("3 加 5 是多少？", "8"), q("3 加 6 是多少？", "9"))).toBe(false);
    expect(tooSimilar(q("8＋3 是多少？", "11"), q("8－3 是多少？", "5"))).toBe(false);
  });
});
