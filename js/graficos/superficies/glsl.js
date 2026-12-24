// Trozos de shader que se insertan en MeshStandardMaterial. Todo se proyecta en
// metros de mundo: no hacen falta UV y la escala es siempre la real.
export const VERT_CAB = `
#include <common>
varying vec3 vMundo;`;

export const VERT_FIN = `
#include <project_vertex>
{
  vec4 pm = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    pm = instanceMatrix * pm;
  #endif
  #ifdef SUP_LOCAL
    vMundo = pm.xyz;
  #else
    vMundo = (modelMatrix * pm).xyz;
  #endif
}`;

export const FRAG_CAB = `
#include <common>
varying vec3 vMundo;
uniform sampler2D uFoto, uRelieve, uRuido;
uniform float uEscala, uFuerza, uRug, uVar, uSuciedad, uDesgaste, uVeta;
uniform vec2 uOrigen;
uniform vec3 uGanancia, uJuntas, uBajo, uMedia;
#ifdef SUP_SUMERGIDO
  uniform sampler2D uOndas; uniform float uTiempo;
#endif

// Muestra color y relieve en una cara. Con SUP_AZAR mezcla dos trozos
// desplazados de la foto (técnica de Íñigo Quílez) y no se ve la repetición.
void supMuestra(vec2 uv, vec2 dx, vec2 dy, out vec3 c, out vec3 n) {
  uv.y = -uv.y; dx.y = -dx.y; dy.y = -dy.y;               // la fila 0 de la imagen es la de arriba
  #ifdef SUP_AZAR
    float k = texture2D(uRuido, uv * 0.11).g * 8.0, f = fract(k), ia = floor(k);
    vec2 oa = sin(vec2(3.0, 7.0) * ia), ob = sin(vec2(3.0, 7.0) * (ia + 1.0));
    vec3 ca = textureGrad(uFoto, uv + oa, dx, dy).rgb, cb = textureGrad(uFoto, uv + ob, dx, dy).rgb;
    f = smoothstep(0.2, 0.8, f - 0.1 * dot(ca - cb, vec3(1.0)));
    c = mix(ca, cb, f);
    n = mix(textureGrad(uRelieve, uv + oa, dx, dy).rgb, textureGrad(uRelieve, uv + ob, dx, dy).rgb, f);
  #else
    c = textureGrad(uFoto, uv, dx, dy).rgb;
    n = textureGrad(uRelieve, uv, dx, dy).rgb;
  #endif
  n.xy = n.xy * 2.0 - 1.0;
}

// Línea de junta cada «paso» metros: x = fondo de la junta, y = pendiente del bisel
vec2 supJunta(float p, float paso, float g) {
  float d = (fract(p / paso + 0.5) - 0.5) * paso, w = max(fwidth(p), 1e-4);
  float a = smoothstep(g + w, g * 0.4, abs(d)) * min(1.0, 2.0 * g / w);
  float b = smoothstep(g * 3.0 + w, g, abs(d)) * min(1.0, 4.0 * g / w);
  return vec2(a, b * sign(d));
}`;

// Va tras normal_fragment_maps: aquí ya existen diffuseColor, roughnessFactor y normal.
export const FRAG_CUERPO = `
#include <normal_fragment_maps>
{
  vec3 P = vMundo, dPx = dFdx(P), dPy = dFdy(P);
  vec3 Ng = inverseTransformDirection(normal, viewMatrix), Nw = Ng, foto = vec3(0.0);
  float rug = 0.0;
  vec3 c, n;
  #ifdef SUP_SUMERGIDO
    vec2 o1 = vec2(sin(P.x * 9.0 + P.z * 4.0 + uTiempo * 2.1) + sin(P.z * 15.0 - P.x * 6.0 - uTiempo * 2.9) * 0.5, sin(P.z * 10.0 - P.x * 5.0 + uTiempo * 1.8) + sin(P.x * 16.0 + P.z * 7.0 + uTiempo * 3.1) * 0.5);
    P.xz += o1 * 0.009;                                  // el fondo se ve bailar a través del agua
  #endif
  #if defined(SUP_SUELO)
    const vec2 S = vec2(1.0, -1.0);
    vec2 uv = (P.xz - uOrigen) * S, dx = dPx.xz * S, dy = dPy.xz * S;
    if (abs(Ng.y) < 0.5) { uv = vec2(P.x + P.z, P.y); dx = vec2(dPx.x + dPx.z, dPx.y); dy = vec2(dPy.x + dPy.z, dPy.y); }   // cantos
    supMuestra(uv * uEscala, dx * uEscala, dy * uEscala, foto, n);
    rug = n.z;
    Nw += (vec3(1.0, 0.0, 0.0) * n.x - vec3(0.0, 0.0, 1.0) * n.y) * uFuerza;
  #elif defined(SUP_FALDON)
    vec3 Nf = normalize(cross(dPx, dPy)); if (Nf.y < 0.0) Nf = -Nf;
    vec3 T = abs(Nf.y) > 0.995 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), Nf)), B = cross(Nf, T);
    vec2 uv = vec2(dot(P, T), dot(P, B)) * uEscala;
    supMuestra(uv, vec2(dot(dPx, T), dot(dPx, B)) * uEscala, vec2(dot(dPy, T), dot(dPy, B)) * uEscala, foto, n);
    rug = n.z;
    Nw = Nf + (T * n.x + B * n.y) * uFuerza;
  #else
    vec3 w = pow(abs(Ng), vec3(7.0)); w /= w.x + w.y + w.z;
    vec3 T, B; vec2 uv, dx, dy;
    #define SUP_CARA(peso, t, b, comp) if (peso > 0.03) { T = t; B = b; uv = P.comp * uEscala; dx = dPx.comp * uEscala; dy = dPy.comp * uEscala; supMuestra(uv, dx, dy, c, n); foto += c * peso; rug += n.z * peso; Nw += (T * n.x + B * n.y) * uFuerza * peso; }
    const vec3 X = vec3(1.0, 0.0, 0.0), Y = vec3(0.0, 1.0, 0.0), Z = vec3(0.0, 0.0, 1.0);
    if (uVeta == 2.0) { SUP_CARA(w.x, Y, Z, yz) } else { SUP_CARA(w.x, Z, Y, zy) }       // la v de la foto sigue la veta
    if (uVeta == 0.0) { SUP_CARA(w.y, Z, X, zx) SUP_CARA(w.z, Y, X, yx) }
    else { SUP_CARA(w.y, X, Z, xz) SUP_CARA(w.z, X, Y, xy) }
  #endif

  vec3 color = foto * uGanancia;
  // Manchas y cambios de tono a gran escala (se notan de lejos, no de cerca)
  bool techo = abs(Ng.y) > 0.6;
  vec2 q = techo ? P.xz : vec2(P.x + P.z, P.y);
  float m1 = texture2D(uRuido, q * 0.043).r, m2 = texture2D(uRuido, q * 0.21 + 0.37).g;
  color *= 1.0 + uVar * ((m1 - 0.5) * 0.9 + (m2 - 0.5) * 0.8);
  rug *= uRug * (1.0 + uVar * (0.5 - m2) * 0.5);

  #ifdef SUP_DESGASTE
    float lum = dot(foto / uMedia, vec3(0.333)), fino = texture2D(uRuido, q * 1.7).g;
    float roto = m2 * 0.4 + fino * 0.5 + clamp(lum - 0.8, 0.0, 0.8) * 0.22;
    #ifndef SUP_SUELO
      roto += 0.22 * smoothstep(0.55, 0.0, P.y);          // la pintura salta antes junto al suelo
    #endif
    roto = smoothstep(0.76 - uDesgaste * 0.36, 0.84 - uDesgaste * 0.36, roto);
    diffuseColor.rgb = mix(diffuseColor.rgb, uBajo, roto * 0.9);
  #endif

  #ifdef SUP_PATINA
    float verde = smoothstep(0.42, 0.62, m2 * 0.7 + texture2D(uRuido, vec2(q.x * 1.3, q.y * 0.16)).g * 0.35);
    verde = clamp(verde + smoothstep(0.35, 0.9, Ng.y) * 0.5 - smoothstep(0.0, -0.6, Ng.y) * 0.3, 0.0, 1.0);
    diffuseColor.rgb = mix(vec3(0.17, 0.105, 0.06), vec3(0.115, 0.19, 0.155), verde * 0.85);
    metalnessFactor *= 1.0 - verde * 0.75; rug = mix(rug * 0.75, 0.8, verde);
  #endif

  if (uJuntas.z > 0.0) {
    vec2 j = vec2(0.0); vec3 dir = abs(Ng.x) > abs(Ng.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    #ifdef SUP_SUELO
      vec2 ja = supJunta(P.x, uJuntas.x, uJuntas.z), jb = supJunta(P.z, uJuntas.y, uJuntas.z);
      Nw += (vec3(1.0, 0.0, 0.0) * ja.y + vec3(0.0, 0.0, 1.0) * jb.y) * 0.25;
    #else
      // en las caras de arriba manda el lado largo: vale con cortar por los dos ejes solo si hay altura
      float ph = P.y, desf = uJuntas.y > 0.0 ? mod(floor(ph / max(uJuntas.y, 0.01)), 2.0) * 0.5 * uJuntas.x : 0.0;
      vec2 ja = techo ? vec2(0.0) : supJunta(dot(P, dir) + desf, uJuntas.x, uJuntas.z);
      vec2 jb = (uJuntas.y > 0.0 && !techo) ? supJunta(ph, uJuntas.y, uJuntas.z) : vec2(0.0);
      if (techo && uJuntas.y == 0.0) { ja = supJunta(P.x, uJuntas.x, uJuntas.z); jb = supJunta(P.z, uJuntas.x, uJuntas.z); }
      Nw += (dir * ja.y + vec3(0.0, 1.0, 0.0) * jb.y) * 0.3;
    #endif
    float fondo = max(ja.x, jb.x);
    color *= 1.0 - 0.6 * fondo; rug = mix(rug, 0.95, fondo);
  }

  // Mugre: salpicaduras junto al suelo, chorretones en vertical y polvo en las repisas
  if (uSuciedad > 0.0) {
    float mug;
    if (techo) mug = Ng.y > 0.0 ? smoothstep(0.45, 0.8, m2) * 0.5 : 0.0;
    else {
      float cho = texture2D(uRuido, vec2(q.x * 0.55, q.y * 0.035)).g;
      mug = smoothstep(0.75, 0.0, P.y + (m2 - 0.5) * 1.1) * 0.75 + smoothstep(0.52, 0.85, cho) * 0.5;
    }
    color *= mix(vec3(1.0), vec3(0.56, 0.50, 0.42), clamp(mug * uSuciedad, 0.0, 1.0));
  }

  #ifdef SUP_SUMERGIDO
    // Cáusticas: el sol concentrado por las ondas sobre el gresite
    float ca1 = texture2D(uOndas, P.xz * 0.42 + uTiempo * vec2(0.03, 0.02)).b, ca2 = texture2D(uOndas, P.zx * 0.55 - uTiempo * vec2(0.022, 0.033)).b;
    color *= 0.72 + 2.2 * pow(min(ca1, ca2) * 1.45, 3.0);
    rug = 0.6;
  #endif

  diffuseColor.rgb *= color;
  roughnessFactor = clamp(roughnessFactor * rug, 0.05, 1.0);
  normal = normalize((viewMatrix * vec4(normalize(Nw), 0.0)).xyz);
}`;

// ---------- Agua ----------
export const AGUA_CAB = `
#include <common>
varying vec3 vMundo;
uniform sampler2D uOndas; uniform float uTiempo; uniform vec3 uAnillo;`;

export const AGUA_CUERPO = `
#include <normal_fragment_maps>
{
  vec2 p = vMundo.xz;
  vec2 a = texture2D(uOndas, p * 0.22 + uTiempo * vec2(0.018, 0.012)).rg - 0.5;
  vec2 b = texture2D(uOndas, p.yx * 0.6 - uTiempo * vec2(0.03, 0.022)).rg - 0.5;
  vec2 o = a * 0.3 + b * 0.16;
  vec2 d = p - uAnillo.xy; float r = length(d) + 1e-3;       // ondas que salen de donde cae el agua
  float e = r - uAnillo.z, on = (sin(e * 46.0 - uTiempo * 9.0) + 0.6 * sin(e * 71.0 + uTiempo * 12.0)) * exp(-abs(e) * 4.5) * (0.5 + 0.5 * texture2D(uOndas, p * 0.8).b);
  o += d / r * on * 0.05;
  normal = normalize((viewMatrix * vec4(normalize(vec3(o.x, 1.0, o.y)), 0.0)).xyz);
  float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
  diffuseColor.a = mix(diffuseColor.a, 0.96, fr);
  float espuma = smoothstep(0.09, 0.0, abs(e)) * smoothstep(0.35, 0.95, texture2D(uOndas, p * 1.7 + uTiempo * 0.2).b * 1.4);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85), espuma * 0.35); diffuseColor.a = max(diffuseColor.a, espuma * 0.35);
}`;

// Gotas: chorrito alargado y translúcido en vez de un cuadradito
export const GOTA = `
#include <map_particle_fragment>
{
  vec2 g = gl_PointCoord - 0.5; g.x *= 3.2;
  float r = length(g) * 2.0;
  if (r > 1.0) discard;
  diffuseColor.a *= smoothstep(1.0, 0.2, r) * 0.75;
  diffuseColor.rgb *= 0.75 + 0.45 * smoothstep(0.5, 0.0, length(g - vec2(-0.12, -0.15)));
}`;
