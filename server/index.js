import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { isIP } from "node:net";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { MusicCatalogError, searchItunesAlbums } from "./itunes.js";
import { createRateLimiter } from "./rateLimit.js";
import { createRecommendations, RecommendationError } from "./recommendations.js";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const envPath = resolve(projectRoot, ".env");
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const distPath = resolve(projectRoot, "dist");
const indexPath = resolve(distPath, "index.html");
const recommendationRateLimit = createRateLimiter();
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 12_000) {
      throw new RecommendationError(413, "Request body is too large.");
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new RecommendationError(400, "Request body must be valid JSON.");
  }
}

async function handleRecommendationRequest(request, response) {
  if (request.method !== "POST") {
    sendJson(response, 405, { error: "Use POST to request album recommendations." });
    return;
  }

  const forwardedFor = request.headers["x-forwarded-for"];
  const forwardedClient =
    process.env.NODE_ENV === "production" && typeof forwardedFor === "string"
      ? forwardedFor.split(",").at(-1)?.trim()
      : undefined;
  const clientAddress =
    forwardedClient && isIP(forwardedClient)
      ? forwardedClient
      : request.socket.remoteAddress ?? "unknown";
  const retryAfterSeconds = recommendationRateLimit(clientAddress);
  if (retryAfterSeconds !== null) {
    response.writeHead(429, {
      "content-type": "application/json; charset=utf-8",
      "retry-after": String(retryAfterSeconds),
    });
    response.end(JSON.stringify({ error: "Too many recommendation requests. Please try again later." }));
    return;
  }

  const body = await readJsonBody(request);
  const result = await createRecommendations(body);
  sendJson(response, 200, result);
}

async function handleAlbumSearch(request, response, url) {
  if (request.method !== "GET") {
    sendJson(response, 405, { error: "Use GET to search for albums." });
    return;
  }

  const term = url.searchParams.get("term")?.trim() ?? "";
  if (term.length < 2 || term.length > 120) {
    throw new RecommendationError(
      400,
      "Search for at least 2 characters and keep the query under 120 characters."
    );
  }

  const albums = await searchItunesAlbums(term);
  sendJson(response, 200, { albums });
}

async function serveStaticFile(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405);
    response.end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    response.writeHead(400);
    response.end("Invalid URL");
    return;
  }

  const relativePath = pathname === "/" ? "index.html" : pathname.slice(1);
  let filePath = resolve(distPath, relativePath);
  if (!filePath.startsWith(`${distPath}${sep}`) && filePath !== indexPath) {
    response.writeHead(400);
    response.end("Invalid path");
    return;
  }

  let fileContents;
  try {
    fileContents = await readFile(filePath);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    filePath = indexPath;
    fileContents = await readFile(indexPath);
  }

  response.writeHead(200, {
    "content-type": mimeTypes[extname(filePath)] ?? "application/octet-stream",
  });
  response.end(request.method === "HEAD" ? undefined : fileContents);
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  const pathname = url.pathname;
  try {
    if (pathname === "/api/recommendations") {
      await handleRecommendationRequest(request, response);
      return;
    }
    if (pathname === "/api/albums/search") {
      await handleAlbumSearch(request, response, url);
      return;
    }
    if (pathname.startsWith("/api/")) {
      sendJson(response, 404, { error: "API endpoint not found." });
      return;
    }
    if (process.env.NODE_ENV === "production") {
      await serveStaticFile(request, response);
      return;
    }
    sendJson(response, 404, { error: "Use the Vite development server for app pages." });
  } catch (error) {
    if (error instanceof RecommendationError) {
      sendJson(response, error.statusCode, { error: error.message });
      return;
    }
    if (error instanceof MusicCatalogError) {
      sendJson(response, error.statusCode, { error: error.message });
      return;
    }

    console.error("Request failed:", error);
    sendJson(response, 500, { error: "The server could not complete this request." });
  }
});

const port = Number(process.env.PORT ?? 3001);
const host =
  process.env.HOST ?? (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
server.listen(port, host, () => {
  console.log(`Spinback API listening on port ${port} (${host})`);
});
