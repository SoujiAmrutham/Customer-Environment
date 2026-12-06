# Customer Operations Knowledge Agent

A small, customer-hosted knowledge-retrieval agent packaged for an isolated Docker Compose environment. It answers only from an approved local knowledge base, returns the source article, and declines to invent an answer when nothing matches. The demo has no external model/API dependency and makes no outbound network calls.

> **Customer adaptation:** The source workspace supplied for this lab was empty, so this repository contains a complete reference agent rather than a migration of a prior module's application. Replace the sample FAQ content with approved customer material before production use.

## Deliverables

- [Deployment architecture](docs/architecture.md) — infrastructure, trust boundaries, ownership, and diagram.
- [IAM design](docs/iam-design.md) — human roles, service identity, permissions, and access policy.
- [Security design summary](docs/security-design.md) — controls, threat boundaries, and residual risks.
- [Operational runbook](docs/runbook.md) — deployment, verification, incident response, backup, and recovery.
- [Knowledge transfer guide](docs/knowledge-transfer.md) — customer operating and maintenance procedures.
- [Reusable asset proposal](docs/reusable-asset.md) — candidate shared deployment asset and governance.
- [Customer deployment readiness review](docs/customer-deployment-review.md) — enterprise deployment model, constraints, operations, handoff, and risk assessment.

## Requirements

- Docker Engine with Docker Compose v2 for the simulated customer environment.
- Node.js 22+ only if running tests or the service directly on a workstation.

## Deploy locally

Create a strong, unique API token as a file. The `secrets/` directory is ignored by Git:

```powershell
New-Item -ItemType Directory -Force secrets | Out-Null
$token = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
[IO.File]::WriteAllText((Join-Path (Get-Location) "secrets\agent_api_token"), $token)
```

Build and start the service:

```powershell
docker compose up --build -d
docker compose ps
docker compose logs --tail 50 agent
```

The demo publishes only to `127.0.0.1:8080`. Its Compose network is internal and has no external egress. In a customer VPC, place a customer-managed TLS ingress/reverse proxy on an approved private network and publish the service only to that ingress; do not expose this unauthenticated health route or API directly to the internet.

Call the agent locally (the token is read from the local secret file):

```powershell
$token = (Get-Content secrets\agent_api_token -Raw).Trim()
Invoke-RestMethod -Uri http://127.0.0.1:8080/v1/chat `
  -Method Post `
  -Headers @{ Authorization = "Bearer $token" } `
  -ContentType "application/json" `
  -Body '{"message":"How do I report a security incident?"}'
```

Stop the service with `docker compose down`. Never commit the generated secret.

### Host-process simulation (when Docker is unavailable)

This runs the same API on loopback with a file-backed secret, but does not provide container isolation. Use it only as a local lab simulation:

```powershell
$env:AGENT_API_TOKEN_FILE = (Join-Path (Get-Location) "secrets\agent_api_token")
$env:HOST = "127.0.0.1"
$env:PORT = "8080"
node src/server.js
```

In another terminal, run the smoke test above. Stop the process with `Ctrl+C`.

## Verify

```powershell
npm.cmd test
```

See the runbook for preflight checks, production rollout controls, monitoring, troubleshooting, and rollback.
