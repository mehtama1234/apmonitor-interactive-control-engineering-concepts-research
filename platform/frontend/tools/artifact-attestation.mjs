#!/usr/bin/env node
/** Create and verify detached Ed25519 attestations for offline artifacts. */

import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign as ed25519Sign,
  verify as ed25519Verify,
} from 'node:crypto';
import { constants as fsConstants } from 'node:fs';
import { chmod, lstat, open, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ATTESTATION_SCHEMA = 'control-os.artifact-attestation.v2';
export const ROLE_ATTESTATION_SCHEMA = 'control-os.artifact-attestation.v3';
const DOMAIN_V2 = Buffer.from('CONTROL-OS-ARTIFACT-ATTESTATION-V2\n', 'utf8');
const DOMAIN_V3 = Buffer.from('CONTROL-OS-ARTIFACT-ATTESTATION-V3\n', 'utf8');
const SHA256_RE = /^[a-f0-9]{64}$/;
const MAX_SIGNER_POLICY_BYTES = 2 * 1024 * 1024;
const MAX_KEY_FILE_BYTES = 64 * 1024;
const MAX_ATTESTATION_BYTES = 64 * 1024;
export const ARTIFACT_KINDS = Object.freeze([
  'plant-case-bundle',
  'plant-case-history',
  'casebook-archive',
  'plant-case-audit-archive',
  'casebook-audit-archive',
  'shadow-study-envelope',
  'shadow-study-audit-package',
  'offline-release-manifest',
  'signer-policy',
  'other',
]);
export const SIGNER_ROLES = Object.freeze([
  'case-author',
  'study-reviewer',
  'study-adjudicator',
  'site-approver',
  'release-publisher',
]);

function keyFingerprint(publicKey) {
  const der = publicKey.export({ type: 'spki', format: 'der' });
  return createHash('sha256').update(der).digest('hex');
}

function attestationMessage(fileName, artifactKind, digest, schema = ATTESTATION_SCHEMA, signerRole = null) {
  if (typeof fileName !== 'string' || !fileName || fileName.includes('\n') || fileName.includes('\r')) {
    throw new Error('Artifact name is invalid.');
  }
  if (!ARTIFACT_KINDS.includes(artifactKind)) throw new Error('Artifact kind is invalid.');
  if (!SHA256_RE.test(digest)) throw new Error('Artifact SHA-256 is invalid.');
  if (schema === ATTESTATION_SCHEMA && signerRole === null) {
    return Buffer.concat([DOMAIN_V2, Buffer.from(`${artifactKind}\n${fileName}\n${digest}\n`, 'utf8')]);
  }
  if (schema !== ROLE_ATTESTATION_SCHEMA || !SIGNER_ROLES.includes(signerRole)) {
    throw new Error('Attestation schema and signer role are invalid.');
  }
  return Buffer.concat([DOMAIN_V3, Buffer.from(`${artifactKind}\n${signerRole}\n${fileName}\n${digest}\n`, 'utf8')]);
}

async function requireRegularFile(filePath, label) {
  let info;
  try {
    info = await lstat(filePath);
  } catch (error) {
    throw new Error(`${label} does not exist or cannot be read.`);
  }
  if (info.isSymbolicLink() || !info.isFile()) throw new Error(`${label} must be a regular, non-symbolic-link file.`);
}

async function openRegularFile(filePath, label) {
  let handle;
  try {
    const flags = fsConstants.O_RDONLY | (fsConstants.O_NOFOLLOW ?? 0) | (fsConstants.O_NONBLOCK ?? 0);
    handle = await open(filePath, flags);
    if (!(await handle.stat()).isFile()) throw new Error(`${label} must be a regular, non-symbolic-link file.`);
    return handle;
  } catch (error) {
    await handle?.close().catch(() => {});
    if (error?.code === 'ELOOP') throw new Error(`${label} must be a regular, non-symbolic-link file.`);
    if (error instanceof Error && error.message.includes('must be a regular')) throw error;
    throw new Error(`${label} does not exist, is not a regular file, or cannot be read.`);
  }
}

async function readSignerPolicyBytes(policyPath) {
  return readBoundedRegularFile(policyPath, 'Signer policy', MAX_SIGNER_POLICY_BYTES);
}

async function readBoundedRegularFile(filePath, label, maximumBytes) {
  const handle = await openRegularFile(filePath, label);
  try {
    if ((await handle.stat()).size > maximumBytes) throw new Error(`${label} must be no larger than ${maximumBytes} bytes.`);
    const bytes = await handle.readFile();
    if (bytes.length > maximumBytes) throw new Error(`${label} must be no larger than ${maximumBytes} bytes.`);
    return bytes;
  } finally {
    await handle.close();
  }
}

export async function sha256File(filePath) {
  const handle = await openRegularFile(filePath, 'Artifact');
  try {
    const hash = createHash('sha256');
    for await (const chunk of handle.createReadStream({ autoClose: false })) hash.update(chunk);
    return hash.digest('hex');
  } finally {
    await handle.close();
  }
}

function readPassphrase(environmentVariable) {
  if (typeof environmentVariable !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(environmentVariable)) {
    throw new Error('--passphrase-env must name an environment variable.');
  }
  const value = process.env[environmentVariable];
  if (typeof value !== 'string' || value.length < 16) {
    throw new Error(`Environment variable ${environmentVariable} must contain a passphrase of at least 16 characters.`);
  }
  return value;
}

export async function generateKeyPair(privatePath, publicPath, passphrase) {
  if (typeof passphrase !== 'string' || passphrase.length < 16) {
    throw new Error('Signing-key passphrase must contain at least 16 characters.');
  }
  if (path.resolve(privatePath) === path.resolve(publicPath)) throw new Error('Private and public key paths must differ.');
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const privatePem = privateKey.export({
    type: 'pkcs8',
    format: 'pem',
    cipher: 'aes-256-cbc',
    passphrase,
  });
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' });
  let privateCreated = false;
  try {
    await writeFile(privatePath, privatePem, { flag: 'wx', mode: 0o600 });
    privateCreated = true;
    await chmod(privatePath, 0o600);
    await writeFile(publicPath, publicPem, { flag: 'wx', mode: 0o644 });
  } catch (error) {
    if (privateCreated) {
      const { unlink } = await import('node:fs/promises');
      await unlink(privatePath).catch(() => {});
    }
    if (error.code === 'EEXIST') throw new Error('Refusing to overwrite an existing key file.');
    throw error;
  }
  return { keyFingerprint: keyFingerprint(publicKey) };
}

export async function signArtifact({ artifactPath, privateKeyPath, passphrase, artifactKind = 'other', signerRole, attestationPath }) {
  await requireRegularFile(artifactPath, 'Artifact');
  await requireRegularFile(privateKeyPath, 'Private key');
  let validatedPolicyBytes;
  if (artifactKind === 'signer-policy') {
    validatedPolicyBytes = await readSignerPolicyBytes(artifactPath);
    validateSignerPolicyBytes(validatedPolicyBytes);
  }
  const artifact = path.resolve(artifactPath);
  const output = path.resolve(attestationPath ?? `${artifactPath}.attestation.json`);
  if (artifact === output || path.resolve(privateKeyPath) === output) {
    throw new Error('Attestation output must not replace the artifact or private key.');
  }
  const privatePem = (await readBoundedRegularFile(privateKeyPath, 'Private key', MAX_KEY_FILE_BYTES)).toString('utf8');
  if (!privatePem.includes('-----BEGIN ENCRYPTED PRIVATE KEY-----')) {
    throw new Error('Private key must be encrypted PKCS#8 PEM.');
  }
  const privateKey = createPrivateKey({ key: privatePem, format: 'pem', passphrase });
  if (privateKey.asymmetricKeyType !== 'ed25519') throw new Error('Private key must be Ed25519.');
  const publicKey = createPublicKey(privateKey);
  const digest = validatedPolicyBytes
    ? createHash('sha256').update(validatedPolicyBytes).digest('hex')
    : await sha256File(artifactPath);
  if (!ARTIFACT_KINDS.includes(artifactKind)) throw new Error('Artifact kind is invalid.');
  if (signerRole !== undefined && !SIGNER_ROLES.includes(signerRole)) throw new Error('Signer role is invalid.');
  const schema = signerRole === undefined ? ATTESTATION_SCHEMA : ROLE_ATTESTATION_SCHEMA;
  const envelope = {
    schema,
    algorithm: 'Ed25519',
    artifact_kind: artifactKind,
    ...(signerRole === undefined ? {} : { signer_role: signerRole }),
    artifact: path.basename(artifactPath),
    artifact_sha256: digest,
    key_fingerprint_sha256: keyFingerprint(publicKey),
    signature_base64: ed25519Sign(null, attestationMessage(path.basename(artifactPath), artifactKind, digest, schema, signerRole ?? null), privateKey).toString('base64'),
  };
  if (await sha256File(artifactPath) !== digest) throw new Error('Artifact changed while it was being signed.');
  await writeFile(output, `${JSON.stringify(envelope, null, 2)}\n`, { flag: 'wx', mode: 0o644 });
  return { status: 'signed', artifact: envelope.artifact, artifact_kind: artifactKind, ...(signerRole ? { signer_role: signerRole } : {}), artifact_sha256: digest,
    key_fingerprint_sha256: envelope.key_fingerprint_sha256, attestation: output };
}

async function readAttestation(artifactPath, attestationPath) {
  const sidecar = attestationPath ?? `${artifactPath}.attestation.json`;
  let envelope;
  const sidecarBytes = await readBoundedRegularFile(sidecar, 'Attestation', MAX_ATTESTATION_BYTES);
  try {
    envelope = JSON.parse(sidecarBytes.toString('utf8'));
  } catch {
    throw new Error('Attestation is not valid JSON.');
  }
  const v2Fields = ['algorithm', 'artifact', 'artifact_kind', 'artifact_sha256', 'key_fingerprint_sha256', 'schema', 'signature_base64'];
  const v3Fields = [...v2Fields, 'signer_role'];
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope) ||
      ![ATTESTATION_SCHEMA, ROLE_ATTESTATION_SCHEMA].includes(envelope.schema) ||
      Object.keys(envelope).sort().join(',') !== (envelope.schema === ATTESTATION_SCHEMA ? v2Fields : v3Fields).sort().join(',')) {
    throw new Error('Attestation fields are invalid.');
  }
  if (envelope.algorithm !== 'Ed25519' ||
      (envelope.schema === ROLE_ATTESTATION_SCHEMA && !SIGNER_ROLES.includes(envelope.signer_role))) {
    throw new Error('Unsupported attestation schema or signature algorithm.');
  }
  const name = path.basename(artifactPath);
  if (envelope.artifact !== name || !ARTIFACT_KINDS.includes(envelope.artifact_kind) ||
      !SHA256_RE.test(envelope.artifact_sha256) || !SHA256_RE.test(envelope.key_fingerprint_sha256)) {
    throw new Error('Attestation artifact identity or digest is invalid.');
  }
  if (typeof envelope.signature_base64 !== 'string') throw new Error('Attestation signature encoding is invalid.');
  const signature = Buffer.from(envelope.signature_base64, 'base64');
  if (!signature.length || signature.toString('base64') !== envelope.signature_base64) {
    throw new Error('Attestation signature encoding is invalid.');
  }
  return envelope;
}

async function verifyWithPublicKey({ artifactPath, publicKey, expectedFingerprint, expectedArtifactKind, attestationPath }) {
  await requireRegularFile(artifactPath, 'Artifact');
  const envelope = await readAttestation(artifactPath, attestationPath);
  const name = path.basename(artifactPath);
  if (expectedArtifactKind !== undefined) {
    if (!ARTIFACT_KINDS.includes(expectedArtifactKind)) throw new Error('--artifact-kind is invalid.');
    if (envelope.artifact_kind !== expectedArtifactKind) {
      throw new Error('Attestation artifact kind does not match the requested verification scope.');
    }
  }
  const signature = Buffer.from(envelope.signature_base64, 'base64');
  if (publicKey.asymmetricKeyType !== 'ed25519') throw new Error('Trusted public key must be Ed25519.');
  const fingerprint = keyFingerprint(publicKey);
  if (typeof expectedFingerprint !== 'string' || !SHA256_RE.test(expectedFingerprint)) {
    throw new Error('--expected-key-fingerprint must be the independently trusted 64-character SHA-256 fingerprint.');
  }
  if (fingerprint !== expectedFingerprint) throw new Error('Trusted public key does not match the independently pinned fingerprint.');
  if (fingerprint !== envelope.key_fingerprint_sha256) throw new Error('Attestation was not signed by the supplied trusted key.');
  const actualDigest = await sha256File(artifactPath);
  if (actualDigest !== envelope.artifact_sha256) throw new Error('Artifact bytes do not match the signed SHA-256.');
  if (!ed25519Verify(null, attestationMessage(name, envelope.artifact_kind, actualDigest,
    envelope.schema, envelope.signer_role ?? null), publicKey, signature)) {
    throw new Error('Artifact signature is invalid.');
  }
  return { status: 'verified', artifact: name, artifact_kind: envelope.artifact_kind,
    ...(envelope.signer_role ? { signer_role: envelope.signer_role } : {}),
    artifact_sha256: actualDigest, key_fingerprint_sha256: fingerprint,
    trust_limit: 'Cryptographic verification proves possession of the private key for this pinned fingerprint; the operator must separately establish who controls that key and what they are authorized to attest.' };
}

export async function verifyArtifact({ artifactPath, publicKeyPath, expectedFingerprint, expectedArtifactKind, attestationPath }) {
  const publicKey = createPublicKey(await readBoundedRegularFile(publicKeyPath, 'Trusted public key', MAX_KEY_FILE_BYTES));
  return verifyWithPublicKey({ artifactPath, publicKey, expectedFingerprint, expectedArtifactKind, attestationPath });
}

function policyTimestamp(value, label) {
  if (typeof value !== 'string') throw new Error(`Signer policy ${label} must be an ISO-8601 UTC timestamp.`);
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString().replace('.000Z', 'Z') !== value) {
    throw new Error(`Signer policy ${label} must be canonical ISO-8601 UTC.`);
  }
  return parsed;
}

function policyIdentifier(value, label) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value)) {
    throw new Error(`Signer policy ${label} is invalid.`);
  }
  return value;
}

export function validateSignerPolicy(policy, now = Date.now()) {
  if (!Number.isSafeInteger(now) || now < 0) throw new Error('Signer policy evaluation time is invalid.');
  const policyFields = ['schema', 'policy_id', 'version', 'issued_at', 'expires_at', 'signers'];
  if (!policy || typeof policy !== 'object' || Array.isArray(policy) ||
      Object.keys(policy).sort().join(',') !== policyFields.sort().join(',')) {
    throw new Error('Signer policy fields are invalid.');
  }
  if (policy.schema !== 'control-os.signer-policy.v1') throw new Error('Unsupported signer policy schema.');
  const policyId = policyIdentifier(policy.policy_id, 'policy_id');
  if (!Number.isSafeInteger(policy.version) || policy.version < 1) throw new Error('Signer policy version must be a positive integer.');
  const issuedAt = policyTimestamp(policy.issued_at, 'issued_at');
  const expiresAt = policyTimestamp(policy.expires_at, 'expires_at');
  if (expiresAt <= issuedAt || issuedAt > now || now >= expiresAt) throw new Error('Signer policy is not currently valid.');
  if (!Array.isArray(policy.signers) || policy.signers.length === 0 || policy.signers.length > 256) {
    throw new Error('Signer policy must contain between 1 and 256 signers.');
  }
  const fingerprints = new Set();
  const signers = [];
  const signerFields = [
    'principal_id', 'key_fingerprint_sha256', 'public_key_pem', 'roles', 'artifact_kinds',
    'status', 'valid_from', 'valid_until', 'revoked_at',
  ].sort().join(',');
  for (const signer of policy.signers) {
    if (!signer || typeof signer !== 'object' || Array.isArray(signer) ||
        Object.keys(signer).sort().join(',') !== signerFields) {
      throw new Error('Signer policy entry fields are invalid.');
    }
    const principalId = policyIdentifier(signer.principal_id, 'principal_id');
    if (typeof signer.key_fingerprint_sha256 !== 'string' || !SHA256_RE.test(signer.key_fingerprint_sha256) ||
        fingerprints.has(signer.key_fingerprint_sha256)) {
      throw new Error('Signer policy fingerprints must be unique SHA-256 values.');
    }
    fingerprints.add(signer.key_fingerprint_sha256);
    if (typeof signer.public_key_pem !== 'string' || !signer.public_key_pem.includes('-----BEGIN PUBLIC KEY-----')) {
      throw new Error('Signer policy public key is invalid.');
    }
    let publicKey;
    try {
      publicKey = createPublicKey(signer.public_key_pem);
    } catch {
      throw new Error('Signer policy public key cannot be parsed.');
    }
    if (publicKey.asymmetricKeyType !== 'ed25519' || keyFingerprint(publicKey) !== signer.key_fingerprint_sha256) {
      throw new Error('Signer policy public key does not match its Ed25519 fingerprint.');
    }
    if (!Array.isArray(signer.roles) || signer.roles.length === 0 ||
        signer.roles.some((role) => !SIGNER_ROLES.includes(role)) || new Set(signer.roles).size !== signer.roles.length) {
      throw new Error('Signer policy roles are invalid.');
    }
    if (!Array.isArray(signer.artifact_kinds) || signer.artifact_kinds.length === 0 ||
        signer.artifact_kinds.some((kind) => !ARTIFACT_KINDS.includes(kind)) || new Set(signer.artifact_kinds).size !== signer.artifact_kinds.length) {
      throw new Error('Signer policy artifact kinds are invalid.');
    }
    if (!['active', 'revoked'].includes(signer.status)) throw new Error('Signer policy status is invalid.');
    const validFrom = policyTimestamp(signer.valid_from, 'signer.valid_from');
    const validUntil = policyTimestamp(signer.valid_until, 'signer.valid_until');
    if (validUntil <= validFrom || validFrom < issuedAt || validUntil > expiresAt) {
      throw new Error('Signer validity must fit within the policy validity window.');
    }
    let revokedAt = null;
    if (signer.status === 'revoked') {
      revokedAt = policyTimestamp(signer.revoked_at, 'signer.revoked_at');
      if (revokedAt < issuedAt || revokedAt > expiresAt) throw new Error('Signer revocation time is outside the policy window.');
    } else if (signer.revoked_at !== null) {
      throw new Error('An active signer must have null revoked_at.');
    }
    signers.push({ principalId, keyFingerprint: signer.key_fingerprint_sha256, publicKey,
      roles: signer.roles, artifactKinds: signer.artifact_kinds, status: signer.status,
      validFrom, validUntil, revokedAt });
  }
  return { policyId, version: policy.version, issuedAt, expiresAt, signers };
}

export async function checkSignerPolicyFile(policyPath, now = Date.now()) {
  const policyBytes = await readSignerPolicyBytes(policyPath);
  const policy = validateSignerPolicyBytes(policyBytes, now);
  const activeSigners = policy.signers.filter((signer) => signer.status === 'active').length;
  return { status: 'valid', policy_id: policy.policyId, policy_version: policy.version,
    issued_at: new Date(policy.issuedAt).toISOString().replace('.000Z', 'Z'),
    expires_at: new Date(policy.expiresAt).toISOString().replace('.000Z', 'Z'),
    signer_count: policy.signers.length, active_signer_count: activeSigners,
    revoked_signer_count: policy.signers.length - activeSigners,
    policy_sha256: createHash('sha256').update(policyBytes).digest('hex'),
    validation_scope: 'Structural, key-fingerprint, signer-scope, and current policy-window checks passed. This does not verify the root signature or establish site approval.' };
}

function validateSignerPolicyBytes(policyBytes, now = Date.now()) {
  if (!Buffer.isBuffer(policyBytes) || policyBytes.length > MAX_SIGNER_POLICY_BYTES) {
    throw new Error('Signer policy must be no larger than 2 MiB.');
  }
  let record;
  try {
    record = JSON.parse(policyBytes.toString('utf8'));
  } catch {
    throw new Error('Signer policy is not valid JSON.');
  }
  return validateSignerPolicy(record, now);
}

export async function verifyArtifactWithPolicy({ artifactPath, policyPath, policyAttestationPath,
  policyRootPublicKeyPath, expectedPolicyRootFingerprint, expectedPolicySha256,
  requiredRole, expectedArtifactKind, attestationPath, now = Date.now() }) {
  const policyBytes = await readSignerPolicyBytes(policyPath);
  const policyDigest = createHash('sha256').update(policyBytes).digest('hex');
  if (typeof expectedPolicySha256 !== 'string' || !SHA256_RE.test(expectedPolicySha256) || policyDigest !== expectedPolicySha256) {
    throw new Error('Signer policy does not match the independently pinned SHA-256.');
  }
  const policy = validateSignerPolicyBytes(policyBytes, now);
  if (!SIGNER_ROLES.includes(requiredRole)) throw new Error('Required signer role is invalid.');
  if (!ARTIFACT_KINDS.includes(expectedArtifactKind) || expectedArtifactKind === 'signer-policy') {
    throw new Error('Expected artifact kind is invalid for signer verification.');
  }
  await verifyArtifact({ artifactPath: policyPath, publicKeyPath: policyRootPublicKeyPath,
    expectedFingerprint: expectedPolicyRootFingerprint, expectedArtifactKind: 'signer-policy',
    attestationPath: policyAttestationPath });
  const envelope = await readAttestation(artifactPath, attestationPath);
  if (envelope.schema !== ROLE_ATTESTATION_SCHEMA) throw new Error('Policy verification requires a role-bearing v3 artifact signature.');
  const signer = policy.signers.find((candidate) => candidate.keyFingerprint === envelope.key_fingerprint_sha256);
  if (!signer) throw new Error('Artifact signing key is absent from the trusted signer policy.');
  if (signer.status !== 'active') throw new Error('Artifact signing key is revoked.');
  if (now < signer.validFrom || now >= signer.validUntil) throw new Error('Artifact signing key is outside its validity window.');
  const verified = await verifyWithPublicKey({ artifactPath, publicKey: signer.publicKey,
    expectedFingerprint: signer.keyFingerprint, expectedArtifactKind, attestationPath });
  if (verified.signer_role !== requiredRole) throw new Error('Artifact signature does not bind the required signer role.');
  if (!signer.roles.includes(requiredRole)) throw new Error('Signer policy does not authorize the required role.');
  if (!signer.artifactKinds.includes(expectedArtifactKind)) throw new Error('Signer policy does not authorize this artifact kind.');
  return { ...verified, signer_principal_id: signer.principalId, signer_role: requiredRole,
    policy_id: policy.policyId, policy_version: policy.version, policy_sha256: policyDigest,
    trust_limit: 'The pinned policy root authorized this principal identifier, role, artifact kind, and key fingerprint; the verifier still relies on the operator to establish and govern the root key and principal mapping.' };
}

function usage() {
  return `Usage:\n  node --experimental-strip-types tools/artifact-attestation.mjs keygen --private-key FILE --public-key FILE --passphrase-env NAME\n  node --experimental-strip-types tools/artifact-attestation.mjs sign --artifact FILE --artifact-kind KIND --private-key FILE --passphrase-env NAME [--signer-role ROLE] [--attestation FILE]\n  node --experimental-strip-types tools/artifact-attestation.mjs verify --artifact FILE --trusted-public-key FILE --expected-key-fingerprint SHA256 [--artifact-kind KIND] [--attestation FILE]\n  node --experimental-strip-types tools/artifact-attestation.mjs check-policy --policy FILE\n  node --experimental-strip-types tools/artifact-attestation.mjs verify-policy --artifact FILE --policy FILE --policy-attestation FILE --policy-root-public-key FILE --expected-policy-root-fingerprint SHA256 --expected-policy-sha256 SHA256 --required-role ROLE --artifact-kind KIND [--attestation FILE]\n  artifact kinds: ${ARTIFACT_KINDS.join(', ')}\n  signer roles: ${SIGNER_ROLES.join(', ')}\n`;
}

function parseOptions(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const key = args[index];
    if (!key.startsWith('--') || index + 1 >= args.length || args[index + 1].startsWith('--')) {
      throw new Error(`Invalid option near ${key}.`);
    }
    if (Object.hasOwn(options, key)) throw new Error(`Repeated option: ${key}`);
    options[key] = args[++index];
  }
  return options;
}

async function main(argv) {
  const [command, ...rest] = argv;
  const options = parseOptions(rest);
  const required = (...keys) => {
    for (const key of keys) if (!options[key]) throw new Error(`Missing required option ${key}.`);
  };
  if (command === 'keygen') {
    required('--private-key', '--public-key', '--passphrase-env');
    const result = await generateKeyPair(options['--private-key'], options['--public-key'], readPassphrase(options['--passphrase-env']));
    console.log(JSON.stringify({ status: 'created', ...result, public_key: path.resolve(options['--public-key']) }, null, 2));
  } else if (command === 'sign') {
    required('--artifact', '--private-key', '--passphrase-env');
    console.log(JSON.stringify(await signArtifact({ artifactPath: options['--artifact'], privateKeyPath: options['--private-key'],
      passphrase: readPassphrase(options['--passphrase-env']), artifactKind: options['--artifact-kind'] ?? 'other',
      signerRole: options['--signer-role'],
      attestationPath: options['--attestation'] }), null, 2));
  } else if (command === 'verify') {
    required('--artifact', '--trusted-public-key', '--expected-key-fingerprint');
    console.log(JSON.stringify(await verifyArtifact({ artifactPath: options['--artifact'], publicKeyPath: options['--trusted-public-key'],
      expectedFingerprint: options['--expected-key-fingerprint'],
      expectedArtifactKind: options['--artifact-kind'],
      attestationPath: options['--attestation'] }), null, 2));
  } else if (command === 'check-policy') {
    required('--policy');
    console.log(JSON.stringify(await checkSignerPolicyFile(options['--policy']), null, 2));
  } else if (command === 'verify-policy') {
    required('--artifact', '--policy', '--policy-attestation', '--policy-root-public-key',
      '--expected-policy-root-fingerprint', '--expected-policy-sha256', '--required-role', '--artifact-kind');
    console.log(JSON.stringify(await verifyArtifactWithPolicy({ artifactPath: options['--artifact'],
      policyPath: options['--policy'], policyAttestationPath: options['--policy-attestation'],
      policyRootPublicKeyPath: options['--policy-root-public-key'],
      expectedPolicyRootFingerprint: options['--expected-policy-root-fingerprint'],
      expectedPolicySha256: options['--expected-policy-sha256'], requiredRole: options['--required-role'],
      expectedArtifactKind: options['--artifact-kind'], attestationPath: options['--attestation'] }), null, 2));
  } else {
    throw new Error(usage().trim());
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(JSON.stringify({ status: 'invalid', error: error.message }));
    process.exitCode = 1;
  });
}
