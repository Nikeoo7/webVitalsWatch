import { describe, expect, it } from "vitest";
import {
  formatCls,
  formatMs,
  formatScore,
  formatSeconds,
  rateMetric,
  rateScore,
} from "./vitals";

describe("rateMetric", () => {
  it("uses Google's thresholds, inclusive at the boundaries", () => {
    expect(rateMetric("lcp", 2500)).toBe("good");
    expect(rateMetric("lcp", 2501)).toBe("needs-work");
    expect(rateMetric("lcp", 4000)).toBe("needs-work");
    expect(rateMetric("lcp", 4001)).toBe("poor");
    expect(rateMetric("tbt", 200)).toBe("good");
    expect(rateMetric("tbt", 601)).toBe("poor");
    expect(rateMetric("cls", 0.1)).toBe("good");
    expect(rateMetric("cls", 0.26)).toBe("poor");
  });

  it("returns null when there is no value", () => {
    expect(rateMetric("lcp", null)).toBeNull();
  });
});

describe("rateScore", () => {
  it("rates higher scores as better", () => {
    expect(rateScore(90)).toBe("good");
    expect(rateScore(89)).toBe("needs-work");
    expect(rateScore(50)).toBe("needs-work");
    expect(rateScore(49)).toBe("poor");
    expect(rateScore(null)).toBeNull();
  });
});

describe("formatters", () => {
  it("shows a dash for missing values", () => {
    expect(formatSeconds(null)).toBe("-");
    expect(formatMs(null)).toBe("-");
    expect(formatCls(null)).toBe("-");
    expect(formatScore(null)).toBe("-");
  });

  it("formats real values", () => {
    expect(formatSeconds(2400)).toBe("2.4 s");
    expect(formatSeconds(800)).toBe("800 ms");
    expect(formatMs(186)).toBe("186 ms");
    expect(formatCls(0.05234)).toBe("0.052");
    expect(formatScore(88)).toBe("88");
  });
});
