// server/scripts/check.js
//
// Black-box behavior check for the URL shortener API.
//
// It talks to a RUNNING server over HTTP, the way a browser would, and compares
// each answer with what we expect. It knows nothing about how the server is built,
// so the same script can judge the MongoDB version and, later, the MySQL version.
//
// How to run: start the server first (`npm run dev`), then in a second terminal:
//   node scripts/check.js
//
// It takes about a minute: your own rate limiter (10 POSTs per minute) makes the
// script wait once. That is the limiter doing its job, not a bug.

const BASE = process.env.BASE_URL || "http://localhost:3000";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// 1. Helpers
// ---------------------------------------------------------------------------

let passed = 0;
let failed = 0;
let shortenRetryAfter = null; // filled in if POST /api/shorten ever answers 429

// Sends one request and returns { status, headers, json }.
//   body       - an object (sent as JSON) or a raw string (sent as-is, to test broken JSON)
//   retryOn429 - if true, wait as long as the server asks, then try again
async function call(method, path, body, { retryOn429 = true } = {}) {
  const options = { method, redirect: "manual", headers: {} };

  if (body !== undefined) {
    // express.json() only parses bodies that say they are JSON
    options.headers["Content-Type"] = "application/json";
    options.body = typeof body === "string" ? body : JSON.stringify(body);
  }

  const res = await fetch(BASE + path, options);

  if (res.status === 429 && retryOn429) {
    const retryAfter = res.headers.get("retry-after"); // seconds, as text
    const seconds = Number(retryAfter) || 1;
    if (method === "POST") shortenRetryAfter = retryAfter;
    console.log(
      `  (rate limited - waiting ${seconds}s, as the server asked...)`,
    );
    await sleep(seconds * 1000 + 300);
    return call(method, path, body, { retryOn429 });
  }

  // A redirect has no JSON body, so res.json() throws - treat that as "no JSON"
  const json = await res.json().catch(() => null);
  return { status: res.status, headers: res.headers, json };
}

// Prints PASS or FAIL for one expectation and keeps the score.
function check(name, condition, got = "") {
  if (condition) {
    passed++;
    console.log(`PASS  ${name}`);
  } else {
    failed++;
    console.log(`FAIL  ${name}`);
    if (got) console.log(`        got: ${got}`);
  }
}

// Short description of a response, used in FAIL messages.
const show = (r) => `${r.status} ${JSON.stringify(r.json)}`;

// ---------------------------------------------------------------------------
// 2. The checks (the [numbers] match the table in the lesson)
// ---------------------------------------------------------------------------

async function main() {
  console.log(`Checking ${BASE}\n`);

  // Aliases are stored forever, so a hard-coded alias would be "already taken" on
  // the second run. A random lowercase suffix makes every run use new ones.
  const run = Math.random().toString(36).slice(2, 8);
  const URL1 = "https://example.com/some/page?x=1";

  // Setup for row 20: a link that expires in 1 minute. We create it FIRST and
  // check it LAST, so the time passes while the other checks run.
  const expLink = await call("POST", "/api/shorten", {
    url: URL1,
    expiresInMinutes: 1,
  });
  const expCode = expLink.json?.code;
  const expCreatedAt = Date.now();
  check(
    "setup: 1-minute link created",
    expLink.status === 201 && typeof expCode === "string",
    show(expLink),
  );

  // --- POST /api/shorten: generated codes ------------------------------------
  let r = await call("POST", "/api/shorten", { url: URL1 });
  const code1 = r.json?.code;
  check(
    "[1] valid url -> 201, string code, no expiresAt",
    r.status === 201 &&
      typeof code1 === "string" &&
      r.json.expiresAt === undefined,
    show(r),
  );

  r = await call("POST", "/api/shorten", { url: URL1 });
  check(
    "[2] same url again -> 201, a different code",
    r.status === 201 &&
      typeof r.json?.code === "string" &&
      r.json.code !== code1,
    show(r),
  );

  r = await call("POST", "/api/shorten", { url: URL1, expiresInMinutes: 5 });
  check(
    "[3] expiresInMinutes 5 -> 201 with expiresAt",
    r.status === 201 && typeof r.json?.expiresAt === "string",
    show(r),
  );

  // --- POST /api/shorten: custom aliases -------------------------------------
  const alias = `ok-${run}`;
  r = await call("POST", "/api/shorten", { url: URL1, alias });
  check(
    "[4] valid alias -> 201, code equals the alias",
    r.status === 201 && r.json?.code === alias,
    show(r),
  );

  r = await call("POST", "/api/shorten", { url: URL1, alias });
  check("[5] same alias again -> 409", r.status === 409, show(r));

  const lower = await call("POST", "/api/shorten", {
    url: URL1,
    alias: `case-${run}`,
  });
  const upper = await call("POST", "/api/shorten", {
    url: URL1,
    alias: `CASE-${run}`,
  });
  check(
    "[6] aliases that differ only in letter case are both accepted",
    lower.status === 201 && upper.status === 201,
    `${lower.status} and ${upper.status}`,
  );

  r = await call("POST", "/api/shorten", { url: URL1, alias: "admin" });
  check("[7] reserved alias -> 400", r.status === 400, show(r));

  r = await call("POST", "/api/shorten", { url: URL1, alias: "abc" });
  check("[8] alias too short -> 400", r.status === 400, show(r));

  // --- POST /api/shorten: bad input ------------------------------------------
  r = await call("POST", "/api/shorten", {});
  check("[9] missing url -> 400", r.status === 400, show(r));

  r = await call("POST", "/api/shorten", {
    url: "https://example.com/" + "a".repeat(2049),
  });
  check(
    "[10] url longer than 2048 characters -> 400",
    r.status === 400,
    show(r),
  );

  r = await call("POST", "/api/shorten", { url: "hello world" });
  check("[11] not a url -> 400", r.status === 400, show(r));

  r = await call("POST", "/api/shorten", { url: "ftp://example.com/file" });
  check("[12] not http/https -> 400", r.status === 400, show(r));

  r = await call("POST", "/api/shorten", { url: URL1, expiresInMinutes: 0 });
  check("[13] expiresInMinutes 0 -> 400", r.status === 400, show(r));

  r = await call("POST", "/api/shorten", '{"url": '); // broken JSON, on purpose
  check(
    "[14] broken JSON -> 400 'Invalid JSON body'",
    r.status === 400 && r.json?.error === "Invalid JSON body",
    show(r),
  );

  // --- GET /api/stats/:code and GET /:code -----------------------------------
  r = await call("GET", `/api/stats/${code1}`);
  check(
    "[15] stats for an existing code -> 200, url matches, clicks 0, expiresAt null",
    r.status === 200 &&
      r.json?.url === URL1 &&
      r.json?.clicks === 0 &&
      r.json?.expiresAt === null,
    show(r),
  );

  r = await call("GET", `/api/stats/missing-${run}`);
  check("[16] stats for an unknown code -> 404", r.status === 404, show(r));

  r = await call("GET", `/${code1}`);
  check(
    "[17] redirect -> 302 with Location = the original url",
    r.status === 302 && r.headers.get("location") === URL1,
    `${r.status}, Location: ${r.headers.get("location")}`,
  );

  r = await call("GET", `/api/stats/${code1}`);
  check(
    "[18] the redirect was counted (clicks is 1)",
    r.status === 200 && r.json?.clicks === 1,
    show(r),
  );

  r = await call("GET", `/missing-${run}`);
  check("[19] redirect for an unknown code -> 404", r.status === 404, show(r));

  // --- Row 20: the expired link ----------------------------------------------
  // Make sure at least 62 seconds have passed since the 1-minute link was created.
  const waitMs = 62000 - (Date.now() - expCreatedAt);
  if (waitMs > 0) {
    console.log(
      `  (waiting ${Math.ceil(waitMs / 1000)}s for the 1-minute link to expire...)`,
    );
    await sleep(waitMs);
  }

  r = await call("GET", `/${expCode}`);
  check("[20a] expired link -> 410", r.status === 410, show(r));

  r = await call("GET", `/api/stats/${expCode}`);
  check(
    "[20b] the expired visit was not counted (stats 200, clicks 0)",
    r.status === 200 && r.json?.clicks === 0,
    show(r),
  );

  // --- Health and rate limits ------------------------------------------------
  r = await call("GET", "/health");
  check(
    "[21] health -> 200 ok",
    r.status === 200 && r.json?.status === "ok",
    show(r),
  );

  // Row 22: hammer a cheap read endpoint until the read limiter (100 per minute)
  // answers 429. retryOn429 is false here because the 429 IS what we are looking for.
  let limited = null;
  for (let i = 1; i <= 150; i++) {
    const x = await call("GET", `/api/stats/missing-${run}`, undefined, {
      retryOn429: false,
    });
    if (x.status === 429) {
      limited = x;
      break;
    }
  }
  check(
    "[22] read limiter -> 429 with a Retry-After header",
    limited !== null && limited.headers.get("retry-after") !== null,
    "no 429 after 150 requests",
  );

  check(
    "[22b] shorten limiter answered 429 with Retry-After during this run",
    shortenRetryAfter !== null,
    "no 429 was seen on POST /api/shorten",
  );

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exitCode = 1; // a non-zero exit code means "something failed"
}

main().catch((err) => {
  console.error("\nThe check could not finish.");
  if (err.cause && err.cause.code === "ECONNREFUSED") {
    console.error(
      `Nothing is listening at ${BASE}. Is the server running? (npm run dev)`,
    );
  } else {
    console.error(err);
  }
  process.exitCode = 1;
});
