const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const { join } = require("node:path");
const inbox = require("../api/inbox.js");

const types = { html: "text/html", js: "text/javascript", css: "text/css" };
const assets = new Set(["index.html", "provider-aliases.html", "app.js", "inbox.js", "styles.css"]);

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  if (pathname === "/api/inbox") return inbox(request, response);

  const asset = pathname === "/" ? "index.html" : pathname.slice(1);
  if (!assets.has(asset)) {
    response.writeHead(404).end("Not found");
    return;
  }

  try {
    const body = await readFile(join(__dirname, "../public", asset));
    response.setHeader("Content-Type", types[asset.split(".").at(-1)] + "; charset=utf-8");
    response.end(request.method === "HEAD" ? undefined : body);
  } catch {
    response.writeHead(500).end("Could not load asset");
  }
}).listen(Number(process.env.PORT || 8001), "127.0.0.1", () => {
  console.log(`Alias Post is running on http://127.0.0.1:${process.env.PORT || 8001}`);
});
