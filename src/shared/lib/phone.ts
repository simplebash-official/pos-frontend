/**
 * How every screen shows and copies a phone number. The rules are the backend's own
 * (`pos-calc-core`), so a screen and a printed paper always write a number the same way.
 */
export {
  /** Spaced for reading: `0766665142` is `076 666 5142`. No digit is ever added or removed. */
  format_phone as formatPhone,
  /** Without spaces, dashes, dots or brackets, for the clipboard. */
  plain_phone as plainPhone,
  /** The digits a phone search compares; `undefined` when the text cannot be a phone number. */
  phone_search_digits as phoneSearchDigits,
} from '@/wasm';
