const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const { createServer } = require("node:http");
const { once } = require("node:events");
const { test } = require("node:test");

process.env.GMAIL_INBOX_ADDRESS = "aliaspost@gmail.com";
process.env.GMAIL_CLIENT_ID = "fake-client";
process.env.GMAIL_CLIENT_SECRET = "fake-client-secret";
process.env.GMAIL_REFRESH_TOKEN = "fake-refresh-token";
process.env.INBOX_SESSION_SECRET = "test-only-cookie-signing-secret-value";
process.env.VERCEL = "1";

const handler = require("../api/inbox.js");

function message(id, recipients, data, mimeType, time = Date.now()) {
  return {
    id,
    internalDate: String(time),
    payload: {
      headers: [
        ...recipients.map((value) => ({ name: "Delivered-To", value })),
        { name: "From", value: "Test sender <test@example.com>" },
        { name: "Subject", value: "Your verification code" },
      ],
      mimeType,
      body: { data: Buffer.from(data).toString("base64url") },
    },
  };
}

test("issues browser-private inboxes and returns only mail delivered to each current alias", async (t) => {
  const realFetch = global.fetch;
  const fixture = new Map();
  const searches = [];
  let tokenCalls = 0;
  t.mock.method(global, "fetch", async (url, options) => {
    const request = new URL(url);

    if (request.hostname === "oauth2.googleapis.com") {
      tokenCalls++;
      assert.equal(options.body.get("grant_type"), "refresh_token");
      return Response.json({ access_token: "fake-access-token", expires_in: 3600 });
    }
    assert.equal(request.hostname, "gmail.googleapis.com");
    assert.equal(options.headers.Authorization, "Bearer fake-access-token");
    if (request.pathname.endsWith("/profile")) {
      return Response.json({ emailAddress: "aliaspost@gmail.com" });
    }
    if (request.pathname.endsWith("/messages")) {
      searches.push(request.searchParams.get("q"));
      return Response.json({ messages: [...fixture.keys()].map((id) => ({ id })) });
    }
    const id = request.pathname.split("/").at(-1);
    return fixture.has(id) ? Response.json(fixture.get(id)) : new Response(null, { status: 404 });
  });

  const server = createServer(handler).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  const create = (cookie, site = "same-origin") => realFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Sec-Fetch-Site": site, ...(cookie ? { Cookie: cookie } : {}) },
    body: "{}",
  });
  const read = async (cookie, query = "") => {
    const response = await realFetch(url + query, { headers: cookie ? { Cookie: cookie } : {} });
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    return response.json();
  };

  assert.deepEqual(await read(), { inbox: null });
  assert.equal((await create(null, "cross-site")).status, 403);

  const issued = await Promise.all([create(), create()]);
  assert.deepEqual(issued.map(({ status }) => status), [201, 201]);
  assert.equal(tokenCalls, 1);
  const cookies = issued.map((response) => response.headers.get("Set-Cookie"));
  for (const value of cookies) {
    assert.match(value, /^__Host-alias-inbox=/);
    assert.match(value, /HttpOnly; SameSite=Strict; Max-Age=86400; Secure/);
  }
  const [firstCookie, secondCookie] = cookies.map((value) => value.split(";")[0]);
  const [{ inbox: first }, { inbox: second }] = await Promise.all(issued.map((response) => response.json()));
  assert.match(first.address, /^aliaspost\+ap[0-9a-f]{30}@gmail\.com$/);
  assert.notEqual(first.address, second.address);
  assert.equal((await (await create(firstCookie)).json()).inbox.address, first.address);

  fixture.set("first", message("first", [first.address], "<p>Your code is <b>478239</b>.</p><img src='https://example.com/pixel'>", "text/html"));
  fixture.set("second", message("second", [second.address], "Your code is 912345.", "text/plain"));
  fixture.set("wrong", message("wrong", ["aliaspost@gmail.com", first.address], "This must stay private.", "text/plain"));
  fixture.set("old", message("old", [first.address], "An older code.", "text/plain", first.expiresAt - 86_400_001));
  fixture.set("missing-delivery", message("missing-delivery", [], "Bad envelope.", "text/plain"));

  const firstInbox = await read(firstCookie, `?address=${encodeURIComponent(second.address)}`);
  assert.equal(firstInbox.inbox.address, first.address);
  assert.deepEqual(firstInbox.inbox.messages.map(({ id }) => id), ["first"]);
  assert.match(firstInbox.inbox.messages[0].body, /478239/);
  assert.doesNotMatch(firstInbox.inbox.messages[0].body, /<b>|pixel/);
  assert.deepEqual((await read(secondCookie)).inbox.messages.map(({ id }) => id), ["second"]);
  assert.ok(searches[0].includes(`deliveredto:"${first.address}"`));

  const tampered = firstCookie.replace(/.$/, (char) => char === "a" ? "b" : "a");
  assert.deepEqual(await read(tampered), { inbox: null });

  const expiredPayload = `${"1".repeat(30)}.${Date.now() - 86_400_001}`;
  const signature = createHmac("sha256", process.env.INBOX_SESSION_SECRET)
    .update(`alias-post:v1:aliaspost@gmail.com:${expiredPayload}`).digest("base64url");
  assert.deepEqual(await read(`__Host-alias-inbox=${expiredPayload}.${signature}`), { inbox: null });
});
