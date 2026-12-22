/** 九種面額與圖案說明。圖案依中央銀行的資料核對過（2026-12-22） */
export const MONEY = [
  { value: 1, front: "蔣公肖像", back: "壹圓字樣" },
  { value: 5, front: "蔣公肖像", back: "伍圓字樣" },
  { value: 10, front: "蔣公肖像", back: "拾圓字樣" },
  { value: 50, front: "國父孫中山肖像", back: "中間藏著「五十」和「50」，兩側各一束稻穗" },
  { value: 100, front: "國父孫中山肖像", back: "中山樓" },
  { value: 200, front: "蔣公肖像", back: "總統府建築" },
  { value: 500, front: "台東南王國小少棒隊", back: "大霸尖山、梅花鹿" },
  { value: 1000, front: "小學生", back: "玉山、帝雉" },
  { value: 2000, front: "碟型天線、中華衛星一號", back: "櫻花鉤吻鮭、南湖大山" },
] as const;

export type MoneyValue = (typeof MONEY)[number]["value"];

export const isBill = (value: number) => value >= 100;

/** 一種換法最多擺幾個：再多就看不清楚，也數不完 */
const MOST = 20;

/** 換成同一種面額、剛好換得完的換法，數量少的排前面 */
export function exchanges(value: number) {
  return MONEY.map((money) => ({ value: money.value, count: value / money.value }))
    .filter(({ count }) => count > 1 && count <= MOST && Number.isInteger(count))
    .reverse();
}
