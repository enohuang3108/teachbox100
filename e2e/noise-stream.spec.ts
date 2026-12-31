import { expect, test } from "@playwright/test";
import { openSetup } from "./open-setup";

test("合成音訊讓噪音刻度升降，安靜有動物來、太吵就跑掉，離開時停止音軌", async ({ page }) => {
  await openSetup(page, "/noise");
  await page.evaluate(() => {
    const source = new AudioContext();
    const oscillator = source.createOscillator();
    const gain = source.createGain();
    const destination = source.createMediaStreamDestination();
    gain.gain.value = 0;
    oscillator.connect(gain).connect(destination);
    oscillator.start();
    const track = destination.stream.getAudioTracks()[0];
    const stop = track.stop.bind(track);
    track.stop = () => {
      stop();
      oscillator.stop();
      void source.close();
    };
    Object.assign(window, { qaNoise: { gain, track } });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: async () => destination.stream,
    });
  });

  await page.getByRole("button", { name: "開始", exact: true }).click();
  const meter = page.locator('output[aria-live="polite"]');
  await expect(meter).toHaveText("很安靜");
  // 第一隻要安靜約 6 秒
  await expect(page.getByText("草地上有 1 隻動物")).toBeAttached({ timeout: 20_000 });
  await page.evaluate(() => {
    const { gain } = (window as unknown as { qaNoise: { gain: GainNode } }).qaNoise;
    gain.gain.value = 1;
  });
  await expect(meter).toHaveText("太吵了", { timeout: 10_000 });
  await expect(page.getByText("草地上還沒有動物")).toBeAttached({ timeout: 10_000 });
  await page.evaluate(() => {
    const { gain } = (window as unknown as { qaNoise: { gain: GainNode } }).qaNoise;
    gain.gain.value = 0;
  });
  await expect(meter).toHaveText("很安靜", { timeout: 10_000 });
  await page.getByRole("button", { name: "離開", exact: true }).click();
  await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "離開", exact: true }).click();
  await expect(page.getByRole("button", { name: "開始", exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() =>
    (window as unknown as { qaNoise: { track: MediaStreamTrack } }).qaNoise.track.readyState,
  )).toBe("ended");
});

test("權限回應延遲到離頁後，取得的音軌立即停止", async ({ page }) => {
  await openSetup(page, "/noise");
  await page.evaluate(() => {
    const source = new AudioContext();
    const destination = source.createMediaStreamDestination();
    const track = destination.stream.getAudioTracks()[0];
    Object.assign(window, {
      qaPermission: {
        track,
        resolve: null as null | ((stream: MediaStream) => void),
      },
    });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: () => new Promise<MediaStream>((resolve) => {
        (window as unknown as { qaPermission: { resolve: typeof resolve } }).qaPermission.resolve = resolve;
      }),
    });
  });
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await expect(page.getByRole("button", { name: "等待授權…" })).toBeDisabled();
  await page.getByRole("link", { name: "首頁", exact: true }).click();
  await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });
  await page.evaluate(() => {
    const pending = (window as unknown as {
      qaPermission: { resolve: (stream: MediaStream) => void; track: MediaStreamTrack };
    }).qaPermission;
    pending.resolve(new MediaStream([pending.track]));
  });
  await expect.poll(() => page.evaluate(() =>
    (window as unknown as { qaPermission: { track: MediaStreamTrack } }).qaPermission.track.readyState,
  )).toBe("ended");
});

test("設定頁先授權麥克風，按「開始」不再問第二次；敏感度用文字", async ({ page }) => {
  await openSetup(page, "/noise");
  await page.evaluate(() => {
    const destination = new AudioContext().createMediaStreamDestination();
    Object.assign(window, { qaAsked: 0 });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: async () => {
        (window as unknown as { qaAsked: number }).qaAsked++;
        return destination.stream;
      },
    });
  });
  await page.getByRole("button", { name: "允許使用麥克風" }).click();
  await expect(page.getByText("可以使用了")).toBeVisible();
  const slider = page.getByRole("slider", { name: "敏感度" });
  await expect(slider).toHaveAttribute("aria-valuetext", "普通");
  await slider.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", "非常敏感");

  await page.getByRole("button", { name: "開始", exact: true }).click();
  await expect(page.locator('output[aria-live="polite"]')).toHaveText("很安靜");
  expect(await page.evaluate(() => (window as unknown as { qaAsked: number }).qaAsked)).toBe(1);
});

test("這台裝置允許過麥克風，一進設定頁就直接打開", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.permissions.query = async () => ({ state: "granted" }) as PermissionStatus;
    navigator.mediaDevices.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream;
  });
  await openSetup(page, "/noise");
  await expect(page.getByText("可以使用了")).toBeVisible();
  await expect(page.getByRole("button", { name: "允許使用麥克風" })).toHaveCount(0);
});
