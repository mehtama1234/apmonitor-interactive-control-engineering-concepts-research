import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { ARTIFACT_KINDS, ROLE_ATTESTATION_SCHEMA, SIGNER_ROLES, generateKeyPair, signArtifact,
  checkSignerPolicyFile, validateSignerPolicy, verifyArtifact, verifyArtifactWithPolicy } from '../tools/artifact-attestation.mjs';

const PASSPHRASE = 'test-only-passphrase-not-for-production';
const TOOL = fileURLToPath(new URL('../tools/artifact-attestation.mjs', import.meta.url));

test('published attestation and signer-policy schemas match the verifier contract', async () => {
  const schemaPath = (name) => new URL(`../../schemas/${name}`, import.meta.url);
  const readSchema = async (name) => JSON.parse(await readFile(schemaPath(name), 'utf8'));
  const v2 = await readSchema('artifact-attestation-v2.schema.json');
  const v3 = await readSchema('artifact-attestation-v3.schema.json');
  const policy = await readSchema('signer-policy-v1.schema.json');
  assert.equal(v2.properties.schema.const, 'control-os.artifact-attestation.v2');
  assert.equal(v3.properties.schema.const, ROLE_ATTESTATION_SCHEMA);
  assert.deepEqual(v2.$defs.artifactKind.enum, ARTIFACT_KINDS);
  assert.deepEqual(v3.$defs.artifactKind.enum, ARTIFACT_KINDS);
  assert.deepEqual(v3.$defs.signerRole.enum, SIGNER_ROLES);
  assert.deepEqual(policy.properties.signers.items.$ref, '#/$defs/signer');
  assert.deepEqual(policy.$defs.artifactKind.enum, ARTIFACT_KINDS);
  assert.deepEqual(policy.$defs.signerRole.enum, SIGNER_ROLES);
  assert.equal(v2.additionalProperties, false);
  assert.equal(v3.additionalProperties, false);
  assert.equal(policy.additionalProperties, false);
});

async function fixture(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'control-os-attestation-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const artifact = path.join(directory, 'plant-casebook-audit.zip');
  const privateKey = path.join(directory, 'signing-key.pem');
  const publicKey = path.join(directory, 'trusted-key.pem');
  const attestation = path.join(directory, 'plant-casebook-audit.attestation.json');
  await writeFile(artifact, Buffer.from('deterministic local audit package\n'));
  const generated = await generateKeyPair(privateKey, publicKey, PASSPHRASE);
  return { directory, artifact, privateKey, publicKey, attestation, generated };
}

test('generates a protected encrypted Ed25519 key and verifies a detached artifact attestation', async (t) => {
  const f = await fixture(t);
  assert.match(await readFile(f.privateKey, 'utf8'), /ENCRYPTED PRIVATE KEY/);
  assert.equal((await stat(f.privateKey)).mode & 0o777, 0o600);
  const signed = await signArtifact({ artifactPath: f.artifact, privateKeyPath: f.privateKey,
    passphrase: PASSPHRASE, artifactKind: 'casebook-audit-archive', attestationPath: f.attestation });
  assert.equal(signed.status, 'signed');
  assert.equal(signed.key_fingerprint_sha256, f.generated.keyFingerprint);
  const verified = await verifyArtifact({ artifactPath: f.artifact, publicKeyPath: f.publicKey,
    expectedFingerprint: f.generated.keyFingerprint, expectedArtifactKind: 'casebook-audit-archive', attestationPath: f.attestation });
  assert.equal(verified.status, 'verified');
  assert.equal(verified.artifact_kind, 'casebook-audit-archive');
  assert.equal(verified.key_fingerprint_sha256, f.generated.keyFingerprint);
  assert.match(verified.trust_limit, /pinned fingerprint/);
});

test('rejects changed bytes and an artifact renamed after signing', async (t) => {
  const f = await fixture(t);
  await signArtifact({ artifactPath: f.artifact, privateKeyPath: f.privateKey,
    passphrase: PASSPHRASE, artifactKind: 'plant-case-bundle', attestationPath: f.attestation });
  await assert.rejects(verifyArtifact({ artifactPath: f.artifact, publicKeyPath: f.publicKey,
    expectedFingerprint: f.generated.keyFingerprint, expectedArtifactKind: 'plant-case-history', attestationPath: f.attestation }),
    /kind does not match/);
  const originalEnvelope = JSON.parse(await readFile(f.attestation, 'utf8'));
  await writeFile(f.attestation, `${JSON.stringify({ ...originalEnvelope, artifact_kind: 'plant-case-history' }, null, 2)}\n`);
  await assert.rejects(verifyArtifact({ artifactPath: f.artifact, publicKeyPath: f.publicKey,
    expectedFingerprint: f.generated.keyFingerprint, attestationPath: f.attestation }), /signature is invalid/);
  await writeFile(f.attestation, `${JSON.stringify(originalEnvelope, null, 2)}\n`);
  await writeFile(f.artifact, 'changed bytes');
  await assert.rejects(verifyArtifact({ artifactPath: f.artifact, publicKeyPath: f.publicKey,
    expectedFingerprint: f.generated.keyFingerprint, attestationPath: f.attestation }),
    /bytes do not match/);
  await writeFile(f.artifact, 'deterministic local audit package\n');
  const renamed = path.join(f.directory, 'renamed.zip');
  await writeFile(renamed, await readFile(f.artifact));
  await assert.rejects(verifyArtifact({ artifactPath: renamed, publicKeyPath: f.publicKey,
    expectedFingerprint: f.generated.keyFingerprint, attestationPath: f.attestation }),
    /identity or digest/);
});

test('rejects an untrusted public key and refuses to overwrite keys or attestations', async (t) => {
  const f = await fixture(t);
  const otherPrivate = path.join(f.directory, 'other-private.pem');
  const otherPublic = path.join(f.directory, 'other-public.pem');
  await generateKeyPair(otherPrivate, otherPublic, PASSPHRASE);
  await signArtifact({ artifactPath: f.artifact, privateKeyPath: f.privateKey,
    passphrase: PASSPHRASE, artifactKind: 'casebook-archive', attestationPath: f.attestation });
  await assert.rejects(verifyArtifact({ artifactPath: f.artifact, publicKeyPath: otherPublic,
    expectedFingerprint: f.generated.keyFingerprint, attestationPath: f.attestation }),
    /independently pinned fingerprint/);
  await assert.rejects(signArtifact({ artifactPath: f.artifact, privateKeyPath: f.privateKey,
    passphrase: PASSPHRASE, attestationPath: f.attestation }), /EEXIST|already exists/);
  await assert.rejects(generateKeyPair(otherPrivate, path.join(f.directory, 'another-public.pem'), PASSPHRASE),
    /overwrite/);
  const unencryptedPrivate = path.join(f.directory, 'unencrypted.pem');
  const { generateKeyPairSync } = await import('node:crypto');
  await writeFile(unencryptedPrivate, generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'pem' }));
  await assert.rejects(signArtifact({ artifactPath: f.artifact, privateKeyPath: unencryptedPrivate,
    passphrase: PASSPHRASE, attestationPath: path.join(f.directory, 'unencrypted.attestation.json') }), /must be encrypted/);
});

test('rejects symlinks for artifacts, trusted keys, and detached attestations', async (t) => {
  const f = await fixture(t);
  await signArtifact({ artifactPath: f.artifact, privateKeyPath: f.privateKey,
    passphrase: PASSPHRASE, artifactKind: 'plant-case-bundle', attestationPath: f.attestation });
  const linkedArtifact = path.join(f.directory, 'linked-case.json');
  const linkedPublicKey = path.join(f.directory, 'linked-trusted-key.pem');
  const linkedAttestation = path.join(f.directory, 'linked-attestation.json');
  const linkedPolicy = path.join(f.directory, 'linked-policy.json');
  await symlink(f.artifact, linkedArtifact);
  await symlink(f.publicKey, linkedPublicKey);
  await symlink(f.attestation, linkedAttestation);
  await symlink(f.artifact, linkedPolicy);
  await assert.rejects(verifyArtifact({ artifactPath: linkedArtifact, publicKeyPath: f.publicKey,
    expectedFingerprint: f.generated.keyFingerprint, attestationPath: f.attestation }), /regular, non-symbolic-link/);
  await assert.rejects(verifyArtifact({ artifactPath: f.artifact, publicKeyPath: linkedPublicKey,
    expectedFingerprint: f.generated.keyFingerprint, attestationPath: f.attestation }), /regular, non-symbolic-link/);
  await assert.rejects(verifyArtifact({ artifactPath: f.artifact, publicKeyPath: f.publicKey,
    expectedFingerprint: f.generated.keyFingerprint, attestationPath: linkedAttestation }), /regular, non-symbolic-link/);
  await assert.rejects(checkSignerPolicyFile(linkedPolicy), /regular, non-symbolic-link/);
});

test('bounds trusted key, private key, and attestation input sizes', async (t) => {
  const f = await fixture(t);
  await signArtifact({ artifactPath: f.artifact, privateKeyPath: f.privateKey,
    passphrase: PASSPHRASE, artifactKind: 'plant-case-bundle', attestationPath: f.attestation });
  const oversizedKey = path.join(f.directory, 'oversized-public.pem');
  const oversizedPrivateKey = path.join(f.directory, 'oversized-private.pem');
  const oversizedAttestation = path.join(f.directory, 'oversized-attestation.json');
  await writeFile(oversizedKey, 'x'.repeat(65_537));
  await writeFile(oversizedPrivateKey, 'x'.repeat(65_537));
  await writeFile(oversizedAttestation, 'x'.repeat(65_537));
  await assert.rejects(verifyArtifact({ artifactPath: f.artifact, publicKeyPath: oversizedKey,
    expectedFingerprint: f.generated.keyFingerprint, attestationPath: f.attestation }), /Trusted public key must be no larger than 65536 bytes/);
  await assert.rejects(signArtifact({ artifactPath: f.artifact, privateKeyPath: oversizedPrivateKey,
    passphrase: PASSPHRASE, artifactKind: 'plant-case-bundle',
    attestationPath: path.join(f.directory, 'oversized-key.attestation.json') }), /Private key must be no larger than 65536 bytes/);
  await assert.rejects(verifyArtifact({ artifactPath: f.artifact, publicKeyPath: f.publicKey,
    expectedFingerprint: f.generated.keyFingerprint, attestationPath: oversizedAttestation }), /Attestation must be no larger than 65536 bytes/);
});

test('rejects short passphrases and malformed attestation JSON', async (t) => {
  const f = await fixture(t);
  await assert.rejects(generateKeyPair(path.join(f.directory, 'short.pem'), path.join(f.directory, 'short.pub'), 'short'),
    /at least 16/);
  await assert.rejects(signArtifact({ artifactPath: f.artifact, privateKeyPath: f.privateKey,
    passphrase: PASSPHRASE, artifactKind: 'unapproved-artifact-kind',
    attestationPath: path.join(f.directory, 'invalid-kind.attestation.json') }), /kind is invalid/);
  await writeFile(f.attestation, '{');
  await assert.rejects(verifyArtifact({ artifactPath: f.artifact, publicKeyPath: f.publicKey,
    expectedFingerprint: f.generated.keyFingerprint, attestationPath: f.attestation }),
    /not valid JSON/);
});

test('CLI creates, signs and verifies an artifact with an independently pinned key', async (t) => {
  const f = await fixture(t);
  await rm(f.privateKey);
  await rm(f.publicKey);
  const env = { ...process.env, CONTROL_OS_TEST_ATTESTATION_PASSPHRASE: PASSPHRASE };
  const run = (...args) => spawnSync(process.execPath, ['--experimental-strip-types', TOOL, ...args], {
    cwd: f.directory,
    env,
    encoding: 'utf8',
  });
  const generated = run('keygen', '--private-key', f.privateKey, '--public-key', f.publicKey,
    '--passphrase-env', 'CONTROL_OS_TEST_ATTESTATION_PASSPHRASE');
  assert.equal(generated.status, 0, generated.stderr);
  const keyFingerprint = JSON.parse(generated.stdout).keyFingerprint;
  const signed = run('sign', '--artifact', f.artifact, '--private-key', f.privateKey,
    '--artifact-kind', 'shadow-study-envelope', '--passphrase-env', 'CONTROL_OS_TEST_ATTESTATION_PASSPHRASE', '--attestation', f.attestation);
  assert.equal(signed.status, 0, signed.stderr);
  const verified = run('verify', '--artifact', f.artifact, '--trusted-public-key', f.publicKey,
    '--expected-key-fingerprint', keyFingerprint, '--artifact-kind', 'shadow-study-envelope', '--attestation', f.attestation);
  assert.equal(verified.status, 0, verified.stderr);
  assert.equal(JSON.parse(verified.stdout).status, 'verified');
  const unpinned = run('verify', '--artifact', f.artifact, '--trusted-public-key', f.publicKey,
    '--expected-key-fingerprint', '0'.repeat(64), '--artifact-kind', 'shadow-study-envelope', '--attestation', f.attestation);
  assert.equal(unpinned.status, 1);
  assert.match(unpinned.stderr, /independently pinned fingerprint/);
});

test('verifies a scoped signer through a root-attested, independently pinned policy', async (t) => {
  const f = await fixture(t);
  const rootPrivate = path.join(f.directory, 'root-private.pem');
  const rootPublic = path.join(f.directory, 'root-public.pem');
  const signerPrivate = path.join(f.directory, 'signer-private.pem');
  const signerPublic = path.join(f.directory, 'signer-public.pem');
  const policyPath = path.join(f.directory, 'signer-policy.json');
  const policySignature = path.join(f.directory, 'signer-policy.attestation.json');
  const root = await generateKeyPair(rootPrivate, rootPublic, PASSPHRASE);
  const signer = await generateKeyPair(signerPrivate, signerPublic, PASSPHRASE);
  const publicKeyPem = await readFile(signerPublic, 'utf8');
  const now = new Date();
  const issuedAt = new Date(now.getTime() - 60_000).toISOString().replace('.000Z', 'Z');
  const expiresAt = new Date(now.getTime() + 3_600_000).toISOString().replace('.000Z', 'Z');
  const policy = {
    schema: 'control-os.signer-policy.v1', policy_id: 'site-a-policy', version: 1,
    issued_at: issuedAt, expires_at: expiresAt,
    signers: [{ principal_id: 'reviewer-17', key_fingerprint_sha256: signer.keyFingerprint,
      public_key_pem: publicKeyPem, roles: ['study-reviewer'], artifact_kinds: ['shadow-study-envelope'],
      status: 'active', valid_from: issuedAt, valid_until: expiresAt, revoked_at: null }],
  };
  assert.throws(() => validateSignerPolicy(policy, Number.NaN), /evaluation time is invalid/);
  assert.throws(() => validateSignerPolicy(policy, Number.POSITIVE_INFINITY), /evaluation time is invalid/);
  assert.throws(() => validateSignerPolicy(policy, -1), /evaluation time is invalid/);
  await writeFile(policyPath, `${JSON.stringify(policy, null, 2)}\n`);
  const env = { ...process.env, CONTROL_OS_TEST_ATTESTATION_PASSPHRASE: PASSPHRASE };
  const preflight = spawnSync(process.execPath, ['--experimental-strip-types', TOOL, 'check-policy',
    '--policy', policyPath], { encoding: 'utf8', env });
  assert.equal(preflight.status, 0, preflight.stderr);
  const preflightResult = JSON.parse(preflight.stdout);
  assert.equal(preflightResult.status, 'valid');
  assert.equal(preflightResult.signer_count, 1);
  assert.equal(preflightResult.active_signer_count, 1);
  assert.equal(preflightResult.policy_sha256, createHash('sha256').update(await readFile(policyPath)).digest('hex'));
  const invalidPolicyPath = path.join(f.directory, 'invalid-signer-policy.json');
  await writeFile(invalidPolicyPath, `${JSON.stringify({ ...policy, version: 0 }, null, 2)}\n`);
  const invalidPreflight = spawnSync(process.execPath, ['--experimental-strip-types', TOOL, 'check-policy',
    '--policy', invalidPolicyPath], { encoding: 'utf8', env });
  assert.equal(invalidPreflight.status, 1);
  assert.match(invalidPreflight.stderr, /positive integer/);
  await assert.rejects(signArtifact({ artifactPath: invalidPolicyPath, privateKeyPath: rootPrivate,
    passphrase: PASSPHRASE, artifactKind: 'signer-policy',
    attestationPath: path.join(f.directory, 'invalid-policy.attestation.json') }), /positive integer/);
  const expiredPolicyPath = path.join(f.directory, 'expired-signer-policy.json');
  const expiredAt = new Date(Date.now() - 10_000).toISOString().replace('.000Z', 'Z');
  const expiredPolicy = { ...policy, expires_at: expiredAt,
    signers: [{ ...policy.signers[0], valid_until: expiredAt }] };
  await writeFile(expiredPolicyPath, `${JSON.stringify(expiredPolicy, null, 2)}\n`);
  const expiredPreflight = spawnSync(process.execPath, ['--experimental-strip-types', TOOL, 'check-policy',
    '--policy', expiredPolicyPath], { encoding: 'utf8', env });
  assert.equal(expiredPreflight.status, 1);
  assert.match(expiredPreflight.stderr, /not currently valid/);
  await assert.rejects(signArtifact({ artifactPath: expiredPolicyPath, privateKeyPath: rootPrivate,
    passphrase: PASSPHRASE, artifactKind: 'signer-policy',
    attestationPath: path.join(f.directory, 'expired-policy.attestation.json') }), /not currently valid/);
  await signArtifact({ artifactPath: policyPath, privateKeyPath: rootPrivate, passphrase: PASSPHRASE,
    artifactKind: 'signer-policy', attestationPath: policySignature });
  const cliSign = spawnSync(process.execPath, ['--experimental-strip-types', TOOL, 'sign',
    '--artifact', f.artifact, '--artifact-kind', 'shadow-study-envelope', '--signer-role', 'study-reviewer',
    '--private-key', signerPrivate, '--passphrase-env', 'CONTROL_OS_TEST_ATTESTATION_PASSPHRASE',
    '--attestation', f.attestation], { encoding: 'utf8', env });
  assert.equal(cliSign.status, 0, cliSign.stderr);
  assert.equal(JSON.parse(cliSign.stdout).signer_role, 'study-reviewer');
  const policyBytes = await readFile(policyPath);
  const verified = await verifyArtifactWithPolicy({ artifactPath: f.artifact, policyPath,
    policyAttestationPath: policySignature, policyRootPublicKeyPath: rootPublic,
    expectedPolicyRootFingerprint: root.keyFingerprint,
    expectedPolicySha256: createHash('sha256').update(policyBytes).digest('hex'),
    requiredRole: 'study-reviewer', expectedArtifactKind: 'shadow-study-envelope', attestationPath: f.attestation });
  assert.equal(verified.signer_principal_id, 'reviewer-17');
  assert.equal(verified.signer_role, 'study-reviewer');
  assert.match(verified.trust_limit, /operator to establish and govern the root key/);
  const policyArgs = ['verify-policy', '--artifact', f.artifact, '--policy', policyPath,
    '--policy-attestation', policySignature, '--policy-root-public-key', rootPublic,
    '--expected-policy-root-fingerprint', root.keyFingerprint,
    '--expected-policy-sha256', createHash('sha256').update(policyBytes).digest('hex'),
    '--required-role', 'study-reviewer', '--artifact-kind', 'shadow-study-envelope',
    '--attestation', f.attestation];
  const cli = spawnSync(process.execPath, ['--experimental-strip-types', TOOL, ...policyArgs], { encoding: 'utf8' });
  assert.equal(cli.status, 0, cli.stderr);
  assert.equal(JSON.parse(cli.stdout).signer_principal_id, 'reviewer-17');
  const verification = (overrides = {}) => verifyArtifactWithPolicy({ artifactPath: f.artifact, policyPath,
    policyAttestationPath: policySignature, policyRootPublicKeyPath: rootPublic,
    expectedPolicyRootFingerprint: root.keyFingerprint,
    expectedPolicySha256: createHash('sha256').update(policyBytes).digest('hex'),
    requiredRole: 'study-reviewer', expectedArtifactKind: 'shadow-study-envelope',
    attestationPath: f.attestation, ...overrides });
  await assert.rejects(verification({ expectedPolicySha256: '0'.repeat(64) }), /independently pinned SHA-256/);
  await assert.rejects(verification({ requiredRole: 'study-adjudicator' }), /does not bind the required signer role/);
  const signedRole = JSON.parse(await readFile(f.attestation, 'utf8'));
  await writeFile(f.attestation, `${JSON.stringify({ ...signedRole, signer_role: 'study-adjudicator' }, null, 2)}\n`);
  await assert.rejects(verification(), /signature is invalid/);
  await writeFile(f.attestation, `${JSON.stringify(signedRole, null, 2)}\n`);
  const casebookAttestation = path.join(f.directory, 'casebook.attestation.json');
  await signArtifact({ artifactPath: f.artifact, privateKeyPath: signerPrivate, passphrase: PASSPHRASE,
    artifactKind: 'casebook-archive', signerRole: 'study-reviewer', attestationPath: casebookAttestation });
  await assert.rejects(verification({ expectedArtifactKind: 'casebook-archive', attestationPath: casebookAttestation }),
    /does not authorize this artifact kind/);
  const adjudicatorAttestation = path.join(f.directory, 'adjudicator.attestation.json');
  await signArtifact({ artifactPath: f.artifact, privateKeyPath: signerPrivate, passphrase: PASSPHRASE,
    artifactKind: 'shadow-study-envelope', signerRole: 'study-adjudicator', attestationPath: adjudicatorAttestation });
  await assert.rejects(verification({ requiredRole: 'study-adjudicator', attestationPath: adjudicatorAttestation }),
    /does not authorize the required role/);
  await assert.rejects(verifyArtifactWithPolicy({ artifactPath: f.artifact, policyPath,
    policyAttestationPath: policySignature, policyRootPublicKeyPath: rootPublic,
    expectedPolicyRootFingerprint: '0'.repeat(64),
    expectedPolicySha256: createHash('sha256').update(policyBytes).digest('hex'),
    requiredRole: 'study-adjudicator', expectedArtifactKind: 'shadow-study-envelope', attestationPath: f.attestation }),
  /independently pinned fingerprint/);
  const revokedPolicyPath = path.join(f.directory, 'revoked-signer-policy.json');
  const revokedPolicySignature = path.join(f.directory, 'revoked-signer-policy.attestation.json');
  const revokedPolicy = { ...policy, version: 2,
    signers: [{ ...policy.signers[0], status: 'revoked',
      revoked_at: new Date().toISOString().replace('.000Z', 'Z') }] };
  await writeFile(revokedPolicyPath, `${JSON.stringify(revokedPolicy, null, 2)}\n`);
  await signArtifact({ artifactPath: revokedPolicyPath, privateKeyPath: rootPrivate, passphrase: PASSPHRASE,
    artifactKind: 'signer-policy', attestationPath: revokedPolicySignature });
  const revokedBytes = await readFile(revokedPolicyPath);
  await assert.rejects(verifyArtifactWithPolicy({ artifactPath: f.artifact, policyPath: revokedPolicyPath,
    policyAttestationPath: revokedPolicySignature, policyRootPublicKeyPath: rootPublic,
    expectedPolicyRootFingerprint: root.keyFingerprint,
    expectedPolicySha256: createHash('sha256').update(revokedBytes).digest('hex'),
    requiredRole: 'study-reviewer', expectedArtifactKind: 'shadow-study-envelope', attestationPath: f.attestation }),
  /revoked/);
});
