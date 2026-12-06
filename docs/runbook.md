# Operational Runbook

## Service summary

- **Service:** Customer Operations Knowledge Agent
- **Demo URL:** `http://127.0.0.1:8080`
- **Health:** `GET /healthz`; readiness: `GET /readyz`
- **Chat:** `POST /v1/chat` with `Authorization: Bearer <token>` and JSON `{"message":"..."}`
- **Runtime:** Docker Compose service `agent`; image tag `customer-operations-agent:1.0.0`
- **Data:** FAQ corpus in `src/server.js`; no chat history is persisted.
- **Primary owners:** Customer release operator (deployment), customer platform team (host/network), customer IAM/security team (token), knowledge owner (FAQ).

## Preconditions

- Docker Engine and Docker Compose v2 installed on the customer-controlled host.
- Change approval, maintenance window (if needed), approved image/source revision, and rollback version recorded.
- Customer ingress/firewall/private DNS configured according to [architecture](architecture.md).
- Customer-issued token securely provisioned. Do not place production values in shell history or source control.
- Operator has only the customer-approved release permissions.

## Initial local deployment

For the isolated lab demonstration only, create a local secret file:

```powershell
New-Item -ItemType Directory -Force secrets | Out-Null
$token = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
[IO.File]::WriteAllText((Join-Path (Get-Location) "secrets\agent_api_token"), $token)
```

Build and deploy:

```powershell
docker compose config
docker compose build --no-cache
docker compose up -d
docker compose ps
docker compose logs --tail 50 agent
```

For production, deploy the customer-approved image by immutable digest from the approved registry, rather than building from an unreviewed checkout on the host.

If Docker is unavailable for a local lab demonstration, run the host-process simulation documented in the README with `HOST=127.0.0.1`. This fallback is not a production deployment and does not provide container-level isolation.

## Smoke test

```powershell
Invoke-RestMethod http://127.0.0.1:8080/readyz
$token = (Get-Content secrets\agent_api_token -Raw).Trim()
Invoke-RestMethod -Uri http://127.0.0.1:8080/v1/chat `
  -Method Post `
  -Headers @{ Authorization = "Bearer $token" } `
  -ContentType "application/json" `
  -Body '{"message":"How do I report a security incident?"}'
```

Expected: readiness reports `status: ok`; chat returns an answer and its `incident-response` source. A validly authenticated unrelated question should return the safe no-match response with `source: null`. Verify the host listener is not public; the lab binding is loopback-only.

## Routine operations

| Activity | Action | Success signal |
|---|---|---|
| Check status | `docker compose ps` | `agent` is `Up` and health is `healthy` |
| Read logs | `docker compose logs --since 15m agent` | No repeated startup or request-processing errors; no tokens/prompts present |
| Restart | `docker compose restart agent` | Health returns to healthy; smoke test passes |
| Upgrade | Review release, scan/sign, pin approved digest, deploy during approved window, smoke test | Health and chat checks pass; release recorded |
| Stop | `docker compose down` | No running `agent` container |

## Monitoring and alerting

The local Compose health check polls `/readyz` every 30 seconds. In the customer platform, collect and alert on:

- Container availability/health, restart count, CPU, memory, PID usage, disk, host pressure.
- Ingress request rate, latency, 4xx/5xx counts, TLS expiry, and denied-source traffic.
- Authentication failures as aggregate counts only; never log `Authorization` headers.
- Deployment version/digest, deploy/rollback events, and secret rotation timestamps.
- SLO proposal: 99.5% monthly availability for the single-instance pilot, excluding approved maintenance; response latency target to be agreed after baseline. Do not declare these production commitments without customer approval.

Use the customer's monitoring/logging platform and retention policy. Agent logs intentionally omit prompt and token data. Alert thresholds and paging ownership must be agreed before production.

## Troubleshooting

| Symptom | Checks | Action |
|---|---|---|
| Container exits at startup | `docker compose logs --tail 100 agent`; verify mounted secret file exists and is non-empty | Provision secret with correct file path/permissions; restart. Never print the token into logs |
| Unhealthy | `docker compose ps`; `docker compose logs --since 10m agent`; check host resource pressure | Restore container health; investigate host/network and escalate if persistent |
| `401 Unauthorized` | Confirm caller has current approved token; inspect customer secret rotation record | Re-provision caller securely or rotate per policy. Do not log or send token in a support ticket |
| `415` or `400` | Check `Content-Type: application/json`, JSON syntax, and non-empty message <=1,000 chars | Correct client request |
| `413` | Request body exceeds 4 KiB | Reduce request size; do not raise limits without review |
| No useful answer | Check whether the approved corpus contains the topic and terms; inspect returned source | Escalate to knowledge owner. Do not treat no-match as an outage or ask the agent to guess |
| Cannot connect from client | Demo listens on host loopback by design | For customer access, use approved private ingress and firewall routing; do not bind publicly |

## Secret rotation

1. Customer IAM owner creates a new random token using the approved secret manager.
2. Securely provision the new token to authorized callers and schedule cutover. The demo supports one active token; coordinate a brief rotation window.
3. Replace the mounted secret through the customer-approved mechanism and recreate/restart the service as required by that mechanism.
4. Verify readiness and an authenticated smoke test using the new token.
5. Revoke the old token, confirm caller migration, and record approval/time without recording the token value.
6. If compromise is suspected, revoke immediately, isolate ingress if necessary, rotate, review access and logs, and follow the customer incident process.

For local Compose only, stop the service, replace `secrets/agent_api_token`, then run `docker compose up -d --force-recreate`; securely distribute the new token. This local file is not an encrypted secret store.

## Rollback and recovery

1. Stop promotion and notify the customer incident/change owner.
2. Redeploy the last customer-approved image digest and known-good configuration.
3. Run readiness and authenticated chat smoke tests.
4. Confirm ingress and host health; record image digest and rollback time.
5. Preserve sanitized logs and investigate the failed release. Do not collect prompt/token values.

There is no application database or conversation state to restore. The customer should version and back up the approved FAQ and deployment configuration in its controlled source repository and registry.

## Incident escalation

For suspected credential exposure, data exposure, unauthorized access, or host compromise: restrict or disable ingress, revoke/rotate the affected credential, preserve customer-controlled audit evidence, notify the customer SOC/security incident owner immediately, and follow the customer's incident response plan. Do not investigate by exporting customer data to delivery systems.
