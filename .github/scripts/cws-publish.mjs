// Uploads a ZIP to an existing Chrome Web Store item and submits it for review,
// using the Chrome Web Store API v2 and a service-account JSON key.
//
// Env: CWS_SERVICE_ACCOUNT_JSON, CWS_PUBLISHER_ID, CWS_EXTENSION_ID, ZIP_PATH,
//      CWS_SUBMIT ("true" to submit for review after upload, default "true").
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const API = process.env.CWS_API_BASE || 'https://chromewebstore.googleapis.com';
const SCOPE = 'https://www.googleapis.com/auth/chromewebstore';

function required(name) {
  const value = (process.env[name] || '').trim();
  if (!value) {
    console.error(`::error::Missing ${name}. Add it under Settings → Secrets and variables → Actions.`);
    process.exit(1);
  }
  return value;
}

const b64url = (input) => Buffer.from(input).toString('base64url');

async function getAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: SCOPE,
    aud: serviceAccount.token_uri || 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }));
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  const signature = signer.sign(serviceAccount.private_key).toString('base64url');

  const resp = await fetch(serviceAccount.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${signature}`,
    }),
  });
  const body = await resp.json().catch(() => ({}));
  if (!resp.ok || !body.access_token) {
    throw new Error(`Could not get an access token (${resp.status}): ${JSON.stringify(body)}`);
  }
  return body.access_token;
}

async function call(token, method, path, { body, contentType } = {}) {
  const resp = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(contentType ? { 'Content-Type': contentType } : {}),
    },
    body,
  });
  const text = await resp.text();
  let json = null;
  try { json = text ? JSON.parse(text) : {}; } catch (_) {}
  return { ok: resp.ok, status: resp.status, json, text };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const serviceAccount = JSON.parse(required('CWS_SERVICE_ACCOUNT_JSON'));
  const publisher = required('CWS_PUBLISHER_ID');
  const item = required('CWS_EXTENSION_ID');
  const zipPath = required('ZIP_PATH');
  const submit = (process.env.CWS_SUBMIT || 'true') === 'true';
  const base = `/v2/publishers/${publisher}/items/${item}`;

  const token = await getAccessToken(serviceAccount);
  console.log(`Authenticated as ${serviceAccount.client_email}`);

  const before = await call(token, 'GET', `${base}:fetchStatus`);
  if (!before.ok) {
    throw new Error(`fetchStatus failed (${before.status}): ${before.text}\n` +
      'Check that the service account email is added in the Developer Dashboard → Account, ' +
      'and that CWS_PUBLISHER_ID is the Publisher ID shown there.');
  }
  console.log('Current status:', JSON.stringify(before.json));

  // A version still waiting for review blocks new uploads: cancel it first,
  // like "Cancel review" in the dashboard. Harmless when nothing is pending.
  const cancel = await call(token, 'POST', `${base}:cancelSubmission`);
  console.log(cancel.ok ? 'Pending review cancelled (if there was one).'
                        : `No pending review to cancel (${cancel.status}).`);

  const zip = readFileSync(zipPath);
  let upload = await call(token, 'POST', `/upload${base}:upload`, {
    body: zip,
    contentType: 'application/zip',
  });
  if (!upload.ok) {
    throw new Error(`Upload failed (${upload.status}): ${upload.text}`);
  }
  console.log('Upload response:', JSON.stringify(upload.json));

  let state = upload.json?.uploadState;
  for (let i = 0; i < 30 && state === 'IN_PROGRESS'; i++) {
    await sleep(5000);
    const status = await call(token, 'GET', `${base}:fetchStatus`);
    state = status.json?.lastAsyncUploadState || status.json?.uploadState || state;
    console.log('Upload state:', state);
  }
  if (state && state !== 'SUCCEEDED' && state !== 'IN_PROGRESS') {
    throw new Error(`Upload did not succeed: ${state} ${JSON.stringify(upload.json)}`);
  }

  if (!submit) {
    console.log('Uploaded as a draft (CWS_SUBMIT=false). Submit it in the dashboard.');
    return;
  }

  const publish = await call(token, 'POST', `${base}:publish`, {
    body: '{}',
    contentType: 'application/json',
  });
  if (!publish.ok) {
    throw new Error(`Submit for review failed (${publish.status}): ${publish.text}`);
  }
  console.log('Submitted for review:', JSON.stringify(publish.json));
}

main().catch((error) => {
  console.error(`::error::${error.message}`);
  process.exit(1);
});
