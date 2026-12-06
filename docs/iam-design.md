# IAM Design

## Design principles

- Customer identities remain authoritative; the delivery team receives no standing customer access.
- Separate human administration, release approval, and runtime identity.
- Grant only the actions needed for the assigned task and environment.
- Prefer time-bound, attributable customer-approved access; revoke it at handoff.
- The reference agent has no cloud IAM role and no external API credential. Its runtime identity is a non-root container user plus a narrowly scoped mounted bearer-token secret.

## Roles and permissions

| Role | Allowed | Explicitly not allowed |
|---|---|---|
| Customer platform administrator | Provision host/VPC, install and patch Docker, manage ingress/firewall, read platform health and logs | Read application secrets unless required by the customer's break-glass process; edit approved FAQ without content-owner approval |
| Customer security/IAM administrator | Approve client identities, issue/revoke/rotate API token, review access and audit records | Operate application releases or approve knowledge correctness by default |
| Customer release operator | Pull approved image, verify digest, deploy/rollback Compose release, inspect health and sanitized logs | Change host firewall/IAM policy, retrieve token value, modify protected source of truth |
| Customer knowledge owner | Review and approve FAQ content changes; validate answer quality | Deploy images or manage runtime credentials |
| Customer client | Call `POST /v1/chat` using an individually controlled bearer token; read non-sensitive health status | Read secret files, access host/container administration, query arbitrary local files |
| Agent runtime service identity | Read its mounted API token and packaged FAQ; bind port 8080; return responses | Write application files, access Docker socket, administer host, create users, access cloud APIs, or reach the internet |
| Delivery engineer (temporary) | Work in customer-approved development/release path; receive only explicitly approved, time-limited access | Persistent production access, customer data export, secret retrieval, or unapproved production changes |

## Runtime policy implementation

- Container runs as the built-in unprivileged `node` user.
- Root filesystem is read-only; `/tmp` is an isolated, size-limited tmpfs.
- All Linux capabilities are dropped; `no-new-privileges` is enabled; process count, CPU, and memory are bounded.
- The container receives one secret, mounted read-only at `/run/secrets/agent_api_token`.
- `GET /healthz` and `GET /readyz` return only a generic health status. `POST /v1/chat` requires a bearer token. No other routes are exposed.
- The token is compared without early exit for same-length values; invalid requests receive a generic 401.
- Compose publishes to host loopback only. In production, the customer ingress and host firewall enforce the approved client set.

## Customer policy requirements

The Compose sample is a portable local simulation, not a replacement for a cloud IAM policy. In a customer cloud:

1. Assign the VM/workload a dedicated service identity with no permissions by default.
2. Do not grant the service identity access to a cloud API unless a separately reviewed feature requires it.
3. If secrets are moved to a cloud secret manager, grant only read access to the named token secret and scope it to this workload/environment.
4. Restrict human access through customer SSO, MFA, approved groups, and time-bound elevation.
5. Record deploy, secret rotation, role changes, and break-glass actions in customer audit logs.

## Access review and offboarding

- Review client and operator access at each release and at least quarterly (or per customer policy).
- Rotate or revoke the API token immediately after suspected exposure, personnel change, or customer-directed rotation.
- Remove temporary delivery accounts/roles after handoff and confirm removal with the customer owner.
- Keep account ownership, approvals, and rotation evidence in the customer's system of record.
