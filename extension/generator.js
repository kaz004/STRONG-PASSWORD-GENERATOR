// Password generation. Pure functions, no browser UI, so they can be tested in Node.

export const LIMITS = { min: 4, max: 128 };
export const DEFAULT_SYMBOLS = "!@#$%^&*()-_=+[]{};:,.?/";
const LETTERS = "abcdefghijklmnopqrstuvwxyz";
const AMBIGUOUS = new Set("Il1O0o|`'\"");
const CONSONANTS = "bdfghjkmnprstvwz";
const VOWELS = "aeiou";

/** Uniform integer in [0, max), using rejection sampling to avoid modulo bias. */
export function randomInt(max) {
  if (!Number.isInteger(max) || max < 1 || max > 2 ** 32) throw new RangeError("max out of range");
  const limit = Math.floor(2 ** 32 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % max;
}

const pick = (chars) => chars[randomInt(chars.length)];

/** The character groups the options ask for. Every group appears at least once in the result. */
export function characterSets(options) {
  const sets = [];
  if (options.lower) sets.push(LETTERS);
  if (options.upper) sets.push(LETTERS.toUpperCase());
  if (options.digits) sets.push("0123456789");
  if (options.symbols) sets.push([...new Set(options.symbolSet ?? DEFAULT_SYMBOLS)].join(""));
  return sets
    .map((set) => (options.avoidAmbiguous ? [...set].filter((c) => !AMBIGUOUS.has(c)).join("") : set))
    .filter(Boolean);
}

/** Every valid password is equally likely: draw a whole candidate, retry if a group is missing. */
export function generatePassword(options) {
  const sets = characterSets(options);
  if (sets.length === 0) throw new Error("Choose at least one kind of character.");
  if (!Number.isFinite(options.length)) throw new Error("Choose a length.");
  const length = Math.min(LIMITS.max, Math.max(LIMITS.min, sets.length, Math.trunc(options.length)));
  const pool = sets.join("");
  for (;;) {
    const candidate = Array.from({ length }, () => pick(pool)).join("");
    if (sets.every((set) => [...candidate].some((c) => set.includes(c)))) {
      return { password: candidate, bits: passwordBits(sets, length) };
    }
  }
}

/** log2 of how many passwords satisfy the options (inclusion-exclusion over missing groups). */
export function passwordBits(sets, length) {
  const total = sets.reduce((sum, set) => sum + set.length, 0);
  let share = 0; // fraction of all strings that contain every group
  for (let mask = 0; mask < 2 ** sets.length; mask++) {
    let missing = 0;
    let sign = 1;
    sets.forEach((set, i) => {
      if (mask & (1 << i)) {
        missing += set.length;
        sign = -sign;
      }
    });
    share += sign * ((total - missing) / total) ** length;
  }
  return length * Math.log2(total) + Math.log2(share);
}

/** Pronounceable groups such as "Bakor-Tineb-Sudav-Womip-47". Easier to type and remember. */
export function generateMemorable({ groups = 4 } = {}) {
  const count = Math.min(10, Math.max(3, Math.trunc(groups)));
  const words = Array.from({ length: count }, () => {
    const word = pick(CONSONANTS) + pick(VOWELS) + pick(CONSONANTS) + pick(VOWELS) + pick(CONSONANTS);
    return word[0].toUpperCase() + word.slice(1);
  });
  const number = String(randomInt(100)).padStart(2, "0");
  const perWord = CONSONANTS.length ** 3 * VOWELS.length ** 2;
  return { password: [...words, number].join("-"), bits: count * Math.log2(perWord) + Math.log2(100) };
}

export function strength(bits) {
  if (bits < 45) return { level: 1, label: "Weak" };
  if (bits < 65) return { level: 2, label: "Fair" };
  if (bits < 90) return { level: 3, label: "Strong" };
  return { level: 4, label: "Very strong" };
}

/** Average time to guess, assuming a stolen fast hash and 100 billion guesses a second. */
export function crackTime(bits) {
  const seconds = 2 ** (bits - 1) / 1e11;
  const units = [["second", 60], ["minute", 60], ["hour", 24], ["day", 365], ["year", 1000], ["thousand year", 1000], ["million year", 1000]];
  let value = seconds;
  for (const [name, size] of units) {
    if (value < 1) return `under a ${name}`;
    if (value < size) {
      const n = Math.round(value);
      return `about ${n} ${name}${n === 1 && !name.includes(" ") ? "" : "s"}`;
    }
    value /= size;
  }
  return "over a billion years";
}
