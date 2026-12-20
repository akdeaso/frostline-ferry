// Deterministic screenshot states (?shot=cover|chase|whiteout|approach).
// Each is a real moment of contract #047 reached with the same generator,
// physics fields and renderer a player gets — no compositing, no mock HUD.
import { CONTRACTS, buildRoute } from './world.js';

export function shotSetup(name) {
  const contract = CONTRACTS[46]; // #047
  const route = buildRoute(contract);
  const s = {
    mode: 'fly', camera: 'cockpit', paused: false,
    x: 0, y: 0, alt: 520, heading: contract.heading, pitch: 0, roll: 0,
    speed: 52, throttle: 0.58, heater: 0.45, fuel: 264, ice: 0.38,
    engineBurn: 12.4, heaterBurn: 6.8, burnedEngine: 84, burnedHeater: 32,
    ringIndex: 2, whiteout: 0.12, stalled: false, vspeed: 0,
    message: '', messageUntil: 1e9, score: 0, endLine: '', time: 96,
  };
  route.rings.forEach((r, i) => { r.passed = i < 2; });
  const aim = (tx, ty) => { s.heading = Math.atan2(ty - s.y, tx - s.x); };
  if (name === 'cover') {
    // Cockpit + lit instruments, brass ring ahead, ice strip beyond,
    // both burn bars visibly draining the one tank.
    const ring = route.rings[2];
    s.x = ring.x - Math.cos(ring.heading) * 780;
    s.y = ring.y - Math.sin(ring.heading) * 780;
    s.alt = ring.alt + 16; aim(ring.x, ring.y);
    s.roll = 0.05; s.pitch = -0.01;
    s.message = 'Ring 3 ahead — heat or fuel: pick one';
  } else if (name === 'chase') {
    const ring = route.rings[3];
    route.rings[2].passed = true; s.ringIndex = 3;
    s.camera = 'chase';
    s.x = ring.x - Math.cos(ring.heading) * 980;
    s.y = ring.y - Math.sin(ring.heading) * 980;
    s.alt = ring.alt + 90; aim(ring.x, ring.y);
    s.roll = -0.22; s.pitch = 0.04; s.speed = 58; s.ice = 0.30;
    s.fuel = 221; s.burnedEngine = 121; s.burnedHeater = 38;
    s.message = 'Banking down the valley, ice on the leading edges';
  } else if (name === 'whiteout') {
    const ring = route.rings[4];
    route.rings[2].passed = true; route.rings[3].passed = true; s.ringIndex = 4;
    s.x = ring.x - Math.cos(ring.heading) * 820;
    s.y = ring.y - Math.sin(ring.heading) * 820;
    s.alt = ring.alt + 10; aim(ring.x, ring.y);
    s.whiteout = 0.78; s.ice = 0.71; s.heater = 1; s.heaterBurn = 15.2;
    s.throttle = 0.74; s.engineBurn = 19.6; s.fuel = 148;
    s.burnedEngine = 176; s.burnedHeater = 56; s.speed = 44; s.roll = 0.12;
    s.message = 'Whiteout: heater flat out, tank falling fast';
  } else if (name === 'approach') {
    route.rings.forEach((r) => { r.passed = true; });
    s.ringIndex = route.rings.length;
    const st = route.strip;
    s.x = st.x - Math.cos(st.heading) * 920;
    s.y = st.y - Math.sin(st.heading) * 920;
    s.alt = 165; s.heading = st.heading; s.pitch = -0.13;
    s.speed = 39; s.throttle = 0.30; s.heater = 0.25; s.heaterBurn = 3.8;
    s.engineBurn = 6.1; s.fuel = 57; s.ice = 0.22;
    s.burnedEngine = 238; s.burnedHeater = 85;
    s.message = 'Final: 57 L left — the strip or the snow';
  }
  return { state: s, route };
}
