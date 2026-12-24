// Material de muro: estuco o ladrillo fotográfico proyectado en metros de mundo,
// teñido, con humedad en la base, chorretones, desconchones y variación grande.
// Con vanos (atributo aMuro) añade la suciedad y la sombra bajo cada alféizar.
import * as THREE from 'three';

const BASES = {
  estuco: { color: 'estucoColor', relieve: 'estucoRelieve', metros: 2, detalle: 0.85, relieveF: 2.2, sucio: 1 },
  ladrillo: { color: 'ladrilloColor', relieve: 'ladrilloRelieve', metros: 1, detalle: 0.75, relieveF: 1.1, sucio: 0.5 },
  panel: { color: 'estucoColor', relieve: 'estucoRelieve', metros: 3, detalle: 0.35, relieveF: 0.5, sucio: 0.45 },
};

const VERT_DEF = `
varying vec3 vMP; varying vec3 vMN;
#ifdef VANOS
attribute vec4 aMuro; varying vec4 vMuro;
#endif
`;
const VERT = `
vMP = (modelMatrix * vec4(transformed, 1.0)).xyz;
vMN = mat3(modelMatrix) * objectNormal;
#ifdef VANOS
vMuro = aMuro;
#endif
`;
const FRAG_DEF = `
uniform sampler2D uColorM, uRelieveM, uManchas;
uniform float uMetros, uDetalle, uRelieveF, uSucio, uLlaga, uPela;
varying vec3 vMP; varying vec3 vMN;
#ifdef VANOS
varying vec4 vMuro;
#endif
`;
const FRAG_COLOR = `
vec3 mN = normalize(vMN), mA = abs(mN), mU, mV;
if (mA.y > 0.7) { mU = vec3(1.,0.,0.); mV = vec3(0.,0.,1.); }
else if (mA.x > mA.z) { mU = vec3(0.,0.,-sign(mN.x)); mV = vec3(0.,1.,0.); }
else { mU = vec3(sign(mN.z),0.,0.); mV = vec3(0.,1.,0.); }
vec2 mUV = vec2(dot(vMP, mU), dot(vMP, mV));
float mPared = 1.0 - step(0.7, mA.y);
float mMuro = 1.0;
#ifdef USE_ROUGHNESSMAP
mMuro = smoothstep(0.55, 0.75, texture2D(roughnessMap, vRoughnessMapUv).g);
#endif
float mTex = texture2D(uColorM, mUV / uMetros).r * 2.0;
vec3 mRel = texture2D(uRelieveM, mUV / uMetros).rgb;
vec3 mMan = texture2D(uManchas, mUV * vec2(0.13, 0.11)).rgb;
float mGran = texture2D(uManchas, mUV * 0.031 + 0.37).r;
vec3 mFin = texture2D(uManchas, mUV * vec2(0.52, 0.47) + 0.2).rgb;
float mCho = texture2D(uManchas, mUV * vec2(0.55, 0.035)).g;
vec3 mC = diffuseColor.rgb * mix(1.0, mTex, uDetalle * mMuro);
mC *= mix(1.0, 0.86 + 0.2 * mGran + 0.1 * mMan.r, mMuro);
mC = mix(mC, mC * vec3(1.04, 1.0, 0.92), mMan.b * 0.5);
float mSuc = 0.0;
// agua que baja por el muro
mSuc += mPared * smoothstep(0.72, 1.0, mCho) * smoothstep(0.35, 0.9, mGran) * 0.22;
// humedad y salpicaduras en la base
float mAlt = vMP.y - 0.05;
float mHum = mPared * smoothstep(0.35 + mMan.r * 0.85, 0.0, mAlt) * smoothstep(-0.2, 0.0, mAlt);
mSuc += mHum * 0.55 + mPared * exp(-max(mAlt, 0.0) * 9.0) * 0.4;
#ifdef VANOS
if (vMuro.w > 0.5) {
  mC *= mix(0.92, 0.62, clamp(vMuro.x, 0.0, 1.0));      // jambas: más oscuras al fondo
} else {
  float mAb = abs(vMuro.x), mD = vMuro.y;
  float mBajo = step(mD, 0.0) * smoothstep(vMuro.z + 0.17, vMuro.z + 0.05, mAb);
  float mHilo = texture2D(uManchas, vec2(mUV.x * 1.7, mUV.y * 0.03 + 0.5)).g;
  float mEq = (mAb - vMuro.z - 0.05) / 0.045, mEsq = exp(-mEq * mEq);
  mSuc += mBajo * exp(min(mD, 0.0) * 1.9) * (0.42 * mHilo * mHilo + 0.55 * mEsq * (0.35 + mHilo));
  mC *= 1.0 - 0.38 * mBajo * exp(min(mD, 0.0) * 14.0);
  float mArr = step(0.0, mD) * smoothstep(vMuro.z + 0.12, vMuro.z, mAb);
  mSuc += mArr * 0.06;
}
#endif
mC = mix(mC, mC * vec3(0.46, 0.42, 0.36), clamp(mSuc * uSucio, 0.0, 0.85) * mMuro);
// desconchones: asoma el mortero
#ifdef DESCONCHA
float mUm = 1.07 - 0.17 * mHum - 0.13 * smoothstep(0.80, 0.97, mGran);
float mE = mFin.b * 0.6 + mMan.b * 0.4;
float mPel = uPela * mPared * mMuro * smoothstep(mUm, mUm + 0.008, mE);
float mBor = uPela * mPared * mMuro * smoothstep(mUm - 0.012, mUm, mE) * (1.0 - mPel);
mC = mix(mC, vec3(0.36, 0.31, 0.25) * mTex, mPel * 0.9);
mC *= 1.0 + 0.10 * mBor;
#endif
mC = mix(mC, vec3(0.42, 0.37, 0.31) * (0.7 + 0.3 * mGran), smoothstep(1.25, 1.75, mTex) * mMuro * uLlaga);      // llaga de mortero
mC = mix(mC, mix(vec3(dot(mC, vec3(0.3, 0.6, 0.1))), mC, 0.82) * 1.12, mMuro);      // color comido por el sol
diffuseColor.rgb = mC;
`;
const FRAG_RUG = `
roughnessFactor = mix(roughnessFactor, clamp(mix(0.9, mRel.b, 0.5) - 0.18 * mHum, 0.35, 1.0) * roughnessFactor, mMuro);
`;
const FRAG_NOR = `
{ vec2 mn = (mRel.rg * 2.0 - 1.0) * uRelieveF * mMuro;
  #ifdef DESCONCHA
  mn += vec2(dFdx(mPel), dFdy(mPel)) * 0.35;
  #endif
  normal = normalize(normal + (viewMatrix * vec4(mU * mn.x + mV * mn.y, 0.0)).xyz); }
`;

/** Añade el tratamiento de muro a un MeshStandardMaterial. */
export function hacerMuro(material, tex, { base = 'estuco', vanos = false, desconcha = false } = {}) {
  const B = BASES[base];
  material.userData.realista = true;
  material.defines = { ...material.defines, ...(vanos && { VANOS: '' }), ...(desconcha && { DESCONCHA: '' }) };
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uColorM: { value: tex[B.color] }, uRelieveM: { value: tex[B.relieve] }, uManchas: { value: tex.manchas },
      uMetros: { value: B.metros }, uDetalle: { value: B.detalle }, uRelieveF: { value: B.relieveF }, uSucio: { value: B.sucio },
      uLlaga: { value: base === 'ladrillo' ? 0.85 : 0 }, uPela: { value: base === 'estuco' ? 1 : 0 },
    });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT_DEF)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_DEF)
      .replace('#include <color_fragment>', '#include <color_fragment>' + FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + FRAG_RUG)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + FRAG_NOR);
  };
  material.customProgramCacheKey = () => 'muro' + vanos + desconcha      /* las bases solo cambian uniformes: mismo programa */;
  return material;
}
