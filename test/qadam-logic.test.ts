import { describe, expect, it } from "vitest";
import { checkAnswer, levelDuration, questions, subjects } from "@/lib/qadam/data";
import {
  remainingTime,
  totalBest,
  isUnlocked,
  type Result,
  type Store,
  type Session,
} from "@/lib/qadam/storage";

const me = { name: "Айдос", group: "ИС-23" };
const res = (level: number, score: number, subject = "math"): Result => ({
  id: crypto.randomUUID(),
  student: me,
  subject,
  level,
  score,
  correct: 0,
  wrong: 0,
  seconds: 1,
  mode: "individual",
  date: "",
});

describe("checkAnswer", () => {
  it("ignores case and extra spaces", () => expect(checkAnswer("  ІЛІК ", "ілік")).toBe(true));
  it("accepts Latin look-alikes typed in Kazakh answers", () => {
    expect(checkAnswer("ілiк", "ілік")).toBe(true);
    expect(checkAnswer("ilik", "ілік")).toBe(false);
    expect(checkAnswer("кiші", "кіші")).toBe(true);
  });
  it("does not change English or numeric answers", () => {
    expect(checkAnswer("WENT", "went")).toBe(true);
    expect(checkAnswer("went", "gone")).toBe(false);
    expect(checkAnswer("1845", "1845")).toBe(true);
  });
});

describe("question bank", () => {
  it("gives 25 points per level and 50 for the special stage", () => {
    for (const s of subjects)
      for (let l = 1; l <= 6; l++) {
        const pts = questions
          .filter((q) => q.subject === s.id && q.level === l)
          .reduce((a, q) => a + q.points, 0);
        expect(pts).toBe(l === 6 ? 50 : 25);
      }
  });
  it("always contains the correct answer in the options", () => {
    for (const q of questions) if (q.options.length) expect(q.options).toContain(q.answer);
  });
});

describe("timer", () => {
  const base: Session = {
    subject: "math",
    level: 1,
    index: 0,
    answers: [],
    score: 0,
    correct: 0,
    deadline: 1_000_000 + 900_000,
    lastSeen: 1_000_000,
    remaining: 900,
    mode: "individual",
  };
  it("counts down with elapsed time", () => expect(remainingTime(base, 1_000_000, 10)).toBe(890));
  it("never replenishes when the clock moves backwards", () => {
    const s = { ...base, lastSeen: 1_500_000, remaining: 400 };
    expect(remainingTime(s, 1_000_000, 0)).toBeLessThanOrEqual(400);
  });
  it("uses the wall-clock deadline after a long absence", () =>
    expect(remainingTime(base, 1_000_000 + 899_000, 0)).toBe(1));
  it("never goes below zero", () => expect(remainingTime(base, 5_000_000, 5000)).toBe(0));
  it("durations", () => {
    expect(levelDuration(1)).toBe(900);
    expect(levelDuration(6)).toBe(600);
  });
});

describe("scoring totals", () => {
  it("replaying a level does not inflate the total", () => {
    const results = [res(1, 10), res(1, 25), res(1, 5), res(2, 20)];
    expect(totalBest(results, me, "math")).toBe(45);
  });
  it("unlocks the next level only at 20+ points", () => {
    const store = { profile: me, results: [res(1, 15)] } as unknown as Store;
    expect(isUnlocked(store, "math", 2)).toBe(false);
    store.results.push(res(1, 20));
    expect(isUnlocked(store, "math", 2)).toBe(true);
  });
});
