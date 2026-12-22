import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contrastRatio, readDeclarations, resolveColor, type Tokens } from "./contrast";

const css = readFileSync(join(__dirname, "tokens.css"), "utf8");
const lightBlock = /:root\s*{([\s\S]*?)\n}/.exec(css)![1];
const darkBlock = /:root\[data-theme="dark"\]\s*{([\s\S]*?)\n}/.exec(css)![1];

const light = readDeclarations(lightBlock);
const modes: Record<string, Tokens> = {
  light,
  dark: { ...light, ...readDeclarations(darkBlock) },
};

/** Text token, the surface token it sits on */
const TEXT_ON_SURFACE: [string, string][] = [
  ["--ink", "--page"],
  ["--ink", "--panel"],
  ["--ink-muted", "--page"],
  ["--ink-muted", "--panel"],
  ["--primary-text", "--page"],
  ["--primary-text", "--panel"],
  ["--secondary-text", "--page"],
  ["--secondary-text", "--panel"],
  ["--info-text", "--page"],
  ["--info-text", "--panel"],
  ["--alert-text", "--page"],
  ["--alert-text", "--panel"],
  ["--axis", "--panel"],
  ["--primary-text", "--primary-tint"],
  ["--secondary-text", "--secondary-tint"],
  ["--info-text", "--info-tint"],
  ["--alert-text", "--alert-tint"],
  ["--ink", "--primary-tint"],
  ["--ink", "--secondary-tint"],
  ["--ink", "--tertiary-tint"],
  ["--ink", "--info-tint"],
  ["--ink", "--alert-tint"],
  ["--ink", "--lost-tint"],
  ["--ink", "--ink-tint"],
  ["--ink", "--raised"],
  ["--ink-muted", "--raised"],
  ["--info-text", "--raised"],
  ["--alert-text", "--raised"],
  ["--ink", "--menu-hover"],
  ["--ink-muted", "--menu-hover"],
  ["--alert-text", "--menu-hover"],
  ["--mist", "--deep"],
  ["--white", "--deep"],
  ["--selected-text", "--selected"],
  ["--alert-on-deep", "--deep"],
  ["--midnight", "--primary"],
  ["--midnight", "--secondary"],
  ["--midnight", "--tertiary"],
  ["--midnight", "--lost"],
  ["--stage-won-text", "--stage-won"],
  ["--white", "--info"],
  ["--white", "--alert"],
  ["--stage-negotiation-text", "--stage-negotiation"],
  ["--stage-new-text", "--stage-new"],
  ["--stage-qualified-text", "--stage-qualified"],
  ["--stage-proposal-text", "--stage-proposal"],
  ["--stage-lost-text", "--stage-lost"],
  ["--ink-muted", "--primary-tint"],
  ["--ink-muted", "--secondary-tint"],
  ["--ink-muted", "--tertiary-tint"],
  ["--ink-muted", "--info-tint"],
  ["--ink-muted", "--alert-tint"],
  ["--ink-muted", "--lost-tint"],
  ["--ink-muted", "--ink-tint"],
  ["--ink", "--row-hover"],
];

/** Not text (focus ring, chart line and bars, the chosen tab or toggle), so they need 3:1 */
const NON_TEXT: [string, string][] = [
  ["--focus-ring", "--page"],
  ["--focus-ring", "--panel"],
  ["--info", "--panel"],
  ["--ink", "--panel"],
  ["--selected", "--panel"],
  ["--selected", "--ink-tint"],
];

function ratio(tokens: Tokens, foreground: string, background: string): number {
  const surface = resolveColor(tokens[background], tokens);
  return contrastRatio(resolveColor(tokens[foreground], tokens, surface), surface);
}

describe.each(Object.entries(modes))("%s mode contrast", (_mode, tokens) => {
  it.each(TEXT_ON_SURFACE)("%s on %s is at least 4.5:1", (foreground, background) => {
    expect(ratio(tokens, foreground, background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(NON_TEXT)("%s on %s is at least 3:1", (foreground, background) => {
    expect(ratio(tokens, foreground, background)).toBeGreaterThanOrEqual(3);
  });
});

// A quiet background for the probability bar: faint, but never the same as the card, dragged or not
describe.each(Object.entries(modes))("%s mode probability track", (_mode, tokens) => {
  it.each(["--panel", "--raised"])("stands out from %s", (card) => {
    expect(ratio(tokens, "--track", card)).toBeGreaterThanOrEqual(1.15);
  });
});

describe("the color helper", () => {
  it("measures black on white as 21:1", () => {
    const white = resolveColor("#ffffff", {});
    const black = resolveColor("#000000", {});
    expect(contrastRatio(black, white)).toBeCloseTo(21, 5);
  });

  it("lays rgba colors over the backdrop", () => {
    expect(resolveColor("rgba(0, 0, 0, 0.5)", {}, [255, 255, 255])).toEqual([127.5, 127.5, 127.5]);
  });

  it("mixes with color-mix, following var() references", () => {
    const tokens = { "--panel": "#ffffff", "--brand": "#000000" };
    const mixed = resolveColor("color-mix(in srgb, var(--brand) 10%, var(--panel))", tokens);
    expect(mixed).toEqual([229.5, 229.5, 229.5]);
  });

  it("mixes with transparent over the backdrop", () => {
    const mixed = resolveColor("color-mix(in srgb, #000000 50%, transparent)", {}, [255, 255, 255]);
    expect(mixed).toEqual([127.5, 127.5, 127.5]);
  });
});

describe("tokens.css", () => {
  it("gives dark mode its own page and panel", () => {
    expect(modes.dark["--page"]).toBe("#04232e");
    expect(modes.dark["--panel"]).toBe("#0a2f3c");
  });
});

describe("readDeclarations", () => {
  it("reads values that Prettier wrapped over several lines", () => {
    const tokens = readDeclarations(
      "--a: color-mix(\n    in srgb,\n    #000000 9%,\n    #ffffff\n  );",
    );
    expect(resolveColor(tokens["--a"], tokens)).toEqual([232.05, 232.05, 232.05]);
  });
});

describe.each(Object.entries(modes))("%s mode add button on a pipeline column", (_mode, tokens) => {
  const STAGE_TINTS = ["--primary-tint", "--secondary-tint", "--tertiary-tint", "--info-tint"];

  it.each(STAGE_TINTS)("--ink on --plus-wash over %s is at least 4.5:1", (tint) => {
    const column = resolveColor(tokens[tint], tokens);
    const button = resolveColor(tokens["--plus-wash"], tokens, column);
    expect(contrastRatio(resolveColor(tokens["--ink"], tokens), button)).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});
