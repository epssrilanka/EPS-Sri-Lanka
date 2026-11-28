/**
 * Early runtime polyfills for mobile browsers (iOS Safari, Android Chrome/WebView,
 * Samsung Internet, WhatsApp/Facebook in-app browsers) so modern dependencies
 * such as pdfjs-dist never crash on missing ES2022-ES2026 built-ins.
 *
 * IMPORTANT: Imported first in src/main.tsx before React, App, or any library.
 */

(() => {
  const g = typeof globalThis !== 'undefined' ? globalThis : (window as unknown as typeof globalThis);

  // 1. Object.hasOwn (ES2022)
  if (typeof Object.hasOwn !== 'function') {
    Object.defineProperty(Object, 'hasOwn', {
      configurable: true,
      writable: true,
      value(obj: unknown, prop: PropertyKey): boolean {
        if (obj === null || obj === undefined) {
          throw new TypeError('Cannot convert undefined or null to object');
        }
        return Object.prototype.hasOwnProperty.call(Object(obj), prop);
      },
    });
  }

  // 2. Array.prototype.at & String.prototype.at (ES2022)
  if (typeof Array.prototype.at !== 'function') {
    Object.defineProperty(Array.prototype, 'at', {
      configurable: true,
      writable: true,
      value<T>(this: T[], n: number): T | undefined {
        const len = this.length >>> 0;
        let idx = Math.trunc(n) || 0;
        if (idx < 0) idx += len;
        if (idx < 0 || idx >= len) return undefined;
        return this[idx];
      },
    });
  }

  if (typeof String.prototype.at !== 'function') {
    Object.defineProperty(String.prototype, 'at', {
      configurable: true,
      writable: true,
      value(this: string, n: number): string | undefined {
        const s = String(this);
        const len = s.length;
        let idx = Math.trunc(n) || 0;
        if (idx < 0) idx += len;
        if (idx < 0 || idx >= len) return undefined;
        return s.charAt(idx);
      },
    });
  }

  // 3. Array.prototype.findLast & findLastIndex (ES2023)
  const arrayProto = Array.prototype as unknown as {
    findLast?: unknown;
    findLastIndex?: unknown;
  };
  if (typeof arrayProto.findLast !== 'function') {
    Object.defineProperty(Array.prototype, 'findLast', {
      configurable: true,
      writable: true,
      value<T>(
        this: T[],
        predicate: (value: T, index: number, obj: T[]) => unknown,
        thisArg?: unknown
      ): T | undefined {
        for (let i = this.length - 1; i >= 0; i--) {
          if (predicate.call(thisArg, this[i], i, this)) {
            return this[i];
          }
        }
        return undefined;
      },
    });
  }

  if (typeof arrayProto.findLastIndex !== 'function') {
    Object.defineProperty(Array.prototype, 'findLastIndex', {
      configurable: true,
      writable: true,
      value<T>(
        this: T[],
        predicate: (value: T, index: number, obj: T[]) => unknown,
        thisArg?: unknown
      ): number {
        for (let i = this.length - 1; i >= 0; i--) {
          if (predicate.call(thisArg, this[i], i, this)) {
            return i;
          }
        }
        return -1;
      },
    });
  }

  // 4. Array.prototype.toSorted & toReversed (ES2023)
  if (typeof (Array.prototype as unknown as { toSorted?: unknown }).toSorted !== 'function') {
    Object.defineProperty(Array.prototype, 'toSorted', {
      configurable: true,
      writable: true,
      value<T>(this: T[], compareFn?: (a: T, b: T) => number): T[] {
        return [...this].sort(compareFn);
      },
    });
  }

  if (typeof (Array.prototype as unknown as { toReversed?: unknown }).toReversed !== 'function') {
    Object.defineProperty(Array.prototype, 'toReversed', {
      configurable: true,
      writable: true,
      value<T>(this: T[]): T[] {
        return [...this].reverse();
      },
    });
  }

  // 5. String.prototype.replaceAll (ES2021)
  if (typeof String.prototype.replaceAll !== 'function') {
    Object.defineProperty(String.prototype, 'replaceAll', {
      configurable: true,
      writable: true,
      value(
        this: string,
        searchValue: string | RegExp,
        replaceValue: string | ((substring: string, ...args: unknown[]) => string)
      ): string {
        if (searchValue instanceof RegExp) {
          if (!searchValue.global) {
            throw new TypeError('replaceAll must be called with a global RegExp');
          }
          return this.replace(searchValue, replaceValue as string);
        }
        return this.split(String(searchValue)).join(
          typeof replaceValue === 'function' ? replaceValue(String(searchValue)) : String(replaceValue)
        );
      },
    });
  }

  // 6. Promise.withResolvers (ES2024)
  if (typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers !== 'function') {
    Object.defineProperty(Promise, 'withResolvers', {
      configurable: true,
      writable: true,
      value<T>(): {
        promise: Promise<T>;
        resolve: (value: T | PromiseLike<T>) => void;
        reject: (reason?: unknown) => void;
      } {
        let resolve!: (value: T | PromiseLike<T>) => void;
        let reject!: (reason?: unknown) => void;
        const promise = new Promise<T>((res, rej) => {
          resolve = res;
          reject = rej;
        });
        return { promise, resolve, reject };
      },
    });
  }

  // 7. URL.parse & URL.canParse (Chrome 126 / Safari 18)
  if (typeof URL !== 'undefined') {
    const UrlCtor = URL as unknown as {
      parse?: (url: string, base?: string | URL) => URL | null;
      canParse?: (url: string, base?: string | URL) => boolean;
    };

    if (typeof UrlCtor.parse !== 'function') {
      Object.defineProperty(URL, 'parse', {
        configurable: true,
        writable: true,
        value(url: string, base?: string | URL): URL | null {
          try {
            return base !== undefined ? new URL(url, base) : new URL(url);
          } catch {
            return null;
          }
        },
      });
    }

    if (typeof UrlCtor.canParse !== 'function') {
      Object.defineProperty(URL, 'canParse', {
        configurable: true,
        writable: true,
        value(url: string, base?: string | URL): boolean {
          try {
            if (base !== undefined) new URL(url, base);
            else new URL(url);
            return true;
          } catch {
            return false;
          }
        },
      });
    }
  }

  // 8. Map.prototype.getOrInsert & getOrInsertComputed (Upsert proposal — Chrome 145 / Safari 26!)
  if (typeof Map !== 'undefined') {
    const mapProto = Map.prototype as unknown as {
      getOrInsert?: <K, V>(key: K, defaultValue: V) => V;
      getOrInsertComputed?: <K, V>(key: K, callbackFn: (key: K) => V) => V;
    };

    if (typeof mapProto.getOrInsert !== 'function') {
      Object.defineProperty(Map.prototype, 'getOrInsert', {
        configurable: true,
        writable: true,
        value<K, V>(this: Map<K, V>, key: K, defaultValue: V): V {
          if (!this.has(key)) {
            this.set(key, defaultValue);
          }
          return this.get(key) as V;
        },
      });
    }

    if (typeof mapProto.getOrInsertComputed !== 'function') {
      Object.defineProperty(Map.prototype, 'getOrInsertComputed', {
        configurable: true,
        writable: true,
        value<K, V>(this: Map<K, V>, key: K, callbackFn: (key: K) => V): V {
          if (!this.has(key)) {
            this.set(key, callbackFn(key));
          }
          return this.get(key) as V;
        },
      });
    }
  }

  if (typeof WeakMap !== 'undefined') {
    const weakMapProto = WeakMap.prototype as unknown as {
      getOrInsert?: <K extends object, V>(key: K, defaultValue: V) => V;
      getOrInsertComputed?: <K extends object, V>(key: K, callbackFn: (key: K) => V) => V;
    };

    if (typeof weakMapProto.getOrInsert !== 'function') {
      Object.defineProperty(WeakMap.prototype, 'getOrInsert', {
        configurable: true,
        writable: true,
        value<K extends object, V>(this: WeakMap<K, V>, key: K, defaultValue: V): V {
          if (!this.has(key)) {
            this.set(key, defaultValue);
          }
          return this.get(key) as V;
        },
      });
    }

    if (typeof weakMapProto.getOrInsertComputed !== 'function') {
      Object.defineProperty(WeakMap.prototype, 'getOrInsertComputed', {
        configurable: true,
        writable: true,
        value<K extends object, V>(this: WeakMap<K, V>, key: K, callbackFn: (key: K) => V): V {
          if (!this.has(key)) {
            this.set(key, callbackFn(key));
          }
          return this.get(key) as V;
        },
      });
    }
  }

  // 9. Uint8Array.fromBase64 (Chrome 140 / Safari 18.2!)
  if (
    typeof Uint8Array !== 'undefined' &&
    typeof (Uint8Array as unknown as { fromBase64?: unknown }).fromBase64 !== 'function'
  ) {
    Object.defineProperty(Uint8Array, 'fromBase64', {
      configurable: true,
      writable: true,
      value(str: string, options?: { alphabet?: 'base64' | 'base64url' }): Uint8Array {
        let cleaned = String(str).replace(/\s+/g, '');
        if (options?.alphabet === 'base64url' || cleaned.includes('-') || cleaned.includes('_')) {
          cleaned = cleaned.replace(/-/g, '+').replace(/_/g, '/');
        }
        while (cleaned.length % 4 !== 0) {
          cleaned += '=';
        }
        const bin = atob(cleaned);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
          bytes[i] = bin.charCodeAt(i);
        }
        return bytes;
      },
    });
  }

  // 10. AbortSignal.any & AbortSignal.timeout
  if (typeof AbortSignal !== 'undefined') {
    const AbortSignalCtor = AbortSignal as unknown as {
      any?: (signals: AbortSignal[]) => AbortSignal;
      timeout?: (ms: number) => AbortSignal;
    };

    if (typeof AbortSignalCtor.any !== 'function') {
      Object.defineProperty(AbortSignal, 'any', {
        configurable: true,
        writable: true,
        value(signals: AbortSignal[]): AbortSignal {
          const controller = new AbortController();
          for (const sig of signals) {
            if (!sig) continue;
            if (sig.aborted) {
              controller.abort((sig as unknown as { reason?: unknown }).reason);
              return controller.signal;
            }
          }
          const onAbort = (ev: Event) => {
            const target = ev.target as AbortSignal | null;
            controller.abort((target as unknown as { reason?: unknown } | null)?.reason);
          };
          for (const sig of signals) {
            if (sig) {
              sig.addEventListener('abort', onAbort, { once: true });
            }
          }
          return controller.signal;
        },
      });
    }

    if (typeof AbortSignalCtor.timeout !== 'function') {
      Object.defineProperty(AbortSignal, 'timeout', {
        configurable: true,
        writable: true,
        value(ms: number): AbortSignal {
          const controller = new AbortController();
          setTimeout(() => controller.abort(new Error('TimeoutError')), ms);
          return controller.signal;
        },
      });
    }
  }

  // 11. structuredClone fallback for older mobile WebViews / iOS < 15.4
  if (typeof g.structuredClone !== 'function') {
    const simpleClone = (value: unknown, seen = new WeakMap<object, unknown>()): unknown => {
      if (value === null || typeof value !== 'object') return value;
      if (value instanceof Date) return new Date(value.getTime());
      if (value instanceof RegExp) return new RegExp(value.source, value.flags);
      if (value instanceof ArrayBuffer) return value.slice(0);
      if (ArrayBuffer.isView(value)) {
        const Ctor = value.constructor as new (buf: ArrayBufferLike) => ArrayBufferView;
        const sliced = value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength);
        return new Ctor(sliced);
      }
      if (seen.has(value)) return seen.get(value);
      if (Array.isArray(value)) {
        const arr: unknown[] = [];
        seen.set(value, arr);
        for (let i = 0; i < value.length; i++) {
          arr[i] = simpleClone(value[i], seen);
        }
        return arr;
      }
      if (value instanceof Map) {
        const m = new Map();
        seen.set(value, m);
        value.forEach((v, k) => m.set(simpleClone(k, seen), simpleClone(v, seen)));
        return m;
      }
      if (value instanceof Set) {
        const s = new Set();
        seen.set(value, s);
        value.forEach((v) => s.add(simpleClone(v, seen)));
        return s;
      }
      const out: Record<string, unknown> = {};
      seen.set(value, out);
      for (const k of Object.keys(value as Record<string, unknown>)) {
        out[k] = simpleClone((value as Record<string, unknown>)[k], seen);
      }
      return out;
    };

    Object.defineProperty(g, 'structuredClone', {
      configurable: true,
      writable: true,
      value: (val: unknown) => simpleClone(val),
    });
  }

  // 12. crypto.randomUUID fallback if missing on older Android WebView / non-secure contexts
  if (typeof g.crypto !== 'undefined' && typeof g.crypto.randomUUID !== 'function') {
    try {
      Object.defineProperty(g.crypto, 'randomUUID', {
        configurable: true,
        writable: true,
        value(): `${string}-${string}-${string}-${string}-${string}` {
          const bytes = new Uint8Array(16);
          if (typeof g.crypto.getRandomValues === 'function') {
            g.crypto.getRandomValues(bytes);
          } else {
            for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
          }
          bytes[6] = (bytes[6] & 0x0f) | 0x40;
          bytes[8] = (bytes[8] & 0x3f) | 0x80;
          const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
          return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(
            16,
            20
          )}-${hex.slice(20)}` as `${string}-${string}-${string}-${string}-${string}`;
        },
      });
    } catch {
      // ignore if crypto object is non-extensible
    }
  }
})();
