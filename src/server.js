"use strict";

const fs = require("node:fs");
const http = require("node:http");
const { timingSafeEqual } = require("node:crypto");

const KNOWLEDGE = [
  {
    id: "access-requests",
    title: "Requesting system access",
    content:
      "Submit an access request through the customer service desk. Include the system name, business justification, requested role, and manager approval. Access is granted by the system owner after approval.",
    terms: ["access", "permission", "role", "account", "login", "request"],
  },
  {
    id: "incident-response",
    title: "Reporting an incident",
    content:
      "Report suspected security or service incidents to the customer service desk immediately. Include the affected service, approximate time, impact, and a safe contact method. Do not include passwords, tokens, or sensitive customer data in a ticket.",
    terms: ["incident", "security", "outage", "breach", "report", "urgent"],
  },
  {
    id: "support-hours",
    title: "Support coverage",
    content:
      "The customer operations team handles routine requests during its published business hours. For a critical production outage, use the customer on-call escalation process.",
    terms: ["support", "hours", "on-call", "coverage", "help", "outage"],
  },
  {
    id: "data-handling",
    title: "Handling sensitive information",
    content:
      "Share only the minimum information required with authorized recipients. Use customer-approved storage and transfer channels. Never paste credentials, personal data, or confidential records into this assistant.",
    terms: ["data", "privacy", "sensitive", "confidential", "credential", "personal"],
  },
];

const MAX_BODY_BYTES = 4096;
const MAX_MESSAGE_LENGTH = 1000;

function readToken(tokenFilePath) {
  const token = fs.readFileSync(tokenFilePath, "utf8").trim();
  if (!token) {
    throw new Error(`API token secret is empty: ${tokenFilePath}`);
  }
  return token;
}

function isAuthorized(request, expectedToken) {
  const authorization = request.headers.authorization || "";
  const match = /^Bearer (.+)$/.exec(authorization);
  if (!match) {
    return false;
  }

  const supplied = Buffer.from(match[1]);
  const expected = Buffer.from(expectedToken);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function sendJson(response, statusCode, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(body);
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error("Request body exceeds the allowed size.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Request body must be valid JSON.");
    error.statusCode = 400;
    throw error;
  }
}

function retrieveAnswer(message, knowledgeBase = KNOWLEDGE) {
  const words = new Set(message.toLowerCase().match(/[a-z0-9-]+/g) || []);
  const ranked = knowledgeBase
    .map((item) => ({
      item,
      score: item.terms.reduce((score, term) => score + (words.has(term) ? 1 : 0), 0),
    }))
    .sort((left, right) => right.score - left.score);

  if (!ranked.length || ranked[0].score === 0) {
    return {
      answer:
        "I could not find a supported answer in the approved knowledge base. Please contact the customer service desk.",
      source: null,
    };
  }

  return {
    answer: ranked[0].item.content,
    source: { id: ranked[0].item.id, title: ranked[0].item.title },
  };
}

function createServer({ tokenFilePath = process.env.AGENT_API_TOKEN_FILE || "/run/secrets/agent_api_token" } = {}) {
  const token = readToken(tokenFilePath);

  return http.createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");

    if (request.method === "GET" && (url.pathname === "/healthz" || url.pathname === "/readyz")) {
      return sendJson(response, 200, { status: "ok" });
    }

    if (request.method !== "POST" || url.pathname !== "/v1/chat") {
      return sendJson(response, 404, { error: "Not found." });
    }

    if (!isAuthorized(request, token)) {
      return sendJson(response, 401, { error: "Unauthorized." });
    }

    if (!request.headers["content-type"]?.startsWith("application/json")) {
      return sendJson(response, 415, { error: "Content-Type must be application/json." });
    }

    try {
      const body = await readJsonBody(request);
      if (typeof body.message !== "string" || !body.message.trim() || body.message.length > MAX_MESSAGE_LENGTH) {
        return sendJson(response, 400, {
          error: `message must be a non-empty string of at most ${MAX_MESSAGE_LENGTH} characters.`,
        });
      }

      return sendJson(response, 200, retrieveAnswer(body.message.trim()));
    } catch (error) {
      if (error.statusCode) {
        return sendJson(response, error.statusCode, { error: error.message });
      }
      console.error("Request processing failed.");
      return sendJson(response, 500, { error: "Request could not be processed." });
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 8080);
  const host = process.env.HOST || "0.0.0.0";
  const server = createServer();
  server.listen(port, host, () => {
    console.log(`Customer Operations Agent listening on ${host}:${port}`);
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => server.close(() => process.exit(0)));
  }
}

module.exports = { createServer, retrieveAnswer };
