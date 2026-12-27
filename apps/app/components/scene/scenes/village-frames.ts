import * as THREE from "three";
import { worldUVs } from "./parts";
import { BAND, quietHalf, tileHalf } from "./tile";
import { box, lantern, pine, type VillageKit } from "./village-kit";

/**
 * The Hill village's three frames. Each fills the band past the quiet zone
 * (BAND modules wide) so that, seen from straight above, the code sits in a
 * bold, busy border: a coped stone wall, a pine garland or a frozen moat.
 * Nothing here reaches into the quiet zone.
 */

interface FrameContext {
  frame: THREE.Group;
  kit: VillageKit;
  rand: () => number;
  size: number;
}

const cast = <T extends THREE.Object3D>(object: T): T => {
  object.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return object;
};

/** Satin red for the bows (red in every palette), with a soft sheen. */
const bowRed = () =>
  new THREE.MeshPhysicalMaterial({
    color: 0xc0_1e_2e,
    roughness: 0.4,
    sheen: 1,
    sheenColor: new THREE.Color(0xff_b0_b0),
    sheenRoughness: 0.3,
  });

/** Glossy red berries and baubles. */
const berryRed = () =>
  new THREE.MeshPhysicalMaterial({
    color: 0xc8_10_24,
    roughness: 0.3,
    clearcoat: 0.8,
    clearcoatRoughness: 0.2,
  });

/**
 * Points along a square loop `r` from the centre, about every `step`,
 * going round; the corners are always on it. `offset` 0.5 gives the points
 * halfway between.
 */
export function squareLoop(
  r: number,
  step: number,
  offset = 0,
): THREE.Vector2[] {
  const points: THREE.Vector2[] = [];
  const n = Math.max(1, Math.round((r * 2) / step));
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < n; k++) {
      const f = -1 + (2 * (k + offset)) / n;
      points.push(
        [
          new THREE.Vector2(f * r, -r),
          new THREE.Vector2(r, f * r),
          new THREE.Vector2(-f * r, r),
          new THREE.Vector2(-r, -f * r),
        ][side],
      );
    }
  }
  return points;
}

/** A bow: two loops, two tails and a knot, lying almost flat, facing up. */
function bow(material: THREE.Material, scale = 1): THREE.Group {
  const group = new THREE.Group();
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.1, 8, 16),
      material,
    );
    loop.scale.set(1.15, 0.62, 1);
    loop.rotation.set(-Math.PI / 2 + 0.35, 0, s * 0.5);
    loop.position.set(s * 0.32, 0.08, 0);
    group.add(loop);
    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.04, 0.5),
      material,
    );
    tail.position.set(s * 0.14, 0.02, 0.3);
    tail.rotation.y = s * 0.35;
    group.add(tail);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), material);
  knot.scale.set(1, 0.7, 1);
  knot.position.y = 0.12;
  group.add(knot);
  group.scale.setScalar(scale);
  return cast(group);
}

/** A wreath lying flat: a ring of needle tufts, berries and a small bow. */
function wreath(
  kit: VillageKit,
  rand: () => number,
  red: THREE.Material,
  berries: THREE.Material,
  radius = 0.42,
) {
  const group = new THREE.Group();
  const tufts = 12;
  for (let k = 0; k < tufts; k++) {
    const a = (k / tufts) * Math.PI * 2;
    const tuft = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.17 + rand() * 0.05, 0),
      kit.needles,
    );
    tuft.scale.set(1, 0.6, 1);
    tuft.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    tuft.position.set(Math.cos(a) * radius, 0.1, Math.sin(a) * radius);
    group.add(tuft);
    if (k % 3 === 1) {
      const berry = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 6),
        berries,
      );
      berry.position.set(Math.cos(a) * radius, 0.22, Math.sin(a) * radius);
      group.add(berry);
    }
  }
  const knot = bow(red, 0.55);
  knot.position.set(0, 0.12, radius);
  group.add(knot);
  return cast(group);
}

/**
 * A coped stone wall round the edge: solid dressed stone, a slate coping
 * with snow along it, pillars with lamps at the corners and along the sides,
 * wreaths on the coping, and a row of snowy shrubs and small pines inside.
 */
export function frameWall({ frame, kit, rand, size }: FrameContext) {
  const tile = tileHalf(size);
  const inner = quietHalf(size);
  const red = bowRed();
  const berries = berryRed();
  const outer = tile - 0.18;
  const thick = 1.15;
  const r = outer - thick / 2;
  const height = 0.82;
  for (let s = 0; s < 4; s++) {
    const side = new THREE.Group();
    side.rotation.y = (s * Math.PI) / 2;
    const length = outer * 2 - thick;
    const geometry = new THREE.BoxGeometry(length, height, thick);
    worldUVs(geometry, { w: length, h: height, d: thick }, { u: 0.9, v: 0.9 });
    side.add(
      cast(
        new THREE.Mesh(geometry, kit.ashlar)
          .translateY(height / 2)
          .translateZ(r),
      ),
    );
    // The coping: a slate cap overhanging both faces
    side.add(
      cast(
        box(length + thick, 0.12, thick + 0.18, kit.ink, 0, height + 0.06, r),
      ),
    );
    // Snow lying on the coping in drifts, the slate showing between
    for (let i = -length / 2; i < length / 2; i += 1.1 + rand() * 0.9) {
      const drift = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 10, 6),
        kit.snow,
      );
      drift.scale.set(1 + rand() * 0.7, 0.2, 1.1);
      drift.position.set(i, height + 0.13, r + (rand() - 0.5) * 0.25);
      side.add(drift);
    }
    frame.add(side);
  }
  // Pillars: at the corners and every few modules along each side, each
  // with a cap, snow and a lamp
  const pillarAt = (x: number, z: number, lit: boolean) => {
    const pillar = new THREE.Group();
    const geometry = new THREE.BoxGeometry(1.4, height + 0.42, 1.4);
    worldUVs(
      geometry,
      { w: 1.4, h: height + 0.42, d: 1.4 },
      { u: 0.9, v: 0.9 },
    );
    pillar.add(
      cast(
        new THREE.Mesh(geometry, kit.ashlar).translateY((height + 0.42) / 2),
      ),
    );
    pillar.add(cast(box(1.58, 0.14, 1.58, kit.ink, 0, height + 0.49, 0)));
    pillar.add(box(1.4, 0.1, 1.4, kit.snow, 0, height + 0.6, 0));
    if (lit) {
      const lamp = lantern(
        kit,
        kit.lamps[Math.floor(rand() * kit.lamps.length)],
        0.5,
        kit.snow,
      );
      lamp.scale.setScalar(1.25);
      lamp.position.y = height + 0.62;
      pillar.add(lamp);
    }
    pillar.position.set(x, 0, z);
    frame.add(pillar);
  };
  // Lamps on the corner pillars only, so at an angle they don't crowd
  // the mound's silhouette
  for (const p of squareLoop(r, 7)) {
    const corner =
      Math.abs(Math.abs(p.x) - r) < 0.01 && Math.abs(Math.abs(p.y) - r) < 0.01;
    pillarAt(p.x, p.y, corner);
  }
  // Wreaths on the coping, between the pillars
  for (const p of squareLoop(r, 7, 0.5)) {
    const w = wreath(kit, rand, red, berries, 0.42);
    w.scale.setScalar(1.25);
    w.position.set(p.x, height + 0.2, p.y);
    w.rotation.y = rand() * Math.PI;
    frame.add(w);
  }
  // Inside the wall: snowy shrubs and small pines, close together
  const strip = (inner + (r - thick / 2)) / 2;
  for (const p of squareLoop(strip, 0.62)) {
    const jitter = () => (rand() - 0.5) * 0.25;
    if (rand() < 0.45) {
      const tree = pine(
        kit,
        0.36 + rand() * 0.14,
        0.9 + rand() * 0.7,
        rand,
        kit.snow,
      );
      tree.position.set(p.x + jitter(), 0, p.y + jitter());
      frame.add(cast(tree));
    } else {
      const shrub = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.34 + rand() * 0.1, 1),
        kit.hedge,
      );
      shrub.scale.set(1, 0.72, 1);
      shrub.position.set(p.x + jitter(), 0.22, p.y + jitter());
      frame.add(cast(shrub));
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 10, 6),
        kit.snow,
      );
      cap.scale.set(1, 0.36, 1);
      cap.position.set(shrub.position.x, 0.44, shrub.position.z);
      frame.add(cap);
    }
  }
}

/**
 * A full garland of snowy pine all round the edge, three tufts deep, strung
 * with coloured lights, red bows at the corners and the middle of each side,
 * pine cones and red berries in it.
 */
export function frameGarland({ frame, kit, rand, size }: FrameContext) {
  const tile = tileHalf(size);
  const red = bowRed();
  const berries = berryRed();
  const cone = new THREE.MeshStandardMaterial({
    color: 0x6a_4a_30,
    roughness: 0.8,
    flatShading: true,
  });
  const rows = [0.15, 0.43, 0.7].map((k) => tile - BAND * k);
  rows.forEach((r, row) => {
    squareLoop(r, 0.36).forEach((p, i) => {
      const tuft = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.48 + rand() * 0.14, 1),
        kit.needles,
      );
      tuft.scale.set(1, 0.6 + (row === 1 ? 0.15 : 0), 1);
      tuft.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      tuft.position.set(
        p.x + (rand() - 0.5) * 0.16,
        0.26 + (row === 1 ? 0.12 : 0),
        p.y + (rand() - 0.5) * 0.16,
      );
      frame.add(cast(tuft));
      // Snow caught on the tufts
      if (i % 2 === row % 2) {
        const flake = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.16, 0),
          kit.snow,
        );
        flake.scale.set(1.5, 0.4, 1.2);
        flake.position.set(
          p.x + (rand() - 0.5) * 0.35,
          0.56 + (row === 1 ? 0.12 : 0),
          p.y + (rand() - 0.5) * 0.35,
        );
        frame.add(flake);
      }
    });
  });
  // Coloured lights strung along the middle and outer rows
  [rows[0], rows[1], rows[2]].forEach((r, row) => {
    squareLoop(r, 0.55).forEach((p, i) => {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 10, 8),
        kit.bulbs[(i + row) % kit.bulbs.length],
      );
      bulb.position.set(
        p.x + (rand() - 0.5) * 0.4,
        0.6 + rand() * 0.12 + (row === 1 ? 0.1 : 0),
        p.y + (rand() - 0.5) * 0.4,
      );
      frame.add(bulb);
    });
  });
  // Pine cones and berry clusters
  for (const p of squareLoop(rows[1], 1.3)) {
    const x = p.x + (rand() - 0.5) * 1.2;
    const z = p.y + (rand() - 0.5) * 1.2;
    if (rand() < 0.5) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 7), cone);
      c.rotation.set(Math.PI / 2, 0, rand() * 6);
      c.position.set(x, 0.62, z);
      frame.add(c);
    } else {
      for (let k = 0; k < 3; k++) {
        const berry = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 6),
          berries,
        );
        berry.position.set(x + (k - 1) * 0.12, 0.66, z + (k % 2) * 0.1);
        frame.add(berry);
      }
    }
  }
  // Red bows at the corners and the middle of each side
  const r = rows[1];
  for (const [x, z] of [
    [r, r],
    [-r, r],
    [r, -r],
    [-r, -r],
    [0, r],
    [0, -r],
    [r, 0],
    [-r, 0],
  ]) {
    const b = bow(red, 2.2);
    b.position.set(x, 0.78, z);
    b.rotation.y = Math.atan2(x, z);
    frame.add(b);
  }
}

/** A skater: a coat, a scarf, a head and a woolly hat, leaning into a glide. */
function skater(
  rand: () => number,
  coat: THREE.Material,
  hat: THREE.Material,
  skin: THREE.Material,
  dark: THREE.Material,
) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.15, 0.34, 10),
    coat,
  );
  body.position.y = 0.3;
  group.add(body);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.03, 6, 10), hat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.47;
  group.add(scarf);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), skin);
  head.position.y = 0.55;
  group.add(head);
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    hat,
  );
  cap.position.y = 0.57;
  group.add(cap);
  const bobble = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), hat);
  bobble.position.y = 0.66;
  group.add(bobble);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.16, 6),
      dark,
    );
    leg.position.set(s * 0.05, 0.08, s * 0.04);
    leg.rotation.x = s * 0.25;
    group.add(leg);
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.2, 6),
      coat,
    );
    arm.position.set(s * 0.13, 0.36, 0);
    arm.rotation.z = s * 1.1;
    group.add(arm);
  }
  group.rotation.z = (rand() - 0.5) * 0.25;
  group.scale.setScalar(1.6);
  return cast(group);
}

/** A little arched footbridge of planks, `span` long, snow on its deck. */
function footbridge(kit: VillageKit, span: number, wood: THREE.Material) {
  const group = new THREE.Group();
  const planks = 11;
  for (let k = 0; k < planks; k++) {
    const t = k / (planks - 1);
    const x = (t - 0.5) * span;
    const y = 0.12 + Math.sin(t * Math.PI) * 0.32;
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(span / planks + 0.02, 0.06, 0.9),
      wood,
    );
    plank.position.set(x, y, 0);
    plank.rotation.z = Math.cos(t * Math.PI) * 0.5;
    group.add(plank);
    const snow = new THREE.Mesh(
      new THREE.BoxGeometry(span / planks, 0.03, 0.62),
      kit.snow,
    );
    snow.position.set(x, y + 0.045, 0);
    snow.rotation.z = plank.rotation.z;
    group.add(snow);
    if (k % 2 === 0) {
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.26, 0.05),
          wood,
        );
        post.position.set(x, y + 0.14, s * 0.42);
        group.add(post);
      }
    }
  }
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(
      new THREE.TorusGeometry(span / 2, 0.025, 4, 18, Math.PI),
      wood,
    );
    rail.scale.set(1, 0.32 / (span / 2) + 0.02, 1);
    rail.position.set(0, 0.36, s * 0.42);
    group.add(rail);
  }
  return cast(group);
}

/**
 * A wide frozen moat round the hill: pale ice between stone kerbs, skaters
 * gliding on it, a little arched bridge at each corner, and a bank of snow
 * outside with pines and lanterns.
 */
export function frameMoat({ frame, kit, rand, size }: FrameContext) {
  const tile = tileHalf(size);
  const inner = quietHalf(size) + 0.22;
  const outer = tile - 0.8;
  const width = outer - inner;
  const mid = (outer + inner) / 2;
  // Clear blue ice: glossy at an angle, but its colour holds from above
  // (a strong clear coat mirrors the sky as white there)
  const ice = new THREE.MeshPhysicalMaterial({
    color: 0x6f_a0_c8,
    roughness: 0.3,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
    envMapIntensity: 0.35,
  });
  const scuff = new THREE.MeshStandardMaterial({
    color: 0xdc_ea_f6,
    roughness: 0.6,
  });
  for (let s = 0; s < 4; s++) {
    const side = new THREE.Group();
    side.rotation.y = (s * Math.PI) / 2;
    side.add(box(outer * 2, 0.04, width, ice, 0, 0.02, mid));
    // Skate marks: pale arcs scratched into the ice
    for (let k = 0; k < 6; k++) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(
          0.6 + rand() * 0.9,
          0.018,
          3,
          24,
          1 + rand() * 1.4,
        ),
        scuff,
      );
      arc.rotation.set(-Math.PI / 2, 0, rand() * 6);
      arc.position.set(
        (rand() - 0.5) * outer * 1.6,
        0.045,
        mid + (rand() - 0.5) * width * 0.5,
      );
      side.add(arc);
    }
    // Stone kerbs on both banks
    side.add(
      cast(box(outer * 2 + 0.2, 0.16, 0.18, kit.ink, 0, 0.08, inner - 0.05)),
    );
    side.add(
      cast(box(outer * 2 + 0.36, 0.16, 0.18, kit.ink, 0, 0.08, outer + 0.09)),
    );
    frame.add(side);
  }
  // Skaters spread round the moat
  const coats = [
    0xc0_2a_34, 0x2a_5a_a8, 0x2f_7a_4a, 0xd8_9a_2a, 0x7a_3a_8a,
  ].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
  const hats = [0xf4_f0_e8, 0xd0_30_3a, 0x2a_4a_8a].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 }),
  );
  const skin = new THREE.MeshStandardMaterial({
    color: 0xe8_c0_a0,
    roughness: 0.7,
  });
  const loop = squareLoop(mid, (mid * 8) / Math.max(8, Math.round(size / 3.2)));
  loop.forEach((p, i) => {
    if (Math.abs(Math.abs(p.x) - Math.abs(p.y)) < 1.6) {
      return;
    }
    const figure = skater(
      rand,
      coats[i % coats.length],
      hats[(i * 2) % hats.length],
      skin,
      kit.ink,
    );
    figure.position.set(
      p.x + (rand() - 0.5) * 0.6,
      0.04,
      p.y + (rand() - 0.5) * 0.6,
    );
    figure.rotation.y = rand() * Math.PI * 2;
    frame.add(figure);
  });
  // A little bridge near each corner, across the ice
  const wood = new THREE.MeshStandardMaterial({
    color: 0x7a_52_34,
    roughness: 0.8,
  });
  for (let s = 0; s < 4; s++) {
    // Bank to bank, over the kerbs, never past the inner one
    const bridge = footbridge(kit, width + 0.3, wood);
    const holder = new THREE.Group();
    holder.rotation.y = (s * Math.PI) / 2;
    bridge.rotation.y = Math.PI / 2;
    bridge.position.set(mid - 1.4, 0, mid);
    holder.add(bridge);
    frame.add(holder);
  }
  // The outer bank: pines and lanterns on the snow
  const bank = (outer + tile) / 2 + 0.05;
  squareLoop(bank, 0.9).forEach((p, i) => {
    if (i % 3 === 0) {
      const lamp = lantern(kit, kit.lamps[i % kit.lamps.length], 0.5, kit.snow);
      lamp.scale.setScalar(1.4);
      lamp.position.set(p.x, 0, p.y);
      frame.add(lamp);
    } else if (rand() < 0.8) {
      const tree = pine(
        kit,
        0.3 + rand() * 0.12,
        0.8 + rand() * 0.5,
        rand,
        kit.snow,
      );
      tree.position.set(
        p.x + (rand() - 0.5) * 0.15,
        0,
        p.y + (rand() - 0.5) * 0.15,
      );
      frame.add(cast(tree));
    }
  });
}
