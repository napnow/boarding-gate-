import * as THREE from "three";
import { CARD } from "./constants.js";

export function makeCardUniforms() {
  return {
    uCurve: { value: 0 },
    uSlant: { value: 0 },
    uHalfW: { value: CARD.W / 2 },
    uHalfH: { value: CARD.H / 2 },
    uRadius: { value: CARD.RADIUS },
  };
}

function patchMaterial(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uCurve;
        uniform float uSlant;
        uniform float uHalfW;
        varying vec2 vCardXY;
        `
      )
      .replace(
        "#include <beginnormal_vertex>",
        `float _nx = position.x / uHalfW;
        float _ddx = 2.0 * uCurve * _nx + uSlant;
        vec3 objectNormal = normalize(vec3(-_ddx, 0.0, 1.0));
        `
      )
      .replace(
        "#include <begin_vertex>",
        `vCardXY = position.xy;
        vec3 transformed = vec3(position);
        transformed.z += uHalfW * (uCurve * (_nx * _nx - 0.3333) + uSlant * _nx);
        `
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uHalfW;
        uniform float uHalfH;
        uniform float uRadius;
        varying vec2 vCardXY;
        `
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec2 _q = abs(vCardXY) - (vec2(uHalfW, uHalfH) - uRadius);
        float _d = length(max(_q, 0.0)) + min(max(_q.x, _q.y), 0.0) - uRadius;
        float _aa = fwidth(_d);
        float _mask = 1.0 - smoothstep(-_aa, _aa, _d);
        if (_mask < 0.01) discard;
        diffuseColor.a *= _mask;
        `
      );
  };
  return material;
}

export function createCardMaterials(frontMap, backMap) {
  const uniforms = makeCardUniforms();

  const front = patchMaterial(
    new THREE.MeshStandardMaterial({
      map: frontMap,
      roughness: 1,
      metalness: 0,
      envMapIntensity: 0.18,
      side: THREE.FrontSide,
      transparent: true,
    }),
    uniforms
  );

  const back = patchMaterial(
    new THREE.MeshStandardMaterial({
      map: backMap,
      roughness: 1,
      metalness: 0,
      envMapIntensity: 0.18,
      side: THREE.BackSide,
      transparent: true,
    }),
    uniforms
  );

  return { front, back, uniforms };
}
