// 本機 HTTP/2 代理：https://localhost:<port> → http://localhost:<target>（next start）。
// next start 只有 HTTP/1.1，同一個網站最多 6 條連線，字型、場景檔、程式會排隊；正式站（Vercel）是 HTTP/2，搶頻寬的樣子不一樣。
// 跟載入順序有關的實驗（preload、fetchPriority、誰先抓）一定要經過這個代理量，HTTP/1.1 量到的方向可能相反。
//   node scripts/perf-h2.mjs 3443 3198 &
//   BASE=https://localhost:3443 node scripts/perf-first3d.mjs 3443 /quiz/morris-lite?slow=4 hard
// 憑證是自簽的，第一次跑在 os.tmpdir() 產生；量測腳本開 Chrome 時要忽略憑證錯誤（perf-first3d 看到 https 的 BASE 會自己加）
import http2 from "node:http2";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const [port = "3443", target = "3198"] = process.argv.slice(2);
const dir = path.join(os.tmpdir(), "teachbox-perf-h2");
const key = path.join(dir, "key.pem"), cert = path.join(dir, "cert.pem");
if (!fs.existsSync(cert)) {
  fs.mkdirSync(dir, { recursive: true });
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", cert, "-days", "365", "-subj", "/CN=localhost"], { stdio: "ignore" });
}
const agent = new http.Agent({ keepAlive: true, maxSockets: 64 });
const hop = new Set(["connection", "keep-alive", "transfer-encoding", "upgrade", "proxy-connection", "http2-settings"]);
// allowHTTP1：Playwright 的 route.fetch 走 HTTP/1.1
http2
  .createSecureServer({ allowHTTP1: true, key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    const headers = {};
    for (const [k, v] of Object.entries(req.headers)) if (!k.startsWith(":") && !hop.has(k)) headers[k] = v;
    headers.host = `localhost:${target}`;
    const up = http.request({ host: "127.0.0.1", port: target, path: req.url, method: req.method, headers, agent }, (r) => {
      const out = {};
      for (const [k, v] of Object.entries(r.headers)) if (!hop.has(k)) out[k] = v;
      res.writeHead(r.statusCode, out);
      r.pipe(res);
    });
    up.on("error", () => {
      try { res.writeHead(502); res.end(); } catch {}
    });
    req.pipe(up);
  })
  .listen(Number(port), () => console.log(`HTTP/2 https://localhost:${port} → http://localhost:${target}`));
