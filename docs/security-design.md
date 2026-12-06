# Security Design Summary

## Security objectives

Keep the workload and approved knowledge inside the customer boundary, prevent unauthorized chat access, avoid exposing credentials or user prompts in logs, and provide safe behavior when the agent cannot find an answer.

## Implemented controls

- **Isolation:** Docker Compose `internal: true` network and no external model/provider dependency. Host port is bound to `127.0.0.1` only.
- **Authentication:** bearer token required for chat; token is loaded from a mounted secret file and never configured in source or committed configuration.
- **Least privilege:** non-root runtime; dropped capabilities; no-new-privileges; no Docker socket; read-only root filesystem; bounded tmpfs, memory, CPU, and process count.
- **Input handling:** JSON content type required; body capped at 4 KiB; message capped at 1,000 characters; malformed/empty input rejected.
- **Safe answer policy:** retrieval from a small explicit FAQ allowlist; source title/id returned; no-match response directs user to customer support rather than fabricating a procedure.
- **Data minimization:** no request-body or token logging; no conversation persistence; generic API errors; no third-party service calls.
- **Operations:** readiness health check; immutable version tag in the Compose example; customer-owned ingress, logs, patching, and identity controls documented.
- **Repository hygiene:** secret directory and environment files ignored by Git; no actual credential is supplied.

## Secret lifecycle

The local demo consumes `secrets/agent_api_token`, mounted by Compose into the container. Generate it locally and never commit or paste it into tickets. For production, provision the secret through the customer-approved secret manager or orchestrator secret mechanism, grant only the agent workload read access, and rotate via the runbook. Local Compose file-backed secrets are not encrypted by Compose: protect host disk and file permissions, or use the customer's managed secret facility.

## Threats and mitigations

| Threat | Mitigation | Residual risk / owner |
|---|---|---|
| Unapproved client invokes chat | Bearer authentication, private ingress, customer source allow-list and rate limiting | Token sharing/theft; customer IAM owns client distribution and revocation |
| Host or container compromise | Non-root, read-only filesystem, dropped capabilities, no egress, resource caps | Docker/kernel vulnerabilities; customer patches host and image |
| Secret committed or exposed | File-based secret mount, `.gitignore`, no token in logs | Host administrators can read local file; customer secures host/storage |
| Hallucinated/unsafe answer | Fixed approved corpus, source attribution, explicit no-match refusal | Keyword retrieval can choose an imperfect FAQ; knowledge owner tests and approves content |
| Sensitive prompt or credential leakage | No prompt persistence/logging; user guidance and body limits | In-memory request data and ingress logs remain in customer control; configure ingress log redaction |
| Denial of service | Request size, container CPU/memory/PID caps, customer ingress rate limiting | Single-instance availability; customer monitors and scales/recovers |
| Malicious or vulnerable image | Customer registry scanning/signing and digest pinning in production | Supply-chain risk remains; release owner verifies provenance |

## Known limitations and production gates

- This demo is a retrieval agent, not a general-purpose generative model. It must not be used for decisions or procedures absent from the approved FAQ.
- TLS termination, client identity federation, rate limiting, image signing, backup, and centralized alerting are customer platform responsibilities and are not implemented by the local Compose sample.
- The sample token is one shared bearer secret. Production clients should use customer-controlled per-client identity/gateway policy if available.
- Before production: approve the threat model and FAQ, integrate the customer secret manager and private ingress, scan/sign and pin the image, test restore/rollback, and obtain security and service-owner approval.
