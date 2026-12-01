const HOST = 'https://api.torn.com';
const AUCTIONS = '/v2/market/auctionhouse';
const CATALOG = '/v2/torn/items';

function auctionFinderPath(raw) {
  const invalid = () => Object.assign(new Error('Auction Finder request is not allowed.'), { status: 400 });
  let url;
  if (typeof raw !== 'string' || raw.length > 2048) throw invalid();
  try { url = new URL(raw); } catch { throw invalid(); }
  if (url.origin !== HOST || url.username || url.password || url.hash) throw invalid();
  if (url.pathname === CATALOG && !url.search) return url.pathname.slice(1);
  if (url.pathname !== AUCTIONS) throw invalid();

  const query = new URLSearchParams({ cat: 'ongoing' });
  for (const [name, value] of url.searchParams) {
    if (name === 'key' || name === 'comment' || (name === 'cat' && value === 'ongoing')) continue;
    if (query.has(name)) throw invalid();
    const numeric = ['offset', 'from', 'to', 'timestamp'].includes(name) && /^\d{1,12}$/.test(value);
    const limit = name === 'limit' && /^\d{1,3}$/.test(value) && +value >= 1 && +value <= 100;
    const sort = name === 'sort' && ['asc', 'desc'].includes(value);
    if (!numeric && !limit && !sort) throw invalid();
    query.set(name, value);
  }
  return url.pathname.slice(1) + '?' + query;
}

function auctionFinderResponse(path, data) {
  if (path === CATALOG.slice(1)) return { items: data.items };
  const next = data._metadata?.links?.next;
  return {
    auctionhouse: data.auctionhouse,
    auctionhouse_timestamp: data.auctionhouse_timestamp,
    _metadata: { links: { next: next ? HOST + '/' + auctionFinderPath(new URL(next, HOST + '/' + path).href) : null } },
  };
}

module.exports = { auctionFinderPath, auctionFinderResponse };
