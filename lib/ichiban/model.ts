let model: Promise<ArrayBuffer> | undefined;
/** 可以撕的票券模型（1.2 MB）。進一番賞頁就先抓，選票時拿同一個 promise，不重抓 */
export function loadIchibanModel() {
  model ??= fetch("/3d_model/ichiban-crayon.glb").then((r) => {
    if (!r.ok) throw new Error(`ichiban model ${r.status}`);
    return r.arrayBuffer();
  });
  // 失敗不留快取，下次可以重試
  model.catch(() => (model = undefined));
  return model;
}
