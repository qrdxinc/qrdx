import type * as THREE from "three";

/**
 * Lets materials be lit as if flat as a scene faces you: their normals ease
 * to straight up by `flatness.value` (0 at an angle, 1 faced). From straight
 * above a curved, tilted or sloped part then reads as one even tone with its
 * flat surroundings, with no shaded rims or highlights across the modules.
 * The normal is eased in view space after the model's (and an instance's)
 * own turn, so it works for merged, rotated and instanced parts alike.
 */
export function flattenAsItFaces(
  materials: readonly THREE.Material[],
  flatness: { value: number },
) {
  for (const material of materials) {
    const previous = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      previous.call(material, shader, renderer);
      shader.uniforms.uFlatness = flatness;
      shader.vertexShader =
        `uniform float uFlatness;\n${shader.vertexShader}`.replace(
          "#include <defaultnormal_vertex>",
          "#include <defaultnormal_vertex>\n\ttransformedNormal = normalize(mix(transformedNormal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), uFlatness));",
        );
    };
    material.customProgramCacheKey = () => "flatten-as-it-faces";
  }
}
