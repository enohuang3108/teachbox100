"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Switch } from "@/components/atoms/shadcn/switch";
import { Button } from "@/components/atoms/shadcn/button";
import { chineseVoices, questionVoice, SPEECH_RATES, type SpeechPreferences } from "@/lib/questions/speech";

/** 一項輔助的標題：朗讀、注音。附屬的選項要比它小一級 */
export const ASSIST_TITLE = "text-ink text-base font-extrabold";
const NOTE = "text-muted-foreground mt-1 pr-16 text-sm leading-[1.7] font-normal";
const ROW = "flex min-h-14 items-center justify-between gap-4 text-sm";
const SELECT = "border-ink/10 bg-paper text-ink h-10 min-w-0 rounded-xl border px-3 text-sm font-bold";

/** 單元的「輔助」與全站設定頁的預設共用；改到哪裡由外面決定 */
export function SpeechSettings({ value: { reading, speechRate, voiceURI }, onChange }: { value: SpeechPreferences; onChange: (patch: Partial<SpeechPreferences>) => void }) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [error, setError] = useState(false);
  // Firefox 核心（含 Zen）在 macOS 朗讀結尾會爆音，是瀏覽器本身的問題；設定視窗只在 client 開
  const [gecko] = useState(() => typeof navigator !== "undefined" && /firefox/i.test(navigator.userAgent));
  const previewing = useRef<SpeechSynthesisUtterance | null>(null);
  const id = useId();

  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const update = () => setVoices(chineseVoices(synth.getVoices()));
    update();
    synth.addEventListener?.("voiceschanged", update);
    return () => {
      synth.removeEventListener?.("voiceschanged", update);
      if (previewing.current) { previewing.current = null; synth.cancel(); }
    };
  }, []);

  const stopPreview = () => {
    if (previewing.current) {
      previewing.current = null;
      window.speechSynthesis?.cancel();
    }
  };
  const preview = () => {
    stopPreview();
    setError(false);
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) { setError(true); return; }
    const utterance = new SpeechSynthesisUtterance("準備好了嗎？請仔細聽題目，倒數結束再作答。");
    utterance.lang = "zh-TW";
    utterance.rate = speechRate;
    const voice = questionVoice(synth.getVoices(), voiceURI);
    if (voice) utterance.voice = voice;
    utterance.onend = () => { if (previewing.current === utterance) previewing.current = null; };
    utterance.onerror = () => {
      if (previewing.current !== utterance) return;
      previewing.current = null;
      setError(true);
    };
    previewing.current = utterance;
    try { synth.speak(utterance); }
    catch { previewing.current = null; setError(true); }
  };

  const lost = voiceURI !== "" && !voices.some((voice) => voice.voiceURI === voiceURI);
  return (
    <section aria-label="題目朗讀設定">
      <label htmlFor={`${id}-reading`} className="flex cursor-pointer items-center justify-between gap-4">
        <span className={ASSIST_TITLE}>題目朗讀</span>
        <Switch id={`${id}-reading`} checked={reading}
          onCheckedChange={(on) => { stopPreview(); onChange({ reading: on }); }} />
      </label>
      <p className={NOTE}>先唸題目，唸完才開放作答。單元靜音時不朗讀。</p>
      {/* 附屬在朗讀底下的：縮在淺底裡、字小一級，關掉就整塊變淡 */}
      <fieldset disabled={!reading} className="bg-ink/5 mt-4 min-w-0 rounded-2xl px-4 disabled:opacity-50">
        <div className="divide-ink/10 divide-y">
          <label htmlFor={`${id}-rate`} className={ROW}>
            <span className="text-ink-soft shrink-0">語速</span>
            <select id={`${id}-rate`} aria-label="朗讀語速" value={speechRate}
              onChange={(event) => { stopPreview(); onChange({ speechRate: Number(event.target.value) }); }}
              className={SELECT}>
              {SPEECH_RATES.map((rate) => <option key={rate} value={rate}>{rate} 倍</option>)}
            </select>
          </label>
          <div className={ROW}>
            <label htmlFor={`${id}-voice`} className="text-ink-soft shrink-0">聲音</label>
            <span className="flex min-w-0 items-center justify-end gap-2">
              <select id={`${id}-voice`} aria-label="朗讀聲音" value={lost ? "" : voiceURI}
                onChange={(event) => { stopPreview(); onChange({ voiceURI: event.target.value }); }}
                className={SELECT}>
                <option value="">預設中文聲音</option>
                {/* 名稱是裝置給的，什麼字都有：用系統字，不為它下載完整字型 */}
                {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI} className="[font-family:system-ui]">{voice.name}（{voice.lang}）</option>)}
              </select>
              <Button type="button" variant="outline" aria-label="試聽聲音" onClick={preview} className="h-10 shrink-0 rounded-xl px-3 active:scale-[0.97]">試聽</Button>
            </span>
          </div>
        </div>
      </fieldset>
      {lost && <p className="text-caption text-warning-ink mt-3">這台裝置找不到原本的聲音，將使用預設中文聲音。</p>}
      {gecko && <p className="text-caption text-warning-ink mt-3">這個瀏覽器朗讀結尾可能會有爆音，建議改用 Chrome。</p>}
      {error && <p role="alert" className="text-caption text-danger-ink mt-3">目前無法播放聲音，請確認裝置的語音設定。</p>}
    </section>
  );
}
