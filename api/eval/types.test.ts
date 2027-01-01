import { expect, test } from "vitest";
import { simulate } from "./types";

const RUNS = 200;

test("someone who only likes two types gets far more of them", () => {
  const person = [0.45, 0.45, 0.02, 0.02, 0.02, 0.02];
  const without = simulate(person, false, RUNS).liked;
  expect(simulate(person, true, RUNS).liked).toBeGreaterThan(without * 1.8);
});

test("someone who likes every type equally isn't steered to one", () => {
  for (const chance of [0.3, 0.05]) {
    const person = Array.from({ length: 6 }, () => chance);
    expect(simulate(person, true, RUNS).mostShown).toBeLessThan(0.3);
  }
});
