// Frostline Ferry — fly polar deliveries on one tank that must do two
// jobs: turn the propeller AND melt the ice off the wings. Every litre
// the de-ice heater burns is a litre the engine will never see, and ice
// left on the wing is drag, weight and a higher stall speed. 180
// contracts (15 valleys x 4 fronts x 3 cargoes, see world.js); thread
// the brass rings, land on the lit ice strip, keep some fuel in hand.
import { CONTRACTS, TANK_LITRES, buildRoute } from './world.js';
import { draw } from './render.js';
import { shotSetup } from './shots.js';
import { ensureAudio, updateAudio, chime, thud, toggleMute } from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let contractIndex = 46; // #047, the cover contract
let route, s;
const keys = new Set();
let mouseSteer = null;

function newState(contract) {
  return {
    mode: 'title', camera: 'cockpit', paused: false,
    x: -Math.cos(contract.heading) * 600, y: -Math.sin(contract.heading) * 600,
    alt: 520, heading: contract.heading, pitch: 0, roll: 0,
    speed: 52, throttle: 0.58, heater: 0.3, fuel: TANK_LITRES, ice: 0.08,
    engineBurn: 0, heaterBurn: 0, burnedEngine: 0, burnedHeater: 0,
    ringIndex: 0, whiteout: contract.front.whiteout * 0.4, stalled: false,
    vspeed: 0, message: '', messageUntil: 0, score: 0, endLine: '', time: 0,
  };
}
function loadContract(i) {
  contractIndex = ((i % CONTRACTS.length) + CONTRACTS.length) % CONTRACTS.length;
  route = buildRoute(CONTRACTS[contractIndex]);
  s = newState(CONTRACTS[contractIndex]);
}
loadContract(contractIndex);

const shot = params.get('shot');
if (shot) {
  const setup = shotSetup(shot);
  route = setup.route; s = setup.state;
}

function say(text, seconds = 3.2) { s.message = text; s.messageUntil = s.time + seconds; }

function startFlight() {
  const keepCamera = s.camera;
  s = newState(CONTRACTS[contractIndex]);
  s.camera = keepCamera; s.mode = 'fly';
  say(`Contract ${String(CONTRACTS[contractIndex].id).padStart(3, '0')}: ${CONTRACTS[contractIndex].cargo.name} for ${CONTRACTS[contractIndex].valley}`);
  ensureAudio();
}

addEventListener('keydown', (e) => {
  ensureAudio();
  const k = e.key.toLowerCase();
  keys.add(k);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'enter') {
    if (s.mode === 'title') startFlight();
    else if (s.mode === 'done' || s.mode === 'crashed') { loadContract(contractIndex + 1); startFlight(); }
  }
  if (k === 'r' && s.mode !== 'title') startFlight();
  if (k === '[' && s.mode === 'title') loadContract(contractIndex - 1);
  if (k === ']' && s.mode === 'title') loadContract(contractIndex + 1);
  if (k === 'c') s.camera = s.camera === 'cockpit' ? 'chase' : 'cockpit';
  if (k === 'p') s.paused = !s.paused;
  if (k === 'm') say(toggleMute() ? 'Sound off' : 'Sound on', 1.4);
  if (k === 'h') { // heater steps: off / half / full
    s.heater = s.heater < 0.25 ? 0.55 : s.heater < 0.8 ? 1 : 0;
    say(s.heater === 0 ? 'De-ice OFF — saving fuel, growing ice' : `De-ice ${Math.round(s.heater * 100)}% — burning fuel to melt ice`, 2.2);
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => { ensureAudio(); mouseSteer = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => { mouseSteer = null; });
addEventListener('pointermove', (e) => { if (mouseSteer) mouseSteer = { x: e.clientX, y: e.clientY }; });
addEventListener('wheel', (e) => {
  s.heater = clamp(s.heater - Math.sign(e.deltaY) * 0.12, 0, 1);
}, { passive: true });

function step(dt) {
  s.time += dt;
  if (s.message && s.time > s.messageUntil) s.message = '';
  if (s.mode !== 'fly' || s.paused) return;
  const c = CONTRACTS[contractIndex];
  // Controls: pitch/roll with ice-heavy sluggishness.
  const authority = 1 - s.ice * 0.45;
  let pitchIn = 0, rollIn = 0;
  if (keys.has('arrowup') || keys.has('w')) pitchIn -= 1;
  if (keys.has('arrowdown') || keys.has('s')) pitchIn += 1;
  if (keys.has('arrowleft') || keys.has('a')) rollIn -= 1;
  if (keys.has('arrowright') || keys.has('d')) rollIn += 1;
  if (mouseSteer) {
    rollIn += clamp((mouseSteer.x / innerWidth - 0.5) * 3, -1, 1);
    pitchIn += clamp((0.5 - mouseSteer.y / innerHeight) * 3, -1, 1);
  }
  if (keys.has('shift')) s.throttle = clamp(s.throttle + dt * 0.55, 0, 1);
  if (keys.has('control')) s.throttle = clamp(s.throttle - dt * 0.55, 0, 1);
  s.pitch = clamp(s.pitch + pitchIn * dt * 0.55 * authority, -0.42, 0.42);
  if (!pitchIn) s.pitch *= Math.pow(0.25, dt);
  s.roll = clamp(s.roll + rollIn * dt * 1.5 * authority, -0.85, 0.85);
  if (!rollIn) s.roll *= Math.pow(0.12, dt);
  s.heading += Math.sin(s.roll) * dt * 0.62 * authority;
  // Wind from the front pushes the ferry sideways.
  const windA = c.heading + 1.9;
  s.x += Math.cos(windA) * c.front.wind * dt * 0.55;
  s.y += Math.sin(windA) * c.front.wind * dt * 0.55;
  // THE TANK: engine and heater drink from the same 380 litres.
  // Game time runs ~6x so a contract is a few minutes, burns are L/min.
  const minutes = dt * 0.09;
  s.engineBurn = s.fuel > 0 ? 3 + 26 * s.throttle * s.throttle + c.cargo.kg * 0.012 : 0;
  s.heaterBurn = s.fuel > 0 ? 15.2 * s.heater : 0;
  const usedE = Math.min(s.fuel, s.engineBurn * minutes);
  s.fuel -= usedE; s.burnedEngine += usedE;
  const usedH = Math.min(s.fuel, s.heaterBurn * minutes);
  s.fuel -= usedH; s.burnedHeater += usedH;
  // Ice: grows in the front's cloud, melts only while the heater burns.
  const cloudBand = s.alt > 240 && s.alt < 980 ? 1 : 0.35;
  s.ice = clamp(s.ice + (c.front.iceRate * cloudBand * 0.016 - s.heater * 0.055) * dt, 0, 1);
  s.whiteout = clamp(c.front.whiteout * (0.55 + 0.45 * Math.sin(s.time * 0.11)), 0, 0.92);
  // Flight model: thrust vs drag (ice drag), climb trades speed.
  const thrust = s.fuel > 0 ? s.throttle * 21 : 0;
  const drag = 0.0062 * s.speed * s.speed * (1 + s.ice * 1.5) + c.cargo.kg * 0.004;
  s.speed = clamp(s.speed + (thrust - drag - Math.sin(s.pitch) * 9.8) * dt, 8, 92);
  const stallSpeed = 27 + s.ice * 17 + c.cargo.kg * 0.02;
  s.stalled = s.speed < stallSpeed;
  s.vspeed = Math.sin(s.pitch) * s.speed * 0.62 - (s.stalled ? 13 : 0) - s.ice * 2.2;
  s.alt += s.vspeed * dt;
  s.x += Math.cos(s.heading) * s.speed * dt;
  s.y += Math.sin(s.heading) * s.speed * dt;
  if (s.alt > 1500) { s.alt = 1500; say('Ceiling: the cold up here bites harder', 2); }
  // Rings.
  const ring = route.rings[s.ringIndex];
  if (ring) {
    const d = Math.hypot(ring.x - s.x, ring.y - s.y);
    if (d < 150 && Math.abs(s.alt - ring.alt) < 120) {
      ring.passed = true; s.ringIndex++; chime();
      s.score += 100;
      say(s.ringIndex < route.rings.length
        ? `Ring ${s.ringIndex}/${route.rings.length} — ${Math.round(s.fuel)} L left`
        : `All rings — land on the ${c.valley} strip`);
    }
  }
  // Landing / crashing.
  const st = route.strip;
  const along = (s.x - st.x) * Math.cos(st.heading) + (s.y - st.y) * Math.sin(st.heading);
  const across = (s.x - st.x) * Math.sin(st.heading) - (s.y - st.y) * Math.cos(st.heading);
  const onStrip = Math.abs(along) < st.length / 2 && Math.abs(across) < st.width / 2 + 14;
  if (s.alt <= 4) {
    if (onStrip && s.speed < 58 && Math.abs(s.vspeed) < 9 && s.ringIndex >= route.rings.length) {
      s.mode = 'done'; s.alt = 4; thud();
      s.score += Math.round(s.fuel) * 2 + c.cargo.pay;
      s.endLine = `${c.cargo.name} delivered to ${c.valley} with ${Math.round(s.fuel)} L to spare`;
    } else if (onStrip && s.ringIndex < route.rings.length) {
      s.mode = 'crashed'; s.alt = 4; thud();
      s.endLine = 'You landed early — the rings were the contract';
    } else {
      s.mode = 'crashed'; s.alt = 4; thud();
      s.endLine = s.fuel <= 0
        ? 'The tank ran dry short of the strip — heat or fuel, chosen wrong'
        : s.ice > 0.6 ? 'Iced wings, no lift: the snow took the ferry'
        : 'Down outside the strip lights';
    }
  }
  if (s.fuel <= 0 && s.mode === 'fly') say('TANK DRY — glide her home', 4);
  updateAudio(s);
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  step(dt);
  draw(ctx, s, route, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
