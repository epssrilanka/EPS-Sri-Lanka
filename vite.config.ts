import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import browserslist from 'browserslist';
import {browserslistToTargets, transform as lightningTransform} from 'lightningcss';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig, type Plugin} from 'vite';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

const MOBILE_COMPAT_TARGETS = browserslistToTargets(
  browserslist('chrome >= 87, safari >= 14, ios_saf >= 14, android >= 87')
);

/**
 * Unwraps CSS `@layer` at-rules in document order while stripping forward
 * `@layer a, b, c;` declarations, ensuring older Android WebViews, MIUI/Samsung
 * browsers, and iOS 14–15 Safari apply all Tailwind utilities and custom colors.
 */
function unwrapCssLayers(css: string): string {
  let out = '';
  let i = 0;
  const n = css.length;

  const readString = (quote: string): string => {
    let s = quote;
    i++;
    while (i < n) {
      const ch = css[i];
      s += ch;
      if (ch === '\\' && i + 1 < n) {
        s += css[i + 1];
        i += 2;
        continue;
      }
      i++;
      if (ch === quote) break;
    }
    return s;
  };

  const readComment = (): string => {
    const end = css.indexOf('*/', i + 2);
    if (end === -1) {
      const rest = css.slice(i);
      i = n;
      return rest;
    }
    const c = css.slice(i, end + 2);
    i = end + 2;
    return c;
  };

  while (i < n) {
    if (css[i] === '/' && css[i + 1] === '*') {
      out += readComment();
      continue;
    }
    if (css[i] === '"' || css[i] === "'") {
      out += readString(css[i]);
      continue;
    }
    if (
      css.startsWith('@layer', i) &&
      (i + 6 >= n || /[\s,{;]/.test(css[i + 6]))
    ) {
      let j = i + 6;
      while (j < n && css[j] !== '{' && css[j] !== ';') {
        j++;
      }
      if (j < n && css[j] === ';') {
        i = j + 1;
        continue;
      }
      if (j < n && css[j] === '{') {
        let k = j + 1;
        let depth = 1;
        while (k < n && depth > 0) {
          if (css[k] === '/' && css[k + 1] === '*') {
            const end = css.indexOf('*/', k + 2);
            k = end === -1 ? n : end + 2;
            continue;
          }
          if (css[k] === '"' || css[k] === "'") {
            const q = css[k];
            k++;
            while (k < n) {
              if (css[k] === '\\' && k + 1 < n) {
                k += 2;
                continue;
              }
              if (css[k] === q) {
                k++;
                break;
              }
              k++;
            }
            continue;
          }
          if (css[k] === '{') depth++;
          else if (css[k] === '}') depth--;
          k++;
        }
        const inner = css.slice(j + 1, Math.max(j + 1, k - 1));
        out += unwrapCssLayers(inner);
        i = k;
        continue;
      }
    }
    out += css[i];
    i++;
  }

  return out;
}

function stripSupportsBlocks(css: string, prefixes: string[]): string {
  let out = '';
  let i = 0;
  const n = css.length;

  while (i < n) {
    if (css[i] === '@' && prefixes.some((p) => css.startsWith(p, i))) {
      const openBrace = css.indexOf('{', i);
      if (openBrace !== -1) {
        let k = openBrace + 1;
        let depth = 1;
        while (k < n && depth > 0) {
          if (css[k] === '/' && css[k + 1] === '*') {
            const end = css.indexOf('*/', k + 2);
            k = end === -1 ? n : end + 2;
            continue;
          }
          if (css[k] === '"' || css[k] === "'") {
            const q = css[k];
            k++;
            while (k < n) {
              if (css[k] === '\\' && k + 1 < n) {
                k += 2;
                continue;
              }
              if (css[k] === q) {
                k++;
                break;
              }
              k++;
            }
            continue;
          }
          if (css[k] === '{') depth++;
          else if (css[k] === '}') depth--;
          k++;
        }
        i = k;
        continue;
      }
    }
    out += css[i++];
  }

  return out;
}

function downlevelModernColorSpaces(css: string): string {
  const withoutColorSupports = stripSupportsBlocks(css, [
    '@supports (color:lab(',
    '@supports (color:color-mix(',
    '@supports (background-image:linear-gradient(',
  ]);

  return withoutColorSupports
    .replace(/\s+in\s+(?:oklab|oklch|lab|srgb)\b/g, '')
    .replace(/;[^;{}]*:\s*(?:ok)?lab\([^)]*\)/g, '');
}

function mobileCssDownlevelPlugin(): Plugin {
  return {
    name: 'eps-mobile-css-downlevel',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const [fileName, asset] of Object.entries(bundle)) {
        if (asset.type === 'asset' && fileName.endsWith('.css')) {
          const rawCss =
            typeof asset.source === 'string'
              ? asset.source
              : Buffer.from(asset.source).toString('utf8');
          const unwrapped = unwrapCssLayers(rawCss);
          const result = lightningTransform({
            filename: fileName,
            code: Buffer.from(unwrapped),
            minify: true,
            targets: MOBILE_COMPAT_TARGETS,
          });
          const downleveled = downlevelModernColorSpaces(
            Buffer.from(result.code).toString('utf8')
          );
          asset.source = downleveled;
        }
      }
    },
  };
}

function copyPdfJsAssetsPlugin(): Plugin {
  return {
    name: 'eps-copy-pdfjs-assets',
    apply: 'build',
    closeBundle() {
      const copies: Array<[string, string]> = [
        [
          path.resolve(ROOT_DIR, 'node_modules/pdfjs-dist/cmaps'),
          path.resolve(ROOT_DIR, 'dist/pdfjs/cmaps'),
        ],
        [
          path.resolve(ROOT_DIR, 'node_modules/pdfjs-dist/standard_fonts'),
          path.resolve(ROOT_DIR, 'dist/pdfjs/standard_fonts'),
        ],
      ];
      for (const [src, dest] of copies) {
        if (fs.existsSync(src)) {
          fs.mkdirSync(path.dirname(dest), {recursive: true});
          fs.cpSync(src, dest, {recursive: true});
        }
      }
    },
  };
}

const strictUtf8Decoder = new TextDecoder('utf-8', {fatal: true});
const windows1252Decoder = new TextDecoder('windows-1252');

function isValidUtf8Seq(buf: Buffer, i: number): number {
  const b0 = buf[i];
  if (b0 < 0x80) return 1;
  if (b0 >= 0xc2 && b0 <= 0xdf && i + 1 < buf.length) {
    const b1 = buf[i + 1];
    if ((b1 & 0xc0) === 0x80) return 2;
  } else if (b0 >= 0xe0 && b0 <= 0xef && i + 2 < buf.length) {
    const b1 = buf[i + 1];
    const b2 = buf[i + 2];
    if (
      (b1 & 0xc0) === 0x80 &&
      (b2 & 0xc0) === 0x80 &&
      !(b0 === 0xe0 && b1 < 0xa0) &&
      !(b0 === 0xed && b1 >= 0xa0)
    ) {
      return 3;
    }
  } else if (b0 >= 0xf0 && b0 <= 0xf4 && i + 3 < buf.length) {
    const b1 = buf[i + 1];
    const b2 = buf[i + 2];
    const b3 = buf[i + 3];
    if (
      (b1 & 0xc0) === 0x80 &&
      (b2 & 0xc0) === 0x80 &&
      (b3 & 0xc0) === 0x80 &&
      !(b0 === 0xf0 && b1 < 0x90) &&
      !(b0 === 0xf4 && b1 >= 0x90)
    ) {
      return 4;
    }
  }
  return 0;
}

function repairBufferToUtf8(buf: Buffer): {changed: boolean; content: string} {
  // UTF-16 LE BOM
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    return {changed: true, content: buf.subarray(2).toString('utf16le')};
  }
  // UTF-16 BE BOM
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    const swapped = Buffer.from(buf.subarray(2));
    for (let i = 0; i + 1 < swapped.length; i += 2) {
      const tmp = swapped[i];
      swapped[i] = swapped[i + 1];
      swapped[i + 1] = tmp;
    }
    return {changed: true, content: swapped.toString('utf16le')};
  }

  let hasBom = false;
  let slice = buf;
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    hasBom = true;
    slice = buf.subarray(3);
  }

  try {
    const decoded = strictUtf8Decoder.decode(slice);
    return {changed: hasBom, content: decoded};
  } catch {
    // Mixed/corrupted encoding (e.g. Windows-1252 bytes inside UTF-8 file)
    let repaired = '';
    let i = 0;
    while (i < slice.length) {
      const seqLen = isValidUtf8Seq(slice, i);
      if (seqLen > 0) {
        repaired += slice.subarray(i, i + seqLen).toString('utf8');
        i += seqLen;
      } else {
        repaired += windows1252Decoder.decode(slice.subarray(i, i + 1));
        i += 1;
      }
    }
    return {changed: true, content: repaired};
  }
}

function normalizeDirectoryUtf8(dirPath: string): void {
  if (!fs.existsSync(dirPath)) return;
  for (const entry of fs.readdirSync(dirPath, {withFileTypes: true})) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      normalizeDirectoryUtf8(fullPath);
    } else if (/\.(ts|tsx|js|jsx|css|json)$/.test(entry.name)) {
      const buf = fs.readFileSync(fullPath);
      const {changed, content} = repairBufferToUtf8(buf);
      if (changed) {
        fs.writeFileSync(fullPath, content, 'utf8');
      }
    }
  }
}

function utf8SourceGuardPlugin(): Plugin {
  return {
    name: 'eps-utf8-source-guard',
    enforce: 'pre',
    buildStart() {
      normalizeDirectoryUtf8(path.resolve(ROOT_DIR, 'src'));
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      utf8SourceGuardPlugin(),
      react(),
      tailwindcss(),
      mobileCssDownlevelPlugin(),
      copyPdfJsAssetsPlugin(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    css: {
      transformer: 'lightningcss' as const,
      lightningcss: {
        targets: MOBILE_COMPAT_TARGETS,
      },
    },
    build: {
      target: ['es2020', 'chrome87', 'safari14'],
      cssTarget: ['chrome87', 'safari14'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
