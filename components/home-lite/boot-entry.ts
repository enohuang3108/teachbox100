// public/launcher/home-boot.*.js 的入口：React 把 <script async> 放進 <head>，不等 CSS、不等 React 就開始下載場景檔
import { startHome } from "./boot";

declare const __WORKER_URL__: string;
declare const __SCENE__: string;
declare const __SCENE_SIZE__: number;
declare const __REST__: string;
declare const __REST_SIZE__: number;
declare const __FIELD__: string;
startHome({ url: __WORKER_URL__ }, { url: __SCENE__, size: __SCENE_SIZE__, rest: { url: __REST__, size: __REST_SIZE__ }, field: __FIELD__ });
