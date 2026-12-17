// Page served by the Render Static Site. The site rewrites /api/* to the header-test web
// service, so the page can compare a request that goes through the rewrite with one sent
// straight to the service. All header values are rendered via textContent.
import { BASE_CSS, CLIENT_HELPERS } from "./shared.js";

export const STATIC_PAGE_HTML = /* html */ `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Static site rewrite: client IP test</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500&family=Roboto+Mono:wght@400;500&display=swap">
<style>
${BASE_CSS}
  .answer { font: 400 20px/28px var(--font-brand); }
</style>
</head>
<body>
<main>
<header>
  <span class="overline">Render static site external rewrite</span>
  <h1>Is the client IP preserved through a rewrite?</h1>
  <p class="lead">This static site rewrites <code>/api/*</code> to the header-test web service. The page sends the same request twice, once through the rewrite and once straight to the service, and compares what the service received.</p>
  <p class="muted">Rewrite target: <code id="service-url">(loading)</code></p>
</header>

<section>
  <div class="section-head">
    <span class="overline">01</span>
    <h2>Direct vs via rewrite</h2>
    <p>Your real IP comes from the direct request's <code>CF-Connecting-IP</code>. The last column shows whether that IP shows up in each header of the rewritten request.</p>
  </div>
  <p id="answer" class="answer"></p>
  <table id="compare"><tbody><tr><td class="muted">Loading…</td></tr></tbody></table>
  <details><summary>All headers received: direct</summary><pre id="direct-raw"></pre></details>
  <details><summary>All headers received: via rewrite</summary><pre id="via-raw"></pre></details>
</section>

<section>
  <div class="section-head">
    <span class="overline">02</span>
    <h2>Spoofed headers through the rewrite</h2>
    <p>Your browser sends one request per header, each with a random fake IP, along both paths. This shows whether the static site edge strips, overwrites or forwards client-supplied IP headers. A direct request the edge blocks shows up as a network error, because the edge's error response has no CORS headers.</p>
  </div>
  <div class="actions"><button id="spoof-btn" class="primary">Send spoofed requests</button></div>
  <h2 id="via-title" hidden>Via static site rewrite</h2>
  <table id="spoof-via"></table>
  <h2 id="direct-title" hidden>Direct to web service</h2>
  <table id="spoof-direct"></table>
  <details><summary>Raw results</summary><pre id="spoof-raw"></pre></details>
</section>

<section>
  <div class="section-head">
    <span class="overline">03</span>
    <h2>Try it with curl</h2>
  </div>
  <pre id="curl"></pre>
</section>
</main>

<script>
${CLIENT_HELPERS}
// Headers that can carry a client IP, so they get a "preserved?" verdict.
const CLIENT_IP_HEADERS = ["cf-connecting-ip", "true-client-ip", "x-forwarded-for", "x-real-ip", "forwarded"];
let serviceUrl = null;

async function fetchSnapshot(base, init) {
  const r = await fetch(base + "/api/headers?t=" + Date.now(), { cache: "no-store", ...init });
  const text = await r.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* not JSON: rewrite missing or edge error page */ }
  return { response: r, text, body };
}

function preservedCell(header, value, realIp) {
  if (!CLIENT_IP_HEADERS.includes(header)) return el("td", "", "muted");
  if (!value) return el("td", "No (header not present)", "bad");
  if (value.trim() === realIp) return el("td", "Yes (exact match)", "ok");
  if (value.includes(realIp)) return el("td", "Yes (in list)", "ok");
  return el("td", "No", "bad");
}

async function loadComparison() {
  const via = await fetchSnapshot("");
  if (!via.body) {
    throw new Error("The rewrite of /api/headers returned HTTP " + via.response.status +
      " and no JSON. Check that the destination in render.yaml points at the web service.");
  }
  serviceUrl = via.body.serviceUrl;
  document.getElementById("service-url").textContent = serviceUrl ?? "(unknown: RENDER_EXTERNAL_URL not set on the service)";
  if (!serviceUrl) throw new Error("The web service did not report its public URL.");

  const direct = await fetchSnapshot(serviceUrl);
  const realIp = direct.body.ipHeaders["cf-connecting-ip"];
  const viaIp = via.body.ipHeaders["cf-connecting-ip"];

  const answer = document.getElementById("answer");
  if (viaIp === realIp) {
    answer.textContent = "Preserved: CF-Connecting-IP through the rewrite is your IP (" + realIp + ").";
    answer.className = "answer ok";
  } else {
    answer.textContent = "Not preserved: CF-Connecting-IP through the rewrite is " + (viaIp ?? "(not present)") +
      ", but your IP is " + realIp + ". Check the other headers below.";
    answer.className = "answer bad";
  }

  const rows = Object.keys(direct.body.ipHeaders).map((h) => row([
    mono(h), mono(direct.body.ipHeaders[h]), mono(via.body.ipHeaders[h]),
    preservedCell(h, via.body.ipHeaders[h], realIp),
  ]));
  rows.push(row([mono("socket remote address"), mono(direct.body.socketRemoteAddress), mono(via.body.socketRemoteAddress), el("td", "")]));
  rows.push(row([mono("host"), mono(direct.body.allHeaders.host), mono(via.body.allHeaders.host), el("td", "")]));
  rows.push(row([mono("cf-ray (response to your browser)"), mono(direct.response.headers.get("cf-ray")), mono(via.response.headers.get("cf-ray")), el("td", "")]));
  renderTable(document.getElementById("compare"), ["Header", "Direct", "Via rewrite", "Your IP preserved via rewrite?"], rows);
  document.getElementById("direct-raw").textContent = JSON.stringify(direct.body.allHeaders, null, 2);
  document.getElementById("via-raw").textContent = JSON.stringify(via.body.allHeaders, null, 2);
  renderCurl();
}

async function spoofOne(base, header) {
  const sent = fakeIp();
  try {
    const { response, text, body } = await fetchSnapshot(base, { headers: { [header]: sent } });
    if (!response.ok || !body) {
      const title = text.match(/<title>([^<]*)<\\/title>/i)?.[1];
      return { header, sent, blocked: true, status: response.status, body: (title ?? text).slice(0, 200) };
    }
    return { header, sent, blocked: false, status: response.status, received: body.ipHeaders };
  } catch (err) {
    return { header, sent, blocked: true, status: null,
      body: "Network error. The edge probably rejected the request; its error response has no CORS headers." };
  }
}

document.getElementById("spoof-btn").addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  try {
    const [via, direct] = await Promise.all([
      Promise.all(SPOOF_HEADERS.map((h) => spoofOne("", h))),
      serviceUrl ? Promise.all(SPOOF_HEADERS.map((h) => spoofOne(serviceUrl, h))) : [],
    ]);
    const columns = ["Header", "Sent (fake)", "Received by service", "Result"];
    document.getElementById("via-title").hidden = false;
    renderTable(document.getElementById("spoof-via"), columns, resultRows(via));
    if (direct.length) {
      document.getElementById("direct-title").hidden = false;
      renderTable(document.getElementById("spoof-direct"), columns, resultRows(direct));
    }
    document.getElementById("spoof-raw").textContent = JSON.stringify({ via, direct }, null, 2);
  } finally {
    btn.disabled = false;
  }
});

function renderCurl() {
  const via = location.origin + "/api/headers";
  const direct = (serviceUrl ?? "https://<web-service>.onrender.com") + "/api/headers";
  const jq = " | jq '.ipHeaders'";
  document.getElementById("curl").textContent = [
    "# Through the static site rewrite",
    "curl -s " + via + jq,
    "",
    "# Straight to the web service",
    "curl -s " + direct + jq,
    "",
    "# Spoofed headers through the rewrite",
    "curl -s " + via + " -H 'CF-Connecting-IP: 203.0.113.7'",
    "curl -s " + via + " -H 'True-Client-IP: 198.51.100.9'" + jq,
    "curl -s " + via + " -H 'X-Forwarded-For: 192.0.2.44'" + jq,
  ].join("\\n");
}

renderCurl();
loadComparison().catch((err) => {
  document.getElementById("compare").replaceChildren(row([el("td", "Failed: " + err.message, "bad")]));
});
</script>
</body>
</html>
`;
