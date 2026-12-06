# Reusable Asset Proposal

## Candidate asset

**Customer-isolated agent deployment baseline:** a reusable, customer-neutral Docker Compose and documentation kit for small internal AI/retrieval services. The baseline includes private network defaults, read-only secret mounting, non-root execution, resource bounds, health checks, input limits, and operator handoff templates.

## Reuse value

- Speeds up future customer pilots without carrying customer configuration or data between environments.
- Makes security and operational assumptions visible before deployment.
- Provides a repeatable checklist for customer ownership, release, monitoring, and incident response.
- Avoids coupling a customer to a hosted model provider in constrained or disconnected environments.

## Reusable contents

- Sanitized `Dockerfile` and Compose hardening pattern.
- API contract and authentication/input-validation tests.
- Architecture, IAM, threat/residual-risk, and runbook templates.
- Release checklist and customer knowledge-transfer checklist.

## Productization requirements

Before promotion to an organization-wide maintained asset:

1. Remove sample/customer-specific wording and replace the sample FAQ with a clearly synthetic fixture.
2. Add automated CI for unit tests, container build, dependency/image scanning, and secret scanning.
3. Pin base images and dependencies by approved versions/digests; define patch and support policy.
4. Validate equivalent Kubernetes/cloud-secret-manager manifests and customer ingress integration.
5. Define an owner, versioning policy, security contact, release provenance, and deprecation process.
6. Test with disconnected, private-network, and regulated customer profiles.

## Governance and boundaries

The baseline is a starter asset, not a certified product or a blanket security approval. Each adoption must have customer-specific threat modeling, IAM review, data-owner approval, network review, and operational acceptance. Never include customer secrets, logs, corpus content, or infrastructure identifiers in the shared template.
