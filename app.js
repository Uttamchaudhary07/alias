const storageKey = "alias-post";
const demoDomain = "example.com";
const suffixAlphabet = "abcdefghijkmnpqrstuvwxyz23456789";
const reservedSuffix = /\.(?:example|invalid|localhost|test)$/;
const reservedDomains = /(?:^|\.)example\.(?:com|net|org)$/;
const domainPattern = /^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z](?:[a-z\d-]{0,61}[a-z\d])?$/;

const generator = document.querySelector("#generator");
const labelInput = document.querySelector("#label");
const status = document.querySelector("#status");
const domainForm = document.querySelector("#domain-form");
const domainInput = document.querySelector("#domain");
const domainStatus = document.querySelector("#domain-status");
const domainNote = document.querySelector("#domain-note");
const mode = document.querySelector("#mode");
const empty = document.querySelector("#empty");
const list = document.querySelector("#aliases");

let state = { domain: "", aliases: [] };

try {
  const saved = localStorage.getItem(storageKey);
  if (saved) state = JSON.parse(saved);
} catch {
  status.textContent = "Saved aliases are unavailable in this browser.";
}

function save(next, feedback) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
    state = next;
    return true;
  } catch {
    feedback.textContent = "This browser couldn’t save your changes. Check your storage settings and try again.";
    return false;
  }
}

function renderDomain() {
  domainInput.value = state.domain;
  mode.textContent = state.domain ? "Custom domain" : "Demo mode";
  domainNote.textContent = state.domain
    ? `Creating aliases at ${state.domain}. Delivery depends on your forwarding setup.`
    : "Demo aliases use example.com and can’t receive email.";
}

function renderAlias(alias) {
  const item = document.createElement("li");
  const details = document.createElement("div");
  const label = document.createElement("strong");
  const address = document.createElement("span");
  const copy = document.createElement("button");

  label.textContent = alias.label || "Unlabeled alias";
  address.textContent = alias.address + (alias.demo ? " · Demo" : "");
  copy.textContent = "Copy";
  copy.className = "secondary copy";
  copy.setAttribute("aria-label", `Copy ${alias.address}`);
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(alias.address);
      status.textContent = `Copied ${alias.address}.`;
      copy.textContent = "Copied";
      window.setTimeout(() => { copy.textContent = "Copy"; }, 1600);
    } catch {
      status.textContent = "Clipboard unavailable. Select and copy the address from the list.";
    }
  });

  details.append(label, address);
  item.append(details, copy);
  return item;
}

generator.addEventListener("submit", (event) => {
  event.preventDefault();
  const label = labelInput.value.trim();
  const domain = state.domain || demoDomain;
  const prefix = label.toLowerCase().normalize("NFKD")
    .replace(/\p{Mark}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, Math.min(24, 242 - domain.length))
    .replace(/^-+|-+$/g, "") || "hello";

  const aliases = new Set(state.aliases.map((alias) => alias.address));
  let address;
  do {
    const random = crypto.getRandomValues(new Uint8Array(10));
    const suffix = Array.from(random, (byte) => suffixAlphabet[byte & 31]).join("");
    address = `${prefix}.${suffix}@${domain}`;
  } while (aliases.has(address));

  const alias = { label, address, demo: !state.domain };
  if (!save({ ...state, aliases: [alias, ...state.aliases] }, status)) return;
  list.prepend(renderAlias(alias));
  empty.hidden = true;
  status.textContent = `Created ${address}.`;
  labelInput.value = "";
});

domainForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const domain = domainInput.value.trim().toLowerCase();
  if (domain && (domain.length > 230 || !domainPattern.test(domain)
    || reservedDomains.test(domain) || reservedSuffix.test(domain))) {
    domainStatus.textContent = "Enter a public domain you own, such as mail.yourdomain.com.";
    return;
  }

  if (save({ ...state, domain }, domainStatus)) {
    renderDomain();
    domainStatus.textContent = domain ? "Forwarding domain saved." : "Demo mode restored.";
  }
});

renderDomain();
empty.hidden = state.aliases.length > 0;
list.append(...state.aliases.map(renderAlias));
