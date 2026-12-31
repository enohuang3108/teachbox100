"use client";

import { rms, smooth, toLevel } from "@/lib/noise/meter";
import { useCallback, useEffect, useRef, useState } from "react";

/** lost：開著開著麥克風被拔掉，或系統收回權限 */
export type MicState = "idle" | "starting" | "on" | "denied" | "missing" | "unsupported" | "lost";

/**
 * 麥克風音量。整條鏈路都在瀏覽器裡，沒有任何音訊被錄下或送出。
 * 用 rAF 而不是 setInterval：跟畫面更新同步，切到背景分頁自動停。
 * 音量每一格交給 onLevel，不放進 React state。
 */
export function useNoiseMeter(onLevel: (level: number, now: number) => void) {
  const [state, setState] = useState<MicState>("idle");
  const listener = useRef(onLevel);
  listener.current = onLevel;
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef(0);
  // 每次 start／stop 都換一代：等權限時離開頁面或又按一次，晚到的 stream 認得出自己過期了
  const genRef = useRef(0);

  const release = useCallback(() => {
    genRef.current++;
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    ctxRef.current?.close();
    streamRef.current = null;
    ctxRef.current = null;
  }, []);
  const stop = useCallback(() => {
    release();
    setState("idle");
  }, [release]);

  const start = useCallback(async () => {
    release();
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      setState("unsupported");
      return;
    }
    const gen = genRef.current;
    setState("starting");
    // 跟點擊同一拍建好，Safari 才讓它出聲（這裡是收音）；等授權之後才建會停在 suspended
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    try {
      // 關掉自動增益與降噪，不然瀏覽器會替我們「修正」音量，讀數就不老實了
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      if (gen !== genRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      void ctx.resume();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      ctx.createMediaStreamSource(stream).connect(analyser);
      // 自己呼叫 stop() 不會有 ended，只有拔掉或被收回才有
      stream.getAudioTracks()[0]?.addEventListener("ended", () => {
        if (gen !== genRef.current) return;
        release();
        setState("lost");
      });
      setState("on");

      const buf = new Float32Array(analyser.fftSize);
      let current = 0;
      const tick = (now: number) => {
        analyser.getFloatTimeDomainData(buf);
        current = smooth(current, toLevel(rms(buf)));
        listener.current(current, now);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (error) {
      if (gen !== genRef.current) return;
      release();
      const name = error instanceof DOMException ? error.name : "";
      setState(name === "NotFoundError" || name === "NotReadableError" ? "missing" : "denied");
    }
  }, [release]);

  useEffect(() => release, [release]);

  // 這台裝置允許過的，一進來就直接打開。還會跳出詢問的（或瀏覽器查不到）就等老師自己按
  useEffect(() => {
    let left = false;
    void (async () => {
      try {
        const { state } = await navigator.permissions.query({ name: "microphone" as PermissionName });
        if (state === "granted" && !left && !ctxRef.current) void start();
      } catch {
        // 查不到權限的瀏覽器
      }
    })();
    // 沒有人按過頁面時 Chrome 不讓 AudioContext 動，音量會停在 0；碰一下頁面就接上
    const wake = () => {
      if (ctxRef.current?.state === "suspended") void ctxRef.current.resume();
    };
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      left = true;
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, [start]);

  return { state, start, stop };
}
