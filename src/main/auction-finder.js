// SPDX-License-Identifier: GPL-3.0-only
// Keep the posted GPL source intact. Adapt its credential UI, transport and
// refresh lifecycle when generating the isolated Auction House content script.
function adaptAuctionFinder(vendor) {
  let code = vendor.replace(/\r\n/g, '\n');
  const replace = (pattern, replacement) => {
    if (!pattern.test(code)) throw new Error('Auction Finder adapter no longer matches the bundled version');
    code = code.replace(pattern, replacement);
  };
  replace(/^    const KEY_STORE = .*;\n/m, '');
  replace(/^    let apiKey = .*;\n/m, '');
  replace(/^ *<button type="button"[^>]+id="taf-key-toggle"[^\n]*\n/m, '');
  replace(/^        <div id="taf-key-box"[\s\S]*?(?=^        <div class="taf-form">)/m, '');
  let css;
  replace(/^    const style = document\.createElement\('style'\);[\s\S]*?style\.textContent = `([\s\S]*?)`;\n/m,
    (_, styles) => { css = styles; return ''; });
  replace(/^        if \(!style\.isConnected\) document\.head\.appendChild\(style\);\n/m, '');
  replace(/^    function request\(url, keyForRequest\) \{[\s\S]*?(?=^    function displayType)/m,
    '    const request = url => requestAuctionFinder(validatedUrl(url));\n\n');
  replace(/^    function cacheKeyId\(key\) \{[\s\S]*?(?=^    function isFresh)/m, '');
  replace(/^    let itemsCacheTimer[\s\S]*?(?=^    function restoreItemsCache)/m, '');
  replace(/^    let cacheTimer[\s\S]*?(?=^    function restoreCache)/m, '');
  replace(/^    function clearData\(\) \{[\s\S]*?(?=^    const sleep)/m, '');
  replace(/^    \$\('taf-key-toggle'\)\.addEventListener[\s\S]*?(?=^    panel\.addEventListener\('toggle')/m, '');
  replace(/^    panel\.addEventListener\('toggle', \(\) => \{[\s\S]*?^    \}\);\n/m,
    "    panel.addEventListener('toggle', () => {\n" +
    "        if (!panel.open) { hideSuggestions(); return; }\n" +
    "        render();\n" +
    "        ensureItemCategories();\n" +
    "        scanAll();\n" +
    "    });\n");
  replace(/^        \$\('taf-forget'\)\.hidden = !apiKey;\n/m, '');
  replace(/\.disabled = !apiKey \|\| state\.scanning;/, '.disabled = state.scanning;');
  replace(/\.textContent = !apiKey \? 'Add your API key to begin\.' :\n\s*/, '.textContent = ');
  replace(/\.textContent = !apiKey \? 'Add your API key to start searching\.' :\n\s*/, '.textContent = ');
  replace(/ \|\| e\.target\.id === 'taf-key'/, '');
  replace(/ \|\| cache\.keyId !== cacheKeyId\(apiKey\)/, '');
  replace(/^                keyId: cacheKeyId\(apiKey\),\n/m, '');
  replace(/^        const requestKey = apiKey;\n/gm, '');
  replace(/request\((ITEMS_URL|url), requestKey\)/g, 'request($1)');
  replace(/^    const \$ = id =>/m, '    const active = () => panel.open && !document.hidden && document.hasFocus();\n    const $ = id =>');
  replace(/!panel\.open \|\| !apiKey/g, '!active()');
  replace(/if \(token !== state\.(items|scan)Token\) return;/g, 'if (token !== state.$1Token || !active()) return;');
  replace(/^ +(?:(?:if \(!state\.(?:itemsError|error)\) )?schedule(?:Items)?CacheExpiry|cancel(?:Items)?CacheTimer)\(\);\n/gm, '');
  replace(/render\(\); scheduleCacheExpiry\(\); return;/, 'render(); return;');
  replace(/\$\('taf-refresh'\)\.addEventListener\('click', \(\) => scanAll\(true\)\);/,
    "$('taf-refresh').addEventListener('click', () => { ensureItemCategories(); scanAll(true); });");
  replace(/https:\/\/www\.torn\.com\/amarket\.php#itemtab=/, '${location.origin}/amarket.php#itemtab=');
  if (/\bapiKey\b|GM_xmlhttpRequest\(|CacheTimer|scheduleCacheExpiry/.test(code)) {
    throw new Error('Auction Finder generated code still includes unmanaged credentials or background refresh');
  }
  return { code, css };
}

module.exports = { adaptAuctionFinder };
