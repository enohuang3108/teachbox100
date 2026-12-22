// 錢的照片用的材質（three.js 版；自己引擎的在 components/practice-lite/picture.ts）
import * as THREE from "three";

/** 貼圖片的材質：跟旁邊的平塗一樣吃影子，不吃光。有透明邊的圖直接鏤空 */
export function pictures(shade) {
  const shadow = { value: new THREE.Vector3(...shade) };
  return (map) => {
    map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.ShaderMaterial({
      lights: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, {}]),
      vertexShader: `
        #include <common>
        #include <shadowmap_pars_vertex>
        varying vec2 vUv2;
        void main(){
          vUv2 = uv;
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vec3 transformedNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
          #include <shadowmap_vertex>
        }`,
      fragmentShader: `
        #include <common>
        #include <packing>
        #include <lights_pars_begin>
        #include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>
        uniform sampler2D uMap; uniform vec3 uShadow; varying vec2 vUv2;
        void main(){
          vec4 c = texture2D(uMap, vUv2);
          if (c.a < 0.5) discard;
          gl_FragColor = vec4(mix(c.rgb * uShadow, c.rgb, getShadowMask()), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    m.uniforms.uMap = { value: map }; m.uniforms.uShadow = shadow;
    return m;
  };
}
