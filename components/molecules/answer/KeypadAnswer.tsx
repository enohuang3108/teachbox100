"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Input } from "@/components/atoms/shadcn/input";
import { Delete } from "lucide-react";

interface KeypadAnswerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** 輸入框顯示的樣子，例如時鐘把「930」顯示成「9:30」 */
  display?: (value: string) => string;
}

export default function KeypadAnswer({
  value,
  onChange,
  placeholder = "輸入金額",
  display = (v) => v,
}: KeypadAnswerProps) {
  const handleButtonClick = (digit: string) => {
    if (digit === "clear") {
      onChange("");
    } else if (digit === "backspace") {
      onChange(value.slice(0, -1));
    } else {
      onChange(value + digit);
    }
  };

  const key =
    "bg-ink/[0.06] text-ink hover:bg-brand-yellow/25 text-h3 duration-press h-auto min-h-12 rounded-xl p-0 font-bold tabular-nums transition-[transform,background-color] ease-out active:scale-[0.97]";
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-5">
      <Input
        type="text"
        value={display(value)}
        className="bg-paper h-auto min-h-14 text-center text-2xl font-extrabold tabular-nums placeholder:text-base placeholder:font-medium md:w-[32%] md:text-4xl"
        placeholder={placeholder}
        readOnly
      />
      {/* 兩排排開：題目框在畫面下緣，三乘四的鍵盤會把教具擠小 */}
      <div className="grid flex-1 grid-cols-6 gap-2">
        {[1, 2, 3, 4, 5].map((num) => (
          <Button key={num} onClick={() => handleButtonClick(`${num}`)} className={key}>{num}</Button>
        ))}
        <Button aria-label="退格" onClick={() => handleButtonClick("backspace")} className={key}>
          <Delete aria-hidden className="size-6" />
        </Button>
        {[6, 7, 8, 9, 0].map((num) => (
          <Button key={num} onClick={() => handleButtonClick(`${num}`)} className={key}>{num}</Button>
        ))}
        <Button onClick={() => handleButtonClick("clear")} className={`${key} text-body`}>清除</Button>
      </div>
    </div>
  );
}
