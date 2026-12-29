import { describe, expect, it } from "vitest";
import {
  answerCardQuiz,
  answerPassStart,
  answerQuestion,
  checkEnd,
  confirmPurchase,
  drawAndApplyCard,
  ranking,
  settle,
  endGame,
  resolveCardDice,
  resolveLanding,
  rollCardDice,
  startGame,
  takeTurn,
} from "./rules";
import { seqRng } from "./rng";
import {
  DEFAULT_SETTINGS,
  lateStartStep,
  lengthBonus,
  type Difficulty,
  type Player,
  type PlayerInput,
  type Question,
} from "./types";

// 測試輔助：不可變更新玩家
function replaceForTest(
  players: Player[],
  i: number,
  patch: Partial<Player>,
): Player[] {
  return players.map((p, idx) => (idx === i ? { ...p, ...patch } : p));
}

const Q: Question[] = [
  { id: "q1", type: "boolean", text: "台北是台灣首都", answer: "是" },
];
const PLAYERS: PlayerInput[] = [
  { name: "小明", color: "#ef4444", character: "capybara" },
  { name: "小華", color: "#3b82f6", character: "quokka" },
];

describe("startGame", () => {
  it("建立 playing 狀態，玩家在起點、持有起始金", () => {
    const s = startGame(DEFAULT_SETTINGS, Q, PLAYERS, 1000);
    expect(s.phase).toBe("playing");
    expect(s.players).toHaveLength(2);
    expect(s.players[0]).toMatchObject({
      name: "小明",
      money: 8000,
      position: 0,
      bankrupt: false,
      skipTurns: 0,
    });
    expect(s.currentPlayerIndex).toBe(0);
    expect(s.startedAt).toBe(1000);
    expect(s.questions).toEqual(Q);
  });

  it("每位玩家 id 唯一且 lapsByPlayer 初始為 0", () => {
    const s = startGame(DEFAULT_SETTINGS, Q, PLAYERS, 0);
    const ids = s.players.map((p) => p.id);
    expect(new Set(ids).size).toBe(2);
    ids.forEach((id) => expect(s.lapsByPlayer[id]).toBe(0));
  });
});

function game() {
  return startGame(DEFAULT_SETTINGS, Q, PLAYERS, 0);
}

describe("takeTurn 擲骰與移動", () => {
  it("擲骰移動並記錄 lastRoll（兩顆骰 0.99,0.99 → 6+6=12）", () => {
    const s = takeTurn(game(), seqRng([0.99, 0.99]), 0);
    expect(s.lastRoll).toEqual([6, 6]);
    expect(s.players[0].position).toBe(12); // 0 -> 12
  });

  it("繞過起點觸發加碼題並 lap+1（從 33 擲 5 → 繞回 4，先不發薪）", () => {
    let s = game();
    s = { ...s, players: replaceForTest(s.players, 0, { position: 33 }) };
    s = takeTurn(s, seqRng([0.5, 0]), 0); // 4 + 1 = 5; 33+5=38 %34 =4，經過起點
    expect(s.players[0].position).toBe(4);
    // 過起點先停下出加碼題，獎金尚未入帳，但圈數已 +1
    expect(s.pendingAction).toMatchObject({ kind: "passStartQuestion" });
    expect(s.players[0].money).toBe(DEFAULT_SETTINGS.startingMoney);
    expect(s.lapsByPlayer["p0"]).toBe(1);
  });

  it("過起點加碼題答對 +2500、答錯 +passStartBonus，作答後續結算落點", () => {
    let s = game();
    s = { ...s, players: replaceForTest(s.players, 0, { position: 33 }) };
    s = takeTurn(s, seqRng([0.5, 0]), 0); // 繞回 4，pendingAction = passStartQuestion
    const right = answerPassStart(s, true, seqRng([0]), 0);
    expect(right.players[0].money).toBe(DEFAULT_SETTINGS.startingMoney + 2500);
    const wrong = answerPassStart(s, false, seqRng([0]), 0);
    expect(wrong.players[0].money).toBe(
      DEFAULT_SETTINGS.startingMoney + DEFAULT_SETTINGS.passStartBonus,
    );
  });

  it("答對加碼金額可設定", () => {
    let s = game();
    s = {
      ...s,
      settings: { ...s.settings, passStartQuizBonus: 5000 },
      players: replaceForTest(s.players, 0, { position: 33 }),
    };
    s = takeTurn(s, seqRng([0.5, 0]), 0);
    const right = answerPassStart(s, true, seqRng([0]), 0);
    expect(right.players[0].money).toBe(DEFAULT_SETTINGS.startingMoney + 5000);
  });

  it("關掉過起點加碼題 → 不出題，直接 +passStartBonus 並結算落點", () => {
    let s = game();
    s = {
      ...s,
      settings: { ...s.settings, passStartQuiz: false },
      players: replaceForTest(s.players, 0, { position: 33 }),
    };
    s = takeTurn(s, seqRng([0.5, 0]), 0); // 繞回 4
    expect(s.pendingAction?.kind).not.toBe("passStartQuestion");
    expect(s.players[0].money).toBe(
      DEFAULT_SETTINGS.startingMoney + DEFAULT_SETTINGS.passStartBonus,
    );
    expect(s.lapsByPlayer["p0"]).toBe(1);
    expect(s.cutsceneEvents?.at(-1)).toMatchObject({
      kind: "passStart",
      amount: DEFAULT_SETTINGS.passStartBonus,
    });
  });

  it("skipTurns>0 時跳過該玩家、不擲骰、換下一位", () => {
    let s = game();
    s = { ...s, players: replaceForTest(s.players, 0, { skipTurns: 1 }) };
    const after = takeTurn(s, seqRng([0.99, 0.99]), 0);
    expect(after.players[0].skipTurns).toBe(0);
    expect(after.lastRoll).toBeNull();
    expect(after.currentPlayerIndex).toBe(1);
  });
});

describe("resolveLanding 各格", () => {
  it("無主地 → buyQuestion", () => {
    let s = game();
    s = { ...s, players: replaceForTest(s.players, 0, { position: 1 }) };
    s = resolveLanding(s, seqRng([0]), 0);
    expect(s.pendingAction?.kind).toBe("buyQuestion");
  });

  it("自己的地 → buildQuestion", () => {
    let s = game();
    s = {
      ...s,
      players: replaceForTest(s.players, 0, { position: 1, ownedTiles: [1] }),
    };
    s = resolveLanding(s, seqRng([0]), 0);
    expect(s.pendingAction?.kind).toBe("buildQuestion");
  });

  it("機會格 → drawCard(chance)", () => {
    let s = game();
    s = { ...s, players: replaceForTest(s.players, 0, { position: 3 }) };
    s = resolveLanding(s, seqRng([0]), 0);
    expect(s.pendingAction).toMatchObject({ kind: "drawCard", deck: "chance" });
  });

  it("監獄格 → skipTurns=1 並結束回合（pendingAction 為 null）", () => {
    let s = game();
    s = { ...s, players: replaceForTest(s.players, 0, { position: 11 }) };
    s = resolveLanding(s, seqRng([0]), 0);
    expect(s.players[0].skipTurns).toBe(1);
    expect(s.pendingAction).toBeNull();
    // 踩到監獄要觸發關監獄（暫停一回合）過場
    const last = s.cutsceneEvents?.at(-1);
    expect(last).toMatchObject({
      kind: "skip",
      playerId: s.players[0].id,
      reason: "jail",
    });
  });
});

describe("出題難度跟著玩家（差異化教學）", () => {
  const BANK: Question[] = [
    { id: "e", type: "short", text: "簡單題", answer: "a", difficulty: "easy" },
    { id: "n", type: "short", text: "普通題", answer: "b" },
    { id: "h", type: "short", text: "困難題", answer: "c", difficulty: "hard" },
  ];
  // 讓輪到的玩家站在無主地上觸發 buyQuestion，換不同亂數抽幾次，收集抽得到的題目
  function poolFor(
    difficulty: Difficulty | undefined,
    { questions = BANK, differentiated = true } = {},
  ) {
    const ids = new Set<string>();
    for (const r of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) {
      let s = startGame(
        { ...DEFAULT_SETTINGS, differentiated },
        questions,
        PLAYERS.map((p) => ({ ...p, difficulty })),
        0,
      );
      s = { ...s, players: replaceForTest(s.players, 0, { position: 1 }) };
      s = resolveLanding(s, seqRng([r]), 0);
      const pending = s.pendingAction;
      if (pending && "question" in pending) ids.add(pending.question.id);
    }
    return [...ids].sort();
  }

  it("簡單只抽簡單題", () => {
    expect(poolFor("easy")).toEqual(["e"]);
  });

  it("普通 = 普通以下：抽簡單與普通，不抽困難", () => {
    expect(poolFor("normal")).toEqual(["e", "n"]);
  });

  it("困難 = 困難以下：三級都抽得到", () => {
    expect(poolFor("hard")).toEqual(["e", "h", "n"]);
  });

  it("沒設難度的玩家算普通", () => {
    expect(poolFor(undefined)).toEqual(["e", "n"]);
  });

  it("沒勾差異化教學 → 忽略玩家難度，從整份題庫抽", () => {
    expect(poolFor("easy", { differentiated: false })).toEqual(["e", "h", "n"]);
  });

  it("該範圍沒有題目 → 退回整份題庫，不會抽空", () => {
    const onlyHard = BANK.filter((q) => q.id === "h");
    expect(poolFor("easy", { questions: onlyHard })).toEqual(["h"]);
  });
});

function landedOnUnowned() {
  let s = game();
  // tile 32 = 台北101（售價 2000），方便驗證金額
  s = { ...s, players: replaceForTest(s.players, 0, { position: 32 }) };
  return resolveLanding(s, seqRng([0]), 0); // pendingAction = buyQuestion(tile 32)
}

describe("answerQuestion / confirmPurchase 買地", () => {
  it("答對 → confirmBuy", () => {
    const s = answerQuestion(landedOnUnowned(), true, 0);
    expect(s.pendingAction).toMatchObject({
      kind: "confirmBuy",
      tileIndex: 32,
    });
  });

  it("答錯 → 不能買、結束回合、換人", () => {
    const s = answerQuestion(landedOnUnowned(), false, 0);
    expect(s.pendingAction).toBeNull();
    expect(s.players[0].ownedTiles).toEqual([]);
    expect(s.currentPlayerIndex).toBe(1);
  });

  it("confirm 買 → 扣地價、取得地、換人", () => {
    let s = answerQuestion(landedOnUnowned(), true, 0);
    s = confirmPurchase(s, true, 0);
    expect(s.players[0].ownedTiles).toEqual([32]);
    expect(s.players[0].money).toBe(8000 - 2000); // 台北101 售價 2000
    expect(s.currentPlayerIndex).toBe(1);
  });

  it("confirm 不買 → 不扣錢、不取得", () => {
    let s = answerQuestion(landedOnUnowned(), true, 0);
    s = confirmPurchase(s, false, 0);
    expect(s.players[0].ownedTiles).toEqual([]);
    expect(s.players[0].money).toBe(8000);
  });

  it("錢不足無法買", () => {
    let s = landedOnUnowned();
    s = { ...s, players: replaceForTest(s.players, 0, { money: 100 }) };
    s = answerQuestion(s, true, 0);
    s = confirmPurchase(s, true, 0);
    expect(s.players[0].ownedTiles).toEqual([]);
    expect(s.players[0].money).toBe(100);
  });
});

describe("蓋房", () => {
  function ownAndLand() {
    let s = game();
    // tile 32 = 台北101（蛋黃地，houseCost 700 / hotelCost 1100）
    s = {
      ...s,
      players: replaceForTest(s.players, 0, { position: 32, ownedTiles: [32] }),
    };
    return resolveLanding(s, seqRng([0]), 0); // buildQuestion
  }
  it("答對並確認 → houses+1、扣 houseCost", () => {
    let s = answerQuestion(ownAndLand(), true, 0);
    expect(s.pendingAction).toMatchObject({
      kind: "confirmBuild",
      tileIndex: 32,
    });
    s = confirmPurchase(s, true, 0);
    expect(s.players[0].houses[32]).toBe(1);
    expect(s.players[0].money).toBe(8000 - 700); // 台北101(蛋黃地) houseCost = 2000×0.35
  });

  it("蓋滿房子後再蓋 → 升級旅館（等級 3）、扣 hotelCost", () => {
    let s = game();
    // 已蓋滿 2 棟房子，停在自己的地 → buildQuestion（這次蓋的是旅館）
    s = {
      ...s,
      players: replaceForTest(s.players, 0, {
        position: 32,
        ownedTiles: [32],
        houses: { 32: 2 },
      }),
    };
    s = resolveLanding(s, seqRng([0]), 0);
    expect(s.pendingAction?.kind).toBe("buildQuestion");
    s = answerQuestion(s, true, 0);
    s = confirmPurchase(s, true, 0);
    expect(s.players[0].houses[32]).toBe(3); // 等級 3 = 旅館
    expect(s.players[0].money).toBe(8000 - 1100); // 台北101 hotelCost = 2000×0.55
  });
});

describe("破產", () => {
  it("付不出過路費 → 破產、釋地、後續被跳過", () => {
    let s = game();
    // p1 擁有 tile 32（台北101）並蓋旅館（高額過路費）
    s = {
      ...s,
      players: replaceForTest(s.players, 1, {
        ownedTiles: [32],
        houses: { 32: 3 },
      }),
    };
    // p0 錢只剩 100，停在 tile 32
    s = {
      ...s,
      players: replaceForTest(s.players, 0, { position: 32, money: 100 }),
    };
    s = resolveLanding(s, seqRng([0]), 0); // 觸發 payToll
    expect(s.players[0].bankrupt).toBe(true);
    expect(s.players[0].money).toBe(0);
    expect(s.players[0].ownedTiles).toEqual([]);
    // 地主收到 p0 能付的 100
    expect(s.players[1].money).toBe(8000 + 100);
  });
});

function landOnCard(_deck: "chance" | "fate", pos: number) {
  let s = game();
  s = { ...s, players: replaceForTest(s.players, 0, { position: pos }) };
  return s;
}

describe("drawAndApplyCard", () => {
  it("money 卡 → 加錢並結束回合", () => {
    // 機會格 index 3，seqRng 第一個值挑卡：挑到 c1(+2000)
    let s = landOnCard("chance", 3);
    s = resolveLanding(s, seqRng([0]), 0); // pendingAction drawCard chance, card index 0 = c1 +2000
    s = drawAndApplyCard(s, seqRng([0]), 0);
    expect(s.players[0].money).toBe(8000 + 2000);
    expect(s.currentPlayerIndex).toBe(1);
  });

  it("moveTo 起點(0) → 移動後落點結算（起點無事、結束回合）", () => {
    let s = landOnCard("chance", 3);
    // 強制抽到 c10 (moveTo 0)：CHANCE_CARDS index 9（共 10 張）→ rng 9/10+eps
    s = resolveLanding(s, seqRng([9 / 10 + 0.001]), 0);
    s = drawAndApplyCard(s, seqRng([0]), 0);
    expect(s.players[0].position).toBe(0);
  });

  it("jail 卡 → skipTurns=1 並記 skipReason=jail", () => {
    let s = landOnCard("fate", 6);
    // FATE_CARDS index 3 = f4 jail（共 10 張）→ rng 3/10+eps
    s = resolveLanding(s, seqRng([3 / 10 + 0.001]), 0);
    s = drawAndApplyCard(s, seqRng([0]), 0);
    expect(s.players[0].skipTurns).toBe(1);
    expect(s.players[0].skipReason).toBe("jail");
    expect(s.cutsceneEvents?.at(-1)).toMatchObject({
      kind: "skip",
      reason: "jail",
    });
  });

  it("生病卡（skip）→ skipReason=rest，不是監獄", () => {
    let s = landOnCard("fate", 6);
    // FATE_CARDS index 4 = f5 skip（生病休息）→ rng 4/10+eps
    s = resolveLanding(s, seqRng([4 / 10 + 0.001]), 0);
    s = drawAndApplyCard(s, seqRng([0]), 0);
    expect(s.players[0].skipTurns).toBe(1);
    expect(s.players[0].skipReason).toBe("rest");
  });

  it("連鎖達上限會強制結束（不會無限迴圈）", () => {
    let s = landOnCard("chance", 2);
    s = resolveLanding(s, seqRng([0]), 0);
    s = drawAndApplyCard(s, seqRng([0.99]), 0);
    expect(
      s.pendingAction === null || s.pendingAction.kind !== "drawCard",
    ).toBe(true);
  });
});

describe("互動式卡片", () => {
  // 抽到第 index 張互動卡（共 10 張）後停在等待玩家操作的 pendingAction
  function drawInteractive(
    deck: "chance" | "fate",
    pos: number,
    index: number,
  ) {
    let s = landOnCard(deck, pos);
    s = resolveLanding(s, seqRng([index / 10 + 0.001]), 0);
    return drawAndApplyCard(s, seqRng([0]), 0);
  }

  it("擲骰卡抽到後進入 cardDice、擲骰只記點數不套用", () => {
    const s = drawInteractive("chance", 3, 4); // c5 diceReward perPip 500
    expect(s.pendingAction?.kind).toBe("cardDice");
    const rolled = rollCardDice(s, seqRng([5 / 6 + 0.001])); // 擲出 6
    expect(rolled.pendingAction).toMatchObject({ kind: "cardDice", rolled: 6 });
    expect(rolled.players[0].money).toBe(8000); // 尚未套用
  });

  it("diceReward：點數 × perPip 入袋並結束回合", () => {
    let s = drawInteractive("chance", 3, 4); // c5 perPip 500
    s = rollCardDice(s, seqRng([5 / 6 + 0.001])); // 6
    s = resolveCardDice(s, seqRng([0]), 0);
    expect(s.players[0].money).toBe(8000 + 6 * 500);
    expect(s.currentPlayerIndex).toBe(1);
  });

  it("diceReward 負 perPip：依點數罰款", () => {
    let s = drawInteractive("fate", 6, 7); // f8 perPip -300
    s = rollCardDice(s, seqRng([3 / 6 + 0.001])); // 4
    s = resolveCardDice(s, seqRng([0]), 0);
    expect(s.players[0].money).toBe(8000 - 4 * 500);
  });

  it("diceBet：雙數賠錢、單數贏錢", () => {
    let lose = drawInteractive("chance", 3, 7); // c8 amount 2000
    lose = rollCardDice(lose, seqRng([1 / 6 + 0.001])); // 2（雙數）
    lose = resolveCardDice(lose, seqRng([0]), 0);
    expect(lose.players[0].money).toBe(8000 - 2000);

    let win = drawInteractive("chance", 3, 7);
    win = rollCardDice(win, seqRng([0])); // 1（單數）
    win = resolveCardDice(win, seqRng([0]), 0);
    expect(win.players[0].money).toBe(8000 + 2000);
  });

  it("diceMove：點數即前進步數，經過起點觸發加碼題（作答後才發獎）", () => {
    let s = drawInteractive("chance", 3, 5); // c6 diceMove
    s = { ...s, players: replaceForTest(s.players, 0, { position: 30 }) };
    s = rollCardDice(s, seqRng([3 / 6 + 0.001])); // 4 → 30+4=34 → 起點
    s = resolveCardDice(s, seqRng([0]), 0);
    expect(s.players[0].position).toBe(0);
    expect(s.pendingAction).toMatchObject({ kind: "passStartQuestion" });
    expect(s.players[0].money).toBe(8000); // 尚未發獎
    const after = answerPassStart(s, true, seqRng([0]), 0);
    expect(after.players[0].money).toBe(8000 + 2500);
  });

  it("quiz 答對：得獎金（機會 c7 +2000）", () => {
    const s = drawInteractive("chance", 3, 6); // c7 reward 2000
    expect(s.pendingAction?.kind).toBe("cardQuiz");
    const after = answerCardQuiz(s, true, 0);
    expect(after.players[0].money).toBe(8000 + 2000);
    expect(after.currentPlayerIndex).toBe(1);
  });

  it("quiz 答錯 money：罰款（命運 f6 −1500）", () => {
    const s = drawInteractive("fate", 6, 5); // f6 onWrong money 1500
    const after = answerCardQuiz(s, false, 0);
    expect(after.players[0].money).toBe(8000 - 1500);
  });

  it("quiz 答錯 jail：進監獄並暫停一回合、當下觸發監獄過場（命運 f7）", () => {
    const s = drawInteractive("fate", 6, 6); // f7 onWrong jail
    const after = answerCardQuiz(s, false, 0);
    expect(after.players[0].skipTurns).toBe(1);
    expect(after.players[0].skipReason).toBe("jail");
    expect(after.cutsceneEvents?.at(-1)).toMatchObject({
      kind: "skip",
      reason: "jail",
    });
  });
});

describe("結束條件", () => {
  it("moneyGoal 達標立即結束、該玩家第一", () => {
    let s = startGame(
      {
        ...DEFAULT_SETTINGS,
        endCondition: { type: "moneyGoal", amount: 10000 },
      },
      Q,
      PLAYERS,
      0,
    );
    s = { ...s, players: replaceForTest(s.players, 0, { position: 3 }) };
    // 機會格抽 c1 +2000 → 8000+2000=10000 >= 10000
    s = resolveLanding(s, seqRng([0]), 0);
    s = drawAndApplyCard(s, seqRng([0]), 0);
    expect(s.phase).toBe("gameover");
    expect(ranking(s)[0].name).toBe("小明");
  });

  it("time 到 → 結束", () => {
    let s = startGame(
      { ...DEFAULT_SETTINGS, endCondition: { type: "time", minutes: 10 } },
      Q,
      PLAYERS,
      0,
    );
    // 經過 11 分鐘（毫秒）
    s = takeTurn(s, seqRng([0, 0]), 11 * 60 * 1000);
    expect(s.phase).toBe("gameover");
  });

  it("ranking 依現金排序，同分比資產", () => {
    let s = game();
    s = {
      ...s,
      players: replaceForTest(s.players, 0, { money: 5000, ownedTiles: [1] }),
    };
    s = { ...s, players: replaceForTest(s.players, 1, { money: 5000 }) };
    expect(ranking(s)[0].name).toBe("小明"); // 同現金，p0 有資產
  });
});


describe("題庫洗牌循環", () => {
  it("買地與蓋房共用出題順序，出完整份才重複，保留輸入狀態", () => {
    const bank = ["a", "b", "c"].map(id => ({ ...Q[0], id }));
    let state = startGame(DEFAULT_SETTINGS, bank, PLAYERS, 0);
    state = { ...state, players: replaceForTest(state.players, 0, { position: 1 }) };
    const ids: string[] = [];
    for (let i = 0; i < 9; i++) {
      const before = JSON.stringify(state);
      const next = resolveLanding(state, () => 0, 0);
      expect(JSON.stringify(state)).toBe(before);
      const pending = next.pendingAction;
      if (!pending || !("question" in pending)) throw new Error("expected question");
      ids.push(pending.question.id);
      state = JSON.parse(JSON.stringify(next)); // 模擬持久化還原
      if (i === 0) state.players[0].ownedTiles = [1];
    }
    for (let i = 0; i < ids.length; i += bank.length) {
      expect(new Set(ids.slice(i, i + bank.length)).size).toBe(bank.length);
    }
  });
});


it("過起點、買地與機會問答共同用完整份題庫才重複", () => {
  const bank = ["a", "b", "c"].map(id => ({ ...Q[0], id }));
  let state = startGame(DEFAULT_SETTINGS, bank, PLAYERS, 0);
  state = { ...state, players: replaceForTest(state.players, 0, { position: 33 }) };
  state = takeTurn(state, () => 0, 0);
  const pending = state.pendingAction;
  if (pending?.kind !== "passStartQuestion") throw new Error("expected pass start");
  const ids = [pending.question.id];
  state = answerPassStart(state, true, () => 0, 0);
  if (state.pendingAction?.kind !== "buyQuestion") throw new Error("expected buy");
  ids.push(state.pendingAction.question.id);
  state = { ...state, players: replaceForTest(state.players, 0, { position: 3 }) };
  state = resolveLanding(state, () => 0.601, 0); // 機會問答卡 c7
  state = drawAndApplyCard(state, () => 0, 0);
  if (state.pendingAction?.kind !== "cardQuiz") throw new Error("expected card quiz");
  ids.push(state.pendingAction.question.id);
  expect(new Set(ids).size).toBe(3);
});

it("差異化難度題庫各自依序出完，換學生不重置", () => {
  const bank: Question[] = [
    { ...Q[0], id: "e1", difficulty: "easy" },
    { ...Q[0], id: "e2", difficulty: "easy" },
    { ...Q[0], id: "n1", difficulty: "normal" },
  ];
  let state = startGame({ ...DEFAULT_SETTINGS, differentiated: true }, bank,
    PLAYERS.map((p, i) => ({ ...p, difficulty: i === 0 ? "easy" : "normal" })), 0);
  state = { ...state, players: state.players.map(p => ({ ...p, position: 1 })) };
  const seen: string[][] = [[], []];
  for (let i = 0; i < 12; i++) {
    const player = i % 2;
    state = resolveLanding({ ...state, currentPlayerIndex: player }, () => 0, 0);
    const pending = state.pendingAction;
    if (!pending || !("question" in pending)) throw new Error("expected question");
    seen[player].push(pending.question.id);
  }
  for (let i = 0; i < 6; i += 2) expect(seen[0].slice(i, i + 2).sort()).toEqual(["e1", "e2"]);
  for (let i = 0; i < 6; i += 3) expect(seen[1].slice(i, i + 3).sort()).toEqual(["e1", "e2", "n1"]);
});

describe("結算加分", () => {
  const SETTINGS = {
    ...DEFAULT_SETTINGS,
    bonuses: {
      land: 500,
      house: 300,
      mostCorrect: 2000,
      mostJail: 1000,
      mostChance: 800,
      mostFate: 700,
    },
  };
  const base = () => startGame(SETTINGS, Q, PLAYERS, 0);

  it("答對、進監獄、踩機會命運都記在當下那位玩家", () => {
    let s = base();
    // 小明踩無主地答對
    s = { ...s, players: replaceForTest(s.players, 0, { position: 1 }) };
    s = resolveLanding(s, seqRng([0]), 0);
    s = answerQuestion(s, true, 0);
    s = confirmPurchase(s, false, 0); // 換小華
    // 小華踩監獄
    s = { ...s, players: replaceForTest(s.players, 1, { position: 11 }) };
    s = resolveLanding(s, seqRng([0]), 0); // 換小明
    // 小明踩機會
    s = { ...s, players: replaceForTest(s.players, 0, { position: 3 }) };
    s = resolveLanding(s, seqRng([0]), 0);
    expect(s.stats?.p0).toMatchObject({ correct: 1, chance: 1, fate: 0 });
    expect(s.stats?.p1).toMatchObject({ jail: 1 });
  });

  it("服刑跳過那回合不再算一次進監獄", () => {
    let s = base();
    s = { ...s, players: replaceForTest(s.players, 0, { position: 11 }) };
    s = resolveLanding(s, seqRng([0]), 0); // 小明進監獄、換小華
    s = { ...s, currentPlayerIndex: 0 };
    s = takeTurn(s, seqRng([0]), 0); // 小明服刑跳過
    expect(s.stats?.p0?.jail).toBe(1);
  });

  it("每塊地、每棟房各加；最多的人加分，同分都拿、0 次沒人拿", () => {
    let s = base();
    s = {
      ...s,
      players: replaceForTest(
        replaceForTest(s.players, 0, {
          money: 5000,
          ownedTiles: [1, 2],
          houses: { 1: 2 },
        }),
        1,
        { money: 6000 },
      ),
      stats: {
        p0: { correct: 3, jail: 1, chance: 0, fate: 2 },
        p1: { correct: 3, jail: 0, chance: 0, fate: 1 },
      },
    };
    const r = settle(s);
    const award = (k: string) => r.awards.find((a) => a.key === k);
    expect(award("land")?.winners).toEqual([
      { playerId: "p0", count: 2, amount: 1000 },
    ]);
    expect(award("house")?.winners).toEqual([
      { playerId: "p0", count: 2, amount: 600 },
    ]);
    expect(award("mostCorrect")?.winners.map((w) => w.playerId)).toEqual([
      "p0",
      "p1",
    ]);
    expect(award("mostChance")?.winners).toEqual([]);
    // 小明 5000 + 1000 + 600 + 2000 + 1000 + 700 = 10300；小華 6000 + 2000 = 8000
    expect(r.rows.map((row) => [row.player.id, row.total])).toEqual([
      ["p0", 10300],
      ["p1", 8000],
    ]);
  });

  it("沒設加分（舊設定、舊局）→ 沒有加分項目，名次照現金", () => {
    let s = startGame(DEFAULT_SETTINGS, Q, PLAYERS, 0);
    s = { ...s, players: replaceForTest(s.players, 1, { money: 9000 }) };
    const r = settle(s);
    expect(r.awards).toEqual([]);
    expect(r.rows.map((row) => row.player.id)).toEqual(["p1", "p0"]);
  });
});

describe("晚出發補償", () => {
  const four = [...PLAYERS, ...PLAYERS];
  const minutes = (m: number) => m * 60 * 1000;
  const playing = () => startGame({ ...DEFAULT_SETTINGS, playerCount: 4 }, Q, four, 0);

  it("限時局玩到時間到 → 每晚一位多 $600，破產的人不補", () => {
    let s = playing();
    s = { ...s, players: replaceForTest(s.players, 2, { bankrupt: true, money: 0 }) };
    const r = settle(checkEnd(s, minutes(40)));
    expect(r.awards.at(-1)).toEqual({
      key: "lateStart",
      amount: 600,
      winners: [
        { playerId: "p1", count: 1, amount: 600 },
        { playerId: "p3", count: 3, amount: 1800 },
      ],
    });
    expect(r.rows.map((row) => [row.player.id, row.total])).toEqual([
      ["p3", 9800],
      ["p1", 8600],
      ["p0", 8000],
      ["p2", 0],
    ]);
  });

  it("時間還沒到就提前結算 → 不補", () => {
    expect(settle(endGame(playing())).awards).toEqual([]);
  });

  it("圈數與金額達標的局 → 不補", () => {
    for (const endCondition of [{ type: "laps", count: 3 }, { type: "moneyGoal", amount: 20000 }] as const) {
      let s = playing();
      s = { ...s, settings: { ...s.settings, endCondition }, lapsByPlayer: { p0: 3 }, players: replaceForTest(s.players, 0, { money: 20000 }) };
      const ended = checkEnd(s, 0);
      expect(ended.phase).toBe("gameover");
      expect(settle(ended).awards).toEqual([]);
    }
  });

  it("人越多單價越低，局越長單價越高", () => {
    const step = (m: number, n: number) => lateStartStep({ type: "time", minutes: m }, n);
    expect([2, 4, 6, 10, 20].map((n) => step(40, n))).toEqual([600, 600, 400, 300, 200]);
    expect([20, 30, 40, 60].map((m) => step(m, 20))).toEqual([100, 150, 200, 300]);
  });
});

describe("只剩一人", () => {
  it("對手都破產 → 直接結算，時間沒到不給晚出發補償", () => {
    let s = startGame(DEFAULT_SETTINGS, Q, PLAYERS, 0);
    expect(checkEnd(s, 0).phase).toBe("playing");
    s = { ...s, players: replaceForTest(s.players, 0, { bankrupt: true, money: 0 }) };
    const ended = checkEnd(s, 0);
    expect(ended.phase).toBe("gameover");
    expect(settle(ended).awards).toEqual([]);
    expect(settle(ended).rows[0].player.id).toBe("p1");
  });
});

describe("短局加分", () => {
  it("2 人 3 圈最短，土地加最多；局越長越少", () => {
    const land = (count: number, n: number) => lengthBonus({ type: "laps", count }, n).land;
    expect([land(3, 2), land(5, 2), land(3, 4), land(3, 6), land(5, 4)]).toEqual([1000, 500, 500, 300, undefined]);
  });
});

describe("老師手動結束", () => {
  it("進行中直接進結算，清掉待處理的題目；已結束的局不變", () => {
    let s = startGame(DEFAULT_SETTINGS, Q, PLAYERS, 0);
    s = { ...s, players: replaceForTest(s.players, 0, { position: 1 }) };
    s = resolveLanding(s, seqRng([0]), 0);
    expect(s.pendingAction?.kind).toBe("buyQuestion");
    const ended = endGame(s);
    expect(ended.phase).toBe("gameover");
    expect(ended.pendingAction).toBeNull();
    expect(endGame(ended)).toBe(ended);
  });
});
