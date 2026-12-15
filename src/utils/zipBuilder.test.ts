import test from 'node:test';
import assert from 'node:assert/strict';
import { buildZipArchive, computeCrc32 } from './zipBuilder';

test('computeCrc32 matches standard IEEE 802.3 checksum for "123456789"', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(computeCrc32(bytes), 0xcbf43926);
});

test('buildZipArchive produces valid PKZIP headers and EOCD for UTF-8 Persian & English entries', () => {
  const archive = buildZipArchive([
    { path: 'wrangler.jsonc', content: '{"name":"bot"}' },
    { path: 'src/index.ts', content: '// سلام دنیا\nexport default {};' },
  ]);

  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  // Local File Header magic PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);

  // End of Central Directory record at last 22 bytes: PK\x05\x06
  const eocdOffset = archive.length - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  // Total entries count == 2
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);
});
