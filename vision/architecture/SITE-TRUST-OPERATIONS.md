# Site trust operations for offline artifact review

**Status:** Proposed operating procedure for partner review. The repository provides an offline signer-policy verifier, not an identity provider, policy service, secure key appliance, or site authorization system. A site must approve and operate the procedures below before any signer ID is treated as a real person or site role.

## Purpose and boundary

This procedure describes how a site could govern a root key and a versioned signer roster for detached Control OS artifact attestations. It applies to portable artifacts such as a Plant Case, case history, casebook, or study package. The artifact signature binds the exact file bytes, filename, and declared artifact kind. It does not prove historian origin, that a declared action happened, or when the signature was made. The current verifier does not sign or verify individual events inside a case.

Use this only for site-approved read-only review. It creates no permission to collect data, connect to a plant, change a controller, or use case content for another purpose. Obtain the site's separate approval for data scope, reviewer participation, retention, study conduct, and exports.

## Before establishing trust

The site should identify, in its own approved records:

- The business and technical owners of the trust root, signer roster, review process, and security incidents.
- The purposes and artifact categories each signer may review or attest, plus any unit, study, or time scope that applies outside this generic file verifier.
- The approved principal-to-person crosswalk. Keep it in a site-controlled system; the signed policy should contain only opaque principal IDs.
- Key custody, backup, recovery, rotation, emergency revocation, policy expiry, and root compromise procedures.
- An authenticated channel to distribute the root fingerprint, public key, exact current policy digest, policy version, and their effective period to every verifier.
- Whether local workstation clocks are adequate for the policy's current-validity checks. The verifier has no trusted timestamp source and cannot establish signing time.

Do not create a production policy until these decisions are approved. Never use a test key or a developer-controlled fingerprint as a site trust root.

## Bootstrap a signer policy

1. **Create the root under site custody.** Use a site-approved protected environment and named custodians. The repository's `keygen` command creates an encrypted Ed25519 PKCS#8 private key and a public key; its passphrase comes from a named environment variable and the private file is mode `0600`. These file permissions do not replace hardware-backed custody, access logging, backup protection, or site security review. Record the root public-key SHA-256 fingerprint in an independent site-controlled trust channel.
2. **Register signer keys and scope.** Each signer entry must use a unique SHA-256 fingerprint that matches its Ed25519 public key, an opaque `principal_id`, one or more supported `roles`, permitted `artifact_kinds`, canonical UTC validity times, status `active`, and `revoked_at: null`. A key may have no more privilege than the approved role and artifact scope. For a governed artifact, the signer must declare the intended role with `sign --signer-role ROLE`; the v3 signature binds that role so a verifier cannot relabel it later. Machine-readable shape is specified by the [artifact v2](../../platform/schemas/artifact-attestation-v2.schema.json), [artifact v3](../../platform/schemas/artifact-attestation-v3.schema.json), and [signer policy v1](../../platform/schemas/signer-policy-v1.schema.json) JSON Schemas. The repository verifier additionally enforces cross-field time relationships and key-fingerprint correspondence; it does not enforce site, unit, study, event, or purpose scope.
3. **Review and version the roster.** The site approvers review the exact JSON bytes, policy ID, positive integer version, issue and expiry times, full signer list, and role/kind scopes. Retain the approval record in the site's audit system. Run `check-policy --policy POLICY.json` to catch structural, key-fingerprint, scope, and current-window errors. The repository does not collect or validate approval evidence.
4. **Sign the policy as `signer-policy`.** Use the root private key with the `sign` command and `--artifact-kind signer-policy`. The signer automatically repeats policy checks before creating the detached signature over the policy filename and bytes. Keep the private key and passphrase out of the case package and ordinary browser storage.
5. **Distribute independent pins.** Through the site's approved channel, distribute the root public key, its fingerprint, the exact policy SHA-256, policy ID/version, and the allowed use period. Do not accept a key, root fingerprint, or policy digest supplied only inside the artifact being reviewed.
6. **Verify a sample artifact.** Use `verify-policy` with the exact current policy, its root attestation, root public key and fingerprint, expected policy SHA-256, required role, and expected artifact kind. Confirm that the command reports the expected opaque principal and policy version. A successful result means the pinned root authorized that key under the pinned roster; it does not authenticate the opaque ID's real-world mapping.

The current verifier is offline. It requires the operator to supply the expected policy digest for every verification and has no policy discovery or update service. Maintain a controlled verifier configuration or documented distribution process so a retired policy digest is not silently reused.

## Routine renewal and key rotation

1. Schedule roster review before policy expiry and whenever staff, role, scope, or key custody changes.
2. Prepare a new monotonically increasing policy version with a new exact digest. During a planned signer-key rotation, a site may include old and replacement keys with only the overlap it has approved.
3. Have the site root sign the new policy, independently distribute its digest and effective period, and update all verifier configurations before relying on the replacement key.
4. Stop using retired private keys and record their disposition. Do not infer that a signature was made during a key's valid period: the artifact has no trusted signing time, and the verifier checks the policy and signer against the verifier's current clock.

The code checks policy and signer validity windows at verification time. It does not compare policy versions to a remembered monotonic counter, discover the newest version, or reject an old but still-valid policy if an operator supplies that old policy's hash. Those controls must be provided by the site's distribution and review process until a governed policy service exists.

## Emergency signer revocation

1. Follow the site's incident process to suspend the affected key and identify potentially affected artifacts.
2. Prepare a new root-signed policy version that marks the key `revoked` and sets `revoked_at`, or removes it when the site requires. Never edit an already distributed policy in place.
3. Distribute the replacement policy's exact digest through the independent trust channel. Refresh every verifier and stop accepting the prior policy for new decisions.
4. Re-verify affected artifacts under the current policy. Preserve the old policy and reports as incident records, but do not treat their former `verified` outcome as current authorization.
5. Document that this verifier rejects a revoked key now; it cannot determine whether a signature predates revocation because it has no trusted timestamp. A historical signature needs a separately approved trusted-time and append-only audit design.

Policy expiry is a fail-closed stop: issue and distribute a new root-signed policy before expiry. A verifier using a stale policy can continue to accept a key that a newer roster revoked, so timely policy-digest refresh is a security control, not an optional housekeeping step.

## Root rotation or compromise

The current command-line tool has one explicitly pinned root per verification and no root hierarchy or automated root-rotation protocol. Plan root replacement as a separate site-controlled trust migration: authenticate the replacement root through the established independent channel, update every verifier's pinned fingerprint and public key, issue a new root-signed policy, and retain the old trust history for audit. If the root may be compromised, suspend trust under the site's incident process; do not rely on a policy signed by the suspect root to establish its own replacement.

## Current verifier command

From `platform/frontend`, preflight with `artifact-attestation.mjs check-policy --policy POLICY.json`, then sign with the root using `artifact-attestation.mjs sign --artifact POLICY.json --artifact-kind signer-policy ...`. The sign command repeats the checks. Distribute the policy's SHA-256 and root fingerprint out of band. Then invoke:

```sh
node --experimental-strip-types tools/artifact-attestation.mjs verify-policy \
  --artifact CASE.json \
  --policy POLICY.json \
  --policy-attestation POLICY.json.attestation.json \
  --policy-root-public-key site-root-public.pem \
  --expected-policy-root-fingerprint ROOT_SHA256 \
  --expected-policy-sha256 POLICY_SHA256 \
  --required-role case-author \
  --artifact-kind plant-case-history
```

Replace the artifact kind and required role with the exact site-approved scope. The verifier supports the roles and artifact kinds listed in its usage output. Treat the IDs as declarations until the site checks its protected principal crosswalk.

## Readiness checklist

Before enabling signer attestations in a site workflow, confirm that:

- A site owner approved purposes, signer roles, artifact kinds, data scope, retention, export, and revocation handling.
- Root-key custody, recovery, rotation, and compromise response have named owners and been rehearsed.
- Principal IDs map to authorized people only in a protected site-controlled system.
- Every verifier receives the root fingerprint and latest policy digest through an independently authenticated channel.
- Verifiers fail closed on expired policy, stale digest, unknown key, revoked signer, wrong role, wrong artifact kind, tampered bytes, and root mismatch.
- Reviewers understand that this verifies a whole-file signature, not an event-level human action, source origin, trusted signing time, or plant outcome.
- No workflow implies data permission, site approval, field usefulness, or safety certification from a valid signature alone.

Until these conditions are met and tested in an authorized site process, use signatures only as local cryptographic provenance and continue to label signer identity and authorization unverified.
