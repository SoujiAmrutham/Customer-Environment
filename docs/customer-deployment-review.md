# Customer Deployment & Operational Readiness Review

**Review scope:** Private deployment of an AI-powered workflow automation system for a large enterprise.
**Recommendation:** Proceed with a controlled pilot after the customer approves the data classification, model path, workflow permissions, and support boundaries described below. Do not enable production actions until the relevant business owners complete end-to-end testing and sign off.

## 1. Proposed deployment architecture

Deploy into the customer's cloud account and private network, using its managed Kubernetes platform (for example, a private EKS cluster). The customer owns the account, cluster, network, keys, identity, observability, and production change process. The delivery team supplies versioned, scanned images and launch support, with no standing access or retained production credentials.

The application is separated into:

1. **Private API/control plane:** Authenticates requests, validates workflow IDs and input schemas, and records an execution ID.
2. **Queue and isolated workers:** A private queue buffers work. Workers run only allowlisted, typed actions through approved connectors, each with a separate workload identity and network policy. Arbitrary shell execution and unrestricted destinations are prohibited.
3. **Model service:** Prefer customer-hosted inference. If a managed model is approved, use only its private endpoint and approved region. Minimize and redact/tokenize context; disable workflows if the data flow is not approved.
4. **Enterprise dependencies:** Use private DNS/endpoints for identity, secrets, audit/logging, and approved business systems. Deny egress by default; allow only documented service flows.
5. **Customer access path:** Users enter through customer SSO and a private ingress/WAF with TLS, source restrictions, request limits, and rate controls. Administrative access uses the customer's privileged-access process and MFA.

Encrypt traffic in transit and data at rest with customer-managed keys where required. Keep prompts, state, and results in the customer boundary with defined retention/deletion; avoid persisting prompts without an approved need. Separate environments and promote immutable, signed images through customer-approved gates.

## 2. Customer constraints and assumptions

Confirm these with the customer before design freeze:

- **Infrastructure:** Private cluster/endpoints; approved region and data residency; customer DNS, PKI, ingress, registry, backup/DR standards; supported versions and capacity.
- **Network:** No public inbound or default egress. Document and approve ingress, model, identity, connector, and service flows before opening firewall or network-policy rules.
- **Security/governance:** SSO/MFA, least privilege, encryption/key ownership, image scanning, audit retention, data classification, privacy/model approval, secure SDLC, and incident timelines.
- **Workflow safety:** Each action needs an owner, approved schema, impact tier, authorization boundary, idempotency, and rollback/compensation. Require human approval for high-impact actions.
- **Operations:** Name customer SRE/SOC incident commander, service/on-call owners, maintenance windows, support SLA, log retention, recovery objectives, and release approvers.
- **Assumptions:** The customer supplies representative non-production data, test identities, system owners, and approved private endpoints. These assumptions are launch gates, not permission to bypass policy if unavailable.

## 3. IAM strategy

Federate human access through customer SSO/MFA. Use time-bound admin elevation, named accounts, and auditable production changes.

| Principal | Minimum access |
|---|---|
| Platform administrator | Operate cluster/network; no routine application-secret or workflow-data access |
| Security/IAM administrator | Approve roles, keys, and audit review; no default workflow edit permission |
| Workflow owner | Approve definitions, business permissions, and risk tier; no infrastructure deployment |
| Release operator | Promote approved images/config and rollback; cannot grant IAM or read secret values |
| API service account | Authenticate, validate/dispatch approved workflow IDs, and write required execution metadata |
| Worker service account | Execute scoped connector actions and read its named secret; separate per connector/environment |
| Model identity | Invoke only the approved inference endpoint |
| Auditor/SOC | Read deployment, access, and security audit events |

Use workload identity, not static cloud keys. Avoid wildcard permissions; scope connectors to specific APIs and operations. Review access at launch and quarterly; revoke temporary delivery access at handoff.

## 4. Secrets and sensitive information

Store connector credentials, signing keys, and provider credentials in the customer's secrets manager (for example, Vault or a cloud-native manager). Retrieve at runtime with workload identity and grant each worker access only to its secret. Never put secrets in source, images, manifests, tickets, prompts, or logs. Encrypt with customer-controlled keys, audit access, and rotate automatically where supported.

Classify data before enabling workflows. Redact/tokenize sensitive fields before model calls; keep the mapping in customer-controlled storage. Set explicit prompt/result retention and deletion rules. Rotate or revoke credentials immediately after suspected exposure, and review access logs. Local `.env` files or file-backed demo secrets are not acceptable production secret stores.

## 5. Operational readiness and incident response

Integrate with customer monitoring/SIEM before launch. Monitor:

- API availability/latency, queue age/depth, worker capacity, retries/dead letters, and dependency health.
- Workflow outcomes by approved ID, policy denials, approval waits, and execution time without sensitive payloads.
- Model availability/latency, safety/rate-limit failures, cost, provider/region changes, access/secret/deploy events, denied egress, cluster pressure, certificate expiry, and backup/recovery status.

Agree alert thresholds, dashboard, escalation owner, and severity mapping with SRE. Proposed pilot target (not a contractual SLA): 99.5% monthly availability; page on sustained critical failures or queue age above the business threshold, with Sev-1 acknowledgement per customer policy.

For compromise or unsafe automation, pause affected workflows, revoke credentials, preserve customer audit evidence, and notify the incident commander/SOC. For dependency outages, use bounded retries/backoff and dead-letter work; require owner approval before replaying non-idempotent actions. Define authority to pause and resume workflows.

## 6. Runbook contents

The customer-owned runbook should cover service/owners, approved network flows, deployment and rollback, health checks, dashboards/alerts/escalation, queue and safe-replay procedures, workflow pause/approval, credential rotation, model/connector outages, backup/restore/DR, incident evidence, and known limitations. Version policy links, record review dates, and test it in a pre-production game day.

## 7. Knowledge transfer and ownership transition

Use a staged handoff: (1) document architecture, roles, workflows, and support matrix; (2) pair with customer platform/SRE/IAM teams on test deployment and failure/recovery exercises; (3) have customer operators lead a production-like deployment; (4) record acceptance of owners, alerts, runbook, risks, and change process. Train workflow owners on permission review and SRE/SOC on triage, pause, recovery, and escalation.

Hand over source/image provenance, configuration schema, tests, risk register, dashboards, sample audit events, contacts, and unresolved assumptions. Remove delivery access and rotate temporary credentials before acceptance; schedule a post-launch review.

## 8. Productization opportunity

Productize a **policy-enforced workflow execution gateway** that validates typed actions against approved schemas, checks caller/workflow permissions, gates high-impact actions on human approval, applies idempotency/bounded retries, and emits redacted audit events. Reuse the gateway across workflows while keeping connector identities and policies customer-specific. Add conformance tests, versioned APIs, threat modeling, scanning, and clear extension boundaries before release. Never reuse customer policies, data, or credentials.

## 9. Risk assessment and launch gates

| Risk | Mitigation and owner |
|---|---|
| Unauthorized or harmful automated action | Approved schemas, gateway authorization, human approval for high-impact actions, and tested deny/compensation paths; workflow owner |
| Sensitive data sent to unapproved model/region | Classification/privacy approval, private approved endpoint, redaction, egress allowlist; disable workflow absent approval |
| Stolen connector credential enables lateral movement | Per-connector workload identity/secret, narrow scope, rotation, audit, rapid revocation; customer IAM |
| Retry duplicates non-idempotent action | Idempotency, bounded retries, dead-letter queue, approved replay, reconciliation; workflow owner/SRE |
| Dependency outage creates backlog | Health/queue alerts, capacity/recovery objectives, circuit breakers, manual fallback, tested pause/resume |
| Unreviewed change reaches production | Signed/scanned immutable artifacts, gated promotion, separation of duties, audit, tested rollback |
| Customer cannot operate after launch | Named owners, training, customer-led game day, accepted runbook/escalation, delivery access removal after sign-off |

**Go-live decision:** Do not enable production workflows until private network flows and model/data approvals are signed off; IAM and secret-rotation tests pass; monitoring and incident ownership are live; pause, rollback, restore, and safe-replay exercises succeed; and customer operators formally accept the runbook and service responsibility.
