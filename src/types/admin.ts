/**
 * `AdminSizeEditor`'s copy, each a whole string so it can be translated as one (Hungarian
 * inflects). `saved` and `resetDone` get the size in force, already formatted exactly.
 */
export interface SizeEditorTexts {
  /** The form's accessible name, unique on the page, e.g. "Set anna's quota". */
  form: string;
  /** The amount's label. */
  field: string;
  /** The unit select's accessible name, e.g. "Quota unit"; it shows "Unit". */
  unit: string;
  /** The key that saves the amount. */
  save: string;
  /** The key that puts it back on the default. */
  reset: string;
  saved: (size: string) => string;
  resetDone: (size: string) => string;
}
