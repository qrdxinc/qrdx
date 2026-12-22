import * as THREE from "three";

/**
 * Merges a scene's still meshes into one mesh per material and shadow
 * setting, so a village of a few thousand small parts draws in a few dozen
 * calls. Each part's world transform is baked into the merged geometry.
 * Meshes with `userData.keep` (moving or separately animated parts), and
 * points and lights, stay as they are. A group with `userData.layer` (a name)
 * is merged on its own, so it can still move as one: the result lists those
 * groups in `userData.layers`. The scene builder's own group (with every part
 * separate) is what the top-view test casts rays at; this is for drawing only.
 */
export function mergeByMaterial(root: THREE.Object3D): THREE.Group {
  root.updateMatrixWorld(true);
  const buckets = new Map<
    string,
    {
      cast: boolean;
      material: THREE.Material;
      normals: number[];
      order: number;
      positions: number[];
      receive: boolean;
      uvs: number[];
    }
  >();
  const kept: THREE.Object3D[] = [];
  const layers: THREE.Object3D[] = [];
  const position = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();

  root.traverse((object) => {
    if (object === root) {
      return;
    }
    if (hasKeptAncestor(object, root)) {
      return;
    }
    if (object.userData.layer) {
      layers.push(object);
      return;
    }
    if (object.userData.keep || !(object instanceof THREE.Mesh)) {
      if (
        object.userData.keep ||
        object instanceof THREE.Points ||
        object instanceof THREE.Light ||
        object instanceof THREE.Sprite
      ) {
        kept.push(object);
      }
      return;
    }
    const source = object.geometry as THREE.BufferGeometry;
    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    // Groups pick materials only when the mesh has a list of them (as in
    // three.js); a box's six face groups all take a single material
    const groups =
      Array.isArray(object.material) && source.groups.length > 0
        ? source.groups
        : [
            {
              start: 0,
              count: source.index
                ? source.index.count
                : source.attributes.position.count,
              materialIndex: 0,
            },
          ];
    const positions = source.attributes.position;
    const normals = source.attributes.normal;
    const uvs = source.attributes.uv;
    const index = source.index;
    normalMatrix.getNormalMatrix(object.matrixWorld);
    for (const group of groups) {
      const material = materials[group.materialIndex ?? 0];
      if (!material) {
        continue;
      }
      const key = `${material.uuid}:${object.castShadow ? 1 : 0}${object.receiveShadow ? 1 : 0}:${object.renderOrder}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          cast: object.castShadow,
          material,
          normals: [],
          order: object.renderOrder,
          positions: [],
          receive: object.receiveShadow,
          uvs: [],
        };
        buckets.set(key, bucket);
      }
      const end = Math.min(
        group.start + group.count,
        index ? index.count : positions.count,
      );
      for (let i = group.start; i < end; i++) {
        const vertex = index ? index.getX(i) : i;
        position.fromBufferAttribute(positions, vertex);
        position.applyMatrix4(object.matrixWorld);
        bucket.positions.push(position.x, position.y, position.z);
        if (normals) {
          normal.fromBufferAttribute(normals, vertex);
          normal.applyMatrix3(normalMatrix).normalize();
        } else {
          normal.set(0, 1, 0);
        }
        bucket.normals.push(normal.x, normal.y, normal.z);
        if (uvs) {
          bucket.uvs.push(uvs.getX(vertex), uvs.getY(vertex));
        } else {
          bucket.uvs.push(0, 0);
        }
      }
    }
  });

  const merged = new THREE.Group();
  merged.userData = { ...root.userData };
  for (const bucket of buckets.values()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(bucket.positions, 3),
    );
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(bucket.normals, 3),
    );
    geometry.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute(bucket.uvs, 2),
    );
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, bucket.material);
    mesh.castShadow = bucket.cast;
    mesh.receiveShadow = bucket.receive;
    mesh.renderOrder = bucket.order;
    merged.add(mesh);
  }
  const named: Record<string, THREE.Object3D> = {};
  for (const layer of layers) {
    // Merged in the world's frame, so it sits at rest where it was built
    const flat = mergeByMaterial(layer);
    flat.userData.layer = layer.userData.layer;
    named[layer.userData.layer as string] = flat;
    merged.add(flat);
  }
  merged.userData.layers = named;
  for (const object of kept) {
    // Keep each kept part where it was in the world
    object.updateMatrixWorld(true);
    const world = object.matrixWorld.clone();
    object.removeFromParent();
    world.decompose(object.position, object.quaternion, object.scale);
    merged.add(object);
  }
  return merged;
}

function hasKeptAncestor(
  object: THREE.Object3D,
  root: THREE.Object3D,
): boolean {
  for (let o = object.parent; o && o !== root; o = o.parent) {
    if (o.userData.keep || o.userData.layer) {
      return true;
    }
  }
  return false;
}
