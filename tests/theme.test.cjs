const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const ts = require("typescript");
const loaded = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync("lib/theme.ts", "utf8"), { compilerOptions: { module: "commonjs" } }).outputText, { exports: loaded.exports, Date });
const { themeScript, isNight, THEME_KEY } = loaded.exports;

/** Runs the <head> script at a given hour and reports whether the page is dark. */
function darkAt(hour, saved) {
  let dark;
  vm.runInNewContext(themeScript, {
    Date: class { getHours() { return hour; } },
    localStorage: { getItem: (k) => (k === THEME_KEY ? saved ?? null : null) },
    document: { documentElement: { classList: { toggle: (_, on) => { dark = on; } } }, addEventListener() {} },
    setInterval() {},
  });
  return dark;
}

test("the site is light by day and dark at night", () => {
  for (let hour = 0; hour < 24; hour++) {
    const night = hour < 6 || hour >= 19;
    assert.equal(darkAt(hour), night, `script at ${hour}:00`);
    assert.equal(isNight(new Date(2026, 0, 1, hour)), night, `isNight at ${hour}:00`);
  }
});

test("a saved choice wins over the clock", () => {
  assert.equal(darkAt(12, "dark"), true);
  assert.equal(darkAt(23, "light"), false);
});
