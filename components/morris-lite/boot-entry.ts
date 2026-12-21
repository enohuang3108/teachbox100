// public/launcher/morris-boot.*.js 的入口：React 把 <script async> 放進 <head>，不等 CSS、不等 React 就啟動 worker
import { startEngine } from "./boot";

declare const __WORKER_URL__: string;
declare const __SCENE__: string;
declare const __SCENE_SIZE__: number;
startEngine({ url: __WORKER_URL__ }, { url: __SCENE__, size: __SCENE_SIZE__ });
