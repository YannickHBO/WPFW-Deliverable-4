import fs from 'node:fs';
import path from 'node:path';

/**
 * Vite plugin: the width and height of every image in public/images, as the module "virtual:image-sizes":
 * { '/images/blog/photo.jpg': [width, height] }. The gallery gives its images that size before they load, so the page
 * doesn't move when they arrive (layout shift). Images on other sites aren't in it; they work as before.
 * Reads the size from the start of the file itself, so no extra package is needed.
 */
export default function imageSizes() {
  const id = 'virtual:image-sizes';
  const resolvedId = '\0' + id;
  let imagesDir;

  return {
    name: 'image-sizes',
    configResolved(config) {
      imagesDir = path.join(config.publicDir, 'images');
    },
    resolveId: (source) => (source === id ? resolvedId : undefined),
    load(loadId) {
      if (loadId === resolvedId) return `export default ${JSON.stringify(readSizes(imagesDir))};`;
    },
    // npm run dev: a new or changed image counts after a reload of the page, without restarting Vite.
    configureServer(server) {
      server.watcher.add(imagesDir);
      const refresh = (file) => {
        if (!file.startsWith(imagesDir)) return;
        const module = server.moduleGraph.getModuleById(resolvedId);
        if (module) server.moduleGraph.invalidateModule(module);
      };
      server.watcher.on('add', refresh).on('change', refresh).on('unlink', refresh);
    }
  };
}

/** All images under dir, by their address on the site. */
export function readSizes(dir) {
  const sizes = {};
  if (!fs.existsSync(dir)) return sizes;
  for (const entry of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath, entry.name);
    let size = null;
    try {
      size = imageSize(fs.readFileSync(file));
    } catch {
      // A damaged or unusual file: the gallery measures it when it loads, as before.
    }
    if (size) sizes['/' + path.relative(path.dirname(dir), file).split(path.sep).join('/')] = size;
  }
  return sizes;
}

/** [width, height] as the browser shows the image, or null for an unknown format. */
export function imageSize(data) {
  if (data.length < 24) return null;

  // PNG: the IHDR chunk comes first.
  if (data.readUInt32BE(0) === 0x89504e47) return [data.readUInt32BE(16), data.readUInt32BE(20)];

  // GIF: "GIF87a" or "GIF89a", then width and height.
  if (data.toString('ascii', 0, 3) === 'GIF') return [data.readUInt16LE(6), data.readUInt16LE(8)];

  // WebP: lossy (VP8), lossless (VP8L) or extended (VP8X).
  if (data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = data.toString('ascii', 12, 16);
    if (chunk === 'VP8 ') return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
    if (chunk === 'VP8L') {
      const bits = data.readUInt32LE(21);
      return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
    }
    if (chunk === 'VP8X') return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
    return null;
  }

  // JPEG: walk the segments to the frame header (SOF). Exif orientation 5 to 8 means the camera turned the photo a
  // quarter; browsers show it turned, so width and height swap.
  if (data.readUInt16BE(0) === 0xffd8) {
    let offset = 2;
    let turned = false;
    while (offset + 9 < data.length) {
      if (data[offset] !== 0xff) return null;
      const marker = data[offset + 1];
      const length = data.readUInt16BE(offset + 2);
      if (marker === 0xe1 && data.toString('ascii', offset + 4, offset + 8) === 'Exif') {
        turned = exifOrientation(data, offset + 10) >= 5;
      }
      const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isFrame) {
        const height = data.readUInt16BE(offset + 5);
        const width = data.readUInt16BE(offset + 7);
        return turned ? [height, width] : [width, height];
      }
      offset += 2 + length;
    }
  }
  return null;
}

/** The Exif orientation (1 to 8) from the TIFF header at start, or 1 when it has none. */
function exifOrientation(data, start) {
  const little = data.toString('ascii', start, start + 2) === 'II';
  const u16 = (at) => (little ? data.readUInt16LE(at) : data.readUInt16BE(at));
  const u32 = (at) => (little ? data.readUInt32LE(at) : data.readUInt32BE(at));
  const ifd = start + u32(start + 4);
  const count = u16(ifd);
  for (let i = 0; i < count; i++) {
    const tag = ifd + 2 + i * 12;
    if (u16(tag) === 0x0112) return u16(tag + 8);
  }
  return 1;
}
