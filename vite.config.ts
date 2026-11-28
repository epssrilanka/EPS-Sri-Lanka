import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import browserslist from 'browserslist';
import {browserslistToTargets, transform as lightningTransform} from 'lightningcss';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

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
          asset.source = Buffer.from(result.code).toString('utf8');
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), mobileCssDownlevelPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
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
