import * as T from 'three';
// One shared uniform: every upward-facing Lambert surface (ground, roofs, rocks, tree tops, medians) whitens.
export const SNOW = { value: 0 };
const ROAD = { value: 0 };
export const coverSnow = v => { SNOW.value = v; ROAD.value = v * .4; };
T.MeshLambertMaterial.prototype.onBeforeCompile = function (s) {
  s.uniforms.snow = this.userData.road ? ROAD : SNOW;
  s.fragmentShader = 'uniform float snow;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>',
    '#include <normal_fragment_maps>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.89,.94), snow * smoothstep(.45,.85, inverseTransformDirection(normal, viewMatrix).y));');
};
