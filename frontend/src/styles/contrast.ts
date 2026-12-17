// Resolves the colors written in tokens.css (hex, rgba, var(), color-mix) so tests can measure contrast.
export type Rgb = [number, number, number];
export type Tokens = Record<string, string>;

const BLACK: Rgb = [0, 0, 0];

/** Splits on commas that are not inside parentheses */
function splitArgs(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")") depth--;
    else if (text[i] === "," && depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(text.slice(start).trim());
  return parts;
}

function blend(top: Rgb, alpha: number, below: Rgb): Rgb {
  return top.map((channel, i) => channel * alpha + below[i] * (1 - alpha)) as Rgb;
}

function parseHex(hex: string): Rgb {
  const digits = hex.slice(1);
  return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16)) as Rgb;
}

function parseRgba(args: string[], backdrop: Rgb): Rgb {
  const [r, g, b, a = "1"] = args.map(Number);
  return blend([r, g, b], Number(a), backdrop);
}

function parseMix(args: string[], tokens: Tokens, backdrop: Rgb): Rgb {
  const [, first, second] = args;
  const [firstColor, firstPercent] = first.split(/\s+(?=[\d.]+%$)/);
  const share = parseFloat(firstPercent) / 100;
  const secondColor = second.replace(/\s+[\d.]+%$/, "");
  const top = resolveColor(firstColor, tokens, backdrop);
  const below =
    secondColor === "transparent" ? backdrop : resolveColor(secondColor, tokens, backdrop);
  return blend(top, share, below);
}

/** Turns a token value into an opaque color. Transparent colors are laid over `backdrop`. */
export function resolveColor(value: string, tokens: Tokens, backdrop: Rgb = BLACK): Rgb {
  const text = value.trim();
  const reference = /^var\((--[\w-]+)\)$/.exec(text);
  if (reference) return resolveColor(tokens[reference[1]], tokens, backdrop);
  if (text.startsWith("#")) return parseHex(text);
  const call = /^([\w-]+)\((.*)\)$/.exec(text);
  if (!call) throw new Error(`Cannot resolve color: ${value}`);
  const args = splitArgs(call[2]);
  if (call[1] === "rgba" || call[1] === "rgb") return parseRgba(args, backdrop);
  if (call[1] === "color-mix") return parseMix(args, tokens, backdrop);
  throw new Error(`Cannot resolve color: ${value}`);
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]: Rgb): number {
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Reads `--name: value;` pairs out of one block of CSS */
export function readDeclarations(block: string): Tokens {
  const tokens: Tokens = {};
  const withoutComments = block.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, name, value] of withoutComments.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    tokens[name] = value.replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim();
  }
  return tokens;
}
