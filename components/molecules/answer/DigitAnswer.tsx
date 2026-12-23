"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useRef } from "react";

export interface DigitConfig {
  label: string;
  max: number; // Max value (exclusive for modulo)
  digits: number; // Number of digits to display (e.g., 2 for HH or MM)
  /** 標籤與數字的顏色，跟教具上同一個東西對起來（時針、分針） */
  color?: string;
}

export type DigitValue = Record<string, number>;

interface DigitAnswerProps {
  // value should be an object like { hour: 10, minute: 30 }
  value: DigitValue | null;
  // onChange passes the updated value object
  onChange: (value: DigitValue) => void;
  // Configuration for each segment (hour, minute, second)
  config: Record<string, DigitConfig>;
  className?: string;
}

export default function DigitAnswer({
  value,
  onChange,
  config,
  className,
}: DigitAnswerProps) {
  const digitRefs = useRef<
    Record<string, { current: HTMLSpanElement | null; staging: HTMLSpanElement | null }>
  >({});
  const isMobile = useIsMobile();
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const valueRef = useRef<DigitValue | null>(value);

  // 每次 value 變化時更新 ref
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const handleDigitChange = (key: string, increment: number) => {
    const currentSpan = digitRefs.current[key]?.current;
    const stagingSpan = digitRefs.current[key]?.staging;
    const configData = config[key];

    // 使用 valueRef 取得最新值
    const currentValue = valueRef.current || {};
    const currentVal = currentValue[key] ?? 0;
    const { max, digits } = configData || { max: 10, digits: 1 };
    const newVal = (currentVal + increment + max) % max;

    // 更新值
    const newValue = { ...currentValue, [key]: newVal };
    onChange(newValue);

    if (currentSpan && stagingSpan && configData) {
      const formattedNewVal = newVal.toString().padStart(digits, "0");

      // Prepare staging span
      stagingSpan.textContent = formattedNewVal;
      currentSpan.classList.remove("slide-out-up", "slide-out-down");
      stagingSpan.classList.remove("slide-in-up", "slide-in-down");
      // Force reflow
      void currentSpan.offsetWidth;

      const animationEndHandler = () => {
        currentSpan.textContent = formattedNewVal; // Update current span content after animation
        currentSpan.classList.remove("slide-out-up", "slide-out-down");
        stagingSpan.classList.remove("slide-in-up", "slide-in-down");
        currentSpan.style.transform = ""; // Reset transform
        stagingSpan.style.transform = ""; // Reset transform
        stagingSpan.textContent = ""; // Clear staging
        // No need to remove listener manually with { once: true }
      };
      // Use { once: true } to automatically remove the listener after it fires
      currentSpan.addEventListener("animationend", animationEndHandler, {
        once: true,
      });

      if (increment > 0) {
        // Up
        stagingSpan.style.transform = "translateY(100%)"; // Start below
        currentSpan.classList.add("slide-out-up");
        stagingSpan.classList.add("slide-in-up");
      } else {
        // Down
        stagingSpan.style.transform = "translateY(-100%)"; // Start above
        currentSpan.classList.add("slide-out-down");
        stagingSpan.classList.add("slide-in-down");
      }
    }
  };

  // Start long press timer
  const startLongPress = (key: string, increment: number) => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    handleDigitChange(key, increment);

    let delay = 500;
    let speed = 100;
    let pressTime = 0;

    intervalRef.current = setInterval(() => {
      pressTime += speed;
      handleDigitChange(key, increment);

      if (pressTime > 300 && speed > 50) {
        clearInterval(intervalRef.current!);
        speed = 50;
        intervalRef.current = setInterval(() => {
          handleDigitChange(key, increment);
        }, speed);
      }
    }, delay);
  };

  // Stop long press timer
  const stopLongPress = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  // Clean up interval on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  // Format the number with leading zeros
  const formatValue = (key: string): string => {
    const numDigits = config[key].digits;
    const currentVal = value?.[key] ?? 0;
    return currentVal.toString().padStart(numDigits, "0");
  };

  // Initialize refs object with keys from config
  useEffect(() => {
    Object.keys(config).forEach((key) => {
      if (!digitRefs.current[key]) {
        digitRefs.current[key] = { current: null, staging: null };
      }
    });
  }, [config]);

  // Ref callback functions
  const setCurrentRef = (key: string) => (el: HTMLSpanElement | null) => {
    if (!digitRefs.current[key]) {
      digitRefs.current[key] = { current: el, staging: null };
    } else {
      digitRefs.current[key].current = el;
    }
  };

  const setStagingRef = (key: string) => (el: HTMLSpanElement | null) => {
    if (!digitRefs.current[key]) {
      digitRefs.current[key] = { current: null, staging: el };
    } else {
      digitRefs.current[key].staging = el;
    }
  };

  return (
    <div
      className={cn(
        "flex items-center justify-center gap-4 md:gap-10 select-none",
        className,
      )}
    >
      {Object.entries(config).map(([key, { label, color }]) => (
        <div key={key} className="flex items-center gap-2 md:gap-3">
          <div className="flex flex-col items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-16 rounded-full transition-transform duration-press ease-out hover:bg-accent active:scale-[0.97] [&_svg]:size-7"
              onMouseDown={() => !isMobile && startLongPress(key, 1)}
              onMouseUp={() => !isMobile && stopLongPress()}
              onMouseLeave={() => !isMobile && stopLongPress()}
              onTouchStart={() => isMobile && startLongPress(key, 1)}
              onTouchEnd={() => isMobile && stopLongPress()}
              aria-label={`${label}加 1`}
            >
              <ChevronUp />
            </Button>
            <div className="relative bg-paper min-h-14 min-w-16 overflow-hidden rounded-xl border-2 border-border px-2 py-1 text-3xl font-extrabold tabular-nums md:min-h-16 md:min-w-20 md:text-4xl" style={{ color }}>
              <span
                ref={setStagingRef(key)}
                className="absolute inset-0 flex items-center justify-center transition-transform duration-300 ease-in-out"
                aria-hidden="true"
              />
              <span
                ref={setCurrentRef(key)}
                className="absolute inset-0 flex items-center justify-center transition-transform duration-300 ease-in-out"
              >
                {formatValue(key)}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-16 rounded-full transition-transform duration-press ease-out hover:bg-accent active:scale-[0.97] [&_svg]:size-7"
              onMouseDown={() => !isMobile && startLongPress(key, -1)}
              onMouseUp={() => !isMobile && stopLongPress()}
              onMouseLeave={() => !isMobile && stopLongPress()}
              onTouchStart={() => isMobile && startLongPress(key, -1)}
              onTouchEnd={() => isMobile && stopLongPress()}
              aria-label={`${label}減 1`}
            >
              <ChevronDown />
            </Button>
          </div>
          <div className="text-ink-soft text-h3 font-bold" style={{ color }}>{label}</div>
        </div>
      ))}
    </div>
  );
}
