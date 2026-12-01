const HOSTS = { 'ff-scouter': 'ffscouter.com', 'tornw3b-bazaars': 'weav3r.dev', 'lrx-bazaar-price': 'weav3r.dev', 'oc-min-cpr': 'raw.githubusercontent.com' };
const pending = new Map();
async function loadAuctions(message, sender) {
  const page = new URL(sender.url || sender.origin);
  if (typeof LRX_FF_PROXY === 'undefined' || !['https://www.torn.com', 'https://torn.com'].includes(page.origin) ||
    page.pathname !== '/amarket.php' || typeof message.url !== 'string') throw new Error('Auction Finder origin is not allowed.');
  const url = new URL('/api/auction-finder', LRX_FF_PROXY.url);
  const response = await fetch(url.href, { method: 'POST', credentials: 'omit', redirect: 'error',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + LRX_FF_PROXY.token },
    body: JSON.stringify({ url: message.url }), signal: AbortSignal.timeout(30_000) });
  const result = await response.json();
  return response.ok ? { data: result } : { error: result.error || 'Unable to load Auction Finder data.' };
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.channel !== 'lrx-userscript-request') return;
  if (message.script === 'auction-finder') {
    loadAuctions(message, sender).then(respond, () => respond({ error: 'Unable to load Auction Finder data.' }));
    return true;
  }
  if (!Object.hasOwn(HOSTS, message.script)) return;
  const run = async () => {
    const page = new URL(sender.url || sender.origin);
    const ocCpr = message.script === 'oc-min-cpr';
    if (page.origin !== 'https://www.torn.com' || ocCpr && page.pathname !== '/factions.php') throw new Error('Invalid userscript origin');
    const key = `${sender.tab?.id}:${message.script}:${message.id}`;
    if (message.action === 'abort') { pending.get(key)?.abort(); return {}; }
    const url = new URL(message.url);
    const managedFF = message.script === 'ff-scouter' && typeof LRX_FF_PROXY !== 'undefined';
    if (url.protocol !== 'https:' || !(url.hostname === HOSTS[message.script] || managedFF && url.hostname === 'api.torn.com') || url.username || url.password) throw new Error('Userscript host is not allowed');
    const controller = new AbortController(); pending.set(key, controller);
    const timer = setTimeout(() => controller.abort(), Math.min(60000, Math.max(1000, Number(message.timeout) || 30000)));
    try {
      if (managedFF) {
        const response = await fetch(LRX_FF_PROXY.url, { method: 'POST', credentials: 'omit', redirect: 'error', signal: controller.signal,
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + LRX_FF_PROXY.token },
          body: JSON.stringify({ url: message.url, method: message.method, headers: message.headers, data: message.data, timeout: message.timeout }) });
        const result = await response.json();
        if (!response.ok) return { response: { status: response.status, statusText: response.statusText, responseText: JSON.stringify(result), readyState: 4, finalUrl: message.url } };
        return { response: result };
      }
      const headers = ocCpr ? {} : Object.fromEntries(Object.entries(message.headers || {}).filter(([name]) => !/^(cookie|origin|host|referer|sec-|proxy-)/i.test(name)));
      const method = String(message.method || 'GET').toUpperCase();
      // The scripts only read (GET) and send their own data (POST); nothing else is relayed.
      if (!['GET', 'POST'].includes(method)) throw new Error('Invalid request method');
      if (message.script === 'tornw3b-bazaars' && !url.pathname.startsWith('/api/')) throw new Error('Userscript request is not allowed');
      // The bazaar helper only ever reads one item's public listings
      if (message.script === 'lrx-bazaar-price' && (method !== 'GET' || !/^\/api\/marketplace\/\d{1,6}$/.test(url.pathname) || url.search)) throw new Error('Userscript request is not allowed');
      if (ocCpr && (method !== 'GET' || url.port || url.search || url.hash ||
        !/^\/xentac\/oc_role_restrictions\/refs\/heads\/main\/[1-9]\d*\.json$/.test(url.pathname))) throw new Error('Userscript request is not allowed');
      // Redirects are intentionally not followed to a different service.
      const response = await fetch(url.href, { method, headers, body: ['GET', 'HEAD'].includes(method) ? undefined : message.data, credentials: 'omit', redirect: 'error', signal: controller.signal });
      const text = await response.text();
      return { response: { status: response.status, statusText: response.statusText, responseText: text, finalUrl: response.url, readyState: 4,
        responseHeaders: [...response.headers].map(([k, v]) => `${k}: ${v}`).join('\r\n') } };
    } finally { clearTimeout(timer); pending.delete(key); }
  };
  run().then(respond, (error) => respond({ error: error.name === 'AbortError' ? 'timeout' : error.message }));
  return true;
});
