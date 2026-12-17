// Styles and client-side helpers shared by the web service page and the static site page.
// Both are interpolated into HTML template strings, so they must not contain backticks.
export const BASE_CSS = /* css */ `
  /* Render brand foundations. Brand faces are licensed for internal use only, so this
     public page names them first but loads the open-licensed fallbacks. */
  :root {
    --bg: #ffffff; --bg-secondary: #fafafa; --border: #e3e3e3;
    --text: #0d0d0d; --text-secondary: #4d4d4d; --text-faint: #6b6b6b;
    --link: #8a05ff; --link-hover: #48008c; --accent: #8a05ff; --accent-strong: #48008c;
    --chip-bg: #f0f0f0; --row-hover: rgba(0, 0, 0, 0.02);
    --success: #006d4c; --error: #e23642;
    --font-brand: 'Roobert', 'Manrope', ui-sans-serif, system-ui, sans-serif;
    --font-default: 'PP Neue Montreal', 'Manrope', ui-sans-serif, system-ui, sans-serif;
    --font-mono: 'PP Neue Montreal Mono', 'Roboto Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    --ease: cubic-bezier(0.9, 0.1, 0.1, 0.9);
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #0d0d0d; --bg-secondary: #141414; --border: #272727;
      --text: #ffffff; --text-secondary: #c7c7c7; --text-faint: #b3b3b3;
      --link: #d1b8ff; --link-hover: #e7dbff; --accent-strong: #c29eff;
      --chip-bg: #141414; --row-hover: rgba(255, 255, 255, 0.03);
      --success: #5cffb8; --error: #f0989e;
    }
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 400 16px/24px var(--font-default); letter-spacing: 0.01em; }
  main { max-width: 1024px; margin: 0 auto; padding: 48px 32px 64px; display: flex; flex-direction: column; gap: 32px; }
  header { display: flex; flex-direction: column; gap: 12px; }
  h1 { margin: 0; font: 300 40px/44px var(--font-brand); letter-spacing: -0.015em; }
  h2 { margin: 0; font: 400 24px/28px var(--font-brand); letter-spacing: -0.01em; }
  p { margin: 0; max-width: 62ch; color: var(--text-secondary); }
  .lead { font-size: 18px; line-height: 26px; }
  .overline { font: 500 12px/16px var(--font-mono); letter-spacing: 0.02em; text-transform: uppercase; color: var(--text-faint); }
  .muted { color: var(--text-faint); font-size: 14px; line-height: 20px; }
  section { display: flex; flex-direction: column; gap: 16px; padding-top: 32px; border-top: 1px solid var(--border); }
  .section-head { display: flex; flex-direction: column; gap: 8px; }
  a { color: var(--link); text-decoration: none; background: linear-gradient(currentColor, currentColor) 0 100% / 0 1px no-repeat; transition: background-size 200ms var(--ease); }
  a:hover { color: var(--link-hover); background-size: 100% 1px; }
  @media (prefers-reduced-motion: reduce) { a { transition: none; } }
  code { font: 400 0.875em var(--font-mono); background: var(--chip-bg); padding: 1px 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; line-height: 20px; border: 1px solid var(--border); }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--border); vertical-align: top; }
  th { font: 500 11px/14px var(--font-mono); letter-spacing: 0.025em; text-transform: uppercase; color: var(--text-faint); background: var(--bg-secondary); }
  tbody tr:hover { background: var(--row-hover); }
  tbody tr:last-child td { border-bottom: 0; }
  td.mono { font-family: var(--font-mono); word-break: break-all; }
  table:empty, p:empty { display: none; }
  th:first-child { width: 34%; }
  .actions { display: flex; gap: 12px; }
  button { font: 400 16px/24px var(--font-default); padding: 8px 16px; border: 1px solid var(--text); border-radius: 0; cursor: pointer; }
  button.primary { background: var(--text); color: var(--bg); }
  button.primary:hover { background: var(--accent); border-color: var(--accent); color: #ffffff; }
  button.secondary { background: transparent; color: var(--text); }
  button.secondary:hover { color: var(--accent-strong); border-color: var(--accent-strong); }
  button:disabled { opacity: 0.5; cursor: wait; }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .ok { color: var(--success); }
  .bad { color: var(--error); }
  pre { margin: 0; background: #141414; color: #f0f0f0; padding: 16px; overflow: auto; font: 400 13px/20px var(--font-mono); max-height: 320px; }
  details { display: flex; flex-direction: column; gap: 8px; }
  details[open] summary { margin-bottom: 8px; }
  summary { cursor: pointer; font: 500 12px/16px var(--font-mono); letter-spacing: 0.02em; text-transform: uppercase; color: var(--text-faint); }
  summary:hover { color: var(--text); }
  @media (max-width: 767px) {
    main { padding: 32px 16px 48px; gap: 24px; }
    h1 { font-size: 32px; line-height: 36px; }
    .actions { flex-direction: column; }
    button { width: 100%; min-height: 44px; }
    th, td { padding: 8px; }
  }
`;

export const CLIENT_HELPERS = /* js */ `
const SPOOF_HEADERS = ["cf-connecting-ip", "true-client-ip", "x-forwarded-for"];

function fakeIp() {
  const prefixes = ["192.0.2", "198.51.100", "203.0.113"];
  return prefixes[Math.floor(Math.random() * prefixes.length)] + "." + (1 + Math.floor(Math.random() * 254));
}

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function row(cells) {
  const tr = document.createElement("tr");
  for (const c of cells) tr.appendChild(c instanceof Node ? c : el("td", c ?? "(not present)"));
  return tr;
}

function renderTable(table, headerCells, rows) {
  table.replaceChildren();
  const thead = document.createElement("thead");
  const htr = document.createElement("tr");
  for (const h of headerCells) htr.appendChild(el("th", h));
  thead.appendChild(htr);
  const tbody = document.createElement("tbody");
  for (const r of rows) tbody.appendChild(r);
  table.append(thead, tbody);
}

function mono(text) { return el("td", text ?? "(not present)", "mono"); }

// result: { header, sent, blocked, status, body?, received? }
function verdict(result) {
  if (result.blocked) {
    return el("td", "Blocked at edge (HTTP " + (result.status ?? "error") + ": " + (result.body ?? "").trim() + ")", "ok");
  }
  const got = result.received[result.header];
  if (got && got.includes(result.sent)) {
    return el("td", got.trim() === result.sent ? "Spoofed value passed through" : "Spoofed value kept, real IP appended", "bad");
  }
  return el("td", "Overwritten by edge", "ok");
}

function resultRows(results) {
  return results.map((r) =>
    row([mono(r.header), mono(r.sent), mono(r.blocked ? "(request never reached the service)" : r.received[r.header]), verdict(r)]));
}

`;
