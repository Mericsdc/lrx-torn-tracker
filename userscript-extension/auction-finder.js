// SPDX-License-Identifier: GPL-3.0-only
const auctionPrefix = 'lrx.userscript.auction-finder.';
const GM_getValue = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(auctionPrefix + key)) ?? fallback; }
  catch { return fallback; }
};
const GM_setValue = (key, value) => localStorage.setItem(auctionPrefix + key, JSON.stringify(value));
const GM_deleteValue = (key) => localStorage.removeItem(auctionPrefix + key);
const requestAuctionFinder = (url) => new Promise((resolve, reject) => {
  chrome.runtime.sendMessage({ channel: 'lrx-userscript-request', script: 'auction-finder', url }, (reply) => {
    const error = chrome.runtime.lastError;
    if (error || !reply || reply.error) reject(new Error(reply?.error || 'Unable to connect to Torn Tracker.'));
    else resolve(reply.data);
  });
});
