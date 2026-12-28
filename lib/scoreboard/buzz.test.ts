import { describe, expect, it } from "vitest";
import {
  addPlayer,
  rebindOrder,
  nextOrder,
  handRaiser,
  synchronizeNewPeer,
  STATE_RETRY_MS,
  relayStatus,
  RELAY_TIMEOUT_MS,
  isConnectedToHost,
} from "./buzz";

const a = { id: "a", uid: "u-a", name: "小明" };
const b = { id: "b", uid: "u-b", name: "小華" };
const base = { open: true, players: [a, b], order: [] };

describe("nextOrder", () => {
  it("依按鈴先後排序", () => {
    const first = nextOrder(base, "b")!;
    expect(first).toEqual([b]);
    expect(nextOrder({ ...base, order: first }, "a")).toEqual([b, a]);
  });

  it("沒開放搶答時不計", () => {
    expect(nextOrder({ ...base, open: false }, "a")).toBeNull();
  });

  it("沒報到的 peer 不計", () => {
    expect(nextOrder(base, "ghost")).toBeNull();
  });

  it("同一個人按第二次不計", () => {
    expect(nextOrder({ ...base, order: [a] }, "a")).toBeNull();
  });
});

describe("handRaiser", () => {
  it("還沒開放搶答時按鈴＝舉手，回傳他的 uid", () => {
    expect(handRaiser({ ...base, open: false }, "a")).toBe("u-a");
  });

  it("開放搶答中按鈴是搶答，不是舉手", () => {
    expect(handRaiser(base, "a")).toBeNull();
  });

  it("沒報到的 peer 舉手不理", () => {
    expect(handRaiser({ ...base, open: false }, "ghost")).toBeNull();
  });
});

describe("addPlayer", () => {
  it("同一條連線換 uid 再報到，不會多佔名額", () => {
    expect(addPlayer([a, b], "a", { uid: "u-other", name: "灌水" }, new Set(["a", "b"]))).toEqual([a, b]);
  });

  it("已經在名單裡的連線，不能拿斷線同學的 uid 頂替他", () => {
    expect(addPlayer([a, b], "a", { uid: "u-b", name: "冒名" }, new Set(["a"]))).toEqual([a, b]);
  });

  it("格子的主人還在線時，別人拿他的 uid 不能搶走格子", () => {
    expect(addPlayer([a, b], "evil", { uid: "u-a", name: "假的" }, new Set(["a", "b"]))).toEqual([a, b]);
  });

  it("加入人數到 40 就不再多開格子", () => {
    const full = Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, uid: `u${i}`, name: `${i}` }));
    expect(addPlayer(full, "x", { uid: "u-x", name: "x" })).toBe(full);
  });

  it("新的裝置排到最後面", () => {
    expect(addPlayer([a], "b", { uid: "u-b", name: "小華" })).toEqual([a, b]);
  });

  it("同一台裝置重連只換 peer id，順位不動（分數才不會跑掉）", () => {
    expect(addPlayer([a, b], "a2", { uid: "u-a", name: "小明" })).toEqual([
      { ...a, id: "a2" },
      b,
    ]);
  });

  it("同一條連線重複報到不產生新狀態", () => {
    const players = [a, b];
    expect(addPlayer(players, "a", { uid: "u-a", name: "小明" })).toBe(
      players,
    );
  });

  it("同名的兩個學生各佔一格：不然被擠掉的那個按鈴老師端不會顯示", () => {
    const both = addPlayer([a], "b", { uid: "u-b", name: "小明" });
    expect(both).toHaveLength(2);
    expect(both[0].id).toBe("a");
  });

  it("都沒填名字也是兩個人，不會互相擠掉", () => {
    const both = addPlayer(
      addPlayer([], "p1", { uid: "u-1", name: "" }),
      "p2",
      { uid: "u-2", name: "  " },
    );
    expect(both.map((p) => p.name)).toEqual(["同學", "同學"]);
    expect(both.map((p) => p.id)).toEqual(["p1", "p2"]);
  });

  it("改了名字再連，還是同一格", () => {
    expect(addPlayer([a], "a2", { uid: "u-a", name: "阿明" })).toEqual([
      { id: "a2", uid: "u-a", name: "阿明" },
    ]);
  });
});

describe("rebindOrder", () => {
  it("重連後把舊名次綁到新 peer，不能再次按鈴", () => {
    const players = addPlayer([a, b], "a2", { uid: "u-a", name: "小明" });
    const order = rebindOrder([a], players);
    expect(order).toEqual([{ ...a, id: "a2" }]);
    expect(nextOrder({ open: true, players, order }, "a2")).toBeNull();
  });
});

describe("synchronizeNewPeer", () => {
  it("新 peer 一建立資料通道就先收到目前狀態，不等待固定半秒", () => {
    const sent: string[] = [];
    const scheduled: { delay: number; task: () => void }[] = [];

    synchronizeNewPeer(
      () => sent.push("state"),
      (task, delay) => void scheduled.push({ task, delay }),
    );

    expect(sent).toEqual(["state"]);
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0].delay).toBe(STATE_RETRY_MS);
  });
});

describe("relayStatus", () => {
  const OPEN = 1;
  const CONNECTING = 0;

  it("有一台連上就算通", () => {
    expect(
      relayStatus({ a: { readyState: CONNECTING }, b: { readyState: OPEN } }, 0),
    ).toBe("up");
  });

  it("還在連的時候不急著判死", () => {
    expect(relayStatus({ a: { readyState: CONNECTING } }, 3000)).toBe(
      "connecting",
    );
  });

  it("等超過時限都沒通就是連不上", () => {
    expect(relayStatus({ a: { readyState: CONNECTING } }, RELAY_TIMEOUT_MS)).toBe(
      "down",
    );
  });

  it("一台 socket 都沒有，等到時限一樣是連不上", () => {
    expect(relayStatus({}, RELAY_TIMEOUT_MS)).toBe("down");
  });
});

describe("isConnectedToHost", () => {
  it("只連到另一位學生不算連上老師", () => {
    expect(isConnectedToHost(null, { student: {} })).toBe(false);
  });

  it("認定的老師仍在 peer 清單才算連線", () => {
    expect(isConnectedToHost("teacher", { teacher: {}, student: {} })).toBe(true);
    expect(isConnectedToHost("teacher", { student: {} })).toBe(false);
  });
});
