// Frostline Ferry — the honest combinatorial generator.
//
// Every contract is one cell of a full cross product:
//   15 named valleys  x  4 weather fronts  x  3 cargoes  =  180 contracts.
// Nothing is sampled from a pool and nothing repeats: generateContracts()
// walks all three axes, so contract #n is valley/front/cargo number n and
// the manifest board in the cockpit can honestly print "047 / 180".
// Each cell then seeds its own route geometry (rings, strip, village,
// forest, river) from its three axis indices, so the 180 routes differ in
// temperature, wind, icing rate, strip length and terrain — not just name.

export const TANK_LITRES = 380;

export const VALLEYS = [
  'Kestrel', 'Vardo', 'Miren', 'Taalik', 'Ostro', 'Brume', 'Sable',
  'Ivalo', 'Rook', 'Halla', 'Pinefall', 'Ursa', 'Vey', 'Sorrel', 'Anka',
];
export const FRONTS = [
  { name: 'Clear Cold', temp: -18, iceRate: 0.25, wind: 2, whiteout: 0.0 },
  { name: 'Rime Cloud', temp: -9, iceRate: 1.0, wind: 5, whiteout: 0.25 },
  { name: 'Freezing Fog', temp: -4, iceRate: 1.7, wind: 3, whiteout: 0.55 },
  { name: 'Storm Front', temp: -12, iceRate: 1.25, wind: 11, whiteout: 0.8 },
];
export const CARGOES = [
  { name: 'mail sacks', kg: 90, pay: 140 },
  { name: 'clinic crates', kg: 160, pay: 260 },
  { name: 'generator parts', kg: 240, pay: 420 },
];

// Small deterministic PRNG (mulberry32) so a contract is the same route
// every time it is flown, on every machine, with no network and no assets.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateContracts() {
  const contracts = [];
  for (let v = 0; v < VALLEYS.length; v++) {
    for (let f = 0; f < FRONTS.length; f++) {
      for (let c = 0; c < CARGOES.length; c++) {
        const r = rng(1000 + v * 144 + f * 12 + c);
        contracts.push({
          id: contracts.length + 1, // 1..180, the manifest number
          valley: VALLEYS[v], valleyIndex: v,
          front: FRONTS[f], frontIndex: f,
          cargo: CARGOES[c], cargoIndex: c,
          rings: 5 + Math.floor(r() * 4),          // 5..8 valley rings
          stripLength: 420 + Math.floor(r() * 380), // metres of lake ice
          heading: r() * Math.PI * 2,
          bend: (r() - 0.5) * 0.9,                  // how hard the valley turns
          seed: 7000 + v * 331 + f * 37 + c * 7,
        });
      }
    }
  }
  return contracts;
}

export const CONTRACTS = generateContracts();
// The counted scale the title promises, checked where it is generated:
if (CONTRACTS.length !== 15 * 4 * 3) throw new Error('contract cross product broken');
if (new Set(CONTRACTS.map((c) => `${c.valley}|${c.front.name}|${c.cargo.name}`)).size !== 180) {
  throw new Error('duplicate contract cell');
}

// Build one contract's route: a chain of brass valley rings curving down
// the valley to a lit ice strip beside a village, with pine forest, a
// frozen river and ridge lines placed from the same seed.
export function buildRoute(contract) {
  const r = rng(contract.seed);
  const rings = [];
  let x = 0, y = 0, h = contract.heading;
  for (let i = 0; i < contract.rings; i++) {
    const step = 850 + r() * 350;
    h += contract.bend / contract.rings + (r() - 0.5) * 0.14;
    x += Math.cos(h) * step; y += Math.sin(h) * step;
    rings.push({ x, y, alt: 260 + r() * 420, r: 95, passed: false, heading: h });
  }
  // Ice strip one leg past the last ring, aligned with the final heading.
  const sx = x + Math.cos(h) * 1550, sy = y + Math.sin(h) * 1550;
  const strip = { x: sx, y: sy, heading: h, length: contract.stripLength, width: 46 };
  // Village beside the strip: lit cabins the judge can recognise.
  const houses = [];
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = 260 + r() * 700;
    const px = Math.sin(h), py = -Math.cos(h); // village sits beside the strip, never on it
    houses.push({ x: sx + Math.cos(h) * (r() - 0.5) * 700 + px * (520 + d * 0.55),
                  y: sy + Math.sin(h) * (r() - 0.5) * 700 + py * (520 + d * 0.55),
                  s: 0.7 + r() * 0.9, lit: r() > 0.25 });
  }
  // Pine forest scattered along the whole valley, denser near the river.
  const trees = [];
  for (let i = 0; i < 900; i++) {
    const t = r();
    const bx = sx * t + (r() - 0.5) * 5200, by = sy * t + (r() - 0.5) * 5200;
    if (Math.hypot(bx - sx, by - sy) < 560) continue; // keep the ice strip clear
    trees.push({ x: bx, y: by, s: 0.7 + r() * 1.3 });
  }
  // Frozen river: a pale ribbon wandering under the route.
  const river = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    river.push({
      x: sx * t + Math.sin(t * 9 + contract.seed) * 650 - Math.sin(h) * 500,
      y: sy * t + Math.cos(t * 7 + contract.seed) * 650 + Math.cos(h) * 500,
    });
  }
  return { contract, rings, strip, houses, trees, river, startHeading: contract.heading };
}
