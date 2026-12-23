import * as THREE from "three";
import { ballGeometry, rosetteGeometry } from "./organic-food-kit";
import { latheBody } from "./organic-solids";

/**
 * A cupcake about 1 across at its top, standing on y = 0: a ridged paper
 * case, a swirl of icing and a berry. The organic cake's (before the cake
 * stood on a party table); Generate's `tiers` form still draws it
 * (generated/organic-pieces.ts, through cake.ts).
 */
export function cupcake(
  size: number,
  cup: THREE.Material,
  icing: THREE.Material,
  berry: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const case_ = latheBody(
    [
      [0, 0],
      [0.36, 0],
      [0.48, 0.5],
      [0.5, 0.52],
      [0, 0.52],
    ],
    48,
  );
  const position = case_.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const ridge = 1 + 0.05 * Math.cos(Math.atan2(z, x) * 24);
    position.setXYZ(i, x * ridge, position.getY(i), z * ridge);
  }
  case_.computeVertexNormals();
  group.add(new THREE.Mesh(case_, cup));
  const swirl = new THREE.Mesh(rosetteGeometry(9), icing);
  swirl.scale.set(1.08, 0.95, 1.08);
  swirl.position.y = 0.5;
  group.add(swirl);
  const top = new THREE.Mesh(ballGeometry("berry"), berry);
  top.scale.setScalar(0.24);
  top.position.y = 1.32;
  group.add(top);
  group.scale.setScalar(size);
  return group;
}
