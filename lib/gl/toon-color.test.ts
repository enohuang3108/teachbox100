import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BRAND } from "@/lib/design-tokens";
import { PLAYER_COLORS } from "@/lib/monopoly/types";
import { linear, offsetHSL } from "./toon-color";

const same = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 5));

describe("toon-color 跟 three.js 的 Color 一樣", () => {
  it.each([...PLAYER_COLORS, BRAND.blue, BRAND.red, "#e6d3a8", "#ffffff", "#808080", "#000000"])("%s", (hex) => {
    same(linear(hex), new THREE.Color(hex).toArray());
    same(offsetHSL(linear(hex), 0, -0.03, 0.09), new THREE.Color(hex).offsetHSL(0, -0.03, 0.09).toArray());
    same(offsetHSL(linear(hex), 0, 0.02, -0.11), new THREE.Color(hex).offsetHSL(0, 0.02, -0.11).toArray());
  });
});
