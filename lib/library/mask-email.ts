/** teacher@mail.edu.tw → tea***@mail.edu.tw；名字太短就少露一點，不會剛好全部露出來 */
export function maskEmail(email: string) {
  const at = email.lastIndexOf("@");
  const name = Array.from(email.slice(0, at));
  return `${name.slice(0, Math.min(3, Math.floor(name.length / 2))).join("")}***${email.slice(at)}`;
}
