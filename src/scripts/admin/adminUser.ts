import { Messages } from "@/constants/messages";
import { formatExactBytes, SIZE_UNITS, type SizeUnit } from "@/scripts/utility/sizeUtil";

/**
 * The bytes an entered size stands for, or an error message when it can't be one. Only digits
 * with an optional decimal point ("2.5" GB), so "2,000" can't be read as 2; in bytes only a whole
 * number. Other units are rounded to whole bytes, as the API wants an integer, which must be at
 * least `minimum` bytes.
 */
export const sizeBytesFrom = (
  amount: string,
  unit: SizeUnit,
  minimum = 0
): { bytes: number; error: "" } | { bytes: null; error: string } => {
  const text = amount.trim();
  if (!/^\d+(\.\d+)?$/.test(text)) return { bytes: null, error: Messages.Admin.sizeNotANumber };
  if (unit === "B" && text.includes(".")) {
    return { bytes: null, error: Messages.Admin.sizeNotWholeBytes };
  }
  const bytes = Math.round(Number(text) * SIZE_UNITS[unit]);
  if (bytes < minimum) {
    return { bytes: null, error: Messages.Admin.sizeBelow(formatExactBytes(minimum)) };
  }
  if (bytes > Number.MAX_SAFE_INTEGER) {
    return { bytes: null, error: Messages.Admin.sizeTooLarge };
  }
  return { bytes, error: "" };
};
