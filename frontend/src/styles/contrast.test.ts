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
  ["--mist", "--deep"],
  ["--white", "--deep"],
  ["--alert-on-deep", "--deep"],
  ["--midnight", "--primary"],
  ["--midnight", "--secondary"],
  ["--midnight", "--tertiary"],
  ["--midnight", "--lost"],
  ["--stage-won-text", "--stage-won"],
];

/** The focus ring is not text, so it needs 3:1 */
const NON_TEXT: [string, string][] = [
  ["--focus-ring", "--page"],
  ["--focus-ring", "--panel"],
];

/**
 * White on Cerulean and on Raspberry is about 4.0:1 and 3.6:1. Those fills are brand colors and
 * light mode must not change, so they are held at the 3:1 minimum for bold UI text for now.
 */
const KNOWN_BELOW_AA: [string, string][] = [
  ["--white", "--info"],
  ["--white", "--alert"],
];

function ratio(tokens: Tokens, foreground: string, background: string): number {
  const surface = resolveColor(tokens[background], tokens);
  return contrastRatio(resolveColor(tokens[foreground], tokens, surface), surface);
}

describe.each(Object.entries(modes))("%s mode contrast", (_mode, tokens) => {
  it.each(TEXT_ON_SURFACE)("%s on %s is at least 4.5:1", (foreground, background) => {
    expect(ratio(tokens, foreground, background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([...NON_TEXT, ...KNOWN_BELOW_AA])(
    "%s on %s is at least 3:1",
    (foreground, background) => {
      expect(ratio(tokens, foreground, background)).toBeGreaterThanOrEqual(3);
    },
  );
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
    expect(modes.dark["--panel"]).toBe("#000000");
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
