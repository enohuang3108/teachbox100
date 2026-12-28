// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isTeacher, makeIdentity, makeNonce } from "./identity";

describe("平板認老師", () => {
  it("房號 6 碼，只有開房的人證明得了自己", async () => {
    const teacher = await makeIdentity(), faker = await makeIdentity(), nonce = makeNonce();
    expect(teacher.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    const proof = await teacher.prove(nonce, "t", "s");
    expect(await isTeacher({ code: teacher.code }, proof, nonce, "t", "s")).toBe(true);
    // 知道房號、用自己的鑰匙
    const fake = await faker.prove(nonce, "f", "s");
    expect(await isTeacher({ code: teacher.code }, fake, nonce, "f", "s")).toBe(false);
    // 拿老師的公鑰配自己的簽名
    expect(await isTeacher({ code: teacher.code }, { ...fake, key: proof.key }, nonce, "f", "s")).toBe(false);
    // 重播舊的、轉傳給別人的
    expect(await isTeacher({ code: teacher.code }, proof, makeNonce(), "t", "s")).toBe(false);
    expect(await isTeacher({ code: teacher.code }, proof, nonce, "f", "s")).toBe(false);
    expect(await isTeacher({ code: teacher.code }, proof, nonce, "t", "other")).toBe(false);
    expect(await isTeacher({ code: teacher.code }, { key: "zz", sig: "" }, nonce, "t", "s")).toBe(false);
  });

  it("掃 QR 的看指紋：就算湊出一樣的房號，鑰匙不同還是不認", async () => {
    const teacher = await makeIdentity(), faker = await makeIdentity(), nonce = makeNonce();
    expect(teacher.seal).toMatch(/^[0-9a-f]{32}$/);
    const qr = { code: teacher.code, seal: teacher.seal.toUpperCase() };
    expect(await isTeacher(qr, await teacher.prove(nonce, "t", "s"), nonce, "t", "s")).toBe(true);
    // code 用假老師自己的，等於房號已經被湊到一樣
    const same = await faker.prove(nonce, "f", "s");
    expect(await isTeacher({ code: faker.code }, same, nonce, "f", "s")).toBe(true);
    expect(await isTeacher({ code: faker.code, seal: teacher.seal }, same, nonce, "f", "s")).toBe(false);
  });
});
