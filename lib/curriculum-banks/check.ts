import { ANSWER_LENGTH_LIMIT, answerLength } from "@/lib/questions/answer-length";
import { isBank, MAX_ITEM_BYTES } from "@/lib/library/items";
import { DIFFICULTIES, type Difficulty, type Question } from "@/lib/questions/types";
import { evaluate, same, valueOf } from "./expression";

/** 官方題庫的規格檢查；規則的理由寫在 content/banks/README.md */
export interface Topic {
  name: string;
  /** 課綱學習內容代碼 */
  codes: string[];
  count: number;
}
export interface CatalogBank {
  id: string;
  title: string;
  grade: number;
  subject: string;
  batch: 1 | 2;
  /** todo：還沒出題，沒有檔案 */
  status: "todo" | "done";
  /** 各年級分配的依據：課綱怎麼寫、學校課程計畫實際怎麼排 */
  basis: string;
  sources: string[];
  topics: Topic[];
}
export interface QuestionMeta {
  /** catalog 的主題名稱 */
  topic: string;
  /** 數學題的驗算式，例如 "7+5"、"8<11" */
  check?: string;
  /** 事實題查證過的來源網址或書名 */
  source?: string;
}
export interface BankMeta {
  questions: Record<string, QuestionMeta>;
}

export const BANK_SIZE = 100;
/** 差異化教學與勇者大冒險分級抽題，每一級都要有夠多題 */
export const DIFFICULTY_RANGE: Record<Difficulty, [number, number]> = { easy: [35, 45], normal: [35, 45], hard: [15, 25] };
export const CHOICE_RANGE: [number, number] = [70, 85];
/** 課綱的科目 → 共享題庫篩選用的科目（lib/library/public.ts 的 SUBJECTS）。scripts/banks/import-draft.mjs 有同一份 */
const SHARED: Record<string, string> = { 國語: "國語文", 國文: "國語文", 生物: "自然", 理化: "自然", 地球科學: "自然", 歷史: "社會", 地理: "社會", 公民: "社會", 健康與體育: "健體", 綜合活動: "綜合" };
export const sharedSubject = (subject: string) => SHARED[subject] ?? subject;

const NEGATIVE_LIMIT = 15;
/** 同一個難度最多連續幾題；打散的 100 題碰巧連到這麼長幾乎不會發生 */
const RUN_LIMIT = 12;
const EXPLANATION_LIMIT = 60;
const TEMPLATE_LIMIT = 4;
const SIMILAR = 0.8;

/** 題幹字數上限（含標點）：投影看得完、低年級讀得動 */
export const stemLimit = (grade: number) => (grade <= 2 ? 32 : grade <= 4 ? 42 : grade <= 6 ? 52 : 60);

export const bankTitle = (grade: number, subject: string) => `108 課綱 ${grade} 年級${subject}`;

// 只收繁體文章不會用到的簡化字。后、里、面、谷、云、干、只、才 這些繁體也有的字不能放
const SIMPLIFIED = new Set(
  "们个这说时来对会国过还样发现经开关问间门见观觉规视亲让认识语读书写学习师听讲谁谢请课谈议论词试诗话该详误调谊证评译诉诊计订记许设访议贝财贵费资贫贤质赏赛赠赢车轮转轻载较辆输边达迁运远进连选递还适逻邮钟钱铁银锁错键镜长张场块坏坚坛执扩扫扬护报担择挂换据损摆摇摄数齐斋显晓暂术机杂权条极构枪柜标栏树桥检楼欢汉汤沟泪泽洁浅测济浓涂润涨渐温湾湿满灭灯灵灾炉点烧热爱爷牵犹狮独猪猫环电画畅疗疯痒盖盘监盐码矿础确离种积称稳穷窃竖笔笼简类粮紧纠红约级纪纯纲纳纸纹纺线组细织终绍经结绕绘给络绝统继绩续维绿缓编缘缝缩罗罚职联聪肃肠肤脉脏脑脚脸艺节苏荣药获营虑虽补装见触警贺贴赶赵跃践踪这邻郑释钉钓铃铜锋锅锦镇闪闭闯闲闹闻阅阳阴阶际陆陈险随难雾静顶项顺须顾顿预领颗题额风飞饭饮饱馆马驾验骑骨鱼鲜鸟鸡鸣鸭麦黄齿龄龙龟与无众从仅仓仪们优伟传伤伦伪体佣侧侦俩债倾儿兰关兴养兽写军农冲决况冻净凉减凤凯击划刘则刚创删剂剑剧劝办务动励劲劳势华协单卖卢卫厂厅历厉压厌县参双变叶号叹吓吗启员响哑唤啸园围图圆圣处备复头夸夹夺奋奖妇妈娱婴孙宁宝实审宪宫宽宾寻导将尘尝层属岁岂岛岭币帅带帮库应庙废异弃弹强归当录彻忆忧怀态怜总恳恶悬惊惧惯愤愿懒戏战户",
);
// 簡化字表裡混進來、其實繁體也這樣寫的字
for (const char of "警骨挂涂划夸") SIMPLIFIED.delete(char);

const CHINA_TERMS =
  /視頻|軟件|硬件|互聯網|(?<!交通|社會|人際)網絡|屏幕|鼠標|打印機|U盤|優盤|土豆絲|西紅柿|出租車|公交車|概率|方程組|平方米|立方米|厘米|分米|千米|千克|勾股定理|激光|納米|硅谷|塑料|普通話|方便麵|菠蘿|獼猴桃|早上好|水平儀器|小學生守則|二維碼|短信|攝像頭|默認|文件夾|台灣省|大陸內地/;
const CATCH_ALL = /以上(皆|都|均)|皆是|皆非|以上選項/;
const PUBLISHER = /康軒|南一版|翰林|出版社|課本第|習作|審定本/;
const TAIWAN = /台(灣|北|中市|南|東|澎|語|鐵)/;
const NO_SPACE = /[\u4e00-\u9fff][A-Za-z0-9]|[A-Za-z0-9][\u4e00-\u9fff]/;

const chars = (text: string) => Array.from(text).length;
// 運算符號要留著：3＋5 和 3－5 不是同一題
const plain = (text: string) => text.replace(/[\s，。、；：？！「」『』（）《》〈〉…—]/g, "");
const numbers = (text: string) => (text.match(/\d+(?:[./]\d+)?/g) ?? []).join(",");

/** 每題都要跟其他幾千題比，拆過的留著 */
const once = <T>(make: (text: string) => T) => {
  const made = new Map<string, T>();
  return (text: string) => {
    if (!made.has(text)) made.set(text, make(text));
    return made.get(text)!;
  };
};
const bigrams = once((text) => {
  const letters = Array.from(plain(text));
  return new Set(letters.slice(1).map((c, i) => letters[i] + c));
});
/** 0–1，兩段文字共用的相鄰兩字比例 */
export function similarity(a: string, b: string, atLeast = 0) {
  const [x, y] = [bigrams(a), bigrams(b)];
  if (x.size + y.size === 0) return plain(a) === plain(b) ? 1 : 0;
  // 長短差太多，全部共用也不夠像，不用逐字比
  if (2 * Math.min(x.size, y.size) < atLeast * (x.size + y.size)) return 0;
  let shared = 0;
  for (const g of x) if (y.has(g)) shared++;
  return (2 * shared) / (x.size + y.size);
}

const letters = once(plain);
const digits = once(numbers);
/** 換了數字的計算題不算重複，由樣板數量限制；其餘看題幹與答案 */
export function tooSimilar(a: Question, b: Question) {
  if (letters(a.text) === letters(b.text)) return true;
  if (digits(a.text) !== digits(b.text)) return false;
  const score = similarity(a.text, b.text, SIMILAR);
  return score >= SIMILAR && (a.answer === b.answer || score >= 0.92);
}

function wording(text: string): string[] {
  const found: string[] = [];
  const simplified = Array.from(text.replaceAll("拮据", "")).filter((c) => SIMPLIFIED.has(c));
  if (simplified.length) found.push(`簡體字「${simplified.join("")}」`);
  const term = text.match(CHINA_TERMS);
  if (term) found.push(`中國用語「${term[0]}」`);
  const publisher = text.match(PUBLISHER);
  if (publisher) found.push(`提到出版社或課本「${publisher[0]}」`);
  if (TAIWAN.test(text)) found.push("「台」要寫成「臺」");
  if (NO_SPACE.test(text)) found.push("中文與數字、英文之間要空一格");
  return found;
}
/** 給 README 的反向驗證用：拿課綱原文跑，不該報錯 */
export const wordingProblems = wording;

function checkExpression(q: Question, check: string): string[] {
  let expected: number | boolean | string;
  try {
    expected = evaluate(check);
  } catch (error) {
    return [`驗算式有誤：${(error as Error).message}`];
  }
  if (q.type === "boolean") {
    return typeof expected === "boolean" && expected === (q.answer === "是") ? [] : [`驗算 ${check} 得到 ${expected}，答案寫「${q.answer}」`];
  }
  if (typeof expected === "string") return q.answer === expected ? [] : [`驗算 ${check} 得到 ${expected}，答案寫「${q.answer}」`];
  if (typeof expected === "boolean") return ["選擇題的驗算式要算出數值"];
  const target = expected;
  const equal = (option: string) => {
    const value = valueOf(option);
    return value !== null && same(value, target);
  };
  const problems = equal(q.answer) ? [] : [`驗算 ${check} 得到 ${target}，答案寫「${q.answer}」`];
  const also = (q.options ?? []).filter((o) => o !== q.answer && equal(o));
  if (also.length) problems.push(`選項「${also.join("、")}」也等於 ${target}`);
  return problems;
}

function checkQuestion(q: Question, entry: CatalogBank, meta: QuestionMeta | undefined): string[] {
  const problems: string[] = [];
  const options = q.options ?? [];
  if (!q.difficulty) problems.push("沒有難度");
  if (chars(q.text) > stemLimit(entry.grade)) problems.push(`題幹 ${chars(q.text)} 字，上限 ${stemLimit(entry.grade)}`);
  if (!q.explanation?.trim()) problems.push("沒有解析");
  else if (chars(q.explanation) > EXPLANATION_LIMIT) problems.push(`解析 ${chars(q.explanation)} 字，上限 ${EXPLANATION_LIMIT}`);

  if (q.type === "choice") {
    const allowed = entry.grade <= 2 ? [3, 4] : [4];
    if (!allowed.includes(options.length)) problems.push(`${options.length} 個選項`);
    if (new Set(options.map((o) => o.replace(/\s/g, ""))).size !== options.length) problems.push("選項重複");
    for (const o of options) if (answerLength(o) > ANSWER_LENGTH_LIMIT) problems.push(`選項「${o}」超過 ${ANSWER_LENGTH_LIMIT} 字`);
    if (options.some((o) => !o.trim())) problems.push("有空白選項");
    if (options.some((o) => CATCH_ALL.test(o))) problems.push("不能用「以上皆是」這類選項");
  } else if (q.type === "boolean") {
    if (q.options) problems.push("是非題不放選項");
    if (!q.text.endsWith("嗎？")) problems.push("是非題要用「……嗎？」問，才接得上「是／否」");
  } else problems.push("只能用選擇與是非");

  problems.push(...wording([q.text, ...options, q.explanation ?? ""].join("\n")));

  if (!meta) return [...problems, "meta 裡沒有這一題"];
  if (!entry.topics.some((t) => t.name === meta.topic)) problems.push(`主題「${meta.topic}」不在 catalog`);
  if (meta.check) problems.push(...checkExpression(q, meta.check));
  else if (entry.subject === "數學" && options.length && options.every((o) => valueOf(o) !== null)) problems.push("選項都是數值，要附驗算式");
  return problems;
}

const between = (n: number, [low, high]: [number, number]) => n >= low && n <= high;

/** 檢查一份題庫，回傳看得懂的問題清單；空陣列就是通過 */
export function checkBank(bank: unknown, entry: CatalogBank, meta: BankMeta): string[] {
  if (!isBank(bank)) return ["格式不符 isBank，網站收不下"];
  const problems: string[] = [];
  const { questions } = bank;

  if (bank.id !== entry.id) problems.push(`id 是 ${bank.id}，catalog 是 ${entry.id}`);
  if (bank.grade !== entry.grade || bank.subject !== sharedSubject(entry.subject)) problems.push(`分類要是 ${entry.grade} 年級、${sharedSubject(entry.subject)}`);
  if (bank.title !== entry.title) problems.push(`名稱是「${bank.title}」，catalog 是「${entry.title}」`);
  if (bank.off.length) problems.push("官方題庫不能有停用的題目");
  if (Object.keys(bank).sort().join() !== "grade,id,off,questions,subject,title,updatedAt") problems.push("題庫檔多了欄位，附帶資料放 meta");
  if (new TextEncoder().encode(JSON.stringify(bank)).length > MAX_ITEM_BYTES) problems.push("超過一份 256 KB 上限");
  if (questions.length !== BANK_SIZE) problems.push(`${questions.length} 題，要剛好 ${BANK_SIZE} 題`);

  const ids = questions.map((q) => q.id);
  if (new Set(ids).size !== ids.length) problems.push("題目 id 重複");
  for (const id of Object.keys(meta.questions)) if (!ids.includes(id)) problems.push(`meta 的 ${id} 沒有對應的題目`);
  for (const q of questions) {
    const extra = Object.keys(q).filter((k) => !["id", "type", "text", "options", "answer", "explanation", "difficulty"].includes(k));
    if (extra.length) problems.push(`${q.id}：多了欄位 ${extra.join("、")}`);
    problems.push(...checkQuestion(q, entry, meta.questions[q.id]).map((p) => `${q.id}：${p}`));
  }

  questions.forEach((a, i) => {
    for (const b of questions.slice(i + 1)) if (tooSimilar(a, b)) problems.push(`${a.id} 與 ${b.id} 太像：「${a.text}」「${b.text}」`);
  });
  const templates = Map.groupBy(questions, (q) => plain(q.text.replace(/\d+(?:[./]\d+)?/g, "＃")));
  for (const group of templates.values())
    if (group.length > TEMPLATE_LIMIT) problems.push(`只換數字的題目有 ${group.length} 題（最多 ${TEMPLATE_LIMIT}）：「${group[0].text}」`);

  for (const d of DIFFICULTIES) {
    const n = questions.filter((q) => q.difficulty === d).length;
    if (!between(n, DIFFICULTY_RANGE[d])) problems.push(`難度 ${d} 有 ${n} 題，要 ${DIFFICULTY_RANGE[d].join("–")} 題`);
  }
  const choices = questions.filter((q) => q.type === "choice");
  const booleans = questions.filter((q) => q.type === "boolean");
  if (!between(choices.length, CHOICE_RANGE)) problems.push(`選擇題 ${choices.length} 題，要 ${CHOICE_RANGE.join("–")} 題`);
  const yes = booleans.filter((q) => q.answer === "是").length;
  if (booleans.length && !between(yes / booleans.length, [0.4, 0.6])) problems.push(`是非題 ${booleans.length} 題裡有 ${yes} 題答「是」，要四到六成`);
  for (const size of new Set(choices.map((q) => q.options!.length))) {
    const group = choices.filter((q) => q.options!.length === size);
    if (group.length < 12) continue;
    for (let at = 0; at < size; at++) {
      const share = group.filter((q) => q.options!.indexOf(q.answer) === at).length / group.length;
      if (Math.abs(share - 1 / size) > 0.08) problems.push(`${size} 個選項的題目，答案在第 ${at + 1} 個的有 ${Math.round(share * 100)}%`);
    }
  }
  const longest = choices.filter((q) => q.options!.every((o) => o === q.answer || chars(o) < chars(q.answer))).length;
  if (choices.length && longest / choices.length > 0.35) problems.push(`${longest} 題的正確答案是最長的選項，學生會猜到`);
  const negative = choices.filter((q) => /不是|不正確|錯誤|不屬於|不會|不能|不包括|不可以/.test(q.text)).length;
  let run = 0;
  const streak = Math.max(...bank.questions.map((q, i) => (run = q.difficulty === bank.questions[i - 1]?.difficulty ? run + 1 : 1)));
  if (streak > RUN_LIMIT) problems.push(`同一個難度連續 ${streak} 題，順序要打散（最多 ${RUN_LIMIT}）`);
  if (negative > NEGATIVE_LIMIT) problems.push(`反向問法 ${negative} 題，最多 ${NEGATIVE_LIMIT} 題`);

  for (const topic of entry.topics) {
    const n = questions.filter((q) => meta.questions[q.id]?.topic === topic.name).length;
    if (n !== topic.count) problems.push(`主題「${topic.name}」${n} 題，catalog 要 ${topic.count} 題`);
  }
  return problems;
}

/** 跨題庫找重複的題目 */
export function checkAcross(banks: { id: string; questions: Question[] }[]): string[] {
  const all = banks.flatMap(({ id, questions }) => questions.map((q) => ({ bank: id, q, pairs: bigrams(q.text) })));
  // 每個相鄰兩字出現在哪幾題：只比共用得夠多的，不用幾千題兩兩比
  const where = new Map<string, number[]>();
  const problems: string[] = [];
  all.forEach(({ bank, q, pairs }, n) => {
    const shared = new Map<number, number>();
    for (const g of pairs) {
      const seen = where.get(g) ?? [];
      for (const k of seen) shared.set(k, (shared.get(k) ?? 0) + 1);
      seen.push(n);
      where.set(g, seen);
    }
    for (const [k, count] of shared) {
      const old = all[k];
      if (old.bank !== bank && 2 * count >= SIMILAR * (pairs.size + old.pairs.size) && tooSimilar(old.q, q)) problems.push(`${old.q.id} 與 ${q.id} 太像：「${old.q.text}」「${q.text}」`);
    }
  });
  return problems;
}

export function checkCatalog(banks: CatalogBank[], sources: Record<string, unknown>): string[] {
  const problems: string[] = [];
  if (new Set(banks.map((b) => b.id)).size !== banks.length) problems.push("代號重複");
  if (new Set(banks.map((b) => b.title)).size !== banks.length) problems.push("名稱重複");
  for (const b of banks) {
    const at = (p: string) => problems.push(`${b.id}：${p}`);
    if (!/^g[1-9]-[a-z]+$/.test(b.id) || b.id[1] !== String(b.grade)) at("代號格式是 g<年級>-<科目>");
    if (b.title !== bankTitle(b.grade, b.subject)) at(`名稱要是「${bankTitle(b.grade, b.subject)}」`);
    if (chars(b.title) > 40) at("名稱超過 40 字");
    if (b.topics.reduce((n, t) => n + t.count, 0) !== BANK_SIZE) at(`各主題加起來是 ${b.topics.reduce((n, t) => n + t.count, 0)} 題`);
    if (new Set(b.topics.map((t) => t.name)).size !== b.topics.length) at("主題重複");
    if (!b.basis) at("沒有寫年級分配的依據");
    if (!b.sources.length) at("沒有來源");
    for (const s of b.sources) if (!Object.hasOwn(sources, s)) at(`來源 ${s} 不在 sources`);
  }
  return problems;
}
