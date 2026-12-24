import { crackTime, generateMemorable, generatePassword, strength } from "./generator.js";
import { fitToSite } from "./site-rules.js";
import { breachCount } from "./breach.js";
import { fillPage, inspectPage } from "./page.js";

const $ = (id) => document.getElementById(id);
const form = $("settings");
let tabId;
let field = null; // the site's password field, when the page has one
let current = "";

function readSettings() {
  // namedItem, because form.elements.length is the number of controls, not the slider.
  const input = (name) => form.elements.namedItem(name);
  return {
    mode: input("mode").value, length: Number(input("length").value), groups: Number(input("groups").value),
    lower: input("lower").checked, upper: input("upper").checked, digits: input("digits").checked,
    symbols: input("symbols").checked, avoidAmbiguous: input("avoidAmbiguous").checked,
  };
}

function applySettings(saved) {
  for (const [name, value] of Object.entries(saved)) {
    const input = form.elements.namedItem(name);
    if (!input) continue;
    if (typeof value === "boolean") input.checked = value;
    else input.value = value;
  }
}

function showPassword(password) {
  $("password").replaceChildren(
    ...[...password].map((char) => {
      const span = document.createElement("span");
      span.textContent = char;
      if (/\d/.test(char)) span.className = "digit";
      else if (!/[a-z]/i.test(char)) span.className = "symbol";
      return span;
    })
  );
}

function generate() {
  const settings = readSettings();
  const memorable = settings.mode === "memorable";
  $("random-options").hidden = memorable;
  $("memorable-options").hidden = !memorable;
  $("length-value").textContent = settings.length;
  $("groups-value").textContent = settings.groups;
  $("status").textContent = "";

  const { options, notes } = fitToSite(settings, field);
  let result;
  try {
    result = memorable ? generateMemorable(settings) : generatePassword(options);
  } catch (error) {
    current = "";
    showPassword("");
    document.querySelector(".meter").dataset.level = 0;
    $("strength").textContent = error.message;
    return;
  }

  current = result.password;
  showPassword(current);
  const { level, label } = strength(result.bits);
  document.querySelector(".meter").dataset.level = level;
  $("strength").textContent = `${label}. Time to crack: ${crackTime(result.bits)}.`;

  if (field) {
    const tooLong = memorable && field.maxLength > 0 && current.length > field.maxLength;
    $("site").textContent = tooLong
      ? `${field.host} allows ${field.maxLength} characters. Use Random here.`
      : !memorable && notes.length
        ? `Adjusted for ${field.host}: ${notes.join(", ")}`
        : `Ready for ${field.host}`;
    $("fill").hidden = tooLong;
  }
}

async function readPage() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: inspectPage });
    tabId = tab.id;
    field = result;
  } catch {
    field = null; // Browser pages and the web store do not allow access.
  }
}

form.addEventListener("input", () => {
  generate();
  chrome.storage.local.set({ settings: readSettings() });
});
form.addEventListener("submit", (event) => event.preventDefault());
$("again").addEventListener("click", generate);

$("copy").addEventListener("click", async () => {
  if (!current) return;
  await navigator.clipboard.writeText(current);
  $("status").textContent = "Copied. Save it in your password manager.";
});

$("fill").addEventListener("click", async () => {
  if (!current) return;
  try {
    const [{ result: filled }] = await chrome.scripting.executeScript({
      target: { tabId }, func: fillPage, args: [current],
    });
    $("status").textContent = filled
      ? "Filled in. Copy it too, so you can save it."
      : "The password field is gone. Copy the password instead.";
  } catch {
    $("status").textContent = "This page blocked filling. Copy the password instead.";
  }
});

$("check").addEventListener("submit", async (event) => {
  event.preventDefault();
  const output = $("check-result");
  output.textContent = "Checking…";
  try {
    const count = await breachCount($("existing").value);
    output.textContent = count
      ? `Found in leaks ${count.toLocaleString()} times. Stop using it.`
      : "Not found in known leaks.";
  } catch {
    output.textContent = "Could not reach the leak database. Try again later.";
  } finally {
    $("existing").value = "";
  }
});

const { settings } = await chrome.storage.local.get("settings");
if (settings) applySettings(settings);
await readPage();
generate();
