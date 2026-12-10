const storageKey = "alias-post-provider-aliases";
const suffixAlphabet = "abcdefghijkmnpqrstuvwxyz23456789";
const supportedDomains = new Set(["gmail.com", "hotmail.com", "yahoo.com", "outlook.com", "live.com", "msn.com"]);
const mailboxPatterns = {
  gmail: /^[a-z0-9]+(?:\.[a-z0-9]+)*$/,
  microsoft: /^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/,
  yahoo: /^[a-z0-9][a-z0-9._-]*$/,
};

const generator = document.querySelector("#generator");
const provider = document.querySelector("#provider");
const accountInput = document.querySelector("#account");
const accountLabel = document.querySelector("#account-label");
const providerNote = document.querySelector("#provider-note");
const yahooGuide = document.querySelector("#yahoo-guide");
const labelInput = document.querySelector("#label");
const status = document.querySelector("#status");
const empty = document.querySelector("#empty");
const list = document.querySelector("#aliases");

let aliases = [];

try {
  const saved = localStorage.getItem(storageKey);
  if (saved) aliases = JSON.parse(saved);
} catch {
  status.textContent = "Saved aliases are unavailable in this browser.";
}

function updateProvider() {
  const yahoo = provider.value === "yahoo.com";
  accountLabel.textContent = yahoo ? "Yahoo disposable nickname" : "Mailbox username";
  accountInput.placeholder = yahoo ? "e.g. your disposable nickname" : "e.g. yourname";
  providerNote.textContent = yahoo
    ? "Use the disposable nickname from Yahoo Mail settings. Add the generated keyword there to activate the address."
    : "Use the part of your existing email before the @. Plus aliases show that username, and some sites reject + addresses.";
  yahooGuide.hidden = !yahoo;
}

function renderAlias(alias) {
  const item = document.createElement("li");
  const details = document.createElement("div");
  const label = document.createElement("strong");
  const address = document.createElement("span");
  const copy = document.createElement("button");

  label.textContent = alias.label || "Unlabeled alias";
  address.textContent = alias.address;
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
  if (alias.yahooKeyword) {
    const setup = document.createElement("span");
    setup.textContent = `Add the keyword ${alias.yahooKeyword} in Yahoo Mail to activate this address.`;
    details.append(setup);
  }
  item.append(details, copy);
  return item;
}

provider.addEventListener("change", () => {
  accountInput.value = "";
  status.textContent = "";
  updateProvider();
});

generator.addEventListener("submit", (event) => {
  event.preventDefault();
  const domain = provider.value;
  if (!supportedDomains.has(domain)) {
    status.textContent = "Choose a supported email provider.";
    return;
  }

  const yahoo = domain === "yahoo.com";
  const pattern = yahoo ? mailboxPatterns.yahoo : domain === "gmail.com" ? mailboxPatterns.gmail : mailboxPatterns.microsoft;
  const account = accountInput.value.trim().toLowerCase();
  const maxPrefixLength = Math.min(18, 64 - account.length - 9);
  if (!pattern.test(account) || maxPrefixLength < 1) {
    status.textContent = yahoo
      ? "Enter your Yahoo disposable nickname from Yahoo Mail settings."
      : "Enter the username of your existing inbox, before the @.";
    accountInput.focus();
    return;
  }

  const label = labelInput.value.trim();
  const prefix = label.toLowerCase().normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, maxPrefixLength) || "mail".slice(0, maxPrefixLength);
  const existing = new Set(aliases.map((alias) => alias.address));
  let tag;
  let address;

  do {
    const random = crypto.getRandomValues(new Uint8Array(8));
    const suffix = Array.from(random, (byte) => suffixAlphabet[byte & 31]).join("");
    tag = prefix + suffix;
    address = `${account}${yahoo ? "-" : "+"}${tag}@${domain}`;
  } while (existing.has(address));

  const alias = { label, address, yahooKeyword: yahoo ? tag : "" };
  const next = [alias, ...aliases];
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    status.textContent = "This browser couldn’t save your alias. Check your storage settings and try again.";
    return;
  }
  aliases = next;
  list.prepend(renderAlias(alias));
  empty.hidden = true;
  status.textContent = yahoo ? `Prepared ${address}. Activate it in Yahoo Mail before using it.` : `Created ${address}.`;
  labelInput.value = "";
});

updateProvider();
empty.hidden = aliases.length > 0;
list.append(...aliases.map(renderAlias));
