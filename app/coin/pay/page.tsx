"use client";

import Engine from "@/components/coin-pay-lite/Engine";
import { PayPage } from "@/components/shop/PayPage";

export default function CoinPayPage() {
  return <PayPage Engine={Engine} />;
}
