// Minimal browser stand-in for node:assert/strict (only what the browser tests use).
function fail(msg: string): never {
  throw new Error(msg);
}
const deepEq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const assert = Object.assign(
  (v: unknown, msg?: string) => {
    if (!v) fail(msg ?? 'assertion failed');
  },
  {
    ok: (v: unknown, msg?: string) => {
      if (!v) fail(msg ?? 'assert.ok failed');
    },
    equal: (a: unknown, b: unknown, msg?: string) => {
      if (a !== b) fail(msg ?? `expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
    },
    notEqual: (a: unknown, b: unknown, msg?: string) => {
      if (a === b) fail(msg ?? `expected values to differ, both ${JSON.stringify(a)}`);
    },
    deepEqual: (a: unknown, b: unknown, msg?: string) => {
      if (!deepEq(a, b)) fail(msg ?? `deepEqual failed: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
    },
    async rejects(p: Promise<unknown>, check?: unknown) {
      try {
        await p;
      } catch (e) {
        if (typeof check === 'function') {
          const c = check as { prototype?: unknown } & ((e: unknown) => boolean);
          const isClass = c.prototype !== undefined && /^class\s/.test(Function.prototype.toString.call(c));
          if (isClass ? !(e instanceof (c as unknown as new (...a: never[]) => object)) : !c(e)) fail('rejection did not match: ' + String(e));
        }
        return;
      }
      fail('expected promise to reject');
    },
  },
);
export default assert;
