import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "");
const assets = {
  "/": "index.html",
  "/index.html": "index.html",
  "/app.js": "app.js",
  "/finance.js": "finance.js",
  "/style.css": "style.css",
  "/sw.js": "sw.js",
  "/manifest.json": "manifest.json",
};
const types = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  json: "application/json",
};
http
  .createServer(async (req, res) => {
    res.status = (n) => {
      res.statusCode = n;
      return res;
    };
    res.json = (data) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(data));
    };
    res.send = (data) => res.end(data);
    try {
      const path = new URL(req.url, "http://localhost").pathname;
      if (assets[path]) {
        res.setHeader("Content-Type", types[assets[path].split(".").pop()]);
        return res.end(await readFile(`${root}/${assets[path]}`));
      }
      let file;
      if (["/api/status", "/api/health", "/api/state"].includes(path))
        file = path + ".js";
      else if (path.startsWith("/api/auth/")) {
        file = "/api/auth/[...path].js";
        req.query = { path: path.slice(10).split("/") };
      } else return res.status(404).json({ error: "Not found" });
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 1048576)
          return res.status(413).json({ error: "Body too large" });
      }
      if (body) {
        try {
          req.body = JSON.parse(body);
        } catch {
          return res.status(400).json({ error: "Invalid JSON" });
        }
      }
      if (
        path === "/api/state" &&
        !process.env.DATABASE_URL &&
        !process.env.POSTGRES_URL
      )
        return res
          .status(503)
          .json({ error: "DATABASE_URL or POSTGRES_URL is required" });
      const { default: handler } = await import(`${root}${file}`);
      await handler(req, res);
    } catch {
      if (!res.headersSent) res.status(500).json({ error: "Request failed" });
      else res.end();
    }
  })
  .listen(Number(process.env.PORT || 3000), "127.0.0.1", () =>
    console.log(
      "Project Life development server listening on port " +
        (process.env.PORT || 3000),
    ),
  );
