import { useState } from "react";

const toText = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : String(value);

/**
 * Text the user is typing for a number. When the number changes from outside (a form reset, or a
 * stage change that sets a new default), the text follows, unless it already parses to that number.
 */
export function useTextMirror(value: number | null, parse: (text: string) => number | null) {
  const [text, setText] = useState(toText(value));
  const [seenValue, setSeenValue] = useState(value);
  if (value !== seenValue) {
    setSeenValue(value);
    if (parse(text) !== value) setText(toText(value));
  }
  return [text, setText] as const;
}
