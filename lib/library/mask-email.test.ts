import { expect, it } from "vitest";
import { maskEmail } from "./mask-email";

it.each([
  ["teacher@mail.edu.tw", "tea***@mail.edu.tw"],
  ["abc@x.tw", "a***@x.tw"],
  ["a@x.tw", "***@x.tw"],
])("%s → %s", (email, masked) => expect(maskEmail(email)).toBe(masked));
