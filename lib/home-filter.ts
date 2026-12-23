import { homeGroups } from "@/app/home.config";
import type { PageKey } from "@/app/pages.config";

/** 三組標籤各選了什麼；null 是「不限」 */
export interface Picks {
  kind: string | null;
  players: string | null;
  play: string | null;
}
export const ANY: Picks = { kind: null, players: null, play: null };

const units = homeGroups.flatMap(({ key: kind, units }) =>
  units.map(({ key, players = [], play }) => ({ key, tags: { kind: [kind], players: players as string[], play: play ? [play as string] : [] } })),
);

const filters = Object.keys(ANY) as (keyof Picks)[];

/** 三組都符合的單元 */
export const matching = (picks: Picks): Set<PageKey> =>
  new Set(units.filter(({ tags }) => filters.every((k) => picks[k] === null || tags[k].includes(picks[k]))).map(({ key }) => key));

/** 其他兩組不動，改選這個還找不找得到東西；找不到的標籤會變淡 */
export const canPick = (picks: Picks, filter: keyof Picks, value: string) => matching({ ...picks, [filter]: value }).size > 0;

/** 改選一個標籤。跟它湊不出東西的那一組放回「不限」，所以怎麼按都找得到 */
export const pick = (picks: Picks, filter: keyof Picks, value: string | null) =>
  filters.reduce<Picks>((next, k) => {
    const both = { ...next, [k]: picks[k] };
    return k !== filter && matching(both).size > 0 ? both : next;
  }, { ...ANY, [filter]: value });
