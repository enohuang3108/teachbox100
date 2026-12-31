import { TABLES } from "@/lib/math/multiplication";

/** 設定頁示範的排數 */
export const DEMO_ROWS = 4;
/** 設定頁拿選到的乘法表中間那一段示範 */
export const demoTable = (tables: readonly number[]) => tables[tables.length >> 1] || 6;
/** 九九乘法一打開的樣子：3D 在頁面接上之前先照這個擺 */
export const multiplicationOpening = () => ({ a: demoTable(TABLES), b: DEMO_ROWS, show: true, live: true });
