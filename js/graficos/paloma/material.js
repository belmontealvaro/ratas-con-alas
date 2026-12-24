// Material de la paloma: estándar + iridiscencia del cuello (verde↔morado según el ángulo
// de la mirada), envés claro de las alas, luz que atraviesa las plumas y pelusa en el contorno.
import * as THREE from 'three';

export function hazMaterial(tex, rel, P) {
  const m = new THREE.MeshStandardMaterial({ map: tex, normalMap: rel.normal, roughnessMap: rel.datos, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  m.normalScale.set(0.8, 0.8);
  const uIris = { value: P.iris }, uBajo = { value: new THREE.Color(P.bajo) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uIris = uIris; sh.uniforms.uBajo = uBajo;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uIris; uniform vec3 uBajo;')
      .replace('#include <lights_physical_fragment>', `
        vec3 datos = texture2D( roughnessMap, vRoughnessMapUv ).rgb;
        float mira = saturate( dot( normal, normalize( vViewPosition ) ) );
        if ( ! gl_FrontFacing ) diffuseColor.rgb = mix( diffuseColor.rgb, uBajo * ( 0.55 + 0.45 * diffuseColor.rgb ), datos.b * 0.55 );
        #include <lights_physical_fragment>
        {
          // interferencia: el tono corre de verde (de frente) a morado (de refilón), con vetas por pluma
          float fase = mira * 1.25 + datos.r * 0.45 + dot( normal, vec3( 0.0, 0.22, 0.0 ) );
          float v = 0.5 + 0.5 * cos( 6.2832 * fase * 0.85 );
          vec3 tono = mix( vec3( 0.10, 0.62, 0.36 ), vec3( 0.56, 0.20, 0.62 ), smoothstep( 0.25, 0.8, v ) );
          float k = datos.r * uIris;
          material.diffuseColor = mix( material.diffuseColor, tono * 0.13 + material.diffuseColor * 0.4, k * 0.8 );
          material.specularColor = mix( material.specularColor, tono * 0.34, k );
          material.roughness = mix( material.roughness, 0.42, k );
        }`)
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          // las plumas de vuelo dejan pasar algo de sol
          float contra = saturate( - dot( normal, directionalLights[ 0 ].direction ) );
          outgoingLight += diffuseColor.rgb * directionalLights[ 0 ].color * contra * datos.b * 0.075;
        #endif
        outgoingLight += diffuseColor.rgb * pow( 1.0 - mira, 3.0 ) * 0.22 * ( irradiance + 0.02 ) * step( 0.35, datos.g );
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'paloma';
  return m;
}
