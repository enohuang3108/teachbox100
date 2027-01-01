import type { Question } from "@/lib/questions/types";

/** 綜合：缺字、是非、三個選項、長選項各有，看套上題庫後的樣子。除了第一題都抄自 content/banks */
const MIX: Question[] = [
  {"id": "try-new-year", "type": "choice", "text": "O年快樂", "options": ["新", "心", "欣", "辛"], "answer": "新"},
  {"id": "g3-chinese-093", "type": "choice", "text": "「我撿到一＿硬幣」，填哪個字最好？", "options": ["枚", "座", "條", "頂"], "answer": "枚"},
  {"id": "g4-science-003", "type": "boolean", "text": "所有的昆蟲成蟲都有翅膀嗎？", "answer": "否"},
  {"id": "g5-english-058", "type": "choice", "text": "「We have art ___ Monday.」空格填哪一個？", "options": ["of", "in", "at", "on"], "answer": "on"},
  {"id": "g2-math-007", "type": "choice", "text": "用同樣的積木秤重，蘋果要 9 個，梨要 13 個，哪個重？", "options": ["梨", "一樣重", "蘋果"], "answer": "梨"},
  {"id": "g5-activity-077", "type": "choice", "text": "下面哪一個目標最容易檢查有沒有達成？", "options": ["要變成游泳高手", "游泳要比以前更好", "夏天多去玩水", "六月底前會游 25 公尺"], "answer": "六月底前會游 25 公尺"},
  {"id": "g5-social-061", "type": "choice", "text": "想了解史前人類吃什麼，考古學家最可能研究哪一種東西？", "options": ["貝殼和獸骨", "當時拍的照片", "皇帝寫的日記", "報紙上的廣告"], "answer": "貝殼和獸骨"},
  {"id": "g3-english-025", "type": "choice", "text": "「一枝黑色的鉛筆」要怎麼說？", "options": ["black a pencil", "a black pencil", "a black pen", "a pencil black"], "answer": "a black pencil"},
  {"id": "g4-science-005", "type": "boolean", "text": "土壤裡有腐爛的落葉，對植物生長有幫助嗎？", "answer": "是"},
  {"id": "g4-chinese-030", "type": "choice", "text": "「他說起恐龍，就滔滔不絕。」是說他怎麼樣？", "options": ["一直說個不停", "說得很小聲", "不敢開口說", "一直流眼淚"], "answer": "一直說個不停"},
];

const bank = (load: () => Promise<{ default: unknown }>) => () => load().then((m) => (m.default as { questions: Question[] }).questions);

export const BANKS: { key: string; title: string; ordered?: boolean; load: () => Promise<Question[]> }[] = [
  { key: "mix", title: "綜合試玩", ordered: true, load: async () => MIX },
  { key: "g3-chinese", title: "三年級國語", load: bank(() => import("@/content/banks/g3-chinese.json")) },
  { key: "g4-science", title: "四年級自然", load: bank(() => import("@/content/banks/g4-science.json")) },
  { key: "g5-math", title: "五年級數學", load: bank(() => import("@/content/banks/g5-math.json")) },
  { key: "g5-english", title: "五年級英語", load: bank(() => import("@/content/banks/g5-english.json")) },
];
