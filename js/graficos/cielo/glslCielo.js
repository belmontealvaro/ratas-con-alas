// Sombreador del cielo: fases de dispersión, nubes fotográficas reiluminadas,
// sol, luna y estrellas. Lo comparten la cúpula visible y el mapa de entorno.
import { TABLA } from './atmosfera.js';

export const COLOR_CIELO = /* glsl */`
  uniform sampler2D tRay, tMie, tNubes;
  uniform vec3 uSol, uLuna, uLuzSol, uAmbNube, uCenitNoche, uHorizNoche;
  uniform vec4 uTiempo;   // nublado, lluvia, noche, giro de las nubes
  const float PI_C = 3.14159265;

  vec3 atmosfera(vec3 d) {
    float e = clamp(asin(clamp(d.y, 0.0, 1.0)) / (PI_C * 0.5), 0.0, 1.0);
    vec2 a = normalize(d.xz + 1e-5), s = normalize(uSol.xz + 1e-5);
    float az = acos(clamp(dot(a, s), -1.0, 1.0)) / PI_C;
    vec2 uv = vec2((az * ${TABLA.az - 1}.0 + 0.5) / ${TABLA.az}.0, (sqrt(e) * ${TABLA.el - 1}.0 + 0.5) / ${TABLA.el}.0);
    float c = dot(d, uSol), g = 0.78;
    float fr = 0.0596831 * (1.0 + c * c);
    float fm = 0.1193662 * ((1.0 - g * g) * (1.0 + c * c)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * c, 1.5));
    return texture2D(tRay, uv).rgb * fr + texture2D(tMie, uv).rgb * fm;
  }

  // devuelve color del cielo; a = opacidad de las nubes (tapa sol, luna y estrellas)
  vec4 cieloConNubes(vec3 d) {
    vec3 col = atmosfera(d);
    float alto = clamp(d.y, 0.0, 1.0);
    col += mix(uHorizNoche, uCenitNoche, pow(alto, 0.45)) * uTiempo.z;
    float u = atan(d.z, d.x) / (2.0 * PI_C) + uTiempo.w;
    float v = asin(alto) / (PI_C * 0.5);
    vec2 dx = vec2(dFdx(u), dFdx(v)), dy = vec2(dFdy(u), dFdy(v));
    dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
    vec3 n = textureGrad(tNubes, vec2(u, v * 0.998 + 0.001), dx, dy).rgb;
    // la capa cubierta es suave: leída borrosa no arrastra el contorno de los cúmulos que deja la compresión
    n.b = textureGrad(tNubes, vec2(u, v * 0.998 + 0.001), dx * 8.0 + vec2(0.002, 0.0), dy * 8.0 + vec2(0.0, 0.004)).b;
    float c = max(dot(d, uSol), 0.0);
    // cúmulos: base en sombra, copas al sol y borde encendido a contraluz
    float a = n.g * 0.96;
    float brillo = n.r * n.r;
    vec3 nube = uAmbNube * (0.75 + 0.7 * n.r) + uLuzSol * (0.05 + 0.27 * brillo) * (1.0 + 1.2 * pow(c, 24.0) * (1.0 - n.g * 0.6));
    nube = mix(nube, col, 0.75 * exp(-d.y * 9.0));      // la lejanía las funde con el horizonte
    col = mix(col, nube, a);
    // capa cubierta: entra por jirones y acaba tapándolo todo
    float cub = smoothstep(0.0, 0.55, uTiempo.x * 1.35 - (1.0 - n.b) * 0.62) * smoothstep(0.02, 0.35, uTiempo.x);
    vec3 gris = (uAmbNube * 0.95 + uLuzSol * (0.055 + 0.10 * pow(c, 5.0))) * (0.45 + 1.0 * n.b) * mix(1.0, 0.6, uTiempo.y);
    gris = mix(gris, vec3(dot(gris, vec3(0.3, 0.55, 0.15))), 0.55);
    gris += mix(uHorizNoche, uCenitNoche, pow(alto, 0.45)) * uTiempo.z * 1.5;
    col = mix(col, gris, cub);
    return vec4(col, max(a, cub));
  }
`;

export const CUPULA_VERT = /* glsl */`
  varying vec3 vDir; uniform mat4 uProyInv; uniform mat3 uCamRot;
  void main() {
    vec4 p = uProyInv * vec4(position.xy, 1.0, 1.0);
    vDir = uCamRot * (p.xyz / p.w);
    gl_Position = vec4(position.xy, 0.9999999, 1.0);
  }`;

export const CUPULA_FRAG = /* glsl */`
  varying vec3 vDir; uniform vec4 cieloU[5];
  ${COLOR_CIELO}
  float azarC(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float ruidoC(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(azarC(i), azarC(i + vec3(1,0,0)), f.x), mix(azarC(i + vec3(0,1,0)), azarC(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(azarC(i + vec3(0,0,1)), azarC(i + vec3(1,0,1)), f.x), mix(azarC(i + vec3(0,1,1)), azarC(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  vec3 estrellas(vec3 d) {
    vec3 q = d * 95.0, celda = floor(q);
    float h = azarC(celda);
    if (h < 0.965) return vec3(0.0);
    vec3 centro = celda + 0.3 + 0.4 * vec3(azarC(celda + 7.0), azarC(celda + 13.0), azarC(celda + 29.0));
    float r = length(q - centro), px = fwidth(q.x) + fwidth(q.y) + fwidth(q.z);
    float mag = pow(fract(h * 713.0), 6.0) * 0.9 + 0.05;
    return mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.86, 0.7), fract(h * 337.0)) * mag * smoothstep(px * 0.75, 0.0, r) * 0.55;
  }
  void main() {
    vec3 d = normalize(vDir);
    vec4 c = cieloConNubes(d);
    // al borde del mundo el cielo es la propia niebla: no se ve la costura
    float haciaSol = pow(0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSol.xz + 1e-5)), 3.0);
    c.rgb = mix(c.rgb, mix(cieloU[1].rgb, cieloU[2].rgb, haciaSol), smoothstep(0.07, 0.0, d.y));
    float libre = (1.0 - c.a) * smoothstep(-0.005, 0.01, d.y);
    float cs = dot(d, uSol);
    // disco solar con oscurecimiento del limbo
    float disco = smoothstep(0.99996, 0.999975, cs);
    c.rgb += uLuzSol * (disco * 40.0 + 0.10 * pow(max(cs, 0.0), 900.0)) * max(libre, 0.0);
    if (uTiempo.z > 0.02) {
      float alto = smoothstep(0.03, 0.35, d.y);
      c.rgb += estrellas(d) * libre * alto * uTiempo.z * 0.32;
      float cl = dot(d, uLuna), radio = 0.99991;
      if (cl > radio) {
        vec3 ux = normalize(cross(uLuna, vec3(0.0, 1.0, 0.0))), uy = cross(ux, uLuna);
        vec2 p = vec2(dot(d, ux), dot(d, uy)) / sqrt(1.0 - radio * radio);
        vec3 nn = vec3(p, sqrt(max(0.0, 1.0 - dot(p, p))));
        float mares = smoothstep(0.35, 0.7, ruidoC(nn * 2.3 + 4.0) * 0.7 + ruidoC(nn * 6.0) * 0.3);
        float luz = smoothstep(-0.15, 0.25, dot(nn, normalize(vec3(-0.55, 0.25, 0.75))));
        c.rgb = mix(c.rgb, vec3(0.62, 0.60, 0.55) * (1.0 - 0.45 * mares) * luz + c.rgb * 0.5, libre * uTiempo.z);
      }
      c.rgb += vec3(0.5, 0.62, 0.8) * 0.02 * pow(max(cl, 0.0), 700.0) * uTiempo.z * (1.0 - c.a * 0.4);
    }
    gl_FragColor = vec4(min(c.rgb, vec3(60.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// Panorama para los reflejos: cielo + franja de fachadas + suelo iluminado
export const ENTORNO_FRAG = /* glsl */`
  varying vec2 vUv; uniform vec3 uRebote;
  ${COLOR_CIELO}
  void main() {
    float lon = (vUv.x - 0.5) * 2.0 * PI_C, lat = (vUv.y - 0.5) * PI_C;
    vec3 d = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
    vec3 c = cieloConNubes(d).rgb;
    // el halo del sol ya lo pone la luz direccional: se recorta para no duplicarlo
    c = min(c, vec3(2.6));
    float bloque = 0.10 + 0.05 * step(0.5, fract(lon * 2.1)) + 0.06 * step(0.6, fract(lon * 3.7 + 0.3));
    float haciaSol = 0.75 - 0.45 * dot(normalize(d.xz), normalize(uSol.xz + 1e-4));
    c = mix(uRebote * haciaSol, c, smoothstep(bloque, bloque + 0.02, d.y));
    c = mix(uRebote, c, smoothstep(-0.06, 0.0, d.y));
    gl_FragColor = vec4(c, 1.0);
  }`;
