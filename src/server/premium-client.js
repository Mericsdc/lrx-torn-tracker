// Desktop bridge: no billing database or receiver key is loaded by the app.
// The service URL is publisher/operator configuration, never a request parameter.
const crypto = require('node:crypto');
const { serviceUrl } = require('./premium-url');

function bridgeError(code, status = 503, detail) { return Object.assign(new Error(code), { code, status }, detail ? { detail } : {}); }
// A short, key-free reason for a failed connection (DNS, TLS, timeout, refused...), shown under the error and logged.
function networkDetail(error) {
  if (!error) return 'NETWORK';
  if (error.name === 'TimeoutError' || error.name === 'AbortError') return 'TIMEOUT';
  const cause = error.cause || {};
  const code = cause.code || error.code || (cause.errors && cause.errors[0]?.code) || '';
  if (/^[A-Z0-9_]{2,60}$/.test(code)) return code;
  if (/redirect/i.test(String(error.message || cause.message || ''))) return 'REDIRECT';
  if (/^net::[A-Z0-9_]{2,60}$/.test(String(error.message || ''))) return String(error.message).slice(5);
  return 'NETWORK';
}
const isCertificateError = (code) => /^(?:CERT_|ERR_CERT_|DEPTH_ZERO_SELF_SIGNED_CERT$|SELF_SIGNED_CERT_IN_CHAIN$|UNABLE_TO_VERIFY_LEAF_SIGNATURE$|UNABLE_TO_GET_ISSUER_CERT(?:_LOCALLY)?$|WINDOWS_CERT_VERIFY_FAILED$)/.test(code);
const beforeSend = (code) => isCertificateError(code) || ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ERR_NAME_NOT_RESOLVED', 'ERR_CONNECTION_REFUSED'].includes(code);

function createPremiumClient(getKey, { env = process.env, defaultServiceUrl = '', fetchImpl = global.fetch, fallbackFetch = null, windowsFetch = null, userAgent = 'LRX-TornTracker', onNetworkError = () => {}, getRemembered = () => null, setRemembered = () => {} } = {}) {
  const configured = env.TORN_PREMIUM_SERVICE_URL ?? defaultServiceUrl;
  const test = env.TORN_PREMIUM_TEST_MODE === '1';
  let base = null, invalid = false, session = null, generation = 0;
  let identityRevision = 0;
  let reconnecting = null, retryAt = 0, lastAttemptAt = 0, preferredFetch = fetchImpl, connectionError = null, publicInfo = null;
  if (configured) {
    try {
      base = serviceUrl(configured, { allowLoopbackHttp: test });
    } catch { invalid = true; base = null; }
  }
  const fingerprint = () => crypto.createHash('sha256').update(getKey() || '').digest('hex');
  async function request(path, { method = 'GET', body, token, headers = {} } = {}) {
    if (!base) throw bridgeError(invalid ? 'PREMIUM_SERVICE_URL_INVALID' : 'PREMIUM_SERVICE_NOT_CONFIGURED');
    let response;
    const statusRead = path === '/v1/info' || path === '/v1/me';
    const target = new URL(path.replace(/^\//, ''), base);
    const transports = [...new Set([preferredFetch, fetchImpl, fallbackFetch, windowsFetch])].filter((fetch) => typeof fetch === 'function');
    const init = (timeoutMs) => ({ method, redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
      headers: { 'User-Agent': userAgent, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers },
      ...(body ? { body: JSON.stringify(body) } : {}) });
    const fullTimeout = statusRead ? 15_000 : 25_000;
    const details = [];
    for (const fetch of transports) {
      if (fetch === windowsFetch && (target.protocol !== 'https:' || (fetch !== preferredFetch && !details.some(isCertificateError)))) continue;
      const quickProbe = statusRead && fetch === fetchImpl && !details.length && typeof fallbackFetch === 'function';
      try {
        response = await fetch(target, init(quickProbe ? 6_000 : fullTimeout));
        preferredFetch = fetch;
        break;
      } catch (error) {
        if (error.code === 'PREMIUM_RESPONSE_LIMIT') throw bridgeError(error.code);
        const detail = networkDetail(error);
        details.push(detail);
        // A connection refusal before sending is safe to retry. A failed write after sending may have succeeded.
        if (detail === 'REDIRECT' || (method !== 'GET' && !beforeSend(detail))) break;
      }
    }
    if (!response) {
      const detail = details.join('/');
      try { onNetworkError({ path, detail }); } catch {}
      const code = details.some(isCertificateError) ? 'PREMIUM_SERVICE_TLS' : 'PREMIUM_SERVICE_UNREACHABLE';
      throw bridgeError(code, 503, detail);
    }
    const reader = response.body?.getReader();
    let text = '', size = 0;
    if (!reader) throw bridgeError('PREMIUM_SERVICE_RESPONSE');
    const decoder = new TextDecoder();
    try {
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        size += value.length;
        if (size > 2_000_000) { await reader.cancel(); throw bridgeError('PREMIUM_RESPONSE_LIMIT'); }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
    } catch (error) {
      if (error.code === 'PREMIUM_RESPONSE_LIMIT') throw error;
      throw bridgeError('PREMIUM_SERVICE_UNREACHABLE', 503, 'READ_' + networkDetail(error));
    } finally { reader.releaseLock(); }
    let data;
    try { data = JSON.parse(text); } catch { throw bridgeError('PREMIUM_SERVICE_RESPONSE', 503, 'HTTP_' + response.status); }
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw bridgeError('PREMIUM_SERVICE_RESPONSE');
    if (!response.ok) {
      if (response.status === 401 && token && session?.token === token) { session = null; generation++; retryAt = 0; }
      throw bridgeError(/^[A-Z0-9_]{1,80}$/.test(data.code || '') ? data.code : 'PREMIUM_SERVICE_ERROR', response.status);
    }
    return data;
  }
  function reset({ forget = true } = {}) {
    const previous = session; session = null; generation++;
    identityRevision++;
    reconnecting = null; retryAt = 0; lastAttemptAt = 0; connectionError = null; publicInfo = null;
    if (forget) setRemembered(null);
    if (previous) request('/v1/auth/logout', { method: 'POST', body: {}, token: previous.token }).catch(() => {});
  }
  function current() {
    if (session && session.fingerprint !== fingerprint()) reset();
    if (!session) throw bridgeError('PREMIUM_CONNECT_REQUIRED', 401);
    return session;
  }
  const hasIdentity = () => test ? Number.isSafeInteger(Number(env.TORN_PREMIUM_TEST_TORN_ID)) && Number(env.TORN_PREMIUM_TEST_TORN_ID) > 0 : !!getKey();
  function statusResult(data) {
    return { ...data, configured: true, connected: !!session, connectionError: session ? null : connectionError?.code || null, connectionErrorDetail: session ? null : connectionError?.detail || null, serviceOrigin: base.origin, serviceUrl: base.href.replace(/\/$/, '') };
  }
  async function status({ skipReconnect = false, force = false } = {}) {
    if (!base) return { configured: false, connected: false, code: invalid ? 'PREMIUM_SERVICE_URL_INVALID' : 'PREMIUM_SERVICE_NOT_CONFIGURED', freeApiAccess: true };
    if (session && session.fingerprint !== fingerprint()) reset();
    if (!session && !skipReconnect && hasIdentity()) {
      const now = Date.now();
      if (force && now >= lastAttemptAt + 1_000) retryAt = 0;
      if (now >= retryAt) {
        try { return await connect(); }
        catch (error) { if (error.code === 'PREMIUM_IDENTITY_CHANGED' || session) throw error; }
      }
      // Authentication already read public info. A retry should not immediately repeat the same failing request.
      if (publicInfo) return statusResult(publicInfo);
      if (connectionError) throw connectionError;
    }
    const stamp = generation;
    let data;
    try { data = await request(session ? '/v1/me' : '/v1/info', { token: session?.token }); }
    catch (error) {
      if (!skipReconnect && error.status === 401 && hasIdentity()) return status();
      throw error;
    }
    if (stamp !== generation) throw bridgeError('PREMIUM_IDENTITY_CHANGED', 409);
    if ((data.mode === 'test') !== test) throw bridgeError('PREMIUM_MODE_MISMATCH');
    return statusResult(data);
  }
  function connect() {
    if (session && session.fingerprint !== fingerprint()) reset();
    if (session) return status({ skipReconnect: true });
    if (reconnecting) return reconnecting;
    const stamp = generation;
    lastAttemptAt = Date.now();
    const pending = authenticate().catch((error) => {
      if (stamp === generation) {
        retryAt = Date.now() + (['PREMIUM_SERVICE_UNREACHABLE', 'PREMIUM_SERVICE_TLS'].includes(error.code) ? 8_000 : 60_000);
        connectionError = error;
      }
      throw error;
    }).finally(() => { if (reconnecting === pending) reconnecting = null; });
    reconnecting = pending;
    return pending;
  }
  async function authenticate() {
    // App login connects membership automatically. Never trust a renderer-supplied Torn ID.
    // Legacy notice/remember fields are accepted but are no longer prerequisites.
    const stamp = generation, keyFingerprint = fingerprint();
    publicInfo = null;
    const info = await request('/v1/info');
    if ((info.mode === 'test') !== test) throw bridgeError('PREMIUM_MODE_MISMATCH');
    if (stamp !== generation || keyFingerprint !== fingerprint()) throw bridgeError('PREMIUM_IDENTITY_CHANGED', 409);
    publicInfo = info;
    if (!test && !getKey()) throw bridgeError('API_KEY_REQUIRED', 412);
    const result = await request(test ? '/v1/auth/test' : '/v1/auth/torn', { method: 'POST',
      headers: test ? { 'X-Premium-Test-Token': env.TORN_PREMIUM_TEST_TOKEN || '' } : {},
      body: test ? { tornId: Number(env.TORN_PREMIUM_TEST_TORN_ID) } : { apiKey: getKey() } });
    if (stamp !== generation || keyFingerprint !== fingerprint()) {
      request('/v1/auth/logout', { method: 'POST', body: {}, token: result.token }).catch(() => {});
      throw bridgeError('PREMIUM_IDENTITY_CHANGED', 409);
    }
    if (!/^[A-Za-z0-9_-]{43}$/.test(result.token || '') || !Number.isSafeInteger(result.tornId) || (result.mode === 'test') !== test) throw bridgeError('PREMIUM_SERVICE_RESPONSE');
    session = { token: result.token, fingerprint: keyFingerprint };
    const binding = { origin: base.origin, baseUrl: base.href.replace(/\/$/, ''), test, fingerprint: keyFingerprint, testId: test ? Number(env.TORN_PREMIUM_TEST_TORN_ID) : null };
    if (JSON.stringify(getRemembered()) !== JSON.stringify(binding)) setRemembered(binding);
    retryAt = 0; connectionError = null;
    return status({ skipReconnect: true });
  }
  async function withSession(path, { method, body }) {
    const key = fingerprint();
    if (session && session.fingerprint !== key) reset();
    const identity = identityRevision;
    const assertIdentity = () => {
      if (identity !== identityRevision || key !== fingerprint()) throw bridgeError('PREMIUM_IDENTITY_CHANGED', 409);
    };
    for (let attempt = 0; ; attempt++) {
      if (!session) await status();
      assertIdentity();
      const stamp = generation, token = current().token;
      try {
        const data = await request(path, { method, body, token });
        assertIdentity();
        if (stamp !== generation) throw bridgeError('PREMIUM_IDENTITY_CHANGED', 409);
        return data;
      } catch (error) {
        assertIdentity();
        // A refusal from an expired session can be retried once for this same identity.
        if (attempt !== 0 || error.status !== 401 || session || !hasIdentity()) throw error;
      }
    }
  }
  async function proxy(action, method, body) {
    const routes = {
      admin: ['GET', '/v1/admin'], settings: ['POST', '/v1/admin/settings'], subscription: ['POST', '/v1/admin/subscription'],
      review: ['POST', '/v1/admin/review'], check: ['POST', '/v1/admin/check'], rebaseline: ['POST', '/v1/admin/rebaseline'],
      'test-events': ['POST', '/v1/admin/test-events'], data: ['GET', '/v1/me/data'],
      members: ['POST', '/v1/admin/members'], 'test-payment': ['POST', '/v1/admin/test-payment'], 'test-replay': ['POST', '/v1/admin/test-replay'],
      'erasure-request': ['POST', '/v1/me/erasure-request'], receipts: ['GET', '/v1/premium/receipt-export'],
      'access-check': ['GET', '/v1/premium/access-check'],
      'feature-access': ['GET', '/v1/features'], 'feature-workspace': ['POST', '/v1/features/workspace'],
      'feature-save': ['POST', '/v1/features/save'], 'feature-select': ['POST', '/v1/features/select'],
      'feature-remove': ['POST', '/v1/features/remove'], 'feature-run': ['POST', '/v1/features/run'],
      'feature-consent': ['POST', '/v1/features/consent'], 'feature-permission': ['POST', '/v1/admin/feature-permission'],
    };
    const route = routes[action];
    if (!route || route[0] !== method) throw bridgeError('NOT_FOUND', 404);
    return withSession(route[1], { method, body: method === 'POST' ? body : undefined });
  }
  const FACTION_HUB_PATH_RE = /^(?:\/v1\/factions\/\d+\/(?:status|settings|report|history(?:\?(?:from=\d+|to=\d+|grain=(?:hour|day))(?:&(?:from=\d+|to=\d+|grain=(?:hour|day)))*)?|members\/\d+\/series(?:\?(?:metric=(?:battlestats|activity|contribution|travel)|from=\d+|to=\d+)(?:&(?:metric=(?:battlestats|activity|contribution|travel)|from=\d+|to=\d+))*)?)|\/v1\/admin\/faction-collector(?:\/jobs)?)$/;
  async function factionHub(path, { method = 'GET', body } = {}) {
    if (!['GET', 'POST', 'PATCH'].includes(method) || !FACTION_HUB_PATH_RE.test(String(path || ''))) {
      throw bridgeError('NOT_FOUND', 404);
    }
    return withSession(path, { method, body: method === 'GET' ? undefined : body });
  }
  return { status, connect, proxy, factionHub, reset };
}
module.exports = { createPremiumClient };
