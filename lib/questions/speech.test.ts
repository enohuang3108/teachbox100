import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chineseVoices, migrateSpeech, questionVoice, speakQuestion, useSpeechStore } from "./speech";

const voice = (voiceURI: string, lang: string, name = voiceURI): SpeechSynthesisVoice => ({
  voiceURI, lang, name, default: false, localService: true,
});

describe("領地戰朗讀聲音", () => {
  it("優先採用老師選定的聲音，換裝置找不到時回到台灣華語、其他中文", () => {
    const female = voice("female", "zh-TW");
    const male = voice("male", "zh-CN");
    const english = voice("english", "en-US");
    expect(questionVoice([english, female, male], "male")).toBe(male);
    expect(questionVoice([english, female, male], "missing")).toBe(female);
    expect(questionVoice([english, male], "missing")).toBe(male);
    expect(questionVoice([english], "missing")).toBeUndefined();
  });

  it("瀏覽器有 Google 中文聲音時只列 Google 的，沒有時列全部中文聲音", () => {
    const meijia = voice("meijia", "zh-TW");
    const tw = voice("g-tw", "zh-TW", "Google 國語（臺灣）");
    const hk = voice("g-hk", "zh-HK", "Google 粤語（香港）");
    const cn = voice("g-cn", "zh-CN", "Google 普通话（中国大陆）");
    const english = voice("g-en", "en-US", "Google US English");
    expect(chineseVoices([meijia, tw, hk, cn, english])).toEqual([tw, hk, cn]);
    expect(chineseVoices([meijia, english])).toEqual([meijia]);
    expect(questionVoice([meijia, tw, hk], "meijia")).toBe(tw);
  });
});

describe("唸一段題目", () => {
  const prefs = { speechRate: 1.2, voiceURI: "male" };
  const event = {} as never;
  let spoken: SpeechSynthesisUtterance[];
  const cancel = vi.fn();
  const done = vi.fn();
  const synth = {
    getVoices: () => [voice("female", "zh-TW"), voice("male", "zh-TW")],
    speak: (u: SpeechSynthesisUtterance) => { spoken.push(u); },
    cancel,
  };
  const browser = (speechSynthesis: unknown) => {
    class Utterance { constructor(public text: string) {} }
    vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
    vi.stubGlobal("window", {
      speechSynthesis,
      SpeechSynthesisUtterance: Utterance,
      setTimeout: (run: () => void, ms: number) => setTimeout(run, ms),
      clearTimeout: (id: number) => clearTimeout(id),
    });
  };
  /** speak 排在 microtask，等它跑完 */
  const speak = async () => {
    const stop = speakQuestion("太陽從東邊升起", prefs, done);
    await Promise.resolve();
    return stop;
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.clearAllMocks();
    spoken = [];
    browser(synth);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("用老師選的語速與聲音唸，唸完才回呼一次，自然結束不 cancel", async () => {
    const stop = await speak();
    expect(spoken).toHaveLength(1);
    expect(spoken[0]).toMatchObject({ text: "太陽從東邊升起", rate: 1.2, voice: { voiceURI: "male" } });
    spoken[0].onstart!(event);
    vi.advanceTimersByTime(6000);
    expect(done).not.toHaveBeenCalled();
    spoken[0].onend!(event);
    vi.advanceTimersByTime(120_000);
    stop();
    expect(done).toHaveBeenCalledTimes(1);
    expect(cancel).not.toHaveBeenCalled();
  });

  it("瀏覽器不支援就直接繼續", () => {
    browser(undefined);
    speakQuestion("題目", prefs, done);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("播放失敗或 speak 丟錯都能繼續", async () => {
    await speak();
    spoken[0].onerror!(event);
    expect(done).toHaveBeenCalledTimes(1);
    browser({ ...synth, speak: () => { throw new Error("blocked"); } });
    await speak();
    expect(done).toHaveBeenCalledTimes(2);
  });

  it("五秒還沒開始唸就放棄等待", async () => {
    await speak();
    vi.advanceTimersByTime(4999);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("中途停止會 cancel，而且不再回呼", async () => {
    const stop = await speak();
    stop();
    vi.advanceTimersByTime(120_000);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(done).not.toHaveBeenCalled();
  });

  it("掛上後馬上卸下（StrictMode）不會開口，也不會 cancel 到別人", async () => {
    speakQuestion("題目", prefs, done)();
    await Promise.resolve();
    expect(spoken).toHaveLength(0);
    expect(cancel).not.toHaveBeenCalled();
  });
});

describe("朗讀預設是關的", () => {
  const old = { reading: true, speechRate: 1.2, voiceURI: "v", units: { "/monopoly": { reading: true } } };
  it("新的裝置是關的；以前沒動過設定的也改成關，語速與單元裡自己開的留著", () => {
    expect(useSpeechStore.getInitialState().reading).toBe(false);
    expect(migrateSpeech(old, 0)).toEqual({ ...old, reading: false });
  });
  it("自己選過的、改版之後存的都不動", () => {
    expect(migrateSpeech({ ...old, chosen: true }, 0)).toMatchObject({ reading: true });
    expect(migrateSpeech(old, 1)).toMatchObject({ reading: true });
  });
});
