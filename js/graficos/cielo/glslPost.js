// Sombreadores del acabado de imagen: oclusión ambiental, resplandor y revelado.
export const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const PROFUNDIDAD = /* glsl */`
  uniform sampler2D tProf; uniform vec2 uCerca; uniform vec2 uTan;
  float zVista(vec2 uv) { float d = textureLod(tProf, uv, 0.0).r; return uCerca.x * uCerca.y / (uCerca.y - d * (uCerca.y - uCerca.x)); }
  vec3 posVista(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0) * uTan * z, -z); }
`;

// Oclusión por horizonte barata (SAO) a media resolución; G = profundidad para el filtro
export const AO = (muestras) => /* glsl */`
  varying vec2 vUv; uniform vec2 uPx; uniform float uRadio, uFuerza;
  ${PROFUNDIDAD}
  void main() {
    float z = zVista(vUv);
    if (z > 70.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
    vec3 p = posVista(vUv, z);
    float zl = zVista(vUv - vec2(uPx.x, 0.0)), zr = zVista(vUv + vec2(uPx.x, 0.0));
    float zb = zVista(vUv - vec2(0.0, uPx.y)), zt = zVista(vUv + vec2(0.0, uPx.y));
    vec3 dx = abs(zl - z) < abs(zr - z) ? p - posVista(vUv - vec2(uPx.x, 0.0), zl) : posVista(vUv + vec2(uPx.x, 0.0), zr) - p;
    vec3 dy = abs(zb - z) < abs(zt - z) ? p - posVista(vUv - vec2(0.0, uPx.y), zb) : posVista(vUv + vec2(0.0, uPx.y), zt) - p;
    vec3 n = normalize(cross(dx, dy));
    float rpx = clamp(uRadio / (z * uTan.y * 2.0) / uPx.y, 3.0, 110.0);
    float R = rpx * uPx.y * z * uTan.y * 2.0;
    // giro distinto en cada celda 4x4: el filtro posterior lo borra entero
    vec2 c = mod(floor(vUv / uPx), 4.0);
    float giro = (c.x * 4.0 + mod(c.y * 5.0 + c.x * 2.0, 4.0) + 0.5) / 16.0 * 6.2831853;
    float s = 0.0;
    for (int i = 0; i < ${muestras}; i++) {
      float k = (float(i) + 0.5) / ${muestras}.0, a = giro + k * 6.2831853 * 5.0;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * rpx * k * uPx;
      float zs = zVista(uv);
      vec3 v = posVista(uv, zs) - p;
      float vv = dot(v, v), vn = dot(v, n) - 0.012 - z * 0.0016;
      float f = max(1.0 - vv / (R * R), 0.0);
      s += f * f * max(vn / sqrt(vv + 1e-5), 0.0);
    }
    float ao = clamp(1.0 - s * uFuerza * 2.6 / ${muestras}.0, 0.0, 1.0);
    gl_FragColor = vec4(mix(ao, 1.0, smoothstep(45.0, 70.0, z)), z, 0.0, 1.0);
  }`;

export const FILTRO_AO = /* glsl */`
  varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx;
  void main() {
    vec2 c = texture2D(t, vUv).rg; float s = 0.0, w = 0.0;
    for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
      vec2 m = texture2D(t, vUv + (vec2(x, y) + 0.5) * uPx).rg;
      float k = max(0.001, 1.0 - abs(m.g - c.g) / (0.04 * c.g + 0.02));
      s += m.r * k; w += k;
    }
    gl_FragColor = vec4(s / w, c.g, 0.0, 1.0);
  }`;

export const BAJA = /* glsl */`
  varying vec2 vUv; uniform sampler2D t; uniform vec2 uPx; uniform float uTope;
  vec3 m(vec2 o) { return min(texture2D(t, vUv + o * uPx).rgb, vec3(uTope)); }
  void main() {
    vec3 c = m(vec2(0.0)) * 4.0 + m(vec2(-1, -1)) + m(vec2(1, -1)) + m(vec2(-1, 1)) + m(vec2(1, 1));
    gl_FragColor = vec4(c / 8.0, 1.0);
  }`;

export const SUBE = /* glsl */`
  varying vec2 vUv; uniform sampler2D t, tBase; uniform vec2 uPx; uniform float uMezcla;
  vec3 m(vec2 o) { return texture2D(t, vUv + o * uPx).rgb; }
  void main() {
    vec3 c = m(vec2(-2, 0)) + m(vec2(2, 0)) + m(vec2(0, -2)) + m(vec2(0, 2)) + 2.0 * (m(vec2(-1, 1)) + m(vec2(1, 1)) + m(vec2(1, -1)) + m(vec2(-1, -1)));
    gl_FragColor = vec4(mix(texture2D(tBase, vUv).rgb, c / 12.0, uMezcla), 1.0);
  }`;

export const REVELADO = /* glsl */`
  varying vec2 vUv;
  uniform sampler2D t, tBrillo, tAO; uniform float uExpo, uBrillo, uVineta, uContraste, uSat, uGrano; uniform vec2 uPxAO; uniform vec3 uTinte;
  ${PROFUNDIDAD}
  #include <tonemapping_pars_fragment>
  float azar(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main() {
    vec3 c = texture2D(t, vUv).rgb;
    #ifdef CON_AO
      float z = zVista(vUv), s = 0.0, w = 0.0;
      vec2 q = vUv / uPxAO - 0.5, f = fract(q), b = (floor(q) + 0.5) * uPxAO;
      for (int i = 0; i < 4; i++) {
        vec2 o = vec2(mod(float(i), 2.0), floor(float(i) * 0.5)), m = texture2D(tAO, b + o * uPxAO).rg;
        vec2 l = mix(1.0 - f, f, o);
        float k = (l.x * l.y + 0.001) / (abs(m.g - z) / z + 0.004);
        s += m.r * k; w += k;
      }
      float ao = s / w;
      // al sol directo la oclusión apenas se nota: se atenúa con el brillo
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)) * uExpo;
      ao = mix(ao, 1.0, smoothstep(0.35, 1.6, l) * 0.65);
      c *= mix(vec3(ao), vec3(1.0), (1.0 - ao) * c / (c + 0.25) * 0.6);
    #endif
    c = mix(c, texture2D(tBrillo, vUv).rgb, uBrillo) * uExpo * uTinte;
    vec2 d = vUv - 0.5; c *= 1.0 - uVineta * smoothstep(0.15, 0.75, dot(d, d) * 1.6);
    c = AgXToneMapping(c);
    // el resultado de AgX es lineal: el ajuste de contraste se hace en perceptual
    c = pow(max(c, 0.0), vec3(1.0 / 2.2));
    float g = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(g), c, uSat);
    c = mix(c, c * c * (3.0 - 2.0 * c), uContraste - 1.0 + 0.2);
    c = pow(clamp(c, 0.0, 1.0), vec3(2.2));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (azar(gl_FragCoord.xy) - 0.5) * uGrano;
  }`;
