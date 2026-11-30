/**
 * TornTools eklentisini Chrome Web Store'dan indirir, açar, Electron'a uyumlu hale getirir.
 * - CRX3 paketini çözer (bağımlılık yok: kendi küçük protobuf + zip okuyucusu)
 * - Paketin imzalarını Chrome gibi doğrular: ID'si TornTools olan anahtar imzalamış olmalı, hiçbir imza bozuk olmamalı
 * - manifest'e Web Store public key'ini yazar → eklenti ID'si sabit kalır (ayarlar güncellemede kaybolmaz)
 * - Electron'da olmayan API'ler için tt-electron-shim.js ekler
 * - Günde bir kez güncelleme kontrolü yapar; ağ yoksa son kurulu sürümü kullanır
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { APP_ROOT, T } = require('../app-paths');

const EXT_ID = 'hjpaapdjcgbmeikfnahipphknonhlhib';
const SHIM_FILE = path.join(APP_ROOT, 'extension-shim', 'tt-electron-shim.js');
const SHIM_VERSION = 3; // shim değişirse artır → eklenti yeniden kurulur
const CHECK_EVERY_MS = 24 * 3600_000;
const EXT_PAGES = ['popup.html', 'options.html', 'targets.html', 'tos.html', 'offscreen.html'];

const crxUrl = () => `https://clients2.google.com/service/update2/crx?response=redirect&prodversion=${process.versions.chrome || '140.0.0.0'}&acceptformat=crx3&x=id%3D${EXT_ID}%26uc`;

function varint(buf, p) {
  let r = 0, mul = 1, b;
  do { b = buf[p++]; r += (b & 0x7f) * mul; mul *= 128; } while (b & 0x80);
  return [r, p];
}
function pbFields(buf) {
  const out = [];
  let p = 0;
  while (p < buf.length) {
    const [tag, p1] = varint(buf, p); p = p1;
    const field = Math.floor(tag / 8), wt = tag & 7;
    if (wt === 2) {
      const [len, p2] = varint(buf, p); p = p2;
      if (p + len > buf.length) throw new Error(T('CRX başlığı çözülemedi', 'Could not parse the CRX header'));
      out.push({ field, data: buf.subarray(p, p + len) }); p += len;
    }
    else if (wt === 0) { p = varint(buf, p)[1]; }
    else if (wt === 5) p += 4;
    else if (wt === 1) p += 8;
    else throw new Error(T('CRX başlığı çözülemedi', 'Could not parse the CRX header'));
  }
  return out;
}
const idFromKey = (der) => [...crypto.createHash('sha256').update(der).digest('hex').slice(0, 32)]
  .map((ch) => String.fromCharCode(97 + parseInt(ch, 16))).join('');

// CRX3 imzası (Chromium components/crx_file): her kanıt (2 = RSA, 3 = ECDSA, ikisi de SHA-256) şu baytları imzalar:
// "CRX3 SignedData\0" + signed_header_data uzunluğu (uint32 LE) + signed_header_data + arşiv.
// signed_header_data (alan 10000) içindeki crx_id, eklenti ID'sinin ilk 16 baytıdır.
const CRX3_CONTEXT = Buffer.from('CRX3 SignedData\0', 'latin1');
const KEY_TYPE = { 2: 'rsa', 3: 'ec' };
const badSignature = () => new Error(T('TornTools paketinin imzası doğrulanamadı', 'The TornTools package signature could not be verified'));

function parseCrx(buf, expectedId = EXT_ID) {
  if (buf.length < 12 || buf.toString('latin1', 0, 4) !== 'Cr24') throw new Error(T('İndirilen dosya CRX değil', 'The downloaded file is not a CRX'));
  const ver = buf.readUInt32LE(4);
  if (ver !== 3) throw new Error(T('Desteklenmeyen CRX sürümü: ', 'Unsupported CRX version: ') + ver);
  const hs = buf.readUInt32LE(8);
  if (12 + hs > buf.length) throw new Error(T('CRX başlığı çözülemedi', 'Could not parse the CRX header'));
  const fields = pbFields(buf.subarray(12, 12 + hs));
  const zip = buf.subarray(12 + hs);

  const signedData = fields.find((f) => f.field === 10000)?.data;
  const crxId = signedData && pbFields(signedData).find((f) => f.field === 1)?.data;
  if (!crxId || crxId.length !== 16) throw badSignature();
  const declaredId = [...crxId.toString('hex')].map((ch) => String.fromCharCode(97 + parseInt(ch, 16))).join('');
  if (declaredId !== expectedId) throw badSignature();
  const size = Buffer.alloc(4);
  size.writeUInt32LE(signedData.length);

  let key = null;
  for (const f of fields) {
    if (!KEY_TYPE[f.field]) continue;
    const proof = pbFields(f.data);
    const der = proof.find((x) => x.field === 1)?.data, signature = proof.find((x) => x.field === 2)?.data;
    if (!der || !signature) throw badSignature();
    let publicKey;
    try { publicKey = crypto.createPublicKey({ key: der, format: 'der', type: 'spki' }); } catch { throw badSignature(); }
    if (publicKey.asymmetricKeyType !== KEY_TYPE[f.field]) throw badSignature();
    const ok = crypto.createVerify('sha256').update(CRX3_CONTEXT).update(size).update(signedData).update(zip).verify(publicKey, signature);
    if (!ok) throw badSignature(); // Chrome gibi: bozuk tek bir imza bile paketi geçersiz kılar
    if (idFromKey(der) === expectedId) key = der;
  }
  if (!key) throw badSignature(); // TornTools'un kendi anahtarının imzası yok
  return { zip, key };
}

const MAX_UNZIP_BYTES = 512 * 1024 * 1024;

function unzip(buf, dest) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error(T('ZIP sonu bulunamadı', 'Could not find the end of the ZIP file'));
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const root = path.resolve(dest);
  fs.mkdirSync(root, { recursive: true });
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error(T('ZIP dizini bozuk', 'The ZIP directory is corrupt'));
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const lho = buf.readUInt32LE(p + 42);
    // ZIP paths use "/"; a "\" is read as a separator too, so "..\x" is caught on every platform, not only on Windows
    const name = buf.toString('utf8', p + 46, p + 46 + nlen).replace(/\\/g, '/');
    p += 46 + nlen + xlen + clen;
    const out = path.resolve(root, name);
    if (!out.startsWith(root + path.sep)) continue; // zip-slip koruması
    if (name.endsWith('/')) { fs.mkdirSync(out, { recursive: true }); continue; }
    if (buf.readUInt32LE(lho) !== 0x04034b50) throw new Error(T('ZIP dosya başlığı bozuk', 'A ZIP file header is corrupt'));
    // Every file is unpacked to exactly the size the directory declares, and all of them together stay
    // under MAX_UNZIP_BYTES: a damaged or hostile archive cannot fill the disk or memory.
    total += usize;
    if (total > MAX_UNZIP_BYTES) throw new Error(T('ZIP içeriği çok büyük', 'The ZIP content is too large'));
    const start = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28);
    const data = buf.subarray(start, start + csize);
    let content;
    if (method === 0) content = data;
    else if (method === 8) content = zlib.inflateRawSync(data, { maxOutputLength: Math.max(1, usize) });
    else throw new Error(T('Desteklenmeyen ZIP sıkıştırması: ', 'Unsupported ZIP compression: ') + method);
    if (content.length !== usize) throw new Error(T('ZIP dosyası beklenen boyutta değil', 'A ZIP file does not have its declared size'));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, content);
  }
}

function patchExtension(dir, key) {
  const mfile = path.join(dir, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(mfile, 'utf8'));
  if (key) manifest.key = key.toString('base64');
  delete manifest.update_url;
  // Electron cannot show Chromium's optional host prompt in an embedded tab.
  // Give the verified extension access to its declared HTTPS service hosts at load.
  // TornTools still controls which services are enabled through its own preferences.
  if (manifest.manifest_version === 3 && Array.isArray(manifest.optional_host_permissions)) {
    const serviceHosts = manifest.optional_host_permissions.filter((pattern) => /^https:\/\/[a-z0-9.-]+(?::\d+)?\//i.test(pattern));
    manifest.host_permissions = [...new Set([...(manifest.host_permissions || []), ...serviceHosts])];
    manifest.optional_host_permissions = manifest.optional_host_permissions.filter((pattern) => !serviceHosts.includes(pattern));
  }
  fs.writeFileSync(mfile, JSON.stringify(manifest, null, 2));
  // "_" ile başlayan klasörler paketsiz yüklemede reddedilir
  fs.rmSync(path.join(dir, '_metadata'), { recursive: true, force: true });

  const shim = fs.readFileSync(SHIM_FILE, 'utf8');
  const shimPath = path.join(dir, 'tt-electron-shim.js');
  const bgName = manifest.background?.service_worker;
  if (bgName) {
    const bg = path.join(dir, bgName);
    let source = fs.readFileSync(bg, 'utf8');
    if (!key) {
      const prefix = fs.readFileSync(shimPath, 'utf8') + '\n;\n';
      if (!source.startsWith(prefix)) throw new Error('Cached TornTools worker has an unexpected shim prefix');
      source = source.slice(prefix.length);
    }
    fs.writeFileSync(bg, shim + '\n;\n' + source);
  }
  fs.writeFileSync(shimPath, shim);
  for (const page of EXT_PAGES) {
    const f = path.join(dir, page);
    if (!fs.existsSync(f)) continue;
    const html = fs.readFileSync(f, 'utf8');
    if (html.includes('tt-electron-shim.js')) continue;
    fs.writeFileSync(f, html.replace(/<head\b[^>]*>/i, '$&\n\t\t<script src="/tt-electron-shim.js"></script>'));
  }
  return manifest;
}

const readJson = (f, fb) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fb; } };

/**
 * @returns {Promise<{dir: string, version: string, updated: boolean, error?: string}>}
 */
async function ensureTornTools({ baseDir, log = () => {}, force = false }) {
  const root = path.join(baseDir, 'extensions', 'torntools');
  fs.mkdirSync(root, { recursive: true });
  const stateFile = path.join(root, 'state.json');
  const st = readJson(stateFile, {}) || {};
  const cacheName = typeof st.dir === 'string' && /^[\w.-]+$/.test(st.dir) && st.dir !== '.' && st.dir !== '..';
  const currentDir = cacheName && fs.existsSync(path.join(root, st.dir, 'manifest.json')) ? path.join(root, st.dir) : null;
  const fresh = currentDir && st.shim === SHIM_VERSION && Date.now() - (st.checkedAt || 0) < CHECK_EVERY_MS;
  if (fresh && !force) return { dir: currentDir, version: st.version, updated: false };

  let tmp = null;
  function install(version, key, checkedAt) {
    patchExtension(tmp, key);
    const finalName = `v${version}-${path.basename(tmp).slice(4)}`;
    const dir = path.join(root, finalName);
    const nextState = tmp + '.json';
    try {
      fs.writeFileSync(nextState, JSON.stringify({ dir: finalName, version, checkedAt, shim: SHIM_VERSION }, null, 2));
      fs.renameSync(tmp, dir);
      tmp = dir;
      fs.renameSync(nextState, stateFile);
      tmp = null;
    } finally {
      fs.rmSync(nextState, { force: true });
    }
    // A locked file in an old install does not invalidate the active copy.
    try {
      for (const d of fs.readdirSync(root)) {
        if (d !== finalName && d !== 'state.json') fs.rmSync(path.join(root, d), { recursive: true, force: true });
      }
    } catch (error) { log('TornTools eski önbellek temizliği:', error.message); }
    log('TornTools kuruldu:', version);
    return { dir, version, updated: true };
  }

  try {
    const res = await fetch(crxUrl(), { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'User-Agent': `Mozilla/5.0 Chrome/${process.versions.chrome}` } });
    if (!res.ok) throw new Error(`Chrome Web Store HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const { zip, key } = parseCrx(buf);
    tmp = fs.mkdtempSync(path.join(root, 'tmp-'));
    unzip(zip, tmp);
    const version = readJson(path.join(tmp, 'manifest.json'), {}).version;
    if (!version) throw new Error(T('manifest.json okunamadı', 'Could not read manifest.json'));

    if (currentDir && st.version === version && st.shim === SHIM_VERSION) {
      fs.rmSync(tmp, { recursive: true, force: true });
      fs.writeFileSync(stateFile, JSON.stringify({ ...st, checkedAt: Date.now() }, null, 2));
      return { dir: currentDir, version, updated: false };
    }
    return install(version, key, Date.now());
  } catch (e) {
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
    log('TornTools indirme/güncelleme hatası:', e.message);
    if (currentDir && st.shim === 2) {
      // The cached install already passed signature checks. Update its shim even
      // when the Web Store is unavailable, preserving its key and extension ID.
      try {
        tmp = fs.mkdtempSync(path.join(root, 'tmp-'));
        fs.cpSync(currentDir, tmp, { recursive: true });
        return install(st.version, null, st.checkedAt || 0);
      } catch (err) {
        if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
        log('TornTools yerel uyumluluk güncellemesi:', err.message);
      }
    }
    if (currentDir) return { dir: currentDir, version: st.version, updated: false, error: e.message };
    throw e;
  }
}

module.exports = { ensureTornTools, unzip, parseCrx };
