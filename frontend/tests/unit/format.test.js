import { expect, it } from "vitest";
import {
  formatDuration,
  formatPrice,
  splitDateTime,
  todayISO,
} from "../../src/utils/format";

it("formata preço em reais", () => {
  expect(formatPrice("49.9")).toMatch(/R\$\s?49,90/);
});

it.each([
  [45, "45 min"],
  [60, "1h"],
  [90, "1h30"],
])("formata duração %i", (minutes, expected) => {
  expect(formatDuration(minutes)).toBe(expected);
});

it("separa data e hora local", () => {
  expect(splitDateTime("2030-12-10T09:05:00")).toEqual({
    date: "10/12/2030",
    time: "09:05",
  });
});

it("gera a data de hoje no formato do input date", () => {
  expect(todayISO(new Date(2030, 0, 5, 23, 0))).toBe("2030-01-05");
});
