import { randomBytes } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";
import { digest, seal, unseal } from "./crypt";

vi.mock("server-only", () => ({}));

beforeEach(() => vi.stubEnv("DATA_KEY", randomBytes(32).toString("base64")));

it("解得回原文，密文裡看不到名字，每次都不一樣", () => {
  const sealed = seal("王小明\n陳小華", "a");
  expect(unseal(sealed, "a")).toBe("王小明\n陳小華");
  expect(sealed.includes(Buffer.from("王小明"))).toBe(false);
  expect(seal("王小明\n陳小華", "a").equals(sealed)).toBe(false);
});

it("搬到別筆、被改過、換了金鑰都解不開", () => {
  const sealed = seal("王小明", "a");
  expect(() => unseal(sealed, "b")).toThrow();
  const changed = Buffer.from(sealed);
  changed[changed.length - 1] ^= 1;
  expect(() => unseal(changed, "a")).toThrow();
  vi.stubEnv("DATA_KEY", randomBytes(32).toString("base64"));
  expect(() => unseal(sealed, "a")).toThrow();
});

it("雜湊要有金鑰才算得出來", () => {
  const before = digest("王小明");
  expect(digest("王小明").equals(before)).toBe(true);
  vi.stubEnv("DATA_KEY", randomBytes(32).toString("base64"));
  expect(digest("王小明").equals(before)).toBe(false);
});

it.each(["", "太短"])("金鑰沒設好（%s）直接失敗，不會存成沒加密的", (key) => {
  vi.stubEnv("DATA_KEY", key);
  expect(() => seal("王小明", "a")).toThrow("DATA_KEY");
});
