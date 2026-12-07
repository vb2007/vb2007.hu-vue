import { describe, expect, it } from "vitest";
import { formatBytes, formatExactBytes, SIZE_UNITS, sizeParts } from "@/scripts/utility/sizeUtil";

describe("formatBytes", () => {
  it.each([
    [0, "0 bytes"],
    [1, "1 byte"],
    [-5, "0 bytes"],
    [1023, "1,023 bytes"],
    [1024, "1 kB"],
    [1536, "1.5 kB"],
    [5 * 1024 * 1024, "5 MB"],
    [150 * 1024 * 1024, "150 MB"],
    [10 * 1024 ** 3, "10 GB"],
    [3 * 1024 ** 4, "3 TB"],
    [5000 * 1024 ** 4, "5,000 TB"]
  ])("formats %d bytes as %s", (bytes, expected) => {
    expect(formatBytes(bytes, "en")).toBe(expected);
  });

  it("follows the given locale", () => {
    expect(formatBytes(1536, "hu")).toBe("1,5 kB");
  });
});

const { kB, MB, GB, TB } = SIZE_UNITS;

describe("sizeParts", () => {
  it.each([
    [10 * GB, "10", "GB"],
    [2.5 * GB, "2.5", "GB"],
    [1.5 * TB, "1.5", "TB"],
    [500 * MB, "500", "MB"],
    [Math.round(2.55 * GB), "2.55", "GB"],
    [0, "0", "MB"],
    [1, "1", "B"],
    [1.5 * kB, "1.5", "kB"],
    // Not a round number of any unit: no rounding, so saving it back changes nothing.
    [1500000, "1500000", "B"],
    [Math.round(GB / 3), "357913941", "B"],
    [MB - 1, "1048575", "B"]
  ])("shows %i bytes as %s %s", (bytes, amount, unit) => {
    expect(sizeParts(bytes)).toEqual({ amount, unit });
  });
});

describe("formatExactBytes", () => {
  it.each([
    [100 * MB, "100 MB"],
    [1.5 * MB, "1.5 MB"],
    // `formatBytes` would read it "1.1 GB", more than it is.
    [1100 * MB, "1,100 MB"],
    [1500000, "1,500,000 bytes"],
    [MB - 1, "1,048,575 bytes"],
    [1, "1 byte"]
  ])("states %d bytes as %s, never rounded", (bytes, expected) => {
    expect(formatExactBytes(bytes, "en")).toBe(expected);
  });
});
