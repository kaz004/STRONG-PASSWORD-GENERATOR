# Strong Password Generator

![The extension popup with a password that fits the site](docs/popup.png)

A browser extension that makes strong passwords to fit the site you are on, then fills them in.

Many generators ignore the site's rules, so you get a password the form rejects. This one reads the
length limits and `passwordrules` on the page's password field and follows them.

## What it does

- **Fits the site** and fills both the password and the confirm box
- **Easy-to-type mode** makes pronounceable passwords for TVs, consoles and Wi-Fi
- **Real strength** in bits, with an estimated time to crack
- **Leak check** for a password you already use, through
  [Have I Been Pwned](https://haveibeenpwned.com/Passwords)

## Install

1. Download this repository (**Code → Download ZIP**) and unzip it.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Choose **Load unpacked** and pick the `extension` folder.

Open it from the toolbar or with <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd>. Needs Chrome or Edge 111 or newer.

## Privacy

- Randomness comes from the browser's `crypto.getRandomValues`.
- It can only see a page after you open it there.
- The leak check sends the first five characters of the password's SHA-1 hash, never the password.
- Generated passwords are not saved. Keep them in a password manager.

## Tests

```bash
npm test     # Node.js 20 or newer, no install needed
```
