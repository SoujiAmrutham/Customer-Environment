# Deployment Architecture

## Deployment profile

The reference deployment is a single-container service in a simulated customer environment using Docker Compose. It has a private, internal-only Docker network, a customer-owned mounted secret, a loopback-only host binding, and no outbound model/API calls. This provides a reproducible isolated deployment; for a production VPC, retain the boundaries and replace the loopback binding with the customer's private ingress path.

## Diagram

```mermaid
flowchart LR
    Operator["Customer operator"] -->|SSH / approved admin path| Host["Customer-managed Linux host"]
    Client["Authorized customer client"] -->|HTTPS via customer TLS ingress| Ingress["Customer-managed private ingress / reverse proxy"]
    Ingress -->|Private service route| Agent["Agent container<br/>non-root, read-only filesystem"]
    Agent -->|read-only mount| Secret["Docker secret<br/>agent_api_token"]
    Agent --> KB["Packaged approved FAQ corpus"]
    Agent -.->|no egress route| Internet["Public internet / hosted LLM"]

    subgraph Boundary["Customer-controlled host / VPC trust boundary"]
        Host
        Ingress
        Agent
        Secret
        KB
    end
```

## Components and boundaries

| Component | Purpose | Boundary / control |
|---|---|---|
| Customer host or private VM | Runs Docker Engine and Compose; customer owns OS patching and host access | Customer account/VPC; admin access through approved customer path |
| Customer TLS ingress | Terminates customer-managed TLS, applies source allow-listing and rate limits, forwards to the private service | Customer-managed; only approved clients reach the workload |
| Agent container | Authenticates requests and retrieves approved FAQ content | Non-root, read-only root filesystem, dropped Linux capabilities, no-new-privileges, resource limits |
| Compose internal network | Connects service to local deployment dependencies | `internal: true`; no external network egress |
| Docker secret | Supplies the bearer token at `/run/secrets/agent_api_token` | Mounted read-only; source file is excluded from Git; customer rotates it |
| FAQ corpus | Local, version-controlled sample knowledge | Customer data owner approves changes; no user prompt is persisted |
| Observability | Container health, stdout/stderr, host and ingress metrics | Customer logging/monitoring platform is authoritative; avoid logging request bodies or tokens |

## Network flows

1. Client -> customer ingress: HTTPS, from approved customer network identities only.
2. Ingress -> agent: private service port 8080; preserve `Authorization` only for authenticated traffic.
3. Compose host -> agent: demonstration binding is `127.0.0.1:8080`, accessible only on the host. A production private ingress should use a private-only service address and firewall rules, not a public host binding.
4. Agent -> secret and FAQ: local read-only file access.
5. Agent -> external services: none. Outbound network is intentionally unavailable.

## Ownership and service levels

| Area | Customer owner | Delivery/support owner |
|---|---|---|
| VPC, host, OS, firewall, ingress, TLS certificates | Customer platform/network team | Provide deployment requirements and support escalation |
| Identity approval, bearer-token issuance and rotation | Customer IAM/security team | Document token interface; never issue or retain customer credentials |
| FAQ content and business correctness | Customer knowledge/data owner | Maintain agent code and safe retrieval behavior |
| Container image and release notes | Customer release owner approves promotion | Build, test, sign/hand off versioned image and change notes |
| Logs, alerts, incident management | Customer SRE/SOC | Provide health endpoints, runbook, and incident support |

## Production adaptation checklist

- Pin the image by immutable digest and scan/sign it in the customer's approved registry.
- Run behind customer-managed private TLS ingress; configure source allow-lists, request-size limits, and rate limits.
- Use the customer's secret manager or orchestrator-native secret mechanism instead of a workstation file.
- Set customer-approved log retention and monitoring; do not capture prompt bodies or authorization headers.
- Have the knowledge owner approve corpus content and a release owner approve each deployment.
- Reassess the threat model if a hosted model, database, or outbound dependency is later added.
