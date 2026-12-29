import type { Question } from "./types";

/**
 * 示範題庫：3–6 年級國語、數學、英語、自然、社會混在一起，讓還沒準備題目的老師一鍵開場。
 * 簡單、普通、困難各 10 題，都是選擇或是非，每個遊戲都出得了。
 * 每一題照抄自 content/banks 的官方題庫，id 就是出處；要改先改那邊（測試會比對）。
 */
export const DEFAULT_QUESTIONS: Question[] = [
  { id: "g5-science-045", difficulty: "normal", type: "choice", text: "整晚觀察星空，哪顆星的位置幾乎不變？", options: ["北極星", "織女星", "天狼星", "牛郎星"], answer: "北極星", explanation: "北極星靠近地球自轉軸所指的方向，看起來幾乎不動。" },
  { id: "g4-chinese-030", difficulty: "easy", type: "choice", text: "「他說起恐龍，就滔滔不絕。」是說他怎麼樣？", options: ["一直說個不停", "說得很小聲", "不敢開口說", "一直流眼淚"], answer: "一直說個不停", explanation: "「滔滔不絕」形容話很多，說個不停。" },
  { id: "g4-social-088", difficulty: "normal", type: "choice", text: "一年之中白天最短、晚上最長，許多家庭會吃湯圓，是哪一天？", options: ["夏至", "元旦", "除夕", "冬至"], answer: "冬至", explanation: "冬至在國曆 12 月 21 日到 23 日之間，有吃湯圓的習俗。" },
  { id: "g3-english-045", difficulty: "easy", type: "choice", text: "哪一種動物有翅膀？", options: ["cat", "bird", "dog", "rabbit"], answer: "bird", explanation: "bird 是鳥，鳥有翅膀。" },
  { id: "g5-math-074", difficulty: "hard", type: "choice", text: "甲車每 10 分鐘、乙車每 15 分鐘開一班，現在同時開出，最快幾分鐘後會再同時開出？", options: ["25 分鐘", "150 分鐘", "30 分鐘", "5 分鐘"], answer: "30 分鐘", explanation: "求 10 和 15 的最小公倍數，是 30。" },
  { id: "g5-social-061", difficulty: "normal", type: "choice", text: "想了解史前人類吃什麼，考古學家最可能研究哪一種東西？", options: ["貝殼和獸骨", "當時拍的照片", "皇帝寫的日記", "報紙上的廣告"], answer: "貝殼和獸骨", explanation: "史前人類吃剩的貝殼和獸骨，能說明他們的食物。" },
  { id: "g4-math-061", difficulty: "easy", type: "choice", text: "10 個十萬合起來是多少？", options: ["一億", "一百萬", "一千萬", "十一萬"], answer: "一百萬", explanation: "每一位滿十就進一位，十萬的下一位是百萬。" },
  { id: "g4-chinese-085", difficulty: "normal", type: "choice", text: "「老師問要不要郊遊，全班＿＿地說：『要！』」填哪個最好？", options: ["輕聲細語", "自言自語", "啞口無言", "異口同聲"], answer: "異口同聲", explanation: "大家同時說出一樣的話，是「異口同聲」。" },
  { id: "g6-english-057", difficulty: "hard", type: "choice", text: "「I get up at 6:30. Dad gets up at 6:00.」誰比較早起？", options: ["我", "爸爸", "一樣早", "看不出來"], answer: "爸爸", explanation: "爸爸 6:00 起床，比我的 6:30 早。" },
  { id: "g4-science-017", difficulty: "easy", type: "boolean", text: "蠶寶寶長大的過程中，會蛻皮好幾次嗎？", answer: "是", explanation: "蠶的皮不會跟著長大，所以要蛻皮，換上較大的新皮。" },
  { id: "g6-math-075", difficulty: "hard", type: "choice", text: "91 的質因數有哪些？", options: ["7 和 13", "3 和 31", "1 和 91", "只有 91"], answer: "7 和 13", explanation: "91＝7×13，7 和 13 都是質數；1 不是質數。" },
  { id: "g5-english-016", difficulty: "normal", type: "boolean", text: "「eighty」是 18 嗎？", answer: "否", explanation: "eighty 是 80，eighteen 才是 18。" },
  { id: "g3-chinese-080", difficulty: "easy", type: "choice", text: "「四隻襪子，剛好是兩＿。」填哪個字最好？", options: ["雙", "件", "把", "頂"], answer: "雙", explanation: "兩隻襪子是一雙，四隻就是兩雙。" },
  { id: "g4-english-083", difficulty: "normal", type: "choice", text: "「Moon Festival」是哪一個節日？", options: ["清明節", "端午節", "中秋節", "元宵節"], answer: "中秋節", explanation: "moon 是月亮，中秋節會賞月。" },
  { id: "g3-social-075", difficulty: "easy", type: "boolean", text: "家裡的東西放不下，可以堆在樓梯間嗎？", answer: "否", explanation: "樓梯間是逃生的路，堆東西會擋住大家。" },
  { id: "g5-math-060", difficulty: "normal", type: "boolean", text: "3/7 比 1/2 大嗎？", answer: "否", explanation: "1/2 是 7/14，3/7 是 6/14，所以 3/7 比較小。" },
  { id: "g5-social-012", difficulty: "hard", type: "choice", text: "荷蘭人招募漢人來臺灣，種植稻米和哪一種作物來賺取利潤？", options: ["甘蔗", "咖啡", "小麥", "蘋果"], answer: "甘蔗", explanation: "甘蔗可以製糖，糖是當時重要的外銷商品。" },
  { id: "g4-science-002", difficulty: "normal", type: "choice", text: "住在水裡的水蠆，長大後會變成哪一種昆蟲？", options: ["蜜蜂", "蝴蝶", "蜻蜓", "螞蟻"], answer: "蜻蜓", explanation: "水蠆是蜻蜓的幼蟲，長大後爬出水面羽化。" },
  { id: "g5-english-055", difficulty: "hard", type: "choice", text: "「Today is Tuesday.」後天是哪一天？", options: ["Monday", "Wednesday", "Thursday", "Friday"], answer: "Thursday", explanation: "星期二的明天是星期三，後天是星期四 Thursday。" },
  { id: "g5-chinese-093", difficulty: "normal", type: "boolean", text: "「三顧茅廬」形容誠心誠意、一再邀請人嗎？", answer: "是", explanation: "劉備三次去拜訪諸葛亮，後來比喻誠心誠意的一再邀請。" },
  { id: "g3-math-095", difficulty: "easy", type: "choice", text: "1 公升等於幾毫升？", options: ["100 毫升", "1000 毫升", "10 毫升", "60 毫升"], answer: "1000 毫升", explanation: "1 公升是 1000 毫升。" },
  { id: "g6-chinese-099", difficulty: "hard", type: "choice", text: "「沒有人不喜歡這首歌」的意思是什麼？", options: ["只有少數人喜歡", "每個人都喜歡", "沒有人喜歡", "有些人不喜歡"], answer: "每個人都喜歡", explanation: "「沒有人不」是雙重否定，意思等於「每個人都」。" },
  { id: "g3-english-028", difficulty: "easy", type: "choice", text: "檸檬成熟時，皮通常是哪一種顏色？", options: ["purple", "black", "blue", "yellow"], answer: "yellow", explanation: "檸檬成熟時皮是黃色的，黃色是 yellow。" },
  { id: "g4-science-096", difficulty: "easy", type: "choice", text: "下面哪一種動物是昆蟲？", options: ["瓢蟲", "蝸牛", "蜈蚣", "蜘蛛"], answer: "瓢蟲", explanation: "瓢蟲有六隻腳，身體分成頭、胸、腹，是昆蟲。" },
  { id: "g4-math-045", difficulty: "normal", type: "choice", text: "3 枝一樣的筆要 45 元，買 8 枝要多少元？", options: ["120 元", "360 元", "15 元", "135 元"], answer: "120 元", explanation: "1 枝是 45÷3＝15 元，8 枝是 15×8＝120 元。" },
  { id: "g3-social-050", difficulty: "easy", type: "choice", text: "媽媽的哥哥或弟弟，我們通常怎麼稱呼？", options: ["伯伯", "舅舅", "叔叔", "姑丈"], answer: "舅舅", explanation: "媽媽的兄弟叫舅舅，爸爸的弟弟才叫叔叔。" },
  { id: "g5-science-047", difficulty: "hard", type: "choice", text: "同樣的玻璃瓶，用筷子敲，哪一瓶的聲音最高？", options: ["裝滿水", "空瓶", "裝半瓶水", "裝三分之一"], answer: "空瓶", explanation: "用敲的時，水越少，瓶子振動越快，聲音越高。" },
  { id: "g5-chinese-075", difficulty: "hard", type: "choice", text: "「破天荒」用來指什麼樣的事？", options: ["常常發生的事", "第一次出現的事", "沒有希望的事", "天氣變壞的事"], answer: "第一次出現的事", explanation: "「破天荒」指從來沒有過，第一次出現。" },
  { id: "g5-science-015", difficulty: "hard", type: "boolean", text: "太空中沒有空氣，太空人能直接聽見遠處的爆炸聲嗎？", answer: "否", explanation: "聲音要靠空氣等物質傳播，太空中幾乎沒有，所以傳不過來。" },
  { id: "g6-social-019", difficulty: "hard", type: "choice", text: "下大雨時都市容易積水，下面哪一種做法最能改善？", options: ["砍掉公園的樹木", "把地面全鋪上水泥", "把水溝都填平", "增加綠地讓水滲入"], answer: "增加綠地讓水滲入", explanation: "綠地和透水鋪面能讓雨水滲進土裡，減少積水。" },
];
