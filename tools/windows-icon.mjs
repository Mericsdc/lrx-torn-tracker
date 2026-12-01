import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Data, NtExecutable, NtExecutableResource, Resource } from 'resedit';

const [exePath, iconPath, mode] = process.argv.slice(2);
assert.ok(exePath && iconPath && (mode === undefined || mode === '--check'),
  'Usage: node tools/windows-icon.mjs EXE ICO [--check]');

const { icons } = Data.IconFile.from(fs.readFileSync(iconPath));
assert.ok(icons.length, 'The application ICO has no images');
const executable = NtExecutable.from(fs.readFileSync(exePath));
const resources = NtExecutableResource.from(executable);

function iconGroup(entries) {
  const groups = Resource.IconGroupEntry.fromEntries(entries);
  assert.equal(groups.length, 1, 'Expected one Windows executable icon group');
  return groups[0];
}

function verify(entries) {
  const group = iconGroup(entries);
  assert.equal(group.icons.length, icons.length, 'The executable is missing icon images');
  const images = new Map(entries.filter((entry) => entry.type === 3 && entry.lang === group.lang)
    .map(({ id, bin }) => [id, Buffer.from(bin)]));
  for (const [index, icon] of icons.entries()) {
    const frame = group.icons[index];
    const expected = Buffer.from(icon.data.isIcon() ? icon.data.generate() : icon.data.bin);
    const size = `${icon.width || 256}×${icon.height || 256}`;
    assert.deepEqual([frame.width, frame.height], [icon.width, icon.height], `Incorrect icon dimensions for ${size}`);
    assert.equal(frame.dataSize, expected.byteLength, `Incorrect Windows resource length for ${size}`);
    assert.ok(images.get(frame.iconID)?.equals(expected), `Incorrect Windows icon image for ${size}`);
  }
}

if (mode === '--check') {
  verify(resources.entries);
} else {
  const { id, lang } = iconGroup(resources.entries);
  Resource.IconGroupEntry.replaceIconsForResource(resources.entries, id, lang, icons.map(({ data }) => data));
  resources.outputResource(executable);
  const output = Buffer.from(executable.generate());
  verify(NtExecutableResource.from(NtExecutable.from(output)).entries);
  fs.writeFileSync(exePath, output);
}
console.log(`Verified ${icons.length} Windows icon images`);
