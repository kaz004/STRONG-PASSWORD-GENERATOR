// These functions are injected into the current page, so each must be self-contained.

export function inspectPage() {
  const fields = [...document.querySelectorAll('input[type="password"]')].filter(
    (el) => !el.disabled && !el.readOnly && el.getClientRects().length > 0 && el.autocomplete !== "current-password"
  );
  const marked = fields.filter((el) => el.autocomplete === "new-password");
  const field = marked[0] ?? fields[0];
  if (!field) return null;
  return {
    host: location.hostname,
    minLength: field.getAttribute("minlength"),
    maxLength: field.getAttribute("maxlength"),
    passwordRules: field.getAttribute("passwordrules"),
  };
}

export function fillPage(password) {
  const fields = [...document.querySelectorAll('input[type="password"]')].filter(
    (el) => !el.disabled && !el.readOnly && el.getClientRects().length > 0 && el.autocomplete !== "current-password"
  );
  const marked = fields.filter((el) => el.autocomplete === "new-password");
  const first = marked[0] ?? fields[0];
  if (!first) return 0;
  // Fill the field and its "confirm password" partner, but never another form.
  const targets = (marked.length ? marked : fields).filter((el) => el.form === first.form);
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  for (const el of targets) {
    setValue.call(el, password);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  return targets.length;
}
