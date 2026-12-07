import { describe, expect, it } from "vitest";
import { sizeBytesFrom } from "@/scripts/admin/adminUser";
import { SIZE_UNITS } from "@/scripts/utility/sizeUtil";

const { MB, GB } = SIZE_UNITS;

describe("sizeBytesFrom", () => {
  it("turns an amount in a unit into whole bytes, accepting a decimal comma", () => {
    expect(sizeBytesFrom("25", "GB")).toEqual({ bytes: 25 * GB, error: "" });
    expect(sizeBytesFrom(" 2,5 ", "GB")).toEqual({ bytes: 2.5 * GB, error: "" });
    expect(sizeBytesFrom("0.1", "MB")).toEqual({ bytes: Math.round(0.1 * MB), error: "" });
    expect(sizeBytesFrom("0", "TB")).toEqual({ bytes: 0, error: "" });
    expect(sizeBytesFrom("1500000", "B")).toEqual({ bytes: 1500000, error: "" });
  });

  it.each(["", "  ", "lots", "-1", "Infinity"])("rejects %j", (amount) => {
    expect(sizeBytesFrom(amount, "GB")).toEqual({
      bytes: null,
      error: "Enter a size of 0 or more."
    });
  });

  it("rejects a size under the minimum once rounded to whole bytes", () => {
    expect(sizeBytesFrom("0.4", "B", 1)).toEqual({
      bytes: null,
      error: "Enter a size of 1 byte or more."
    });
    expect(sizeBytesFrom("0", "MB", 1)).toEqual({
      bytes: null,
      error: "Enter a size of 1 byte or more."
    });
    expect(sizeBytesFrom("0.6", "B", 1)).toEqual({ bytes: 1, error: "" });
  });

  it("rejects a size the API can't store", () => {
    expect(sizeBytesFrom("9000", "TB")).toEqual({
      bytes: null,
      error: "That's more than the API can store."
    });
  });
});
