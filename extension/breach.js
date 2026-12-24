// Checks a password against known data breaches without revealing it.
// Only the first 5 characters of its SHA-1 hash leave the browser (k-anonymity).

export async function sha1Hex(text) {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function countInRange(body, suffix) {
  const line = body.split(/\r?\n/).find((l) => l.startsWith(`${suffix}:`));
  return line ? Number(line.split(":")[1]) : 0;
}

export async function breachCount(password, fetchFn = fetch) {
  const hash = await sha1Hex(password);
  const response = await fetchFn(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
    headers: { "Add-Padding": "true" },
  });
  if (!response.ok) throw new Error(`Breach service answered ${response.status}`);
  return countInRange(await response.text(), hash.slice(5));
}
