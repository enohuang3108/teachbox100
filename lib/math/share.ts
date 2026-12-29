import { defineCodec, fail, GS, num, rows, US } from "@/lib/share/codec";
import { QUESTION_COUNTS } from "./store";
import { TABLES } from "./multiplication";

export interface MultiplicationSetup {
  tables: number[];
  count: number;
}

export const multiplicationShare = defineCodec<MultiplicationSetup>(
  (s) => ["1", s.count, s.tables.join(GS)].join(US),
  (text) => {
    const [[, count, tables]] = rows(text, "1");
    const parsed = tables ? tables.split(GS).map(num) : [];
    if (parsed.some((t) => !(TABLES as readonly number[]).includes(t))) fail();
    // 連結是別人給的：一億題會讓老師的分頁卡死
    if (!(QUESTION_COUNTS as readonly number[]).includes(num(count))) fail();
    return { tables: parsed, count: num(count) };
  },
);
