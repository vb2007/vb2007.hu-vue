import { Messages } from "@/constants/messages";
import { formatExactBytes, SIZE_UNITS, type SizeUnit } from "@/scripts/utility/sizeUtil";

/**
 * The bytes an entered size stands for, or an error message when it can't be one. Decimals are
 * fine ("2.5" GB); the result is rounded to whole bytes, as the API wants an integer, and must
 * be at least `minimum` bytes.
 */
export const sizeBytesFrom = (
  amount: string,
  unit: SizeUnit,
  minimum = 0
): { bytes: number; error: "" } | { bytes: null; error: string } => {
  const value = Number(amount.trim().replace(",", "."));
  const bytes = Math.round(value * SIZE_UNITS[unit]);
  if (!amount.trim() || !Number.isFinite(value) || value < 0 || bytes < minimum) {
    return {
      bytes: null,
      error: Messages.Admin.invalidSize(minimum ? formatExactBytes(minimum) : "0")
    };
  }
  if (bytes > Number.MAX_SAFE_INTEGER) {
    return { bytes: null, error: Messages.Admin.sizeTooLarge };
  }
  return { bytes, error: "" };
};
