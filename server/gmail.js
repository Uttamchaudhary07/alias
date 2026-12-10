const { compile } = require("html-to-text");

const gmailUrl = "https://gmail.googleapis.com/gmail/v1/users/me";
const readableHtml = compile({
  wordwrap: false,
  limits: { maxInputLength: 150_000 },
  selectors: [
    { selector: "a", options: { ignoreHref: true } },
    { selector: "img", format: "skip" },
  ],
});

let cachedAuth;
let refreshInFlight;

async function googleJson(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(8_000) });
  if (!response.ok) {
    const error = new Error("Google request failed");
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function gmailGet(path, token, params) {
  const query = params ? `?${new URLSearchParams(params)}` : "";
  return googleJson(gmailUrl + path + query, { headers: { Authorization: `Bearer ${token}` } });
}

function normalizedMailbox(address) {
  return address.toLowerCase().replaceAll(".", "");
}

async function accessToken(config) {
  if (cachedAuth?.config === config && cachedAuth.expiry > Date.now()) return cachedAuth.token;
  if (refreshInFlight?.config === config) return refreshInFlight.promise;

  const promise = (async () => {
    const auth = await googleJson("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        refresh_token: config.refreshToken,
        grant_type: "refresh_token",
      }),
    });
    const profile = await gmailGet("/profile", auth.access_token);
    if (normalizedMailbox(profile.emailAddress) !== normalizedMailbox(config.email)) {
      throw new Error("Gmail account does not match the dedicated inbox");
    }

    cachedAuth = {
      config,
      token: auth.access_token,
      expiry: Date.now() + (auth.expires_in - 60) * 1000,
    };
    return cachedAuth.token;
  })();
  refreshInFlight = { config, promise };

  try {
    return await promise;
  } finally {
    if (refreshInFlight?.promise === promise) refreshInFlight = undefined;
  }
}

function inlineBody(part, mimeType) {
  if (!part?.filename && part?.mimeType === mimeType && part.body?.data) {
    return Buffer.from(part.body.data, "base64url").toString("utf8");
  }
  if (part?.mimeType?.startsWith("multipart/")) {
    for (const child of part.parts || []) {
      const content = inlineBody(child, mimeType);
      if (content) return content;
    }
  }
  return "";
}

function messageForSession(message, address, createdAt) {
  const headers = message.payload?.headers || [];
  const header = (name) => headers.find((entry) => entry.name.toLowerCase() === name)?.value || "";
  const deliveredTo = header("delivered-to").trim().toLowerCase();
  const receivedAt = Number(message.internalDate);
  if (deliveredTo !== address || !Number.isFinite(receivedAt) || receivedAt < createdAt) return null;

  const plainText = inlineBody(message.payload, "text/plain");
  const html = plainText ? "" : inlineBody(message.payload, "text/html");
  const body = plainText || (html ? readableHtml(html) : "") || message.snippet || "";

  return {
    id: message.id,
    from: header("from").slice(0, 300),
    subject: header("subject").slice(0, 300),
    body: body.slice(0, 18_000),
    receivedAt,
  };
}

async function listMessages(config, address, createdAt) {
  const token = await accessToken(config);
  const response = await gmailGet("/messages", token, {
    q: `deliveredto:"${address}" after:${Math.floor(createdAt / 1000)}`,
    maxResults: "10",
  });
  const messages = await Promise.all((response.messages || []).map(async ({ id }) => {
    try {
      const message = await gmailGet(`/messages/${encodeURIComponent(id)}`, token, { format: "full" });
      return messageForSession(message, address, createdAt);
    } catch (error) {
      if (error.status === 404) return null;
      throw error;
    }
  }));
  return messages.filter(Boolean).sort((left, right) => right.receivedAt - left.receivedAt);
}

module.exports = { accessToken, listMessages };
