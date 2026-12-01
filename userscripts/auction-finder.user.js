// ==UserScript==
// @name         Torn Auction Finder
// @namespace    torn.auctionfinder
// @author       WinterValor [3945658]
// @version      1.1.0
// @description  Filter Torn auctions by item, seller, bonuses, stats and price.
// @match        https://www.torn.com/amarket.php*
// @match        https://torn.com/amarket.php*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_xmlhttpRequest
// @connect      api.torn.com
// @license      GNU GPLv3
// ==/UserScript==
 
(() => {
    'use strict';
 
    const API_BASE = 'https://api.torn.com';
    const API_PATH = '/v2/market/auctionhouse';
    const ITEMS_API_PATH = '/v2/torn/items';
    const ITEMS_URL = `${API_BASE}${ITEMS_API_PATH}`;
    const FIRST_URL = `${API_BASE}${API_PATH}?cat=ongoing&limit=100&sort=asc`;
    const KEY_STORE = 'tas_public_api_key';
    const CACHE_STORE = 'taf_auction_snapshot_v1';
    const ITEMS_CACHE_STORE = 'taf_item_categories_v1';
    const CACHE_TTL_MS = 30 * 60 * 1000;
    const ITEMS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
    const PAGE_SIZE = 10;
    const REQUEST_SPACING_MS = 1250;
    const MAX_API_PAGES = 250;
    const TARGET_TTL_MS = 3 * 60 * 1000;
 
 
    let apiKey = String(GM_getValue(KEY_STORE, '') || '').trim();
    const state = {
        records: new Map(),
        page: 1,
        scannedPages: 0,
        scanning: false,
        finished: false,
        error: '',
        scanToken: 0,
        snapshot: null,
        exactName: '',
        suggestedNames: [],
        activeSuggestion: -1,
        lastFetch: 0,
        cacheSavedAt: 0,
        scanProgress: 0,
        itemCategories: new Map(),
        itemsCacheSavedAt: 0,
        itemsLoading: false,
        itemsError: '',
        itemsToken: 0,
    };
 
    const panel = document.createElement('details');
    panel.id = 'taf-panel';
    panel.setAttribute('aria-label', 'Auction Finder');
    panel.innerHTML = `
      <summary class="taf-heading title-black top-round">
        <span class="taf-brand">Auction Finder</span>
        <span class="taf-chevron" aria-hidden="true"></span>
      </summary>
      <div class="taf-content cont-gray bottom-round">
        <div class="taf-toolbar">
          <span id="taf-status" role="status" aria-live="polite"></span>
          <div class="taf-toolbar-buttons">
            <button type="button" class="taf-quiet" id="taf-refresh" title="Refresh auction data" aria-label="Refresh auction data">↻ Refresh</button>
            <button type="button" class="taf-quiet" id="taf-key-toggle" aria-expanded="false" aria-controls="taf-key-box">API key</button>
          </div>
        </div>
        <div id="taf-key-box" class="taf-key-box" hidden>
          <label for="taf-key">Torn API key</label>
          <div class="taf-key-controls">
            <input type="text" id="taf-key" name="taf-public-api-token" maxlength="64" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" data-lpignore="true" data-1p-ignore placeholder="Your public API key">
            <button type="button" class="taf-primary" id="taf-save">Save key</button>
            <button type="button" class="taf-quiet" id="taf-forget" hidden>Forget</button>
          </div>
          <div class="taf-help">Stored locally in your browser. Used only for requests to api.torn.com.</div>
        </div>
        <div class="taf-form">
          <div class="taf-primary-grid">
            <div class="taf-field taf-name-field">
              <label for="taf-name">Item name</label>
              <div class="taf-combo">
                <input id="taf-name" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false"
                  aria-controls="taf-suggestions" placeholder="Search items, e.g. Assault" autocomplete="off">
                <div class="taf-suggestions" id="taf-suggestions" role="listbox" hidden></div>
              </div>
            </div>
            <div class="taf-field">
              <label for="taf-type">Type</label>
              <select id="taf-type"><option value="">All types</option></select>
            </div>
            <div class="taf-field">
              <label for="taf-subtype">Subtype</label>
              <select id="taf-subtype"><option value="">All subtypes</option></select>
            </div>
          </div>
          <div class="taf-secondary-grid">
            <div class="taf-field">
              <label for="taf-seller">Seller</label>
              <input id="taf-seller" type="search" placeholder="Seller name" autocomplete="off">
            </div>
            <div class="taf-field">
              <label for="taf-price-min">Price <span class="taf-label-note">(current bid)</span></label>
              <div class="taf-range-pair taf-price-pair">
                <input id="taf-price-min" type="text" inputmode="decimal" data-taf-number autocomplete="off" spellcheck="false" placeholder="Min (100m)" aria-label="Minimum current bid; supports k, m, b">
                <span aria-hidden="true">–</span>
                <input id="taf-price-max" type="text" inputmode="decimal" data-taf-number autocomplete="off" spellcheck="false" placeholder="Max (2b)" aria-label="Maximum current bid; supports k, m, b">
              </div>
            </div>
            <div class="taf-field">
              <label for="taf-bonus1">Bonus 1</label>
              <div class="taf-bonus-pair">
                <select id="taf-bonus1" aria-label="First bonus"><option value="">Any bonus</option></select>
                <input type="text" inputmode="decimal" data-taf-number id="taf-value1-min" placeholder="Min %" autocomplete="off" spellcheck="false" aria-label="Minimum bonus 1 value">
                <input type="text" inputmode="decimal" data-taf-number id="taf-value1-max" placeholder="Max %" autocomplete="off" spellcheck="false" aria-label="Maximum bonus 1 value">
              </div>
            </div>
            <div class="taf-field">
              <label for="taf-bonus2">Bonus 2 <span class="taf-label-note">AND</span></label>
              <div class="taf-bonus-pair">
                <select id="taf-bonus2" aria-label="Second bonus"><option value="">Any bonus</option></select>
                <input type="text" inputmode="decimal" data-taf-number id="taf-value2-min" placeholder="Min %" autocomplete="off" spellcheck="false" aria-label="Minimum bonus 2 value">
                <input type="text" inputmode="decimal" data-taf-number id="taf-value2-max" placeholder="Max %" autocomplete="off" spellcheck="false" aria-label="Maximum bonus 2 value">
              </div>
            </div>
          </div>
          <details id="taf-stats" class="taf-stats-area">
            <summary>Stat ranges <span class="taf-label-note">Optional</span></summary>
            <div class="taf-stats-grid">
              <div class="taf-range"><label for="taf-quality-min">Quality</label><div class="taf-range-pair">
                <input id="taf-quality-min" type="text" inputmode="decimal" data-taf-number autocomplete="off" spellcheck="false" placeholder="Min" aria-label="Minimum quality; supports k, m, b">
                <span aria-hidden="true">–</span><input id="taf-quality-max" type="text" inputmode="decimal" data-taf-number autocomplete="off" spellcheck="false" placeholder="Max" aria-label="Maximum quality; supports k, m, b"></div></div>
              <div class="taf-range"><label for="taf-damage-min">Damage</label><div class="taf-range-pair">
                <input id="taf-damage-min" type="text" inputmode="decimal" data-taf-number autocomplete="off" spellcheck="false" placeholder="Min" aria-label="Minimum damage; supports k, m, b">
                <span aria-hidden="true">–</span><input id="taf-damage-max" type="text" inputmode="decimal" data-taf-number autocomplete="off" spellcheck="false" placeholder="Max" aria-label="Maximum damage; supports k, m, b"></div></div>
              <div class="taf-range"><label for="taf-accuracy-min">Accuracy</label><div class="taf-range-pair">
                <input id="taf-accuracy-min" type="text" inputmode="decimal" data-taf-number autocomplete="off" spellcheck="false" placeholder="Min" aria-label="Minimum accuracy; supports k, m, b">
                <span aria-hidden="true">–</span><input id="taf-accuracy-max" type="text" inputmode="decimal" data-taf-number autocomplete="off" spellcheck="false" placeholder="Max" aria-label="Maximum accuracy; supports k, m, b"></div></div>
              <div class="taf-range"><label for="taf-armor-min">Armor</label><div class="taf-range-pair">
                <input id="taf-armor-min" type="text" inputmode="decimal" data-taf-number autocomplete="off" spellcheck="false" placeholder="Min" aria-label="Minimum armor; supports k, m, b">
                <span aria-hidden="true">–</span><input id="taf-armor-max" type="text" inputmode="decimal" data-taf-number autocomplete="off" spellcheck="false" placeholder="Max" aria-label="Maximum armor; supports k, m, b"></div></div>
            </div>
          </details>
        </div>
        <div class="taf-result-top">
          <span id="taf-count"></span>
          <div class="taf-result-actions">
            <label for="taf-sort">Sort</label>
            <select id="taf-sort">
              <option value="end-asc">Ending soonest</option>
              <option value="end-desc">Ending latest</option>
              <option value="price-asc">Lowest bid</option>
              <option value="price-desc">Highest bid</option>
              <option value="quality-desc">Quality</option>
              <option value="damage-desc">Damage</option>
              <option value="accuracy-desc">Accuracy</option>
              <option value="armor-desc">Armor</option>
            </select>
            <button type="button" class="taf-clear" id="taf-reset">Clear</button>
          </div>
        </div>
        <div class="taf-placeholder" id="taf-empty">Set a filter to find auctions.</div>
        <div id="taf-table-wrap" class="taf-table-wrap" hidden>
          <table class="taf-table" aria-label="Filtered auctions">
            <thead><tr><th>Item / Seller</th><th>Bonuses</th><th>Stats</th><th>Current bid</th><th>Ends (TCT)</th><th></th></tr></thead>
            <tbody id="taf-results"></tbody>
          </table>
        </div>
        <nav class="taf-pagination" id="taf-pagination" aria-label="Auction result pages" hidden>
          <span id="taf-pagination-label"></span>
          <div id="taf-pagination-buttons"></div>
        </nav>
      </div>
    `;
 
    const style = document.createElement('style');
    style.id = 'taf-style';
    style.textContent = `
      #taf-panel {
        --taf-text: #333;
        --taf-muted: #666;
        --taf-panel-bg: var(--default-bg-panel-color, #f2f2f2);
        --taf-input-bg: #fff;
        --taf-row-bg: #f9f9f9;
        --taf-row-hover: #e9e9e9;
        --taf-edge: #ccc;
        --taf-divider: #d5d5d5;
        --taf-head: #333;
        --taf-head-top: #444;
        --taf-link: #24749d;
        --taf-focus: #5a8ea9;
        --taf-button-top: #fdfdfd;
        --taf-button-bottom: #e5e5e5;
        --taf-button-text: #333;
        display: block;
        width: 100%;
        min-width: 0;
        margin: 0 0 10px;
        padding: 0;
        border: none;
        border-radius: 0;
        background: transparent;
        color: var(--taf-text);
        font: 13px/1.4 Arial, Helvetica, sans-serif;
        color-scheme: light;
      }
      body.dark-mode #taf-panel {
        --taf-text: #ddd;
        --taf-muted: #aaa;
        --taf-panel-bg: var(--default-bg-panel-color, #333);
        --taf-input-bg: #282828;
        --taf-row-bg: #363636;
        --taf-row-hover: #404040;
        --taf-edge: #515151;
        --taf-divider: #494949;
        --taf-head: #252525;
        --taf-head-top: #383838;
        --taf-link: #65b1db;
        --taf-focus: #78b9d9;
        --taf-button-top: #4b4b4b;
        --taf-button-bottom: #303030;
        --taf-button-text: #ddd;
        color-scheme: dark;
      }
      #taf-panel, #taf-panel * { box-sizing: border-box; }
      #taf-panel [hidden] { display: none !important; }
      #taf-panel :is(button, input, select) { font-family: Arial, Helvetica, sans-serif; font-size: 13px; }
      #taf-panel .taf-heading.title-black {
        display: flex;
        align-items: center;
        min-height: 33px;
        margin: 0;
        padding: 8px 12px;
        border: 1px solid var(--taf-edge);
        border-bottom: 1px solid var(--taf-divider);
        border-radius: 5px 5px 0 0;
        background: linear-gradient(to bottom, var(--taf-head-top), var(--taf-head));
        color: #fff;
        cursor: pointer;
        list-style: none;
        font: 700 13px/17px Arial, Helvetica, sans-serif;
        text-align: left;
      }
      #taf-panel:not([open]) .taf-heading { border-radius: 5px; }
      #taf-panel .taf-heading::-webkit-details-marker { display: none; }
      #taf-panel .taf-brand { display: inline; font-size: inherit; font-weight: 700; }
      #taf-panel .taf-icon { display: none; }
      #taf-panel .taf-heading-note { display: none; }
      #taf-panel .taf-chevron {
        display: inline-block;
        margin-left: auto;
        width: 0; height: 0;
        border-left: 5px solid transparent;
        border-right: 5px solid transparent;
        border-top: 5px solid #d4d4d4;
        transition: transform .12s ease;
      }
      #taf-panel[open] .taf-chevron { transform: rotate(180deg); }
      #taf-panel .taf-content.cont-gray {
        border: 1px solid var(--taf-edge);
        border-top: 0;
        border-radius: 0 0 5px 5px;
        padding: 10px 12px 12px;
        background: var(--taf-panel-bg);
        color: var(--taf-text);
      }
      #taf-panel .taf-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 6px;
        min-height: 27px;
        margin: 0 0 12px;
      }
      #taf-panel #taf-status { color: var(--taf-muted); font-size: 12px; min-width: 0; }
      #taf-panel .taf-toolbar-buttons { display: flex; margin-left: auto; gap: 6px; }
      #taf-panel button { cursor: pointer; line-height: 1.25; }
      #taf-panel button:disabled { opacity: .5; cursor: default; }
      #taf-panel :is(.taf-quiet, .taf-clear, .taf-primary, .taf-open, .taf-page-btn) {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 28px;
        border: 1px solid var(--taf-edge);
        border-radius: 3px;
        padding: 5px 10px;
        background: linear-gradient(to bottom, var(--taf-button-top), var(--taf-button-bottom));
        color: var(--taf-button-text);
        text-decoration: none;
        font-size: 12px;
        font-weight: 700;
        white-space: nowrap;
        box-shadow: none;
      }
      #taf-panel :is(.taf-quiet, .taf-clear, .taf-primary, .taf-open, .taf-page-btn):hover:not(:disabled) {
        background: var(--taf-row-hover);
        text-decoration: none;
      }
      #taf-panel .taf-primary { border-color: var(--taf-edge); }
      #taf-panel .taf-key-box {
        background: var(--taf-row-bg);
        border: 1px solid var(--taf-edge);
        border-radius: 3px;
        padding: 10px;
        margin: 0 0 12px;
      }
      #taf-panel .taf-key-box > label { display: block; margin-bottom: 5px; font-weight: 700; }
      #taf-panel .taf-key-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
      #taf-panel #taf-key { flex: 1 1 210px; max-width: 340px; }
      #taf-panel .taf-help { margin-top: 6px; color: var(--taf-muted); font-size: 11px; }
      #taf-panel :is(input, select) {
        width: 100%;
        min-width: 0;
        height: 33px;
        margin: 0;
        padding: 6px 8px;
        border: 1px solid var(--taf-edge) !important;
        border-radius: 3px;
        outline: none;
        background: var(--taf-input-bg) !important;
        color: var(--taf-text) !important;
        box-shadow: inset 0 1px 2px #00000016 !important;
        font-size: 13px;
        line-height: 19px;
      }
      #taf-panel input::placeholder { color: var(--taf-muted); opacity: .85; }
      #taf-panel select option { background: var(--taf-input-bg); color: var(--taf-text); }
      #taf-panel :is(input, select, button, summary):focus-visible {
        outline: 2px solid var(--taf-focus) !important;
        outline-offset: 1px;
      }
      #taf-panel .taf-primary-grid { display: grid; grid-template-columns: minmax(0,2fr) minmax(100px,1fr) minmax(100px,1fr); gap: 10px; }
      #taf-panel .taf-secondary-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 10px; margin-top: 10px; }
      #taf-panel .taf-field { min-width: 0; }
      #taf-panel .taf-field > label, #taf-panel .taf-range > label {
        display: block;
        margin-bottom: 4px;
        font-weight: 700;
        font-size: 12px;
        color: var(--taf-text);
      }
      #taf-panel .taf-label-note { color: var(--taf-muted); font-size: 11px; font-weight: 400; }
      #taf-panel .taf-combo { position: relative; }
      #taf-panel .taf-suggestions {
        position: absolute;
        top: calc(100% + 1px);
        left: 0;
        right: 0;
        z-index: 40;
        max-height: 236px;
        overflow-y: auto;
        border: 1px solid var(--taf-edge);
        border-radius: 0 0 3px 3px;
        background: var(--taf-input-bg);
        box-shadow: 0 4px 8px #0003;
      }
      #taf-panel .taf-suggestion {
        display: block;
        width: 100%;
        padding: 8px 10px;
        border: 0;
        border-bottom: 1px solid var(--taf-divider);
        border-radius: 0;
        background: var(--taf-input-bg);
        color: var(--taf-text);
        font-weight: 400;
        text-align: left;
      }
      #taf-panel .taf-suggestion:last-child { border-bottom: 0; }
      #taf-panel .taf-suggestion:hover, #taf-panel .taf-suggestion[aria-selected="true"] { background: var(--taf-row-hover); }
      #taf-panel .taf-bonus-pair { display: grid; grid-template-columns: minmax(0,1fr) 70px 70px; gap: 5px; }
      #taf-panel .taf-bonus-pair input { padding: 6px; }
      #taf-panel input[data-taf-number][aria-invalid="true"] { border-color: #d06a6a !important; }
      #taf-panel .taf-stats-area { margin-top: 12px; padding-top: 5px; border-top: 1px solid var(--taf-divider); }
      #taf-panel .taf-stats-area > summary { padding: 5px 0; color: var(--taf-text); cursor: pointer; font-weight: 700; font-size: 12px; }
      #taf-panel .taf-stats-grid { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 10px; padding: 8px 0 3px; }
      #taf-panel .taf-range-pair { display: flex; align-items: center; gap: 4px; }
      #taf-panel .taf-range-pair > span { color: var(--taf-muted); }
      #taf-panel .taf-range-pair input { padding: 6px 5px; }
      #taf-panel .taf-result-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin: 10px 0 0;
        padding: 9px 0;
        border-top: 1px solid var(--taf-divider);
      }
      #taf-panel #taf-count { font-size: 12px; font-weight: 700; }
      #taf-panel .taf-result-actions { display: flex; align-items: center; gap: 6px; margin-left: auto; }
      #taf-panel .taf-result-actions > label { color: var(--taf-muted); font-size: 12px; }
      #taf-panel #taf-sort { width: 156px; height: 29px; padding: 4px 6px; font-size: 12px; }
      #taf-panel .taf-clear { height: 29px; }
      #taf-panel .taf-placeholder {
        padding: 15px 8px;
        border-top: 1px solid var(--taf-divider);
        color: var(--taf-muted);
        text-align: center;
        font-size: 12px;
      }
      #taf-panel .taf-table-wrap { width: 100%; overflow-x: auto; }
      #taf-panel .taf-table { width: 100%; min-width: 680px; border-collapse: collapse; font-size: 12px; line-height: 1.4; }
      #taf-panel .taf-table th {
        border-top: 1px solid var(--taf-divider);
        border-bottom: 1px solid var(--taf-divider);
        background: var(--taf-row-bg);
        color: var(--taf-text);
        text-align: left;
        font-size: 12px;
        font-weight: 700;
        white-space: nowrap;
      }
      #taf-panel .taf-table th, #taf-panel .taf-table td { padding: 9px 8px; border-bottom: 1px solid var(--taf-divider); vertical-align: middle; }
      #taf-panel .taf-table,
      #taf-panel .taf-table :is(th, td, .taf-item-name, .taf-bonus-item, .taf-stats-cell, .taf-stat-pill, .taf-stat-pill b, .taf-money, .taf-time) {
        color: var(--taf-text) !important;
      }
      #taf-panel .taf-table th:first-child, #taf-panel .taf-table td:first-child { padding-left: 10px; }
      #taf-panel .taf-table tbody tr:hover { background: var(--taf-row-hover); }
      #taf-panel .taf-item-name { font-size: 13px; font-weight: 700; }
      #taf-panel .taf-item-seller { margin-top: 2px; color: var(--taf-muted); font-size: 12px; }
      #taf-panel .taf-stats-cell { max-width: 160px; line-height: 1.6; }
      #taf-panel .taf-stat-pill { display: inline-block; margin-right: 8px; white-space: nowrap; }
      #taf-panel .taf-stat-pill b { font-weight: 700; }
      #taf-panel .taf-bonus-item { display: block; font-weight: 600; white-space: nowrap; }
      #taf-panel .taf-money { white-space: nowrap; font-weight: 700; }
      #taf-panel .taf-time { white-space: nowrap; }
      #taf-panel a:not(.taf-open) { color: var(--taf-link); text-decoration: none; }
      #taf-panel a:hover:not(.taf-open) { text-decoration: underline; }
      #taf-panel .taf-open { font-size: 12px; }
      #taf-panel .taf-rarity-yellow td:first-child { box-shadow: inset 3px 0 #b9b441; }
      #taf-panel .taf-rarity-orange td:first-child { box-shadow: inset 3px 0 #c48632; }
      #taf-panel .taf-rarity-red td:first-child { box-shadow: inset 3px 0 #b94747; }
      #taf-panel .taf-pagination { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 10px; }
      #taf-panel #taf-pagination-label { color: var(--taf-muted); font-size: 12px; }
      #taf-panel #taf-pagination-buttons { display: flex; justify-content: flex-end; gap: 4px; flex-wrap: wrap; }
      #taf-panel .taf-page-btn { min-width: 29px; padding: 5px 7px; }
      #taf-panel .taf-page-btn[aria-current="page"] {
        background: var(--taf-row-hover);
        border-color: var(--taf-focus);
        color: var(--taf-text);
        box-shadow: inset 0 1px 2px #0003;
      }
      .taf-highlight-auction { outline: 3px solid #e1ab38 !important; outline-offset: -3px; }
      @media (max-width: 780px) {
        #taf-panel .taf-secondary-grid { grid-template-columns: 1fr 1fr; }
        #taf-panel .taf-secondary-grid > :first-child { grid-column: auto; }
        #taf-panel .taf-stats-grid { grid-template-columns: 1fr 1fr; }
      }
      @media (max-width: 490px) {
        #taf-panel .taf-primary-grid { grid-template-columns: 1fr 1fr; }
        #taf-panel .taf-name-field { grid-column: 1 / -1; }
        #taf-panel .taf-secondary-grid { grid-template-columns: 1fr; }
        #taf-panel .taf-secondary-grid > :first-child { grid-column: auto; }
        #taf-panel .taf-stats-grid { grid-template-columns: 1fr; }
        #taf-panel .taf-pagination { flex-direction: column; align-items: flex-start; }
      }
    `;
 
    const $ = id => panel.querySelector(`#${id}`);
    const norm = v => String(v ?? '').toLocaleLowerCase().trim();
    const finite = v => v !== '' && v != null && Number.isFinite(Number(v));
    const fmt = v => Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
    const money = v => finite(v) ? `$${Math.round(Number(v)).toLocaleString('en-US')}` : '—';
    const tct = seconds => finite(seconds) && Number(seconds) > 0
        ? new Date(Number(seconds) * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' })
        : '—';
    function parseAmount(input) {
        const raw = String(input ?? '').trim().replace(/[,$\s_]/g, '');
        const match = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))([kmb])?$/i.exec(raw);
        if (!match) return null;
        const factor = { k: 1e3, m: 1e6, b: 1e9 }[match[2]?.toLowerCase()] || 1;
        const value = Number(match[1]) * factor;
        return Number.isFinite(value) ? value : null;
    }
    function updateAmountValidity() {
        for (const input of panel.querySelectorAll('input[data-taf-number]')) {
            const invalid = input.value.trim() !== '' && parseAmount(input.value) === null;
            input.setAttribute('aria-invalid', String(invalid));
            input.title = invalid ? 'Use a number, e.g. 100m, 150.5m or 2b.' : '';
        }
    }
    const el = (tag, text, cls) => {
        const node = document.createElement(tag);
        if (text != null) node.textContent = String(text);
        if (cls) node.className = cls;
        return node;
    };
 
    function validatedUrl(rawUrl) {
        const u = new URL(rawUrl, API_BASE);
        const auction = u.pathname === API_PATH;
        const items = u.pathname === ITEMS_API_PATH;
        if (u.origin !== API_BASE || (!auction && !items) ||
            (auction && u.searchParams.has('cat') && u.searchParams.get('cat') !== 'ongoing') ||
            (items && u.search)) {
            throw new Error('Unexpected URL for the Torn API.');
        }
        if (auction) u.searchParams.set('cat', 'ongoing');
        u.searchParams.delete('key');
        return u.toString();
    }
 
    function request(url, keyForRequest) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET', url: validatedUrl(url), timeout: 22000,
                headers: { Authorization: `ApiKey ${keyForRequest}`, Accept: 'application/json' },
                onload: res => {
                    let data;
                    try { data = JSON.parse(res.responseText); }
                    catch { reject(new Error(`Unexpected response (HTTP ${res.status}).`)); return; }
                    if (data?.error) reject(new Error(data.error.error || `API error ${data.error.code}`));
                    else if (res.status < 200 || res.status >= 300) reject(new Error(`API HTTP ${res.status}.`));
                    else resolve(data);
                },
                onerror: () => reject(new Error('Unable to connect to the Torn API.')),
                ontimeout: () => reject(new Error('The API request timed out.')),
            });
        });
    }
 
    function displayType(item) {
        if (norm(item?.type) !== 'weapon') return item?.type || '';
        return state.itemCategories.get(String(item?.id)) || 'Unclassified weapon';
    }
 
    function updateSubtypeChoices() {
        const selectedType = $('taf-type').value;
        const rows = [...state.records.values()];
        const values = [...new Set(rows
            .filter(a => !selectedType || norm(displayType(a.item)) === selectedType)
            .map(a => a.item?.sub_type)
            .filter(Boolean))].sort((a, b) => a.localeCompare(b));
        const selectedSubtype = $('taf-subtype').value;
        updateChoices('taf-subtype', values, 'All subtypes');
        if (selectedSubtype && !values.some(value => norm(value) === selectedSubtype)) {
            $('taf-subtype').value = '';
        }
    }
 
    function updateChoices(id, values, placeholder, keepUnknown = true) {
        const select = $(id);
        const selected = select.value;
        select.replaceChildren(new Option(placeholder, ''));
        for (const value of values) select.add(new Option(value, norm(value)));
        const available = values.some(v => norm(v) === selected);
        if (selected && !available && keepUnknown) select.add(new Option(selected, selected));
        select.value = available || keepUnknown ? selected : '';
    }
 
    function updateChoicesFromData() {
        const rows = [...state.records.values()];
        const unique = f => [...new Set(rows.flatMap(f).filter(Boolean))].sort((a, b) => a.localeCompare(b));
        const types = unique(a => [displayType(a.item)]);
        const weaponTypes = ['Primary', 'Secondary', 'Melee'];
        const availableTypes = [
            ...weaponTypes.filter(t => types.some(value => norm(value) === norm(t))),
            ...types.filter(t => !weaponTypes.some(value => norm(value) === norm(t))),
        ];
        updateChoices('taf-type', availableTypes, 'All types', false);
        updateSubtypeChoices();
        const bonuses = unique(a => (Array.isArray(a.item?.bonuses) ? a.item.bonuses : []).map(b => b.title));
        updateChoices('taf-bonus1', bonuses, 'Any bonus');
        updateChoices('taf-bonus2', bonuses, 'Any bonus');
        state.suggestedNames = unique(a => [a.item?.name]);
        renderSuggestions();
    }
 
    function hideSuggestions() {
        $('taf-suggestions').hidden = true;
        $('taf-name').setAttribute('aria-expanded', 'false');
        $('taf-name').removeAttribute('aria-activedescendant');
        state.activeSuggestion = -1;
    }
    function chooseSuggestion(value) {
        $('taf-name').value = value;
        state.exactName = value;
        hideSuggestions();
        changedFilter();
    }
    function renderSuggestions() {
        const query = norm($('taf-name').value);
        const list = $('taf-suggestions');
        if (!panel.open || document.activeElement !== $('taf-name') || !query || state.exactName) {
            hideSuggestions(); return;
        }
        const matches = state.suggestedNames
            .filter(name => norm(name).includes(query))
            .sort((a, b) => Number(norm(b).startsWith(query)) - Number(norm(a).startsWith(query)) || a.localeCompare(b))
            .slice(0, 8);
        list.replaceChildren();
        state.activeSuggestion = -1;
        if (!matches.length) { hideSuggestions(); return; }
        matches.forEach((name, i) => {
            const option = el('button', name, 'taf-suggestion');
            option.type = 'button';
            option.id = `taf-suggest-${i}`;
            option.role = 'option';
            option.setAttribute('aria-selected', 'false');
            option.addEventListener('mousedown', e => e.preventDefault());
            option.addEventListener('click', () => chooseSuggestion(name));
            list.appendChild(option);
        });
        list.hidden = false;
        $('taf-name').setAttribute('aria-expanded', 'true');
    }
    $('taf-name').addEventListener('keydown', e => {
        const options = [...$('taf-suggestions').querySelectorAll('[role=option]')];
        if (e.key === 'Escape') { hideSuggestions(); return; }
        if ($('taf-suggestions').hidden || !options.length) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            state.activeSuggestion = (state.activeSuggestion + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
            options.forEach((o, i) => o.setAttribute('aria-selected', i === state.activeSuggestion ? 'true' : 'false'));
            $('taf-name').setAttribute('aria-activedescendant', options[state.activeSuggestion].id);
            options[state.activeSuggestion].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter' && state.activeSuggestion >= 0) {
            e.preventDefault(); chooseSuggestion(options[state.activeSuggestion].textContent);
        }
    });
    $('taf-name').addEventListener('focus', renderSuggestions);
    $('taf-name').addEventListener('blur', () => setTimeout(hideSuggestions, 120));
 
    function hasFilters() {
        if (['taf-name', 'taf-seller', 'taf-value1-min', 'taf-value1-max', 'taf-value2-min', 'taf-value2-max',
            'taf-price-min', 'taf-price-max',
            'taf-quality-min', 'taf-quality-max', 'taf-damage-min', 'taf-damage-max',
            'taf-accuracy-min', 'taf-accuracy-max', 'taf-armor-min', 'taf-armor-max']
            .some(id => $(id).value.trim() !== '')) return true;
        return ['taf-type', 'taf-subtype', 'taf-bonus1', 'taf-bonus2'].some(id => $(id).value !== '');
    }
 
    function passesBounds(value, minText, maxText) {
        if (!minText && !maxText) return true;
        const min = minText ? parseAmount(minText) : null;
        const max = maxText ? parseAmount(maxText) : null;
        if ((minText && min === null) || (maxText && max === null)) return false;
        if (!finite(value)) return false;
        return (!minText || Number(value) >= min) && (!maxText || Number(value) <= max);
    }
 
    function rangePass(value, statName) {
        return passesBounds(value, $(`taf-${statName}-min`).value.trim(), $(`taf-${statName}-max`).value.trim());
    }
 
    function bonusPass(bonuses, index) {
        const title = $(`taf-bonus${index}`).value;
        const min = $(`taf-value${index}-min`).value.trim();
        const max = $(`taf-value${index}-max`).value.trim();
        if (!title && !min && !max) return true;
        return bonuses.some(b => (!title || norm(b.title) === title) && passesBounds(b.value, min, max));
    }
 
    function matches(a) {
        const item = a.item || {}, st = item.stats || {};
        const bonuses = Array.isArray(item.bonuses) ? item.bonuses : [];
        const query = norm($('taf-name').value);
        if (query && (state.exactName ? norm(item.name) !== norm(state.exactName) : !norm(item.name).includes(query))) return false;
        if ($('taf-seller').value.trim() && !norm(a.seller?.name).includes(norm($('taf-seller').value))) return false;
        if ($('taf-type').value && norm(displayType(item)) !== $('taf-type').value) return false;
        if ($('taf-subtype').value && norm(item.sub_type) !== $('taf-subtype').value) return false;
        if (!bonusPass(bonuses, 1)) return false;
        if (!bonusPass(bonuses, 2)) return false;
        if (!rangePass(a.price, 'price')) return false;
        return ['quality', 'damage', 'accuracy', 'armor'].every(name => rangePass(st[name], name));
    }
 
    function sortedMatches(rows) {
        const mode = $('taf-sort').value;
        const statSort = field => (a, b) => {
            const av = a.item?.stats?.[field], bv = b.item?.stats?.[field];
            if (!finite(av) || !finite(bv)) return Number(finite(bv)) - Number(finite(av));
            return Number(bv) - Number(av);
        };
        const strategies = {
            'end-asc': (a, b) => Number(a.timestamp) - Number(b.timestamp),
            'end-desc': (a, b) => Number(b.timestamp) - Number(a.timestamp),
            'price-asc': (a, b) => Number(a.price) - Number(b.price),
            'price-desc': (a, b) => Number(b.price) - Number(a.price),
            'quality-desc': statSort('quality'),
            'damage-desc': statSort('damage'),
            'accuracy-desc': statSort('accuracy'),
            'armor-desc': statSort('armor'),
        };
        return rows.sort((a, b) => strategies[mode](a, b) || Number(a.timestamp) - Number(b.timestamp) || Number(a.id) - Number(b.id));
    }
 
    function category(type) {
        return norm(type) === 'weapon' ? 'weapons' : norm(type) === 'armor' ? 'armor' : 'items';
    }
 
    function auctionPositions() {
        const ordered = [...state.records.values()].sort((a, b) => Number(a.timestamp) - Number(b.timestamp));
        const counts = { weapons: 0, armor: 0, items: 0 };
        const urls = new Map();
        for (const a of ordered) {
            const tab = category(a.item?.type);
            const rank = counts[tab]++;
            const offset = Math.floor(rank / PAGE_SIZE) * PAGE_SIZE;
            urls.set(String(a.id), { tab, rank, offset,
                url: `https://www.torn.com/amarket.php#itemtab=${tab}${offset ? `&start=${offset}` : ''}` });
        }
        return urls;
    }
    const navigationStore = (tab, offset) => `taf-nav-${tab}-${offset}`;
 
    function makeRow(a, destinations) {
        const tr = document.createElement('tr');
        const item = a.item || {}, stats = item.stats || {};
        const rarity = norm(item.rarity);
        if (['yellow', 'orange', 'red'].includes(rarity)) tr.className = `taf-rarity-${rarity}`;
        const td = () => { const cell = document.createElement('td'); tr.appendChild(cell); return cell; };
        let cell = td();
        cell.appendChild(el('div', item.name || 'Unknown item', 'taf-item-name'));
        const sellerLine = el('div', '', 'taf-item-seller');
        if (Number.isSafeInteger(Number(a.seller?.id)) && Number(a.seller.id) > 0) {
            const link = el('a', a.seller?.name || 'Seller');
            link.href = `https://www.torn.com/profiles.php?XID=${Number(a.seller.id)}`;
            link.target = '_blank'; link.rel = 'noopener noreferrer';
            sellerLine.appendChild(link);
        } else sellerLine.textContent = a.seller?.name || '';
        cell.appendChild(sellerLine);
        cell = td();
        const bonuses = Array.isArray(item.bonuses) ? item.bonuses : [];
        for (const bonus of bonuses) {
            const text = `${bonus.title || ''}${finite(bonus.value) ? ` · ${fmt(bonus.value)}%` : ''}`;
            const line = el('div', text, 'taf-bonus-item');
            if (bonus.description) line.title = bonus.description;
            cell.appendChild(line);
        }
        cell = td(); cell.className = 'taf-stats-cell';
        for (const [name, short] of [['damage', 'DMG'], ['accuracy', 'ACC'], ['armor', 'ARM'], ['quality', 'Q']]) {
            if (!finite(stats[name])) continue;
            const span = el('span', '', 'taf-stat-pill');
            span.appendChild(el('b', `${short} `));
            span.appendChild(document.createTextNode(fmt(stats[name])));
            cell.appendChild(span);
        }
        cell = td(); cell.className = 'taf-money'; cell.textContent = money(a.price);
        cell = td(); cell.className = 'taf-time'; cell.textContent = tct(a.timestamp);
        cell = td();
        const base = destinations.get(String(a.id));
        const link = el('a', 'View', 'taf-open');
        link.target = '_blank'; link.rel = 'noopener noreferrer';
        link.title = 'Open the estimated auction page.';
        if (base) link.href = base.url;
        else link.removeAttribute('href');
        const recordNavigation = () => {
            if (!base) return;
            GM_setValue(navigationStore(base.tab, base.offset), {
                id: String(a.id), created: Date.now(),
            });
        };
        link.addEventListener('click', recordNavigation);
        link.addEventListener('auxclick', e => { if (e.button === 1) recordNavigation(); });
        cell.appendChild(link);
        return tr;
    }
 
    function renderPagination(totalMatches) {
        const pager = $('taf-pagination');
        const pages = Math.ceil(totalMatches / PAGE_SIZE);
        pager.hidden = pages <= 1;
        if (pager.hidden) return;
        const start = (state.page - 1) * PAGE_SIZE + 1;
        $('taf-pagination-label').textContent = `${start}–${Math.min(totalMatches, start + PAGE_SIZE - 1)} of ${totalMatches}`;
        const holder = $('taf-pagination-buttons');
        holder.replaceChildren();
        const button = (label, page, disabled = false) => {
            const btn = el('button', label, 'taf-page-btn');
            btn.type = 'button';
            btn.disabled = disabled;
            if (state.page === page && !disabled) btn.setAttribute('aria-current', 'page');
            btn.setAttribute('aria-label', /\d/.test(String(label)) ? `Page ${page}` : `${label} page`);
            btn.addEventListener('click', () => { state.page = page; renderResults(); });
            holder.appendChild(btn);
        };
        button('‹', Math.max(1, state.page - 1), state.page === 1);
        const first = Math.max(1, Math.min(state.page - 2, pages - 4));
        for (let p = first; p <= Math.min(pages, first + 4); p++) button(String(p), p);
        button('›', Math.min(pages, state.page + 1), state.page === pages);
    }
 
    function renderResults() {
        const active = hasFilters();
        const all = [...state.records.values()];
        const matchesList = active ? sortedMatches(all.filter(matches)) : [];
        const maxPage = Math.max(1, Math.ceil(matchesList.length / PAGE_SIZE));
        if (state.page > maxPage) state.page = maxPage;
        const hasRows = matchesList.length > 0;
        $('taf-table-wrap').hidden = !hasRows;
        $('taf-empty').hidden = hasRows;
        $('taf-count').textContent = active ? `${matchesList.length.toLocaleString()} matching auction${matchesList.length === 1 ? '' : 's'}` : 'Results';
        if (!hasRows) {
            $('taf-empty').textContent = !apiKey ? 'Add your API key to start searching.' :
                !active ? 'Choose a filter to see matching auctions.' :
                state.scanning ? 'Scanning auctions…' :
                state.error && !state.records.size ? 'Could not load auction data.' : 'No matching auctions.';
            $('taf-results').replaceChildren();
        } else {
            const destinations = auctionPositions();
            const fragment = document.createDocumentFragment();
            for (const a of matchesList.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE)) {
                fragment.appendChild(makeRow(a, destinations));
            }
            $('taf-results').replaceChildren(fragment);
        }
        renderPagination(matchesList.length);
    }
 
    function cacheKeyId(key) {
        let hash = 2166136261;
        for (let i = 0; i < key.length; i++) {
            hash ^= key.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }
        return `${key.length}:${(hash >>> 0).toString(16)}`;
    }
    function isFresh(savedAt, ttl = CACHE_TTL_MS) {
        return Number.isFinite(savedAt) && savedAt > 0 &&
            Date.now() >= savedAt && Date.now() - savedAt < ttl;
    }
 
    let itemsCacheTimer = null;
    function cancelItemsCacheTimer() {
        if (itemsCacheTimer !== null) clearTimeout(itemsCacheTimer);
        itemsCacheTimer = null;
    }
    function scheduleItemsCacheExpiry() {
        cancelItemsCacheTimer();
        if (!panel.open || !apiKey || state.itemsLoading ||
            !isFresh(state.itemsCacheSavedAt, ITEMS_CACHE_TTL_MS)) return;
        const remaining = Math.max(1, state.itemsCacheSavedAt + ITEMS_CACHE_TTL_MS - Date.now() + 20);
        itemsCacheTimer = setTimeout(() => {
            itemsCacheTimer = null;
            if (panel.open && apiKey) ensureItemCategories();
        }, remaining);
    }
 
    function restoreItemsCache() {
        if (isFresh(state.itemsCacheSavedAt, ITEMS_CACHE_TTL_MS)) return true;
        let cache;
        try { cache = GM_getValue(ITEMS_CACHE_STORE, null); }
        catch { return false; }
        if (!cache || cache.version !== 1 || !cache.categories ||
            typeof cache.categories !== 'object' || Array.isArray(cache.categories)) return false;
        const categories = Object.entries(cache.categories)
            .filter(([id, category]) => /^\d+$/.test(id) && typeof category === 'string' && category.length > 0);
        if (!categories.length) return false;
        state.itemCategories = new Map(categories);
        state.itemsCacheSavedAt = Number(cache.savedAt) || 0;
        return isFresh(state.itemsCacheSavedAt, ITEMS_CACHE_TTL_MS);
    }
 
    async function ensureItemCategories() {
        if (!panel.open || !apiKey || state.itemsLoading) return;
        if (restoreItemsCache()) {
            updateChoicesFromData();
            render();
            scheduleItemsCacheExpiry();
            return;
        }
        cancelItemsCacheTimer();
        state.itemsLoading = true;
        state.itemsError = '';
        const token = ++state.itemsToken;
        const requestKey = apiKey;
        renderStatus();
        try {
            const data = await request(ITEMS_URL, requestKey);
            if (token !== state.itemsToken) return;
            if (!Array.isArray(data?.items) || !data.items.length) {
                throw new Error('The Torn item catalog was missing from the response.');
            }
            const categories = data.items
                .filter(item => norm(item?.type) === 'weapon' &&
                    Number.isSafeInteger(Number(item?.id)) &&
                    typeof item?.details?.category === 'string' && item.details.category.trim())
                .map(item => [String(item.id), item.details.category.trim()]);
            if (!categories.length) throw new Error('The item catalog contained no weapon categories.');
            state.itemCategories = new Map(categories);
            state.itemsCacheSavedAt = Date.now();
            try {
                GM_setValue(ITEMS_CACHE_STORE, {
                    version: 1,
                    savedAt: state.itemsCacheSavedAt,
                    categories: Object.fromEntries(state.itemCategories),
                });
            } catch (err) {
                console.warn('[Torn Auction Finder] Could not save item category cache.', err);
            }
            updateChoicesFromData();
        } catch (err) {
            if (token === state.itemsToken) {
                state.itemsError = String(err.message || err);
                console.warn('[Torn Auction Finder] Item category lookup failed.', err);
            }
        } finally {
            if (token === state.itemsToken) {
                state.itemsLoading = false;
                render();
                if (!state.itemsError) scheduleItemsCacheExpiry();
            }
        }
    }
 
    let cacheTimer = null;
    function cancelCacheTimer() {
        if (cacheTimer !== null) clearTimeout(cacheTimer);
        cacheTimer = null;
    }
    function scheduleCacheExpiry() {
        cancelCacheTimer();
        if (!panel.open || !apiKey || !state.finished || !isFresh(state.cacheSavedAt)) return;
        const remaining = Math.max(1, state.cacheSavedAt + CACHE_TTL_MS - Date.now() + 20);
        cacheTimer = setTimeout(() => {
            cacheTimer = null;
            if (panel.open && !state.scanning) scanAll();
        }, remaining);
    }
    function restoreCache() {
        if (state.finished && isFresh(state.cacheSavedAt)) return true;
        let cache;
        try { cache = GM_getValue(CACHE_STORE, null); }
        catch { return false; }
        if (!cache || cache.version !== 1 || cache.keyId !== cacheKeyId(apiKey) ||
            !isFresh(cache.savedAt) || !Array.isArray(cache.auctions)) return false;
        state.records = new Map(cache.auctions
            .filter(a => a?.item && a.id != null)
            .map(a => [String(a.id), a]));
        state.finished = true;
        state.scannedPages = Number(cache.pages) || 0;
        state.snapshot = cache.snapshot ?? null;
        state.cacheSavedAt = cache.savedAt;
        state.error = '';
        updateChoicesFromData();
        return true;
    }
    function saveCache() {
        try {
            GM_setValue(CACHE_STORE, {
                version: 1,
                keyId: cacheKeyId(apiKey),
                savedAt: state.cacheSavedAt,
                pages: state.scannedPages,
                snapshot: state.snapshot,
                auctions: [...state.records.values()],
            });
        } catch (err) {
            console.warn('[Torn Auction Finder] Could not save local auction cache.', err);
        }
    }
    function renderStatus() {
        $('taf-forget').hidden = !apiKey;
        $('taf-refresh').disabled = !apiKey || state.scanning;
        const age = state.finished && (state.snapshot || state.cacheSavedAt)
            ? ` · ${Math.max(0, Math.floor((Date.now() - (state.snapshot ? Number(state.snapshot) * 1000 : state.cacheSavedAt)) / 60000))}m API data age`
            : '';
        const itemStatus = state.itemsLoading ? ' · loading weapon types' :
            state.itemsError ? ' · weapon types unavailable' : '';
        $('taf-status').textContent = !apiKey ? 'Add your API key to begin.' :
            state.scanning ? `Scanning auctions… ${state.scanProgress.toLocaleString()} found${itemStatus}` :
            state.error ? `${state.error}${state.records.size ? ' · Previous results shown' : ''}${itemStatus}` :
            state.finished ? `${state.records.size.toLocaleString()} auctions ready${age} · 30m cache${itemStatus}` :
            `Ready to search${itemStatus}`;
    }
    function render() { renderStatus(); renderResults(); }
 
    function clearData() {
        cancelCacheTimer();
        state.scanToken++;
        state.records.clear();
        state.page = 1;
        state.scannedPages = 0;
        state.scanProgress = 0;
        state.scanning = false;
        state.finished = false;
        state.error = '';
        state.snapshot = null;
        state.cacheSavedAt = 0;
        updateChoicesFromData();
    }
 
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    async function scanAll(force = false) {
        if (!panel.open || !apiKey || state.scanning) return;
        if (!force && restoreCache()) { render(); scheduleCacheExpiry(); return; }
        cancelCacheTimer();
        state.scanning = true;
        state.error = '';
        state.scanProgress = 0;
        const token = ++state.scanToken;
        const requestKey = apiKey;
        const records = new Map();
        const seen = new Set();
        let next = FIRST_URL;
        let pages = 0;
        let snapshot = null;
        render();
        try {
            while (next && token === state.scanToken) {
                if (pages >= MAX_API_PAGES) throw new Error('Stopped at the safety limit for API pages.');
                const url = validatedUrl(next);
                if (seen.has(url)) throw new Error('The API repeated a pagination link.');
                seen.add(url);
                const elapsed = Date.now() - state.lastFetch;
                if (state.lastFetch && elapsed < REQUEST_SPACING_MS) await sleep(REQUEST_SPACING_MS - elapsed);
                if (token !== state.scanToken) return;
                state.lastFetch = Date.now();
                const data = await request(url, requestKey);
                if (token !== state.scanToken) return;
                if (!Array.isArray(data?.auctionhouse)) throw new Error('The auction list was missing from the response.');
                for (const item of data.auctionhouse) {
                    if (item?.item && item.id != null) records.set(String(item.id), item);
                }
                pages++;
                snapshot = data.auctionhouse_timestamp ?? snapshot;
                next = data._metadata?.links?.next || null;
                state.scanProgress = records.size;
                renderStatus();
            }
            if (token === state.scanToken) {
                state.records = records;
                state.scannedPages = pages;
                state.snapshot = snapshot;
                state.cacheSavedAt = Date.now();
                state.finished = true;
                state.page = 1;
                updateChoicesFromData();
                saveCache();
            }
        } catch (err) {
            if (token === state.scanToken) {
                state.error = String(err.message || err);
                console.warn('[Torn Auction Finder]', err);
            }
        } finally {
            if (token === state.scanToken) {
                state.scanning = false;
                state.scanProgress = 0;
                render();
                if (!state.error) scheduleCacheExpiry();
            }
        }
    }
 
    function changedFilter() { state.page = 1; renderResults(); }
    let inputDebounce = 0;
    panel.addEventListener('input', e => {
        if (!e.target.matches('input') || e.target.id === 'taf-key') return;
        if (e.target.id === 'taf-name') { state.exactName = ''; renderSuggestions(); }
        if (e.target.hasAttribute('data-taf-number')) updateAmountValidity();
        clearTimeout(inputDebounce);
        inputDebounce = setTimeout(changedFilter, 70);
    });
    panel.addEventListener('change', e => {
        if (e.target.id === 'taf-type') updateSubtypeChoices();
        if (e.target.matches('select')) changedFilter();
    });
    $('taf-reset').addEventListener('click', () => {
        for (const field of panel.querySelectorAll('.taf-form input')) field.value = '';
        for (const select of panel.querySelectorAll('.taf-form select')) select.value = '';
        updateSubtypeChoices();
        $('taf-sort').value = 'end-asc';
        state.exactName = '';
        hideSuggestions();
        updateAmountValidity();
        changedFilter();
    });
    $('taf-refresh').addEventListener('click', () => scanAll(true));
    $('taf-key-toggle').addEventListener('click', () => {
        const box = $('taf-key-box');
        box.hidden = !box.hidden;
        $('taf-key-toggle').setAttribute('aria-expanded', String(!box.hidden));
        if (!box.hidden) $('taf-key').focus();
    });
    function showKeyBox(open) {
        $('taf-key-box').hidden = !open;
        $('taf-key-toggle').setAttribute('aria-expanded', String(open));
    }
    $('taf-save').addEventListener('click', () => {
        const candidate = $('taf-key').value.trim();
        if (!/^[A-Za-z0-9]{16}$/.test(candidate)) {
            state.error = 'Enter a valid 16-character Torn API key.';
            renderStatus(); return;
        }
        const keyChanged = apiKey !== candidate;
        if (keyChanged) {
            cancelItemsCacheTimer();
            state.itemsToken++;
            state.itemsLoading = false;
            state.itemsError = '';
        }
        apiKey = candidate;
        GM_setValue(KEY_STORE, apiKey);
        $('taf-key').value = '';
        showKeyBox(false);
        clearData();
        if (keyChanged) {
            GM_deleteValue(CACHE_STORE);
        }
        ensureItemCategories();
        scanAll();
    });
    $('taf-key').addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); $('taf-save').click(); }
    });
    $('taf-forget').addEventListener('click', () => {
        cancelItemsCacheTimer();
        state.itemsToken++;
        state.itemsLoading = false;
        state.itemsError = '';
        GM_deleteValue(KEY_STORE);
        GM_deleteValue(CACHE_STORE);
        apiKey = '';
        $('taf-key').value = '';
        clearData();
        showKeyBox(true);
        render();
    });
    panel.addEventListener('toggle', () => {
        if (!panel.open) { hideSuggestions(); cancelCacheTimer(); cancelItemsCacheTimer(); return; }
        if (!apiKey) showKeyBox(true);
        render();
        if (apiKey) {
            ensureItemCategories();
            if (!state.scanning) scanAll();
        }
    });
 
    function highlightTarget() {
        const params = new URLSearchParams(location.hash.replace(/^#/, ''));
        const tab = params.get('itemtab');
        if (!['weapons', 'armor', 'items'].includes(tab)) return;
        const offset = Number(params.get('start') || 0);
        if (!Number.isInteger(offset) || offset < 0 || offset % PAGE_SIZE !== 0) return;
 
        const store = navigationStore(tab, offset);
        const target = GM_getValue(store, null);
        if (!target?.id) return;
        if (Date.now() - Number(target.created) > TARGET_TTL_MS) {
            GM_deleteValue(store);
            return;
        }
 
        const area = document.querySelector(`#auction-house-tabs [data-itemtype="${tab}"]`);
        if (!area) return;
        if (area.getAttribute('aria-hidden') === 'true') return;
        const active = area.querySelector('.pagination .page-number.active');
        const activePage = Number(active?.getAttribute('page') || active?.textContent?.trim() || NaN);
        if (activePage !== offset / PAGE_SIZE + 1) return;
        const rows = [...area.querySelectorAll('.items-list > li[id]')];
        if (!rows.length) return;
        const row = rows.find(li => li.id === String(target.id));
        if (row) {
            row.classList.add('taf-highlight-auction');
        }
        GM_deleteValue(store);
    }
 
    function mount() {
        if (panel.isConnected) return;
        const heading = [...document.querySelectorAll('.content-wrapper .content-title')]
            .find(node => norm(node.querySelector('h4')?.textContent) === 'auction house' && node.querySelector('.page-head-delimiter'));
        if (!heading) return;
        if (!style.isConnected) document.head.appendChild(style);
        heading.insertAdjacentElement('afterend', panel);
    }
    mount();
    const watcher = new MutationObserver(() => { if (!panel.isConnected) mount(); highlightTarget(); });
    watcher.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('hashchange', highlightTarget);
    highlightTarget();
    render();
})();