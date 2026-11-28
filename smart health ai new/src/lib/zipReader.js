/**
 * Minimal ZIP reader for Office Open XML containers (.docx, .xlsx).
 *
 * This parser reads the central directory, validates entry bounds, and
 * decompresses entries with the platform's own DecompressionStream using raw
 * DEFLATE. It does not extract to disk, follow links, or evaluate macros.
 *
 * If DecompressionStream is unavailable, compressed entries return an explicit
 * error instead of silently producing empty content.
 */

const SIG_EOCD = 0x06054b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_LOCAL = 0x04034b50;

function findEndOfCentralDirectory(view) {
  const maxComment = 0xffff;
  const start = Math.max(0, view.byteLength - maxComment - 22);
  for (let offset = view.byteLength - 22; offset >= start; offset -= 1) {
    if (view.getUint32(offset, true) === SIG_EOCD) return offset;
  }
  return -1;
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error(
      'This environment has no DecompressionStream, so compressed ZIP entries cannot be read.',
    );
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Read every file entry from a ZIP archive.
 *
 * @param {ArrayBuffer|Uint8Array} input
 * @returns {Promise<{entries: Array<{name:string, data:Uint8Array, method:number, compressedSize:number, size:number}>, errors: string[], truncated: boolean}>}
 */
export async function readZip(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 22) {
    return { entries: [], errors: ['The file is too small to be a ZIP archive.'], truncated: false };
  }

  const eocd = findEndOfCentralDirectory(view);
  if (eocd < 0) {
    return { entries: [], errors: ['No ZIP end-of-central-directory record was found.'], truncated: false };
  }

  const entryCount = view.getUint16(eocd + 10, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (centralOffset >= bytes.byteLength) {
    return { entries: [], errors: ['The ZIP central-directory offset is outside the file.'], truncated: false };
  }

  const entries = [];
  const errors = [];
  let cursor = centralOffset;
  const maxEntries = 1000;
  const maxEntryBytes = 20 * 1024 * 1024;
  const maxTotalBytes = 100 * 1024 * 1024;
  const maxExpansionRatio = 100;
  let totalBytes = 0;

  if (entryCount > maxEntries) {
    return {
      entries: [],
      errors: [`ZIP has ${entryCount} entries; the safety limit is ${maxEntries}.`],
      truncated: true,
    };
  }

  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > bytes.byteLength || view.getUint32(cursor, true) !== SIG_CENTRAL) {
      errors.push(`Central-directory entry ${index + 1} is malformed.`);
      break;
    }

    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const nameStart = cursor + 46;
    const nameEnd = nameStart + nameLength;

    if (nameEnd > bytes.byteLength) {
      errors.push(`Entry ${index + 1} has a filename outside the file.`);
      break;
    }
    const name = new TextDecoder('utf-8').decode(bytes.subarray(nameStart, nameEnd));
    cursor = nameEnd + extraLength + commentLength;

    const normalizedName = name.replace(/\\/g, '/');
    const unsafePath =
      name.includes('\0')
      || normalizedName.startsWith('/')
      || /^[a-zA-Z]:/.test(normalizedName)
      || normalizedName.split('/').some((segment) => segment === '..');
    if (unsafePath) {
      errors.push(`Entry "${name}" was rejected because it uses an unsafe archive path.`);
      continue;
    }
    if (uncompressedSize > maxEntryBytes) {
      errors.push(`Entry "${name}" exceeds the ${maxEntryBytes / 1024 / 1024} MB per-entry limit.`);
      continue;
    }
    if (method === 8 && compressedSize > 0 && uncompressedSize / compressedSize > maxExpansionRatio) {
      errors.push(`Entry "${name}" exceeds the safety decompression ratio.`);
      continue;
    }
    if (totalBytes + uncompressedSize > maxTotalBytes) {
      errors.push(`The archive exceeds the ${maxTotalBytes / 1024 / 1024} MB decompressed-content limit.`);
      break;
    }
    totalBytes += uncompressedSize;

    if (name.endsWith('/')) continue;

    if (localOffset + 30 > bytes.byteLength || view.getUint32(localOffset, true) !== SIG_LOCAL) {
      errors.push(`Entry "${name}" has a malformed local header.`);
      continue;
    }
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > bytes.byteLength) {
      errors.push(`Entry "${name}" extends past the end of the file.`);
      continue;
    }

    try {
      const stored = bytes.subarray(dataStart, dataEnd);
      const data = method === 0
        ? stored.slice()
        : method === 8
          ? await inflateRaw(stored)
          : null;
      if (!data) {
        errors.push(`Entry "${name}" uses unsupported compression method ${method}.`);
        continue;
      }
      if (data.byteLength > maxEntryBytes) {
        errors.push(`Entry "${name}" exceeds the ${maxEntryBytes / 1024 / 1024} MB per-entry limit after decompression.`);
        continue;
      }
      if (uncompressedSize > 0 && data.byteLength !== uncompressedSize) {
        errors.push(`Entry "${name}" has inconsistent decompressed size metadata.`);
        continue;
      }
      entries.push({ name, data, method, compressedSize, size: uncompressedSize });
    } catch (error) {
      errors.push(`Entry "${name}" could not be decompressed: ${error?.message || 'unknown error'}.`);
    }
  }

  return { entries, errors, truncated: errors.length > 0 };
}

/** Find one entry by exact name or case-insensitive suffix. */
export function findZipEntry(entries, name) {
  const lower = name.toLowerCase();
  return entries.find((entry) => entry.name.toLowerCase() === lower)
    || entries.find((entry) => entry.name.toLowerCase().endsWith(`/${lower}`))
    || null;
}

/** Decode an entry as UTF-8 text. */
export function entryText(entry) {
  if (!entry) return null;
  return new TextDecoder('utf-8').decode(entry.data);
}
