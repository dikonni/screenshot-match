import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/teacher";
import { readStore, updateStore } from "@/lib/qadam/storage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const Teacher = Route.options.component as React.ComponentType;
let container: HTMLDivElement;
let root: Root;

function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
  act(() => {
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const byLabel = <T extends HTMLElement>(label: string) =>
  container.querySelector<T>(`[aria-label="${label}"]`)!;
const field = (text: string) =>
  [...container.querySelectorAll("label")]
    .find((l) => l.textContent?.startsWith(text))!
    .querySelector<HTMLTextAreaElement>("textarea,input")!;
const button = (text: string) =>
  [...container.querySelectorAll("button")].find((b) => b.textContent?.includes(text))!;
const click = (el: HTMLElement) => act(() => el.click());

beforeEach(() => {
  localStorage.clear();
  updateStore({
    results: [
      {
        id: "r1",
        student: { name: "Айгерім Ө.", group: "ИС-23" },
        subject: "math",
        level: 1,
        score: 25,
        correct: 3,
        wrong: 0,
        seconds: 125,
        mode: "individual",
        date: "2026-11-30T10:00:00.000Z",
      },
    ],
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<Teacher />));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("Teacher dashboard", () => {
  it("lists saved results with Kazakh names", () => {
    expect(container.textContent).toContain("Мұғалім панелі");
    expect(container.textContent).toContain("Айгерім Ө.");
    expect(container.textContent).toContain("2:05");
  });

  it("saves an edited question and keeps the 25-point total", () => {
    type(field("Сұрақ мәтіні"), "7 + 8 нешеге тең?");
    type(byLabel<HTMLInputElement>("A нұсқасы"), "15");
    click(button("Сақтау"));
    const q = readStore().questions.find((x) => x.id === "math-0")!;
    expect(q.text).toBe("7 + 8 нешеге тең?");
    expect(q.options).toContain("15");
    expect(q.options).toContain(q.answer);
    const total = readStore()
      .questions.filter((x) => x.subject === "math" && x.level === 1)
      .reduce((a, x) => a + x.points, 0);
    expect(total).toBe(25);
  });

  it("rejects duplicate options", () => {
    type(byLabel<HTMLInputElement>("A нұсқасы"), "18");
    click(button("Сақтау"));
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("қайталанбауы");
  });

  it("clears results only after confirmation", () => {
    const confirm = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    click(button("Нәтижелерді тазалау"));
    expect(readStore().results).toHaveLength(1);
    click(button("Нәтижелерді тазалау"));
    expect(readStore().results).toHaveLength(0);
    expect(confirm).toHaveBeenCalledTimes(2);
  });
});
