# Knowledge Transfer Guide

## What the service does

The Customer Operations Knowledge Agent accepts a short question and selects the approved FAQ entry with the most matching terms. It returns the answer and source identifier/title. When there is no match, it says so and directs the caller to the customer service desk. It is intentionally not a general language model and must not be relied on for unreviewed procedures, approvals, or high-impact decisions.

## Repository map

| Path | Customer use |
|---|---|
| `src/server.js` | HTTP API, bearer authentication, input limits, retrieval logic, and sample FAQ corpus |
| `test/server.test.js` | Automated auth, health, retrieval, safe no-match, and input validation tests |
| `Dockerfile` | Minimal runtime image definition |
| `compose.yaml` | Local simulated private-network deployment and runtime hardening |
| `.gitignore` | Prevents secrets and local dependencies from entering Git |
| `docs/` | Architecture, IAM, security, operations, transfer, and reusable-asset proposal |

## Routine operating instructions

Follow the deployment, smoke-test, monitoring, secret-rotation, and rollback procedures in the [runbook](runbook.md). The customer owns the host, registry, ingress, monitoring, token lifecycle, and approvals. Do not share production credentials with the delivery team.

## Maintaining the knowledge base

1. The knowledge owner submits a change with source/owner, review date, and intended audience.
2. Confirm the procedure is current, approved for this audience, and contains no credentials or unnecessary personal data.
3. Update the `KNOWLEDGE` entries and associated `terms` in `src/server.js`. Keep each item scoped to a single approved topic.
4. Add or adjust focused tests for the expected source and for ambiguous/no-match questions.
5. Run `npm.cmd test`; review the change through the customer's code-review and security process.
6. Build, scan/sign, and publish an immutable image; deploy through customer change management.
7. Run the smoke test and have the knowledge owner review representative answers. Record release and corpus version.

The retrieval method scores exact term matches; ensure appropriate terms are present. Avoid widening match behavior without checking for incorrect answers. Changes to the corpus are application releases in this reference implementation.

## API contract

### Readiness

`GET /readyz` returns HTTP 200 and `{"status":"ok"}` after successful startup. `GET /healthz` provides the same generic liveness result. These endpoints reveal no build, secret, or customer data.

### Chat

`POST /v1/chat`

Headers:

```text
Authorization: Bearer <customer-issued-token>
Content-Type: application/json
```

Body:

```json
{"message":"How do I report a security incident?"}
```

Successful response:

```json
{
  "answer": "Report suspected security or service incidents to the customer service desk immediately. Include the affected service, approximate time, impact, and a safe contact method. Do not include passwords, tokens, or sensitive customer data in a ticket.",
  "source": {"id": "incident-response", "title": "Reporting an incident"}
}
```

Unmatched queries return a safe answer and `"source": null`. Errors use generic JSON messages. Clients should not retry authentication/input errors automatically.

## Support and handoff

Before handoff, the customer should name:

- Business service owner and knowledge owner.
- Host/container platform and ingress/network owners.
- Secret/IAM owner and after-hours escalation route.
- Release approver and backup/rollback authority.
- Monitoring dashboard, alert routing, incident system, and retention policy.

The delivery team should provide the approved source/image reference, digest, test results, change record, and known limitations. The customer acknowledges secret ownership and confirms temporary delivery access has been removed.
