import { describe, expect, it } from "vitest";
import { sizeBytesFrom } from "@/scripts/admin/adminUser";
import { SIZE_UNITS } from "@/scripts/utility/sizeUtil";

const { MB, GB } = SIZE_UNITS;

const NOT_A_NUMBER = "Enter the size in digits, with a decimal point if needed, e.g. 2.5.";

describe("sizeBytesFrom", () => {
  it.each([
    ["25", "GB", 25 * GB],
    [" 2.5 ", "GB", 2.5 * GB],
    ["0.1", "MB", Math.round(0.1 * MB)],
    ["0", "TB", 0],
    ["1500000", "B", 1500000],
    ["007", "B", 7]
  ] as const)("reads %j %s as whole bytes", (amount, unit, bytes) => {
    expect(sizeBytesFrom(amount, unit)).toEqual({ bytes, error: "" });
  });

  // A separator or an exponent would be read as another size ("2,000" as 2), so none is taken.
  it.each([
    "",
    "  ",
    "lots",
    "-1",
    "Infinity",
    "2,000",
    "2,5",
    "1 500",
    "1e3",
    "1.",
    ".5",
    "1.2.3"
  ])("rejects %j", (amount) => {
    expect(sizeBytesFrom(amount, "GB")).toEqual({ bytes: null, error: NOT_A_NUMBER });
  });

  it("takes only a whole number of bytes", () => {
    expect(sizeBytesFrom("1.5", "B")).toEqual({
      bytes: null,
      error: "Enter a whole number of bytes."
    });
  });

  it("rejects a size under the minimum once rounded to whole bytes", () => {
    expect(sizeBytesFrom("0", "MB", 1)).toEqual({
      bytes: null,
      error: "Enter a size of 1 byte or more."
    });
    expect(sizeBytesFrom("0.0001", "kB", 1)).toEqual({
      bytes: null,
      error: "Enter a size of 1 byte or more."
    });
    expect(sizeBytesFrom("0.001", "kB", 1)).toEqual({ bytes: 1, error: "" });
  });

  it("rejects a size the API can't store", () => {
    expect(sizeBytesFrom("9000", "TB")).toEqual({
      bytes: null,
      error: "That's more than the API can store."
    });
  });
});
