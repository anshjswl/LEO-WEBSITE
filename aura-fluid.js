(() => {
  "use strict";

  const hero = document.querySelector(".hero");
  const canvas = document.querySelector(".hero__aura");
  if (!hero || !canvas) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches) return;

  const IMG_ASPECT = 16 / 9;

  // Spectral prismatic palette inspired by the cosmic rainbow aura reference
  const PALETTE = [
    [1.0, 0.28, 0.22], // Solar crimson-orange
    [1.0, 0.82, 0.24], // Radiant gold
    [0.18, 0.94, 0.56], // Aurora emerald
    [0.14, 0.86, 0.98], // Electric cyan
    [0.44, 0.32, 1.0], // Royal indigo-violet
    [0.98, 0.26, 0.72], // Cosmic magenta
  ];

  // Exact bright sequin/crystal coordinates sampled from bg.jpg (top-down UV)
  const JACKET_SPARKLES = [
    [0.374, 0.7812],
    [0.6113, 0.7917],
    [0.6406, 0.7969],
    [0.3594, 0.8021],
    [0.585, 0.8021],
    [0.4092, 0.8073],
    [0.6611, 0.8177],
    [0.4648, 0.8229],
    [0.6143, 0.8229],
    [0.374, 0.8281],
    [0.3301, 0.8333],
    [0.5674, 0.8333],
    [0.6494, 0.8385],
    [0.3535, 0.8438],
    [0.5996, 0.8438],
    [0.623, 0.8438],
    [0.6758, 0.849],
    [0.3213, 0.8542],
    [0.374, 0.8594],
    [0.4648, 0.8646],
    [0.6582, 0.8698],
    [0.3125, 0.875],
    [0.5938, 0.875],
    [0.6846, 0.875],
    [0.5352, 0.8802],
    [0.623, 0.8802],
    [0.3564, 0.8906],
    [0.3008, 0.8958],
    [0.6025, 0.8958],
    [0.6729, 0.8958],
    [0.3242, 0.901],
    [0.3945, 0.901],
    [0.4326, 0.9062],
    [0.6963, 0.9062],
    [0.5791, 0.9115],
    [0.5469, 0.9167],
  ];

  const CONFIG = {
    SIM_RESOLUTION: 160,
    DYE_RESOLUTION: 768,
    DENSITY_DISSIPATION: 1.55,
    VELOCITY_DISSIPATION: 1.35,
    PRESSURE_ITERATIONS: 18,
    CURL: 18,
    SPLAT_RADIUS: 0.145,
    SPLAT_FORCE: 2400,
  };

  function getPaletteColor(phase, intensity = 1) {
    const idx = ((phase % PALETTE.length) + PALETTE.length) % PALETTE.length;
    const i0 = Math.floor(idx);
    const i1 = (i0 + 1) % PALETTE.length;
    const f = idx - i0;
    const c0 = PALETTE[i0];
    const c1 = PALETTE[i1];
    return {
      r: (c0[0] + (c1[0] - c0[0]) * f) * intensity,
      g: (c0[1] + (c1[1] - c0[1]) * f) * intensity,
      b: (c0[2] + (c1[2] - c0[2]) * f) * intensity,
    };
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  // Matches the exact sampled silhouette half-width of the woman in bg.jpg
  function womanHalfWidth(iyTop) {
    const headToHands = 0.054 + smoothstep(0.35, 0.65, iyTop) * 0.068;
    const shoulders = smoothstep(0.74, 0.95, iyTop) * 0.095;
    return headToHands + shoulders;
  }

  // Exact CSS `background-size: cover` mapping so shaders lock onto bg.jpg pixels
  function getCoverTransform() {
    const w = Math.max(1, hero.clientWidth);
    const h = Math.max(1, hero.clientHeight);
    const containerAspect = w / h;
    const isMobile = window.innerWidth <= 767;
    const posX = 0.5;
    const posY = isMobile ? 0.35 : 0.5;

    let renderedW;
    let renderedH;
    let offsetX = 0;
    let offsetY = 0;

    if (containerAspect > IMG_ASPECT) {
      renderedW = w;
      renderedH = w / IMG_ASPECT;
      offsetY = (h - renderedH) * posY;
    } else {
      renderedH = h;
      renderedW = h * IMG_ASPECT;
      offsetX = (w - renderedW) * posX;
    }

    return {
      offsetX: offsetX / w,
      offsetY: offsetY / h,
      scaleX: renderedW / w,
      scaleY: renderedH / h,
      isMobile: isMobile ? 1.0 : 0.0,
    };
  }

  function screenToImageTopUv(sx, syTop, tr) {
    return {
      x: (sx - tr.offsetX) / tr.scaleX,
      y: (syTop - tr.offsetY) / tr.scaleY,
    };
  }

  function imageTopToScreenGlUv(ix, iyTop, tr) {
    const sx = tr.offsetX + ix * tr.scaleX;
    const syTop = tr.offsetY + iyTop * tr.scaleY;
    return { x: sx, y: 1.0 - syTop };
  }

  // Silhouette-aware proximity: strongest right on & around her actual body/headphones
  function getFigureProximity(ix, iyTop) {
    if (iyTop < 0.12 || iyTop > 1.02) return 0;
    const clampedY = Math.max(0.36, Math.min(0.98, iyTop));
    const hw = womanHalfWidth(clampedY) + 0.045;
    const dx = Math.abs(ix - 0.5) / hw;
    // Also react subtly when hovering the upper aura/beam above her crown
    const yFactor = iyTop < 0.36 ? smoothstep(0.12, 0.36, iyTop) * 0.85 : 1.0;
    const prox = Math.max(0, Math.min(1, 1.2 - dx * 0.9)) * yFactor;
    return prox * prox * (3 - 2 * prox);
  }

  function resizeCanvasToDisplaySize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // WebGL Fluid + DNA Light Beam, Eye Glow, Crystal Jacket & Silhouette Aura
  // ---------------------------------------------------------------------------
  function initWebGLScene() {
    const params = {
      alpha: true,
      depth: false,
      stencil: false,
      antialias: false,
      preserveDrawingBuffer: false,
      premultipliedAlpha: false,
    };

    let gl = canvas.getContext("webgl2", params);
    const isWebGL2 = Boolean(gl);
    if (!gl) {
      gl =
        canvas.getContext("webgl", params) ||
        canvas.getContext("experimental-webgl", params);
    }
    if (!gl) return false;

    let halfFloatTexType;
    let supportLinearFiltering = true;

    if (isWebGL2) {
      const floatExt = gl.getExtension("EXT_color_buffer_float");
      if (!floatExt) return false;
      halfFloatTexType = gl.HALF_FLOAT;
      gl.getExtension("OES_texture_float_linear");
    } else {
      const halfFloat = gl.getExtension("OES_texture_half_float");
      if (!halfFloat) return false;
      halfFloatTexType = halfFloat.HALF_FLOAT_OES;
      supportLinearFiltering = Boolean(
        gl.getExtension("OES_texture_half_float_linear")
      );
    }

    gl.clearColor(0.0, 0.0, 0.0, 0.0);

    const formatRGBA = isWebGL2
      ? { internalFormat: gl.RGBA16F, format: gl.RGBA }
      : { internalFormat: gl.RGBA, format: gl.RGBA };
    const formatRG = isWebGL2
      ? { internalFormat: gl.RG16F, format: gl.RG }
      : { internalFormat: gl.RGBA, format: gl.RGBA };
    const formatR = isWebGL2
      ? { internalFormat: gl.R16F, format: gl.RED }
      : { internalFormat: gl.RGBA, format: gl.RGBA };

    function compileShader(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    }

    function createProgram(vsSource, fsSource) {
      const vs = compileShader(gl.VERTEX_SHADER, vsSource);
      const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
      if (!vs || !fs) return null;
      const program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return null;
      }
      const uniforms = {};
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(program, i);
        if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
      }
      return { program, uniforms };
    }

    const baseVertexShader = `
      precision highp float;
      attribute vec2 aPosition;
      varying vec2 vUv;
      varying vec2 vL;
      varying vec2 vR;
      varying vec2 vT;
      varying vec2 vB;
      uniform vec2 texelSize;
      void main () {
        vUv = aPosition * 0.5 + 0.5;
        vL = vUv - vec2(texelSize.x, 0.0);
        vR = vUv + vec2(texelSize.x, 0.0);
        vT = vUv + vec2(0.0, texelSize.y);
        vB = vUv - vec2(0.0, texelSize.y);
        gl_Position = vec4(aPosition, 0.0, 1.0);
      }
    `;

    const clearShaderSrc = `
      precision mediump float;
      varying highp vec2 vUv;
      uniform sampler2D uTexture;
      uniform float value;
      void main () {
        gl_FragColor = value * texture2D(uTexture, vUv);
      }
    `;

    const splatShaderSrc = `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uTarget;
      uniform float aspectRatio;
      uniform vec3 color;
      uniform vec2 point;
      uniform float radius;
      void main () {
        vec2 p = vUv - point.xy;
        p.x *= aspectRatio;
        vec3 splat = exp(-dot(p, p) / radius) * color;
        vec3 base = texture2D(uTarget, vUv).xyz;
        gl_FragColor = vec4(base + splat, 1.0);
      }
    `;

    const advectionShaderSrc = `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uVelocity;
      uniform sampler2D uSource;
      uniform vec2 texelSize;
      uniform vec2 dyeTexelSize;
      uniform float dt;
      uniform float dissipation;
      uniform float buoyancy;

      vec4 bilerp (sampler2D sam, vec2 uv, vec2 tsize) {
        vec2 st = uv / tsize - 0.5;
        vec2 iuv = floor(st);
        vec2 fuv = fract(st);
        vec4 a = texture2D(sam, (iuv + vec2(0.5, 0.5)) * tsize);
        vec4 b = texture2D(sam, (iuv + vec2(1.5, 0.5)) * tsize);
        vec4 c = texture2D(sam, (iuv + vec2(0.5, 1.5)) * tsize);
        vec4 d = texture2D(sam, (iuv + vec2(1.5, 1.5)) * tsize);
        return mix(mix(a, b, fuv.x), mix(c, d, fuv.x), fuv.y);
      }

      void main () {
        vec2 vel = ${
          supportLinearFiltering
            ? "texture2D(uVelocity, vUv).xy"
            : "bilerp(uVelocity, vUv, texelSize).xy"
        };
        vel.y += buoyancy;
        vec2 coord = vUv - dt * vel * texelSize;
        vec4 result = ${
          supportLinearFiltering
            ? "texture2D(uSource, coord)"
            : "bilerp(uSource, coord, dyeTexelSize)"
        };
        float decay = 1.0 + dissipation * dt;
        gl_FragColor = result / decay;
      }
    `;

    const divergenceShaderSrc = `
      precision mediump float;
      varying highp vec2 vUv;
      varying highp vec2 vL;
      varying highp vec2 vR;
      varying highp vec2 vT;
      varying highp vec2 vB;
      uniform sampler2D uVelocity;
      void main () {
        float L = texture2D(uVelocity, vL).x;
        float R = texture2D(uVelocity, vR).x;
        float T = texture2D(uVelocity, vT).y;
        float B = texture2D(uVelocity, vB).y;
        vec2 C = texture2D(uVelocity, vUv).xy;
        if (vL.x < 0.0) { L = -C.x; }
        if (vR.x > 1.0) { R = -C.x; }
        if (vT.y > 1.0) { T = -C.y; }
        if (vB.y < 0.0) { B = -C.y; }
        float div = 0.5 * (R - L + T - B);
        gl_FragColor = vec4(div, 0.0, 0.0, 1.0);
      }
    `;

    const curlShaderSrc = `
      precision mediump float;
      varying highp vec2 vUv;
      varying highp vec2 vL;
      varying highp vec2 vR;
      varying highp vec2 vT;
      varying highp vec2 vB;
      uniform sampler2D uVelocity;
      void main () {
        float L = texture2D(uVelocity, vL).y;
        float R = texture2D(uVelocity, vR).y;
        float T = texture2D(uVelocity, vT).x;
        float B = texture2D(uVelocity, vB).x;
        float vorticity = R - L - T + B;
        gl_FragColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
      }
    `;

    const vorticityShaderSrc = `
      precision highp float;
      varying vec2 vUv;
      varying vec2 vL;
      varying vec2 vR;
      varying vec2 vT;
      varying vec2 vB;
      uniform sampler2D uVelocity;
      uniform sampler2D uCurl;
      uniform float curl;
      uniform float dt;
      void main () {
        float L = texture2D(uCurl, vL).x;
        float R = texture2D(uCurl, vR).x;
        float T = texture2D(uCurl, vT).x;
        float B = texture2D(uCurl, vB).x;
        float C = texture2D(uCurl, vUv).x;
        vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
        force /= length(force) + 0.0001;
        force *= curl * C;
        force.y *= -1.0;
        vec2 velocity = texture2D(uVelocity, vUv).xy;
        velocity += force * dt;
        velocity = min(max(velocity, -1000.0), 1000.0);
        gl_FragColor = vec4(velocity, 0.0, 1.0);
      }
    `;

    const pressureShaderSrc = `
      precision mediump float;
      varying highp vec2 vUv;
      varying highp vec2 vL;
      varying highp vec2 vR;
      varying highp vec2 vT;
      varying highp vec2 vB;
      uniform sampler2D uPressure;
      uniform sampler2D uDivergence;
      void main () {
        float L = texture2D(uPressure, vL).x;
        float R = texture2D(uPressure, vR).x;
        float T = texture2D(uPressure, vT).x;
        float B = texture2D(uPressure, vB).x;
        float divergence = texture2D(uDivergence, vUv).x;
        float pressure = (L + R + B + T - divergence) * 0.25;
        gl_FragColor = vec4(pressure, 0.0, 0.0, 1.0);
      }
    `;

    const gradientSubtractShaderSrc = `
      precision mediump float;
      varying highp vec2 vUv;
      varying highp vec2 vL;
      varying highp vec2 vR;
      varying highp vec2 vT;
      varying highp vec2 vB;
      uniform sampler2D uPressure;
      uniform sampler2D uVelocity;
      void main () {
        float L = texture2D(uPressure, vL).x;
        float R = texture2D(uPressure, vR).x;
        float T = texture2D(uPressure, vT).x;
        float B = texture2D(uPressure, vB).x;
        vec2 velocity = texture2D(uVelocity, vUv).xy;
        velocity.xy -= vec2(R - L, T - B);
        gl_FragColor = vec4(velocity, 0.0, 1.0);
      }
    `;

    const sparkleDecls = JACKET_SPARKLES.map(
      ([x, y], i) =>
        `eff += jacketSparkle(imgUv, vec2(${x.toFixed(4)}, ${y.toFixed(
          4
        )}), ${(i * 1.37).toFixed(2)}, uMouseImg, uHoverAura);`
    ).join("\n          ");

    const displayShaderSrc = `
      precision highp float;
      varying vec2 vUv;
      varying vec2 vL;
      varying vec2 vR;
      varying vec2 vT;
      varying vec2 vB;
      uniform sampler2D uTexture;
      uniform float uTime;
      uniform float uIsMobile;
      uniform float uHoverAura;
      uniform vec2 uImgOffsetTop;
      uniform vec2 uImgScale;
      uniform vec2 uMouseImg;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p * 2.05;
          a *= 0.5;
        }
        return v;
      }

      // Prismatic spectrum inspired by cosmic marbled rainbow aura
      vec3 spectrum(float t) {
        vec3 a = vec3(0.54, 0.52, 0.58);
        vec3 b = vec3(0.46, 0.48, 0.42);
        vec3 c = vec3(1.0, 1.0, 1.0);
        vec3 d = vec3(0.00, 0.30, 0.64);
        return a + b * cos(6.28318 * (c * t + d));
      }

      // Exact silhouette half-width around x = 0.50 in bg.jpg
      float womanHalfWidth(float y) {
        float headToHands = 0.054 + smoothstep(0.35, 0.65, y) * 0.068;
        float shoulders = smoothstep(0.74, 0.95, y) * 0.095;
        return headToHands + shoulders;
      }

      float starFlare(vec2 p, float size, float rays) {
        float d = length(p);
        float core = exp(-d / (size * 0.2));
        float h = exp(-abs(p.y) / (size * 0.055)) * exp(-abs(p.x) / size);
        float v = exp(-abs(p.x) / (size * 0.055)) * exp(-abs(p.y) / size);
        vec2 rot = vec2(p.x - p.y, p.x + p.y) * 0.7071;
        float d1 = exp(-abs(rot.y) / (size * 0.045)) * exp(-abs(rot.x) / (size * 0.58));
        float d2 = exp(-abs(rot.x) / (size * 0.045)) * exp(-abs(rot.y) / (size * 0.58));
        return core * 0.85 + (h + v) * rays + (d1 + d2) * (rays * 0.35);
      }

      vec3 jacketSparkle(vec2 imgUv, vec2 pos, float seed, vec2 mouseImg, float hoverAura) {
        vec2 d = (imgUv - pos) * vec2(1.7778, 1.0);
        float dist2 = dot(d, d);
        if (dist2 > 0.0045) return vec3(0.0);

        float twinkle = 0.5 + 0.5 * sin(uTime * (2.0 + fract(seed) * 2.1) + seed * 4.3);
        twinkle = pow(twinkle, 1.9);

        float sweep = 0.5 + 0.5 * sin(imgUv.x * 10.0 - imgUv.y * 6.0 - uTime * 1.45);
        sweep = pow(sweep, 3.0);

        float md = length((pos - mouseImg) * vec2(1.7778, 1.0));
        float mouseBoost = exp(-md * 7.0) * (0.45 + 0.95 * hoverAura);

        float flare = starFlare(d, 0.019 + 0.011 * twinkle + 0.006 * sweep, 0.72);
        vec3 col = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.94, 0.80), fract(seed * 0.61));
        return col * flare * (0.34 + 0.68 * twinkle + 0.42 * sweep + mouseBoost);
      }

      void main () {
        vec2 screenTop = vec2(vUv.x, 1.0 - vUv.y);
        vec2 imgUv = (screenTop - uImgOffsetTop) / uImgScale;

        // 1. Subtle outer cursor fluid marbled into fine prismatic ribbons
        vec3 rawFluid = texture2D(uTexture, vUv).rgb;
        float fluidDens = max(rawFluid.r, max(rawFluid.g, rawFluid.b));
        vec3 cL = texture2D(uTexture, vL).rgb;
        vec3 cR = texture2D(uTexture, vR).rgb;
        vec3 cT = texture2D(uTexture, vT).rgb;
        vec3 cB = texture2D(uTexture, vB).rgb;
        float grad = length(cR - cL) + length(cT - cB);

        // Domain-warped cosmic marble swirl inside the fluid trails (slow & silky)
        vec2 swirlUv = imgUv * vec2(4.2, 3.4) + vec2(0.0, uTime * 0.045);
        float w1 = fbm(swirlUv);
        float w2 = fbm(swirlUv + vec2(w1 * 1.4, -uTime * 0.035));
        vec3 marbledCol = spectrum(w2 * 1.2 + uTime * 0.02 + fluidDens * 0.4);

        // Keep outer trails very soft & wispy; slightly richer near the woman
        float fluidGain = mix(0.55, 0.95, uHoverAura);
        vec3 fluid = mix(rawFluid, marbledCol * fluidDens, 0.5) * fluidGain;
        fluid += spectrum(w2 * 1.6 + 0.25) * min(grad * 0.18, 0.11);

        // 2. Subtle, slow-drifting silhouette rainbow aura when cursor approaches the woman
        vec3 aura = vec3(0.0);
        if (uHoverAura > 0.01 && imgUv.x > 0.08 && imgUv.x < 0.92 && imgUv.y > 0.0 && imgUv.y < 1.02) {
          float clampedY = clamp(imgUv.y, 0.35, 0.98);
          float hw = womanHalfWidth(clampedY);
          float distFromCenter = abs(imgUv.x - 0.50);
          float rimDist = distFromCenter - hw;

          // Gentle, slow cosmic drift (no fast flame flicker)
          float riseSpeed = uTime * 0.045;
          vec2 nebP = vec2((imgUv.x - 0.50) * 3.8, imgUv.y * 2.9 + riseSpeed);
          float q1 = fbm(nebP);
          float q2 = fbm(nebP + vec2(q1 * 1.5, -q1 * 1.1 + uTime * 0.03));

          // A) Soft rainbow halo hugging her silhouette
          float bodyRange = smoothstep(0.28, 0.40, imgUv.y);
          float rimBand = exp(-pow((rimDist - 0.018 * (q2 - 0.4)) / 0.068, 2.0));
          float innerGlow = exp(-max(0.0, -rimDist) / 0.045) * 0.38;
          float rimShape = (rimBand + innerGlow) * bodyRange;

          // B) Soft overhead cosmic veil rising slowly above her headphones
          vec2 crownDelta = (imgUv - vec2(0.50, 0.29)) * vec2(1.45, 1.0);
          float crownPlume = exp(-dot(crownDelta, crownDelta) / 0.075) *
                             smoothstep(0.46, 0.14, imgUv.y + (q1 - 0.5) * 0.10);

          // Gentle spotlight near the cursor
          float cursorFocus = exp(-length((imgUv - uMouseImg) * vec2(1.6, 1.0)) * 2.8);
          float localBoost = 0.55 + 0.55 * cursorFocus;

          float bandCoord = rimDist * 4.5 + q2 * 1.4 + imgUv.y * 0.35 - uTime * 0.025;
          vec3 auraSpec = spectrum(bandCoord);
          float ribbonDetail = 0.65 + 0.35 * sin(q2 * 6.5 + rimDist * 9.0);

          float auraMask = clamp(rimShape * ribbonDetail + crownPlume * (0.35 + 0.65 * q2), 0.0, 1.0);
          aura = auraSpec * auraMask * localBoost * uHoverAura * 0.44;

          // Slow, delicate stardust motes inside the aura
          vec2 starCell = floor(imgUv * vec2(190.0, 108.0));
          float starRnd = hash21(starCell);
          float starTwinkle = pow(0.5 + 0.5 * sin(uTime * 1.2 + starRnd * 50.0), 5.0);
          float stardust = step(0.972, starRnd) * starTwinkle * clamp(auraMask * 1.3 + fluidDens * 1.8, 0.0, 1.0);
          aura += vec3(0.95, 0.97, 1.0) * stardust * uHoverAura * 0.55;
        }

        vec3 combinedRainbow = fluid + aura;

        // Shield her face center so her eyes, nose & lips remain crystal-clear
        vec2 faceDelta = (imgUv - vec2(0.498, 0.515)) / vec2(0.074, 0.118);
        float faceMask = smoothstep(0.38, 1.35, dot(faceDelta, faceDelta));
        combinedRainbow *= mix(0.14, 1.0, faceMask);

        // Keep left-side hero typography crisp on desktop
        float textMask = mix(
          max(smoothstep(0.18, 0.37, vUv.x), smoothstep(0.56, 0.72, vUv.y)),
          1.0,
          uIsMobile
        );
        combinedRainbow *= mix(0.24, 1.0, clamp(textMask, 0.0, 1.0));
        combinedRainbow = 1.0 - exp(-combinedRainbow * 1.25);

        // 3. Living ambient & hover-boosted figure effects (DNA beam, eyes, crystal jacket)
        vec3 eff = vec3(0.0);

        // A) Slow-flowing 3D DNA double-helix inside the overhead golden beam
        if (imgUv.y >= 0.0 && imgUv.y <= 0.38 && abs(imgUv.x - 0.499) < 0.09) {
          float beamCenter = 0.499;
          float dx = (imgUv.x - beamCenter) / 0.031;
          float beamCol = exp(-dx * dx * 1.35);
          float vFade = smoothstep(0.372, 0.315, imgUv.y) * smoothstep(-0.02, 0.06, imgUv.y);

          float phase = imgUv.y * 30.0 + uTime * 0.78;
          float amp = 0.0155 * mix(0.65, 1.05, smoothstep(0.04, 0.32, imgUv.y));
          float hxA = beamCenter + sin(phase) * amp;
          float hxB = beamCenter + sin(phase + 3.14159265) * amp;

          float depthA = 0.62 + 0.38 * cos(phase);
          float depthB = 0.62 + 0.38 * cos(phase + 3.14159265);

          float strandA = exp(-pow((imgUv.x - hxA) / 0.0028, 2.0)) * depthA;
          float strandB = exp(-pow((imgUv.x - hxB) / 0.0028, 2.0)) * depthB;

          float xMin = min(hxA, hxB);
          float xMax = max(hxA, hxB);
          float between = smoothstep(xMin - 0.002, xMin + 0.003, imgUv.x) *
                          (1.0 - smoothstep(xMax - 0.003, xMax + 0.002, imgUv.x));
          float rungWave = pow(max(0.0, cos(phase * 2.0)), 6.0);
          float rungs = between * rungWave * 0.42;

          float flowMist = 0.5 + 0.5 * sin(imgUv.y * 42.0 + uTime * 1.1 + sin(imgUv.x * 80.0));
          float helixStrength = 0.55 + 0.35 * uHoverAura;

          eff += vec3(1.0, 0.90, 0.66) * (strandA + strandB) * vFade * helixStrength;
          eff += vec3(1.0, 0.84, 0.54) * rungs * vFade * (0.45 + 0.3 * uHoverAura);
          eff += vec3(1.0, 0.88, 0.64) * beamCol * vFade * flowMist * (0.16 + 0.18 * uHoverAura);

          vec2 starP = (imgUv - vec2(0.501, 0.0694)) * vec2(1.7778, 1.0);
          float starPulse = 0.7 + 0.3 * sin(uTime * 1.65);
          eff += vec3(1.0, 0.95, 0.80) * starFlare(starP, 0.052, 0.8) * (0.30 + 0.24 * starPulse + 0.24 * uHoverAura);

          vec2 crownP = (imgUv - vec2(0.499, 0.3628)) * vec2(1.7778, 1.0);
          eff += vec3(1.0, 0.90, 0.68) * exp(-dot(crownP, crownP) / 0.0006) * (0.24 + 0.18 * starPulse + 0.22 * uHoverAura);
        }

        // B) Breathing red-amber eye glow
        if (abs(imgUv.y - 0.493) < 0.05 && abs(imgUv.x - 0.498) < 0.08) {
          float eyePulse = 0.5 + 0.5 * sin(uTime * 1.85);
          float eyeStrength = 0.26 + 0.22 * eyePulse + 0.28 * uHoverAura;
          vec2 eL = (imgUv - vec2(0.4626, 0.4937)) * vec2(1.7778, 1.0);
          vec2 eR = (imgUv - vec2(0.5341, 0.4927)) * vec2(1.7778, 1.0);
          float gL = exp(-dot(eL, eL) / 0.00018);
          float gR = exp(-dot(eR, eR) / 0.00018);
          eff += vec3(1.0, 0.32, 0.12) * (gL + gR) * eyeStrength;
        }

        // C) Extra-shiny crystal jacket glow, sweeping sheen & sequin sparkles
        if (imgUv.y > 0.75 && imgUv.y < 0.99 && imgUv.x > 0.26 && imgUv.x < 0.74) {
          float shoulderTop = 0.78 + abs(imgUv.x - 0.5) * 0.12;
          float inY = smoothstep(shoulderTop - 0.03, shoulderTop + 0.04, imgUv.y);
          float inLeft = smoothstep(0.26, 0.31, imgUv.x) * (1.0 - smoothstep(0.445, 0.478, imgUv.x));
          float inRight = smoothstep(0.525, 0.558, imgUv.x) * (1.0 - smoothstep(0.69, 0.74, imgUv.x));
          float jacketMask = inY * max(inLeft, inRight);

          float sheenBand = pow(0.5 + 0.5 * sin(imgUv.x * 11.0 - imgUv.y * 8.0 - uTime * 1.35), 4.0);
          float mdJacket = length((imgUv - uMouseImg) * vec2(1.7778, 1.0));
          float cursorGlow = exp(-mdJacket * 5.2) * (0.28 + 0.55 * uHoverAura);

          vec2 cell = floor(imgUv * vec2(260.0, 146.0));
          float rnd = hash21(cell);
          float microGlint = step(0.955, rnd) * pow(0.5 + 0.5 * sin(uTime * 3.8 + rnd * 62.8), 4.0);

          eff += vec3(0.84, 0.90, 1.0) * jacketMask * (sheenBand * 0.16 + cursorGlow * 0.24 + microGlint * 0.42);
          ${sparkleDecls}
        }

        vec3 outColor = clamp(combinedRainbow + eff, 0.0, 1.0);
        gl_FragColor = vec4(outColor, 1.0);
      }
    `;

    const programs = {
      clear: createProgram(baseVertexShader, clearShaderSrc),
      splat: createProgram(baseVertexShader, splatShaderSrc),
      advection: createProgram(baseVertexShader, advectionShaderSrc),
      divergence: createProgram(baseVertexShader, divergenceShaderSrc),
      curl: createProgram(baseVertexShader, curlShaderSrc),
      vorticity: createProgram(baseVertexShader, vorticityShaderSrc),
      pressure: createProgram(baseVertexShader, pressureShaderSrc),
      gradientSubtract: createProgram(baseVertexShader, gradientSubtractShaderSrc),
      display: createProgram(baseVertexShader, displayShaderSrc),
    };

    if (Object.values(programs).some((p) => !p)) return false;

    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]),
      gl.STATIC_DRAW
    );
    const ebo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint16Array([0, 1, 2, 0, 2, 3]),
      gl.STATIC_DRAW
    );

    function blit(target) {
      if (target == null) {
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      } else {
        gl.viewport(0, 0, target.width, target.height);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      }
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    }

    function createFBO(w, h, internalFormat, format, type, param) {
      gl.activeTexture(gl.TEXTURE0);
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, param);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, param);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        internalFormat,
        w,
        h,
        0,
        format,
        type,
        null
      );

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        texture,
        0
      );
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        return null;
      }

      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT);

      return {
        texture,
        fbo,
        width: w,
        height: h,
        texelSizeX: 1.0 / w,
        texelSizeY: 1.0 / h,
        attach(id) {
          gl.activeTexture(gl.TEXTURE0 + id);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          return id;
        },
      };
    }

    function createDoubleFBO(w, h, internalFormat, format, type, param) {
      let fbo1 = createFBO(w, h, internalFormat, format, type, param);
      let fbo2 = createFBO(w, h, internalFormat, format, type, param);
      if (!fbo1 || !fbo2) return null;
      return {
        width: w,
        height: h,
        texelSizeX: fbo1.texelSizeX,
        texelSizeY: fbo1.texelSizeY,
        get read() {
          return fbo1;
        },
        set read(value) {
          fbo1 = value;
        },
        get write() {
          return fbo2;
        },
        set write(value) {
          fbo2 = value;
        },
        swap() {
          const temp = fbo1;
          fbo1 = fbo2;
          fbo2 = temp;
        },
      };
    }

    function getResolution(base) {
      let aspect = gl.drawingBufferWidth / Math.max(1, gl.drawingBufferHeight);
      if (aspect < 1) aspect = 1.0 / aspect;
      const min = Math.round(base);
      const max = Math.round(base * aspect);
      return gl.drawingBufferWidth > gl.drawingBufferHeight
        ? { width: max, height: min }
        : { width: min, height: max };
    }

    resizeCanvasToDisplaySize();
    const simRes = getResolution(CONFIG.SIM_RESOLUTION);
    const dyeRes = getResolution(CONFIG.DYE_RESOLUTION);
    const filter = supportLinearFiltering ? gl.LINEAR : gl.NEAREST;

    const dye = createDoubleFBO(
      dyeRes.width,
      dyeRes.height,
      formatRGBA.internalFormat,
      formatRGBA.format,
      halfFloatTexType,
      filter
    );
    const velocity = createDoubleFBO(
      simRes.width,
      simRes.height,
      formatRG.internalFormat,
      formatRG.format,
      halfFloatTexType,
      filter
    );
    const divergence = createFBO(
      simRes.width,
      simRes.height,
      formatR.internalFormat,
      formatR.format,
      halfFloatTexType,
      gl.NEAREST
    );
    const curl = createFBO(
      simRes.width,
      simRes.height,
      formatR.internalFormat,
      formatR.format,
      halfFloatTexType,
      gl.NEAREST
    );
    const pressure = createDoubleFBO(
      simRes.width,
      simRes.height,
      formatR.internalFormat,
      formatR.format,
      halfFloatTexType,
      gl.NEAREST
    );

    if (!dye || !velocity || !divergence || !curl || !pressure) {
      return false;
    }

    function useProg(progObj) {
      gl.useProgram(progObj.program);
      const loc = gl.getAttribLocation(progObj.program, "aPosition");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      return progObj.uniforms;
    }

    function splat(x, y, dx, dy, color, radiusScale = 1.0) {
      const aspect = canvas.width / Math.max(1, canvas.height);
      const radius =
        (aspect > 1 ? CONFIG.SPLAT_RADIUS / aspect : CONFIG.SPLAT_RADIUS) *
        0.014 *
        radiusScale;

      let u = useProg(programs.splat);
      gl.uniform1i(u.uTarget, velocity.read.attach(0));
      gl.uniform1f(u.aspectRatio, aspect);
      gl.uniform2f(u.point, x, y);
      gl.uniform3f(u.color, dx, dy, 0.0);
      gl.uniform1f(u.radius, radius);
      blit(velocity.write);
      velocity.swap();

      gl.uniform1i(u.uTarget, dye.read.attach(0));
      gl.uniform3f(u.color, color.r, color.g, color.b);
      blit(dye.write);
      dye.swap();
    }

    const pointer = {
      x: 0.5,
      y: 0.5,
      imgX: 0.5,
      imgYTop: 0.5,
      prevX: 0.5,
      prevY: 0.5,
      dx: 0,
      dy: 0,
      moved: false,
      active: false,
      hoverAura: 0,
      colorPhase: 0,
    };

    function updatePointer(clientX, clientY, isMove) {
      const rect = hero.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const sx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const syTop = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      const ny = 1.0 - syTop;

      if (!pointer.active) {
        pointer.prevX = sx;
        pointer.prevY = ny;
      } else {
        pointer.prevX = pointer.x;
        pointer.prevY = pointer.y;
      }

      pointer.x = sx;
      pointer.y = ny;
      const imgPt = screenToImageTopUv(sx, syTop, getCoverTransform());
      pointer.imgX = imgPt.x;
      pointer.imgYTop = imgPt.y;
      pointer.active = true;

      if (isMove) {
        const aspect = rect.width / rect.height;
        pointer.dx = (pointer.x - pointer.prevX) * (aspect > 1 ? aspect : 1);
        pointer.dy = (pointer.y - pointer.prevY) * (aspect < 1 ? 1 / aspect : 1);
        if (Math.hypot(pointer.dx, pointer.dy) > 0.0005) {
          pointer.moved = true;
        }
      }
    }

    hero.addEventListener(
      "pointermove",
      (e) => updatePointer(e.clientX, e.clientY, true),
      { passive: true }
    );
    hero.addEventListener(
      "pointerdown",
      (e) => {
        updatePointer(e.clientX, e.clientY, false);
        const proximity = getFigureProximity(pointer.imgX, pointer.imgYTop);
        const col = getPaletteColor(pointer.colorPhase, 0.25 + proximity * 0.55);
        splat(
          pointer.x,
          pointer.y,
          (Math.random() - 0.5) * 380,
          240 + Math.random() * 220,
          col,
          0.7 + proximity * 0.75
        );
      },
      { passive: true }
    );
    hero.addEventListener(
      "pointerleave",
      () => {
        pointer.active = false;
      },
      { passive: true }
    );

    let lastTime = performance.now();
    let elapsed = 0;

    function step(dt) {
      gl.disable(gl.BLEND);

      let u = useProg(programs.curl);
      gl.uniform2f(u.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(u.uVelocity, velocity.read.attach(0));
      blit(curl);

      u = useProg(programs.vorticity);
      gl.uniform2f(u.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(u.uVelocity, velocity.read.attach(0));
      gl.uniform1i(u.uCurl, curl.attach(1));
      gl.uniform1f(u.curl, CONFIG.CURL);
      gl.uniform1f(u.dt, dt);
      blit(velocity.write);
      velocity.swap();

      u = useProg(programs.divergence);
      gl.uniform2f(u.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(u.uVelocity, velocity.read.attach(0));
      blit(divergence);

      u = useProg(programs.clear);
      gl.uniform1i(u.uTexture, pressure.read.attach(0));
      gl.uniform1f(u.value, 0.8);
      blit(pressure.write);
      pressure.swap();

      u = useProg(programs.pressure);
      gl.uniform2f(u.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(u.uDivergence, divergence.attach(0));
      for (let i = 0; i < CONFIG.PRESSURE_ITERATIONS; i++) {
        gl.uniform1i(u.uPressure, pressure.read.attach(1));
        blit(pressure.write);
        pressure.swap();
      }

      u = useProg(programs.gradientSubtract);
      gl.uniform2f(u.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(u.uPressure, pressure.read.attach(0));
      gl.uniform1i(u.uVelocity, velocity.read.attach(1));
      blit(velocity.write);
      velocity.swap();

      u = useProg(programs.advection);
      gl.uniform2f(u.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform2f(u.dyeTexelSize, velocity.texelSizeX, velocity.texelSizeY);
      const velId = velocity.read.attach(0);
      gl.uniform1i(u.uVelocity, velId);
      gl.uniform1i(u.uSource, velId);
      gl.uniform1f(u.dt, dt);
      gl.uniform1f(u.dissipation, CONFIG.VELOCITY_DISSIPATION);
      gl.uniform1f(u.buoyancy, 0.10);
      blit(velocity.write);
      velocity.swap();

      gl.uniform2f(u.dyeTexelSize, dye.texelSizeX, dye.texelSizeY);
      gl.uniform1i(u.uVelocity, velocity.read.attach(0));
      gl.uniform1i(u.uSource, dye.read.attach(1));
      gl.uniform1f(u.dissipation, CONFIG.DENSITY_DISSIPATION);
      gl.uniform1f(u.buoyancy, 0.0);
      blit(dye.write);
      dye.swap();
    }

    function render(tr) {
      const u = useProg(programs.display);
      gl.uniform2f(u.texelSize, dye.texelSizeX, dye.texelSizeY);
      gl.uniform1i(u.uTexture, dye.read.attach(0));
      gl.uniform1f(u.uTime, elapsed);
      gl.uniform1f(u.uIsMobile, tr.isMobile);
      gl.uniform1f(u.uHoverAura, pointer.hoverAura);
      gl.uniform2f(u.uImgOffsetTop, tr.offsetX, tr.offsetY);
      gl.uniform2f(u.uImgScale, tr.scaleX, tr.scaleY);
      gl.uniform2f(u.uMouseImg, pointer.imgX, pointer.imgYTop);
      blit(null);
    }

    function frame(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.033);
      lastTime = now;

      if (window.__LEO_HERO_ACTIVE === false) {
        requestAnimationFrame(frame);
        return;
      }

      elapsed += dt;

      resizeCanvasToDisplaySize();
      const tr = getCoverTransform();

      const proximity = pointer.active
        ? getFigureProximity(pointer.imgX, pointer.imgYTop)
        : 0;
      pointer.hoverAura += (proximity - pointer.hoverAura) * Math.min(1, dt * 1.6);

      // Subtle wisp anywhere on screen -> smooth, slow-curling magical glow near the woman
      if (pointer.moved) {
        pointer.moved = false;
        const speed = Math.hypot(pointer.dx, pointer.dy);
        pointer.colorPhase += 0.14 + speed * 3.6;

        const intensity = 0.055 + pointer.hoverAura * 0.24;
        const radiusScale = 0.55 + pointer.hoverAura * 0.75;
        const col = getPaletteColor(pointer.colorPhase, intensity);

        splat(
          pointer.x,
          pointer.y,
          pointer.dx * CONFIG.SPLAT_FORCE,
          pointer.dy * CONFIG.SPLAT_FORCE + 24 * pointer.hoverAura,
          col,
          radiusScale
        );
      }

      // Ultra-gentle, slow-drifting breath along her silhouette when hovered (no rapid jet flames)
      if (pointer.hoverAura > 0.12) {
        const s = pointer.hoverAura;
        const ySample = 0.50 + (Math.sin(elapsed * 0.35) * 0.5 + 0.5) * 0.34;
        const hw = womanHalfWidth(ySample) + 0.018;

        const ptL = imageTopToScreenGlUv(0.5 - hw, ySample, tr);
        const ptR = imageTopToScreenGlUv(0.5 + hw, ySample, tr);

        const cL = getPaletteColor(elapsed * 0.28, 0.028 * s);
        const cR = getPaletteColor(elapsed * 0.28 + 2.4, 0.028 * s);

        splat(ptL.x, ptL.y, -10 * Math.cos(elapsed * 0.6), 24 * s, cL, 1.15);
        splat(ptR.x, ptR.y, 10 * Math.cos(elapsed * 0.6), 24 * s, cR, 1.15);
      }

      step(dt);
      render(tr);
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
    return true;
  }

  // ---------------------------------------------------------------------------
  // 2D Canvas Curl-Ribbon Fallback (only if WebGL float buffers unavailable)
  // ---------------------------------------------------------------------------
  function initCanvasFallback() {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const particles = [];
    const pointer = { x: 0, y: 0, phase: 0 };

    hero.addEventListener(
      "pointermove",
      (e) => {
        const rect = hero.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const x = (e.clientX - rect.left) * dpr;
        const y = (e.clientY - rect.top) * dpr;
        const sx = (e.clientX - rect.left) / rect.width;
        const syTop = (e.clientY - rect.top) / rect.height;
        const imgPt = screenToImageTopUv(sx, syTop, getCoverTransform());
        const prox = getFigureProximity(imgPt.x, imgPt.y);
        const count = prox > 0.25 ? 4 : 1;
        for (let i = 0; i < count; i++) {
          pointer.phase += 0.2;
          const c = getPaletteColor(pointer.phase, 1);
          particles.push({
            x: x + (Math.random() - 0.5) * 10,
            y: y + (Math.random() - 0.5) * 10,
            vx: (x - pointer.x) * 0.22 + (Math.random() - 0.5) * 1.2,
            vy: (y - pointer.y) * 0.22 - 1.2 - Math.random() * 1.2,
            r: (9 + prox * 28) * dpr,
            life: 1,
            alpha: 0.18 + prox * 0.42,
            color: `rgb(${Math.round(c.r * 255)}, ${Math.round(
              c.g * 255
            )}, ${Math.round(c.b * 255)})`,
          });
        }
        pointer.x = x;
        pointer.y = y;
      },
      { passive: true }
    );

    function tick() {
      resizeCanvasToDisplaySize();
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0, 0, 0, 0.09)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.globalCompositeOperation = "lighter";
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx + Math.sin(p.y * 0.015) * 0.8;
        p.y += p.vy;
        p.life -= 0.02;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        grad.addColorStop(0, p.color);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = p.life * p.alpha;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  if (!initWebGLScene()) {
    initCanvasFallback();
  }
})();
