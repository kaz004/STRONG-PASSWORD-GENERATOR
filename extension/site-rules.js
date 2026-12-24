// Turns what a site says about its password field into generator options.
import { DEFAULT_SYMBOLS, LIMITS } from "./generator.js";

const positive = (value) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/** Parses the `passwordrules` attribute, e.g. "minlength: 8; required: upper; allowed: [-_]". */
export function parsePasswordRules(text) {
  const rules = { required: [], allowed: [] };
  // Semicolons inside [...] belong to the character list.
  for (const part of (text ?? "").match(/(?:\[[^\]]*\]+|[^;[])+/g) ?? []) {
    const split = part.indexOf(":");
    if (split === -1) continue;
    const key = part.slice(0, split).trim().toLowerCase();
    const value = part.slice(split + 1).trim();
    if (key === "minlength" || key === "maxlength") rules[key] = positive(value);
    if (key === "required" || key === "allowed") {
      const custom = value.match(/\[(.*)\]/)?.[1];
      const named = value.replace(/\[.*\]/, "").toLowerCase().match(/[a-z-]+/g) ?? [];
      rules[key].push(...named);
      if (custom) rules[key].push({ chars: custom });
    }
  }
  return rules;
}

/** Combines the user's settings with a site's limits. The site wins where they conflict. */
export function fitToSite(options, field) {
  if (!field) return { options, notes: [] };
  const rules = parsePasswordRules(field.passwordRules);
  const min = Math.max(positive(field.minLength) ?? 0, rules.minlength ?? 0);
  const max = Math.min(positive(field.maxLength) ?? Infinity, rules.maxlength ?? Infinity);
  const fitted = { ...options };
  const notes = [];

  fitted.length = Math.max(LIMITS.min, Math.min(Math.max(options.length, min), max, LIMITS.max));
  if (fitted.length !== options.length) notes.push(`length ${fitted.length}`);

  const listed = [...rules.required, ...rules.allowed];
  const has = (list, name) => list.includes(name) || list.includes("ascii-printable") || list.includes("unicode");
  if (listed.length > 0) {
    for (const [option, name] of [["lower", "lower"], ["upper", "upper"], ["digits", "digit"]]) {
      if (rules.required.includes(name)) fitted[option] = true;
      else if (!has(listed, name)) fitted[option] = false;
    }
    const custom = listed.filter((x) => typeof x === "object").map((x) => x.chars).join("");
    const symbols = [...new Set(custom)].filter((c) => /[!-/:-@[-`{-~]/.test(c)).join("");
    if (has(listed, "special")) {
      if (rules.required.includes("special")) fitted.symbols = true;
    } else if (symbols) {
      fitted.symbolSet = symbols;
      if (rules.required.some((x) => typeof x === "object")) fitted.symbols = true;
      notes.push(`only these symbols: ${symbols}`);
    } else {
      fitted.symbols = false;
      notes.push("no symbols");
    }
    if (!fitted.lower && !fitted.upper && !fitted.digits && !fitted.symbols) return { options, notes: [] };
  }
  fitted.symbolSet ??= DEFAULT_SYMBOLS;
  return { options: fitted, notes };
}
