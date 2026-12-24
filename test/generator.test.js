import test from "node:test";
import assert from "node:assert/strict";
import { characterSets, crackTime, generateMemorable, generatePassword, passwordBits, randomInt } from "../extension/generator.js";
import { fitToSite, parsePasswordRules } from "../extension/site-rules.js";
import { breachCount } from "../extension/breach.js";

const all = { length: 20, lower: true, upper: true, digits: true, symbols: true };

test("has the requested length and every chosen group", () => {
  for (let i = 0; i < 500; i++) {
    const { password } = generatePassword({ ...all, length: 8 });
    assert.equal(password.length, 8);
    for (const set of characterSets(all)) assert.ok([...password].some((c) => set.includes(c)));
  }
});

test("handles the shortest and longest lengths", () => {
  assert.equal(generatePassword({ ...all, length: 1 }).password.length, 4);
  assert.equal(generatePassword({ ...all, length: 999 }).password.length, 128);
});

test("skips lookalike characters", () => {
  for (let i = 0; i < 200; i++) assert.doesNotMatch(generatePassword({ ...all, avoidAmbiguous: true }).password, /[Il1O0o]/);
});

test("refuses to generate from nothing", () => {
  assert.throws(() => generatePassword({ length: 12 }), /at least one/);
});

test("randomInt is even across its range", () => {
  const counts = Array(10).fill(0);
  for (let i = 0; i < 100_000; i++) counts[randomInt(10)]++;
  for (const n of counts) assert.ok(Math.abs(n - 10_000) < 600, `${n}`);
});

test("entropy matches an exact count", () => {
  // Length 2 from {a,b} and {1}: a1 b1 1a 1b = 4 passwords = 2 bits.
  assert.ok(Math.abs(passwordBits(["ab", "1"], 2) - 2) < 1e-9);
});

test("memorable passwords have the documented shape", () => {
  assert.match(generateMemorable({ groups: 4 }).password, /^([A-Z][a-z]{4}-){4}\d\d$/);
  assert.ok(generateMemorable({ groups: 4 }).bits > 70);
});

test("crack times read naturally", () => {
  assert.equal(crackTime(10), "under a second");
  assert.equal(crackTime(200), "over a billion years");
});

test("fits a site's length limit", () => {
  assert.equal(fitToSite(all, { maxLength: "12" }).options.length, 12);
  assert.equal(fitToSite(all, { minLength: "30" }).options.length, 30);
  assert.equal(fitToSite(all, { maxLength: "-1" }).options.length, 20);
});

test("follows passwordrules", () => {
  const rules = "minlength: 8; maxlength: 16; required: lower; required: upper; required: digit; allowed: [-;_];";
  assert.deepEqual(parsePasswordRules(rules).allowed, [{ chars: "-;_" }]);
  const { options } = fitToSite(all, { passwordRules: rules });
  assert.equal(options.length, 16);
  assert.equal(options.symbolSet, "-;_");
  assert.doesNotMatch(generatePassword(options).password, /[^a-zA-Z0-9\-;_]/);
});

test("drops symbols when a site does not list them", () => {
  assert.equal(fitToSite(all, { passwordRules: "required: lower; required: digit" }).options.symbols, false);
});

test("breach check sends only a hash prefix", async () => {
  let url;
  const count = await breachCount("password", async (u) => {
    url = u;
    return { ok: true, text: async () => "1E4C9B93F3F0682250B6CF8331B7EE68FD8:42\r\nFFFF:1" };
  });
  assert.equal(url, "https://api.pwnedpasswords.com/range/5BAA6");
  assert.equal(count, 42);
});

test("a missing length is an error, not an endless loop", () => {
  assert.throws(() => generatePassword({ lower: true, length: NaN }), /length/);
  assert.throws(() => generatePassword({ lower: true }), /length/);
});
