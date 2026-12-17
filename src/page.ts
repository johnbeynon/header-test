// Single-page UI. All header values are rendered client-side via textContent,
// because they are attacker-controlled and must never be injected as HTML.
import { BASE_CSS, CLIENT_HELPERS } from "./shared.js";

export const PAGE_HTML = /* html */ `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Client IP header test</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500&family=Roboto+Mono:wght@400;500&display=swap">
<style>
${BASE_CSS}</style>
</head>
<body>
<main>
<header>
  <span class="overline">Render edge headers</span>
  <h1>Client IP header test</h1>
  <p class="lead">What do <code>X-Forwarded-For</code>, <code>CF-Connecting-IP</code> and <code>True-Client-IP</code> contain by the time a request reaches this service?</p>
  <p class="muted">Reference: <a href="https://developers.cloudflare.com/fundamentals/reference/http-headers/" target="_blank" rel="noopener">Cloudflare HTTP headers documentation</a></p>
</header>

<section>
  <div class="section-head">
    <span class="overline">01</span>
    <h2>Your normal request</h2>
    <p>A plain request from your browser with no custom headers. This is your baseline "real" client IP as seen by the service. The <code>cf-ray</code> row shows what the service received. The last row shows the <code>cf-ray</code> Cloudflare returned to your browser for the same request. The ray ID matches, but the data center suffix can differ: the request enters Cloudflare near you and may leave from a data center near the origin.</p>
  </div>
  <table id="baseline"><tbody><tr><td class="muted">Loading…</td></tr></tbody></table>
  <details><summary>All received headers</summary><pre id="baseline-raw"></pre></details>
</section>

<section>
  <div class="section-head">
    <span class="overline">02</span>
    <h2>Spoof attempt from your browser</h2>
    <p>Your browser sends one request per header, each with a random fake IP (from the RFC 5737 documentation ranges). The table shows whether the fake value reached the service, was overwritten with your real IP, or was blocked at the edge.</p>
  </div>
  <div class="actions"><button id="spoof-btn" class="primary">Send spoofed requests</button></div>
  <table id="spoof"></table>
  <p id="spoof-note" class="muted"></p>
  <details><summary>Raw results</summary><pre id="spoof-raw"></pre></details>
</section>

<section>
  <div class="section-head">
    <span class="overline">03</span>
    <h2>Server-to-self spoof attempt</h2>
    <p>The service calls its own public URL with the same fake headers. The request goes out to the internet and back in through the edge. Here the real client is Render's outbound IP, not you.</p>
  </div>
  <div class="actions"><button id="self-btn" class="secondary">Run self-test</button></div>
  <table id="self"></table>
  <details><summary>Raw result</summary><pre id="self-raw"></pre></details>
</section>

<section>
  <div class="section-head">
    <span class="overline">04</span>
    <h2>Try it with curl</h2>
  </div>
  <pre id="curl"></pre>
</section>
</main>

<script>
${CLIENT_HELPERS}
let baseline = null;

// Sends one request with a single spoofed header and reports what happened.
async function spoofOne(header) {
  const sent = fakeIp();
  const r = await fetch("/api/headers", { cache: "no-store", headers: { [header]: sent } });
  const text = await r.text();
  if (!r.ok) return { header, sent, blocked: true, status: r.status, body: text.slice(0, 200) };
  return { header, sent, blocked: false, status: r.status, received: JSON.parse(text).ipHeaders };
}

async function getJson(url, init) {
  const r = await fetch(url, { cache: "no-store", ...init });
  return r.json();
}

async function loadBaseline() {
  const r = await fetch("/api/headers", { cache: "no-store" });
  baseline = await r.json();
  const rows = Object.entries(baseline.ipHeaders).map(([k, v]) => row([mono(k), mono(v)]));
  rows.push(row([mono("socket remote address"), mono(baseline.socketRemoteAddress)]));
  // Same ray ID, but the suffix is the data center that handled each side. When Cloudflare
  // routes across its network, your browser sees the entry colo and the origin sees the exit colo.
  rows.push(row([mono("cf-ray (response to your browser)"), mono(r.headers.get("cf-ray"))]));
  renderTable(document.getElementById("baseline"), ["Header", "Value received"], rows);
  document.getElementById("baseline-raw").textContent = JSON.stringify(baseline.allHeaders, null, 2);
}

function yourIp() {
  return baseline?.ipHeaders["cf-connecting-ip"] ?? baseline?.ipHeaders["true-client-ip"] ?? null;
}

const RESULT_COLUMNS = ["Header", "Sent (fake)", "Received by service", "Result"];

document.getElementById("spoof-btn").addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  try {
    const results = await Promise.all(SPOOF_HEADERS.map(spoofOne));
    renderTable(document.getElementById("spoof"), RESULT_COLUMNS, resultRows(results));
    document.getElementById("spoof-note").textContent =
      "Your IP from the baseline request: " + (yourIp() ?? "unknown");
    document.getElementById("spoof-raw").textContent = JSON.stringify(results, null, 2);
  } finally {
    btn.disabled = false;
  }
});

document.getElementById("self-btn").addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  try {
    const result = await getJson("/api/self-test");
    document.getElementById("self-raw").textContent = JSON.stringify(result, null, 2);
    if (result.error) {
      renderTable(document.getElementById("self"), ["Error"], [row([el("td", result.error, "bad")])]);
      return;
    }
    renderTable(document.getElementById("self"), RESULT_COLUMNS, resultRows(result.results));
  } finally {
    btn.disabled = false;
  }
});

document.getElementById("curl").textContent = [
  "# Blocked by Cloudflare (403, error code 1000)",
  "curl -s " + location.origin + "/api/headers -H 'CF-Connecting-IP: 203.0.113.7'",
  "",
  "# Overwritten with your real IP",
  "curl -s " + location.origin + "/api/headers -H 'True-Client-IP: 198.51.100.9'",
  "",
  "# Fake value kept, real IP appended",
  "curl -s " + location.origin + "/api/headers -H 'X-Forwarded-For: 192.0.2.44'",
].join("\\n");

loadBaseline().catch((err) => {
  document.getElementById("baseline").replaceChildren(row([el("td", "Failed: " + err.message, "bad")]));
});
</script>
</body>
</html>
`;
