const { createHmac, randomBytes, timingSafeEqual } = require("node:crypto");
const { accessToken, listMessages } = require("../server/gmail.js");

const lifetimeMs = 24 * 60 * 60 * 1000;
const config = {
  email: process.env.GMAIL_INBOX_ADDRESS?.trim().toLowerCase(),
  clientId: process.env.GMAIL_CLIENT_ID,
  clientSecret: process.env.GMAIL_CLIENT_SECRET,
  refreshToken: process.env.GMAIL_REFRESH_TOKEN,
  sessionSecret: process.env.INBOX_SESSION_SECRET,
};

function sign(payload) {
  return createHmac("sha256", config.sessionSecret)
    .update(`alias-post:v1:${config.email}:${payload}`)
    .digest("base64url");
}

function readSession(cookie, cookieName) {
  const value = cookie?.match(new RegExp(`(?:^|; *)${cookieName}=([^;]+)`))?.[1];
  const match = value?.match(/^([a-f0-9]{30}\.\d{13})\.([A-Za-z0-9_-]{43})$/);
  if (!match) return null;

  const [, payload, signature] = match;
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(sign(payload)))) return null;

  const [tag, timestamp] = payload.split(".");
  const createdAt = Number(timestamp);
  const expiresAt = createdAt + lifetimeMs;
  return expiresAt > Date.now() ? { tag, createdAt, expiresAt } : null;
}

function makeAddress(tag) {
  return config.email.replace("@", `+ap${tag}@`);
}

function json(response, status, body) {
  response.statusCode = status;
  response.end(JSON.stringify(body));
}

module.exports = async function inbox(request, response) {
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "private, no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");

  if (request.method !== "GET" && request.method !== "POST") {
    response.setHeader("Allow", "GET, POST");
    return json(response, 405, { error: "Method not allowed." });
  }
  if (request.headers["sec-fetch-site"] === "cross-site"
    || (request.method === "POST" && request.headers["content-type"] !== "application/json")) {
    return json(response, 403, { error: "Open Alias Post to create an inbox." });
  }
  if (!/^[a-z0-9]+(?:\.[a-z0-9]+)*@gmail\.com$/.test(config.email)
    || config.email.split("@")[0].length > 31
    || !config.clientId || !config.clientSecret || !config.refreshToken || (config.sessionSecret?.length || 0) < 32) {
    return json(response, 503, { error: "Gmail inbox setup is pending." });
  }

  const secure = process.env.VERCEL === "1" || process.env.NODE_ENV === "production"
    || request.headers["x-forwarded-proto"] === "https";
  const cookieName = secure ? "__Host-alias-inbox" : "alias-inbox";
  const session = readSession(request.headers.cookie, cookieName);

  try {
    if (request.method === "GET") {
      if (!session) return json(response, 200, { inbox: null });
      const address = makeAddress(session.tag);
      const messages = await listMessages(config, address, session.createdAt);
      return json(response, 200, { inbox: { address, expiresAt: session.expiresAt, messages } });
    }

    if (session) {
      return json(response, 200, { inbox: { address: makeAddress(session.tag), expiresAt: session.expiresAt } });
    }

    await accessToken(config);
    const tag = randomBytes(15).toString("hex");
    const createdAt = Date.now();
    const payload = `${tag}.${createdAt}`;
    const cookie = `${cookieName}=${payload}.${sign(payload)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${lifetimeMs / 1000}`;
    response.setHeader("Set-Cookie", secure ? cookie + "; Secure" : cookie);
    return json(response, 201, { inbox: { address: makeAddress(tag), expiresAt: createdAt + lifetimeMs } });
  } catch (error) {
    console.error("Inbox request failed", { name: error.name, status: error.status || null });
    return json(response, 502, { error: "The Gmail inbox is temporarily unavailable. Try again shortly." });
  }
};
