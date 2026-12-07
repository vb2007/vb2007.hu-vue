const UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"] as const;

export type SizeUnit = "B" | "kB" | "MB" | "GB" | "TB";

/** Binary steps, like the API's MB settings and `formatBytes`, in the order of `UNITS`. */
export const SIZE_UNITS: Record<SizeUnit, number> = {
  B: 1,
  kB: 1024,
  MB: 1024 ** 2,
  GB: 1024 ** 3,
  TB: 1024 ** 4
};

const format = (value: number, unit: number, fractionDigits: number, locale?: string) =>
  new Intl.NumberFormat(locale, {
    style: "unit",
    unit: UNITS[unit],
    // "9 bytes" rather than "9 byte"; the larger units read better short ("4.2 MB").
    unitDisplay: unit === 0 ? "long" : "short",
    maximumFractionDigits: fractionDigits
  }).format(value);

/**
 * A readable file size in binary steps (1 KB = 1024 bytes, like the API's MB limits), e.g. "4.2 MB".
 * `locale` defaults to the browser's.
 */
export const formatBytes = (bytes: number, locale?: string): string => {
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return format(value, unit, unit === 0 || value >= 100 ? 0 : 1, locale);
};

/**
 * A whole number of bytes as an amount of at most 2 decimals in a unit that stands for exactly
 * those bytes: the largest unit it fills at least once, else a smaller one, down to bytes
 * (1,500,000 bytes isn't 1.43 MB). 0 reads "0 MB".
 */
export const sizeParts = (bytes: number): { amount: string; unit: SizeUnit } => {
  const amountIn = (unit: SizeUnit) => Math.round((bytes / SIZE_UNITS[unit]) * 100) / 100;
  const unit =
    bytes === 0
      ? "MB"
      : (Object.keys(SIZE_UNITS) as SizeUnit[])
          .reverse()
          .find(
            (unit) =>
              bytes >= SIZE_UNITS[unit] && Math.round(amountIn(unit) * SIZE_UNITS[unit]) === bytes
          )!;
  return { amount: String(amountIn(unit)), unit };
};

/**
 * A size as `sizeParts` reads it, e.g. "1.5 MB" or "1,500,000 bytes": exact, unlike `formatBytes`,
 * so a limit is never stated larger or smaller than it is.
 */
export const formatExactBytes = (bytes: number, locale?: string): string => {
  const { amount, unit } = sizeParts(bytes);
  return format(Number(amount), Object.keys(SIZE_UNITS).indexOf(unit), 2, locale);
};
