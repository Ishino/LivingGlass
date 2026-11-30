// Print the tank's registry as JSON: which species exist, which model each uses, and which habitats stock them.
// Runs dist/bundle.js against the same stub of THREE and the DOM as tests/smoke.js. Used by the factory's gates.
const bh = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : k === Symbol.iterator ? undefined : k === 'then' ? undefined : bh(), apply: () => bh(), construct: () => bh(), set: () => true });
global.THREE = bh(); global.__NO_ASSETS__ = true; global.document = bh(); global.localStorage = { getItem: () => null, setItem() {} };
global.window = global; window.innerWidth = 1600; window.innerHeight = 900; window.addEventListener = () => {}; window.matchMedia = () => ({ matches: false });
global.setTimeout = () => 0; global.clearTimeout = () => {}; global.requestAnimationFrame = () => 0; global.performance = { now: () => 0 };
const src = require('fs').readFileSync(__dirname + '/../dist/bundle.js', 'utf8');
(0, eval)(src + ';globalThis.__V={Registry,Assets};');
const { Registry, Assets } = globalThis.__V;
const species = {};
for (const [id, s] of Object.entries(Registry.species)) {
  species[id] = { name: s.name, latin: s.latin, len: s.len, asset: s.asset || null, assetScale: s.assetScale || null, hero: !!s.hero,
    body: s.assetBody || s.body, habitats: s.habitats || [] };
}
const stocked = {};
for (const [hid, h] of Object.entries(Registry.habitats)) for (const sid of Object.keys(h.stock || {})) (stocked[sid] = stocked[sid] || []).push(hid);
for (const [id, s] of Object.entries(species)) s.stocked = stocked[id] || [];
process.stdout.write(JSON.stringify({ assetFiles: Assets.files, species, habitats: Object.keys(Registry.habitats) }));
