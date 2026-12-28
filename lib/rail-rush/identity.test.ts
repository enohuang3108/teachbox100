// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isTeacher, makeIdentity, makeNonce } from "./identity";

describe("平板認老師", () => {
  it("房號 6 碼，只有開房的人證明得了自己", async () => {
    const teacher = await makeIdentity(), faker = await makeIdentity(), nonce = makeNonce();
    expect(teacher.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    const proof = await teacher.prove(nonce, "t", "s");
    expect(await isTeacher(teacher.code, proof, nonce, "t", "s")).toBe(true);
    // 知道房號、用自己的鑰匙
    const fake = await faker.prove(nonce, "f", "s");
    expect(await isTeacher(teacher.code, fake, nonce, "f", "s")).toBe(false);
    // 拿老師的公鑰配自己的簽名
    expect(await isTeacher(teacher.code, { ...fake, key: proof.key }, nonce, "f", "s")).toBe(false);
    // 重播舊的、轉傳給別人的
    expect(await isTeacher(teacher.code, proof, makeNonce(), "t", "s")).toBe(false);
    expect(await isTeacher(teacher.code, proof, nonce, "f", "s")).toBe(false);
    expect(await isTeacher(teacher.code, proof, nonce, "t", "other")).toBe(false);
    expect(await isTeacher(teacher.code, { key: "zz", sig: "" }, nonce, "t", "s")).toBe(false);
  });
});
