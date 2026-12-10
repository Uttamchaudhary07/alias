const generate = document.querySelector("#generate");
const address = document.querySelector("#address");
const copy = document.querySelector("#copy");
const refresh = document.querySelector("#refresh");
const expiry = document.querySelector("#expiry");
const status = document.querySelector("#status");
const empty = document.querySelector("#empty");
const messages = document.querySelector("#messages");

let inbox;
let busy = false;
let pollUntil = 0;
let lastMessages;

function showInbox(next) {
  if (next?.address !== inbox?.address) pollUntil = Date.now() + 5 * 60 * 1000;
  inbox = next;
  generate.hidden = Boolean(inbox);
  address.hidden = !inbox;
  copy.hidden = !inbox;
  refresh.hidden = !inbox;
  address.textContent = inbox?.address || "";
  expiry.textContent = inbox
    ? `Available in this browser until ${new Date(inbox.expiresAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}.`
    : "Your inbox is available in this browser for 24 hours after you generate an address.";
}

function showMessages(items = []) {
  const open = new Set(Array.from(messages.querySelectorAll("details[open]"), (item) => item.dataset.messageId));
  const rows = items.map((item) => {
    const row = document.createElement("li");
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    const metadata = document.createElement("span");
    const body = document.createElement("pre");
    details.dataset.messageId = item.id;
    details.open = open.has(item.id);
    summary.textContent = item.subject || "(No subject)";
    metadata.textContent = [item.from, new Date(item.receivedAt).toLocaleString()].filter(Boolean).join(" · ");
    body.dir = "auto";
    body.textContent = item.body;
    details.append(summary, metadata, body);
    row.append(details);
    return row;
  });
  messages.replaceChildren(...rows);
  empty.hidden = items.length > 0;
  empty.textContent = inbox ? "No messages yet. Verification emails will appear here." : "Generate an address to start receiving mail.";
}

async function request(method = "GET", manual = false) {
  if (busy) return;
  busy = true;
  refresh.disabled = true;
  generate.disabled = true;

  try {
    const response = await fetch("/api/inbox", method === "POST" ? {
      method,
      headers: { "Content-Type": "application/json" },
      body: "{}",
    } : { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);

    const previousAddress = inbox?.address;
    const next = result.inbox;
    showInbox(next);
    if (Array.isArray(next?.messages)) {
      // Leave open messages and selected codes in place when polling finds no changes.
      const nextMessages = JSON.stringify(next.messages);
      if (lastMessages !== nextMessages) {
        showMessages(next.messages);
        lastMessages = nextMessages;
      }
    } else if (previousAddress !== next?.address) {
      showMessages();
      lastMessages = undefined;
    }
    if (method === "POST") status.textContent = "Address created. Copy it to receive a verification email.";
    else if (manual) status.textContent = next ? "Inbox refreshed." : "This inbox has expired. Generate a new address.";
    else if (status.dataset.connectionError) status.textContent = "";
    delete status.dataset.connectionError;
  } catch (error) {
    status.textContent = error instanceof SyntaxError ? "The inbox service is unavailable." : error.message;
    status.dataset.connectionError = "true";
  } finally {
    busy = false;
    refresh.disabled = false;
    generate.disabled = false;
  }
}

generate.addEventListener("click", () => {
  if (navigator.locks) navigator.locks.request("alias-post-inbox", () => request("POST"));
  else request("POST");
});
refresh.addEventListener("click", () => {
  pollUntil = Date.now() + 5 * 60 * 1000;
  request("GET", true);
});

copy.addEventListener("click", async () => {
  if (!inbox) return;
  try {
    await navigator.clipboard.writeText(inbox.address);
    status.textContent = "Gmail address copied.";
  } catch {
    status.textContent = "Select and copy the address above.";
  }
});

setInterval(() => {
  if (inbox && !document.hidden && (Date.now() < pollUntil || Date.now() >= inbox.expiresAt)) request();
}, 12_000);

request();
