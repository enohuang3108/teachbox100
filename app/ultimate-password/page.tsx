"use client";

import { UltimatePasswordGame } from "@/components/ultimate-password/UltimatePasswordGame";
import PasswordLite, { PasswordLiteCanvas } from "@/components/ultimate-password-lite/PasswordLite";

export default function Page() {
  return <UltimatePasswordGame Scene={PasswordLite} canvas={(started) => <PasswordLiteCanvas started={started} />} />;
}
