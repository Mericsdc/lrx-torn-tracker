  // Appended inside the pinned userscript's closure, after its default thresholds.
  const factionRestrictions = new Map();
  const retryDelay = 30_000;
  let annotations = new Map();
  let scheduled = false;

  function scheduleRender() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      render();
    });
  }

  function getRestrictions() {
    const forumLink = document.querySelector('a.forum-thread[href]');
    if (!forumLink) return null;
    const params = new URLSearchParams(forumLink.hash.replace(/^#\/?/, ''));
    const factionId = params.get('a');
    if (!/^[1-9]\d*$/.test(factionId || '')) return null;
    let entry = factionRestrictions.get(factionId);
    if (!entry || entry.retryAt <= Date.now()) {
      entry = { table: null, retryAt: Infinity };
      factionRestrictions.set(factionId, entry);
      chrome.runtime.sendMessage({
        channel: 'lrx-userscript-request', action: 'request', script: 'oc-min-cpr', id: factionId,
        url: `https://raw.githubusercontent.com/xentac/oc_role_restrictions/refs/heads/main/${factionId}.json`,
        method: 'GET', timeout: 8000,
      }, (result) => {
        const status = result?.response?.status;
        if (chrome.runtime.lastError || !status || status === 429 || status >= 500) {
          entry.retryAt = Date.now() + retryDelay;
          return;
        }
        if (status !== 200) return;
        try {
          const table = JSON.parse(result.response.responseText);
          if (!table || typeof table !== 'object' || Array.isArray(table)) return;
          entry.table = table;
          scheduleRender();
        } catch { /* Keep the bundled thresholds for unavailable or unreadable data. */ }
      });
    }
    return entry.table;
  }

  function validRoles(table, crime) {
    const rows = table && Object.hasOwn(table, crime) ? table[crime] : null;
    return Array.isArray(rows) ? rows.filter((row) => typeof row?.role === 'string' &&
      Number.isInteger(row.lower) && row.lower >= 0 && row.lower <= 100) : [];
  }

  function render() {
    const next = new Map();
    const root = document.getElementById('faction-crimes-root');
    const view = new URLSearchParams(location.hash.replace(/^#\/?/, '')).get('tab');
    const tab = root?.querySelector('button[class*="active__"] span[class*="tabName__"]')?.textContent.trim();
    if ((!view || view === 'crimes') && (tab === 'Recruiting' || tab === 'Planning')) {
      const restrictions = getRestrictions();
      for (const crime of root.querySelectorAll('[data-oc-id]')) {
        const name = crime.querySelector('p[class*="panelTitle__"]')?.textContent.trim();
        if (!name) continue;
        const roles = new Map(validRoles(ocRoleInfluence, name).map(({ role, lower }) => [role, lower]));
        for (const { role, lower } of validRoles(restrictions, name)) roles.set(role, lower);
        const ordered = [...roles.values()].sort((a, b) => a - b);
        for (const title of crime.querySelectorAll('button[class*="slotHeader__"] [class*="title__"]')) {
          const slot = title.closest('button');
          const chance = title.nextElementSibling;
          const cpr = Number.parseInt(chance?.textContent, 10);
          if (!Number.isInteger(cpr) || cpr < 0 || cpr > 100) continue;
          const lower = roles.get(title.textContent.trim()) ?? 70;
          const upper = Math.max(lower + 10, ordered[0] === lower ? ordered[1] ?? 0 : 0);
          const previous = annotations.get(slot);
          let badge = previous?.parentElement === chance ? previous : null;
          if (!badge) {
            badge = document.createElement('span');
            badge.className = 'lrx-oc-cpr-min';
            chance.append(badge);
          }
          if (badge.textContent !== `/${lower}`) badge.textContent = `/${lower}`;
          slot.dataset.lrxOcCpr = cpr < lower ? 'below' : cpr < upper ? 'meets' : 'high';
          next.set(slot, badge);
        }
      }
    }
    for (const [slot, badge] of annotations) {
      if (next.get(slot) !== badge) badge.remove();
      if (!next.has(slot)) delete slot.dataset.lrxOcCpr;
    }
    annotations = next;
  }

  window.addEventListener('hashchange', scheduleRender);
  new MutationObserver(scheduleRender).observe(document.body, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ['class', 'href', 'data-oc-id'],
  });
  render();
