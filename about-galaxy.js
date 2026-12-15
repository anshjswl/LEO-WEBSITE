(() => {
  "use strict";

  const experience = document.querySelector(".experience");
  const heroEl = document.querySelector(".hero");
  const heroCamera = document.querySelector(".hero__camera");
  const heroBrand = document.querySelector(".hero__brand");
  const heroContent = document.querySelector(".hero__content");
  const flashEl = document.querySelector(".beam-flash");
  const aboutEl = document.querySelector(".about");
  const aboutCamera = document.querySelector(".about__camera");
  const aboutCore = document.querySelector(".about__bg--core");
  const aboutLeft = document.querySelector(".about__bg--left");
  const aboutRight = document.querySelector(".about__bg--right");
  const aboutCanvas = document.querySelector(".about__fx");
  const aboutContent = document.querySelector(".about__content");
  const words = Array.from(document.querySelectorAll(".about .word"));
  const abyssEl = document.querySelector(".scene--abyss");
  const abyssCanvas = abyssEl ? abyssEl.querySelector(".scene__fx") : null;
  const resonanceEl = document.querySelector(".scene--resonance");
  const spatialEl = document.querySelector(".scene--spatial");
  const dustCanvas = document.querySelector(".snap-dust");
  const finaleEl = document.querySelector(".finale");
  const finaleIntro = document.querySelector(".finale__intro");
  const finaleFilm = document.querySelector(".finale__film");
  const finaleVideo = document.querySelector(".finale__video");
  const finaleTitle = document.querySelector(".finale__title");
  const finaleText = document.querySelector(".finale__text");
  const finaleBlack = document.querySelector(".finale__black");
  const finaleCards = document.querySelector(".finale__cards");
  const footerEl = document.querySelector(".footer");

  if (!experience || !heroEl || !aboutEl || !aboutCanvas) return;

  const IMG_ASPECT = 16 / 9;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };

  // Expose pause flags so only the visible WebGL canvas renders each frame
  window.__LEO_HERO_ACTIVE = true;
  let aboutActive = false;
  let aboutHoverBoost = 0;
  let aboutSpeed = 1.0;
  let camParallaxX = 0;
  let camParallaxY = 0;
  let targetCamParallaxX = 0;
  let targetCamParallaxY = 0;

  // ---------------------------------------------------------------------------
  // 1. Scroll Choreography Controller (Zoom into beam -> Yellowish flash -> Zoom out to Galaxy)
  // ---------------------------------------------------------------------------
  let targetProgress = 0;
  let currentProgress = 0;

  function computeScrollProgress() {
    const rect = experience.getBoundingClientRect();
    // The footer overlaps the last viewport of .experience, so the story
    // finishes (p = 1, poster cards in place) before that overlapped part.
    const overlay = footerEl ? footerEl.offsetHeight : 0;
    const scrollable = Math.max(
      1,
      experience.offsetHeight - window.innerHeight - overlay
    );
    return clamp01(-rect.top / scrollable);
  }

  function applyScrollChoreography(p) {
    // Phase 1 (0.00 -> 0.46): Exponential camera zoom deep into the 6%-wide beam until it fills 100% of screen
    const zoomInT = smoothstep(0.0, 0.46, p);
    const heroScale = Math.pow(24, zoomInT);
    const heroOpacity = 1 - smoothstep(0.40, 0.50, p);
    const uiFade = 1 - smoothstep(0.0, 0.16, p);

    if (heroCamera) {
      heroCamera.style.transform = `scale3d(${heroScale.toFixed(
        4
      )}, ${heroScale.toFixed(4)}, 1)`;
    }
    if (heroBrand) {
      heroBrand.style.opacity = uiFade.toFixed(4);
      heroBrand.style.transform = `translate3d(0, ${(-zoomInT * 32).toFixed(
        2
      )}px, 0)`;
    }
    if (heroContent) {
      heroContent.style.opacity = uiFade.toFixed(4);
      heroContent.style.transform = `translate3d(${(-zoomInT * 40).toFixed(
        2
      )}px, ${(zoomInT * 24).toFixed(2)}px, 0)`;
    }
    heroEl.style.opacity = heroOpacity.toFixed(4);
    heroEl.style.pointerEvents = p < 0.30 ? "auto" : "none";
    window.__LEO_HERO_ACTIVE = heroOpacity > 0.01;

    // Phase 2 (0.32 -> 0.46 -> 0.72): Full-bleed yellowish-gold bloom ONLY once beam fills screen
    if (flashEl) {
      const flashIn = smoothstep(0.32, 0.46, p);
      const flashOut = 1 - smoothstep(0.47, 0.71, p);
      const flashOpacity = flashIn * flashOut;
      flashEl.style.opacity = flashOpacity.toFixed(4);
    }

    // Phase 3 (0.42 -> 0.84 -> 1.00): Multi-layer organic cosmic unfolding into img1
    const aboutOpacity = smoothstep(0.41, 0.54, p);
    // The last of the dust fades out, so the video ends up fully revealed
    aboutEl.style.opacity = (
      aboutOpacity * (1 - smoothstep(0.7, 0.95, abyssQ))
    ).toFixed(4);
    aboutEl.style.pointerEvents = p > 0.62 && abyssQ < 0.04 ? "auto" : "none";
    aboutActive = aboutOpacity > 0.01 && abyssQ < 0.45;

    // 3A) Center galaxy + horizon aperture expands from singularity while gently untwisting
    const coreT = smoothstep(0.44, 0.81, p);
    const coreEase = 1 - Math.pow(1 - coreT, 2.4);
    if (aboutCore) {
      const coreScale = lerp(1.36, 1.0, coreEase);
      const coreRot = lerp(3.6, 0.0, coreEase);
      const coreSpread = lerp(10, 155, coreEase);
      aboutCore.style.opacity = smoothstep(0.43, 0.64, p).toFixed(4);
      aboutCore.style.transform = `scale3d(${coreScale.toFixed(
        4
      )}, ${coreScale.toFixed(4)}, 1) rotate(${coreRot.toFixed(3)}deg)`;
      aboutCore.style.setProperty("--core-spread", `${coreSpread.toFixed(1)}%`);
    }

    // 3B) Left planet & moon drift smoothly into frame from deep left space
    const leftT = smoothstep(0.48, 0.83, p);
    const leftEase = 1 - Math.pow(1 - leftT, 2.6);
    if (aboutLeft) {
      const lx = lerp(-8.5, 0, leftEase);
      const ly = lerp(2.5, 0, leftEase);
      const ls = lerp(1.16, 1.0, leftEase);
      aboutLeft.style.opacity = smoothstep(0.48, 0.69, p).toFixed(4);
      aboutLeft.style.transform = `translate3d(${lx.toFixed(
        3
      )}vw, ${ly.toFixed(3)}vh, 0) scale3d(${ls.toFixed(4)}, ${ls.toFixed(
        4
      )}, 1)`;
    }

    // 3C) Right planet limb & cosmic horizon drift smoothly in from the right
    const rightT = smoothstep(0.51, 0.85, p);
    const rightEase = 1 - Math.pow(1 - rightT, 2.6);
    if (aboutRight) {
      const rx = lerp(8.5, 0, rightEase);
      const ry = lerp(3.5, 0, rightEase);
      const rs = lerp(1.16, 1.0, rightEase);
      aboutRight.style.opacity = smoothstep(0.51, 0.72, p).toFixed(4);
      aboutRight.style.transform = `translate3d(${rx.toFixed(
        3
      )}vw, ${ry.toFixed(3)}vh, 0) scale3d(${rs.toFixed(4)}, ${rs.toFixed(
        4
      )}, 1)`;
    }

    // 3D) Live WebGL galaxy + jet + starfield emerges early so space is already moving
    if (aboutCanvas) {
      aboutCanvas.style.opacity = smoothstep(0.42, 0.60, p).toFixed(4);
    }

    // Phase 4 (0.76 -> 0.97): Smooth, slow word-by-word reveal once settled on img1
    const totalWords = Math.max(1, words.length);
    for (let i = 0; i < totalWords; i++) {
      const start = 0.76 + (i / totalWords) * 0.14;
      const end = Math.min(0.985, start + 0.075);
      const wProg = smoothstep(start, end, p);
      const wEl = words[i];
      const yShift = (1 - wProg) * 14;
      const blur = (1 - wProg) * 5;
      wEl.style.opacity = wProg.toFixed(4);
      wEl.style.transform = `translate3d(0, ${yShift.toFixed(2)}px, 0)`;
      wEl.style.filter = blur > 0.08 ? `blur(${blur.toFixed(2)}px)` : "none";
      wEl.classList.toggle("is-revealed", wProg > 0.96);
    }

    aboutEl.classList.toggle("is-interactive", p > 0.80);
  }

  // ---------------------------------------------------------------------------
  // 2. WebGL Interactive Galaxy Animation Shader (locked onto about-bg.jpg)
  // ---------------------------------------------------------------------------
  function getCoverTransform() {
    const w = Math.max(1, aboutEl.clientWidth);
    const h = Math.max(1, aboutEl.clientHeight);
    const containerAspect = w / h;
    const isMobile = window.innerWidth <= 767;
    const posX = isMobile ? 0.62 : 0.5;
    const posY = 0.5;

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
    };
  }

  function resizeAboutCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(aboutCanvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(aboutCanvas.clientHeight * dpr));
    if (aboutCanvas.width !== w || aboutCanvas.height !== h) {
      aboutCanvas.width = w;
      aboutCanvas.height = h;
    }
  }

  function initAboutGalaxyWebGL() {
    const gl =
      aboutCanvas.getContext("webgl", { alpha: true, antialias: false }) ||
      aboutCanvas.getContext("experimental-webgl", { alpha: true });
    if (!gl) return null;

    const vsSrc = `
      precision highp float;
      attribute vec2 aPosition;
      varying vec2 vUv;
      void main() {
        vUv = aPosition * 0.5 + 0.5;
        gl_Position = vec4(aPosition, 0.0, 1.0);
      }
    `;

    const fsSrc = `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uSpeedBoost;
      uniform vec2 uImgOffsetTop;
      uniform vec2 uImgScale;
      uniform vec2 uMouseImg;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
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
        mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = m * p * 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 screenTop = vec2(vUv.x, 1.0 - vUv.y);
        vec2 imgUv = (screenTop - uImgOffsetTop) / uImgScale;
        vec3 col = vec3(0.0);

        // 1. Swirling Accretion Galaxy centered at (0.6572, 0.7500)
        vec2 gDelta = imgUv - vec2(0.6572, 0.7500);
        // Elliptical perspective matching the tilted disk in img1
        vec2 gDisk = vec2(gDelta.x * 1.0, gDelta.y * 3.15);
        float r = length(gDisk);
        float angle = atan(gDisk.y, gDisk.x);

        if (r < 0.28) {
          float diskMask = smoothstep(0.27, 0.045, r) * smoothstep(0.008, 0.022, r);
          // Differential Keplerian spin: inner ring rotates smoothly faster than outer ring
          float spin = uTime * (0.38 / (0.12 + r * 2.4));
          float spiralCoord = angle * 2.0 - r * 36.0 + spin;
          float arms = 0.5 + 0.5 * sin(spiralCoord);
          arms = pow(arms, 2.2);

          float dust = fbm(vec2(r * 28.0 - uTime * 0.18, angle * 3.0 + spin * 0.4));
          float swirlGlow = arms * (0.45 + 0.75 * dust) * diskMask;

          // Warm cream-gold inner disk fading into deep celestial indigo-blue outer arms
          vec3 innerGold = vec3(1.0, 0.86, 0.58);
          vec3 outerBlue = vec3(0.38, 0.52, 0.98);
          vec3 diskCol = mix(innerGold, outerBlue, smoothstep(0.04, 0.21, r));
          col += diskCol * swirlGlow * (0.48 + 0.35 * uSpeedBoost);

          // Inner photon ring around the dark singularity
          float ring = exp(-pow((r - 0.028) / 0.011, 2.0));
          col += vec3(1.0, 0.92, 0.72) * ring * (0.32 + 0.25 * uSpeedBoost);
        }

        // 2. Vertical Polar Light Jet shooting up & down from singularity (0.6572, 0.7500)
        if (abs(imgUv.x - 0.6572) < 0.035 && imgUv.y > 0.43) {
          float jetHalfW = mix(0.004, 0.012, abs(imgUv.y - 0.75) * 2.5);
          float jetCol = exp(-pow((imgUv.x - 0.6572) / jetHalfW, 2.0));
          float distFromEye = abs(imgUv.y - 0.75);
          float dirSign = imgUv.y < 0.75 ? 1.0 : -1.0;
          float flow = 0.5 + 0.5 * sin(distFromEye * 55.0 - uTime * 2.2 * dirSign);
          float jetEnv = smoothstep(0.008, 0.035, distFromEye) * smoothstep(0.32, 0.08, distFromEye);
          col += vec3(1.0, 0.88, 0.64) * jetCol * jetEnv * (0.28 + 0.45 * flow) * (0.75 + 0.4 * uSpeedBoost);
        }

        // 3. Companion star flare (0.5693, 0.8038)
        {
          vec2 sP = (imgUv - vec2(0.5693, 0.8038)) * vec2(1.7778, 1.0);
          float sd = length(sP);
          if (sd < 0.05) {
            float twinkle = 0.7 + 0.3 * sin(uTime * 1.45);
            float flare = exp(-sd / 0.0055) * 0.7 +
                          exp(-abs(sP.y) / 0.0018) * exp(-abs(sP.x) / 0.024) * 0.5 +
                          exp(-abs(sP.x) / 0.0018) * exp(-abs(sP.y) / 0.024) * 0.5;
            col += vec3(1.0, 0.93, 0.76) * flare * twinkle * 0.55;
          }
        }

        // 4. Subtle lunar rim & planet horizon breathing + upper golden cosmic drift
        {
          vec2 moonP = (imgUv - vec2(0.28, 0.2469)) * vec2(1.7778, 1.0);
          float md = length(moonP);
          float moonRim = exp(-pow((md - 0.056) / 0.012, 2.0));
          col += vec3(0.96, 0.84, 0.62) * moonRim * (0.14 + 0.06 * sin(uTime * 0.8) + 0.12 * uSpeedBoost);
        }

        // Sweeping cosmic dust & golden horizon shimmer across the whole galaxy canvas
        float nebDrift = fbm(imgUv * vec2(3.6, 2.8) + vec2(uTime * 0.04, -uTime * 0.025));
        float horizonWave = 0.5 + 0.5 * sin(imgUv.x * 5.0 - imgUv.y * 3.0 + uTime * 0.35);
        float cursorSpot = exp(-length((imgUv - uMouseImg) * vec2(1.7778, 1.0)) * 3.2);
        col += vec3(0.92, 0.78, 0.52) * nebDrift * horizonWave * (0.045 + 0.08 * cursorSpot + 0.06 * uSpeedBoost);

        // 5. Slow-drifting & twinkling cosmic starfield
        vec2 starGrid = imgUv * vec2(160.0, 90.0) + vec2(uTime * 0.08, 0.0);
        vec2 cell = floor(starGrid);
        vec2 f = fract(starGrid) - 0.5;
        float rnd = hash21(cell);
        if (rnd > 0.965) {
          float tw = pow(0.5 + 0.5 * sin(uTime * (1.2 + fract(rnd * 13.0) * 1.4) + rnd * 60.0), 4.0);
          float pt = exp(-dot(f, f) * 28.0);
          vec3 starCol = mix(vec3(0.82, 0.88, 1.0), vec3(1.0, 0.90, 0.68), fract(rnd * 7.3));
          col += starCol * pt * tw * (0.45 + 0.45 * uSpeedBoost);
        }

        col = clamp(col, 0.0, 1.0);
        gl_FragColor = vec4(col, 1.0);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, "aPosition");
    const uniforms = {
      uTime: gl.getUniformLocation(prog, "uTime"),
      uSpeedBoost: gl.getUniformLocation(prog, "uSpeedBoost"),
      uImgOffsetTop: gl.getUniformLocation(prog, "uImgOffsetTop"),
      uImgScale: gl.getUniformLocation(prog, "uImgScale"),
      uMouseImg: gl.getUniformLocation(prog, "uMouseImg"),
    };

    return {
      render(time, speedBoost, mouseImg) {
        resizeAboutCanvas();
        const tr = getCoverTransform();
        gl.viewport(0, 0, aboutCanvas.width, aboutCanvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
        gl.uniform1f(uniforms.uTime, time);
        gl.uniform1f(uniforms.uSpeedBoost, speedBoost);
        gl.uniform2f(uniforms.uImgOffsetTop, tr.offsetX, tr.offsetY);
        gl.uniform2f(uniforms.uImgScale, tr.scaleX, tr.scaleY);
        gl.uniform2f(uniforms.uMouseImg, mouseImg.x, mouseImg.y);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
  }

  // Track cursor velocity over the About galaxy to smoothly speed up orbital rotation
  const mouse = { x: 0.65, y: 0.75, prevClientX: 0, prevClientY: 0, hasMoved: false };
  aboutEl.addEventListener(
    "pointermove",
    (e) => {
      const rect = aboutEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const sx = (e.clientX - rect.left) / rect.width;
      const syTop = (e.clientY - rect.top) / rect.height;
      const tr = getCoverTransform();
      mouse.x = (sx - tr.offsetX) / tr.scaleX;
      mouse.y = (syTop - tr.offsetY) / tr.scaleY;

      targetCamParallaxX = (sx - 0.5) * -10;
      targetCamParallaxY = (syTop - 0.5) * -7;

      if (mouse.hasMoved) {
        const dist = Math.hypot(e.clientX - mouse.prevClientX, e.clientY - mouse.prevClientY);
        aboutHoverBoost = Math.min(1.8, aboutHoverBoost + dist * 0.015);
      }
      mouse.prevClientX = e.clientX;
      mouse.prevClientY = e.clientY;
      mouse.hasMoved = true;
    },
    { passive: true }
  );

  // Assign staggered phases for the zero-gravity space-float text hover effect
  words.forEach((word, index) => {
    const inner = word.querySelector(".word__inner");
    if (inner) {
      inner.style.setProperty("--float-delay", `${(-index * 0.55).toFixed(2)}s`);
      inner.style.setProperty(
        "--float-dur",
        `${(4.6 + (index % 4) * 0.65).toFixed(2)}s`
      );
      inner.style.setProperty(
        "--float-x",
        `${(index % 2 === 0 ? 1 : -1) * (2.5 + (index % 3) * 1.1)}px`
      );
      inner.style.setProperty(
        "--float-y",
        `${(index % 3 === 0 ? -1 : 1) * (3.5 + (index % 2) * 1.8)}px`
      );
      inner.style.setProperty(
        "--float-rot",
        `${(index % 2 === 0 ? 1 : -1) * (0.9 + (index % 3) * 0.45)}deg`
      );
    }
  });

  // ---------------------------------------------------------------------------
  // 3. STORY SCENES — 01 conviction, 02 resonance (red), 03 spatial (blue)
  // ---------------------------------------------------------------------------
  // Raw scroll timeline: each scene enters, holds, then breaks apart to show
  // the scene that sits under it.
  const ABOUT_END = 0.3;
  const BREAK_1 = [0.3, 0.42];
  const BREAK_2 = [0.52, 0.63];
  const BREAK_3 = [0.66, 0.77];

  const tau = (p, range) => clamp01((p - range[0]) / (range[1] - range[0]));

  let abyssQ = 0;
  let abyssClock = 0;

  const abyssMouse = {
    x: 0.502,
    y: 0.7,
    prevX: 0,
    prevY: 0,
    hasPrev: false,
    boost: 0,
    ripple: 0,
  };

  let aboutP = 0;

  // Single entry point: raw progress (0..1) -> settled about (0..1) + abyss (0..1)
  function applyProgress(raw) {
    const p = clamp01(raw);
    abyssQ = tau(p, BREAK_1);
    aboutP = clamp01(p / ABOUT_END);
    applyScrollChoreography(aboutP);
    applyAboutCamera();
    applyAboutDissolve(abyssQ);
    if (aboutContent) {
      aboutContent.style.opacity = (1 - smoothstep(0, 0.14, abyssQ)).toFixed(4);
    }
    for (let i = 0; i < sections.length; i++) applySection(sections[i], p);
    applyFinale(p);
  }

  // Written on every progress change, so the dive follows the scroll both ways
  function applyAboutCamera() {
    if (!aboutCamera) return;
    const settle = smoothstep(0.65, 0.92, aboutP);
    const dive = 1.015 * Math.pow(7, smoothstep(0.06, 0.5, abyssQ));
    aboutCamera.style.transform = `translate3d(${(camParallaxX * settle).toFixed(
      2
    )}px, ${(camParallaxY * settle).toFixed(2)}px, 0) scale3d(${dive.toFixed(
      4
    )}, ${dive.toFixed(4)}, 1)`;
  }

  let aboutDissolve = 0;
  let snapCell = 6;

  // Thanos-style break-up of the first about scene: dust holes open up from the
  // edges until only specks are left, and the galaxy video shows through.
  function applyAboutDissolve(q) {
    if (!aboutEl) return;
    const k = smoothstep(0.02, 0.68, q);
    aboutDissolve = k;

    const on = q > 0.004;
    aboutEl.classList.toggle("is-snapping", on);
    if (!on) return;

    // Cell grows from closed (solid) to wide apart (dust). Fixed 3.1px dots.
    const cell = lerp(6, 150, Math.pow(k, 1.7));
    snapCell = cell;
    aboutEl.style.setProperty("--snap-cell", `${cell.toFixed(2)}px`);
  }

  // Scene 01 breaks at BREAK_2, scene 02 at BREAK_3, scene 03 is the last one
  const sections = [
    {
      el: abyssEl,
      breakAt: BREAK_1,
      copyAt: [0.365, 0.46],
      maskAt: BREAK_2,
      phase: 0,
    },
    {
      el: resonanceEl,
      breakAt: BREAK_2,
      copyAt: [0.575, 0.67],
      maskAt: BREAK_3,
      phase: 1.7,
    },
    {
      el: spatialEl,
      breakAt: BREAK_3,
      copyAt: [0.7, 0.79],
      maskAt: null,
      phase: 3.4,
    },
  ].filter((sec) => !!sec.el);

  sections.forEach((sec) => {
    sec.cam = sec.el.querySelector(".scene__camera");
    sec.video = sec.el.querySelector(".scene__video");
    sec.copy = sec.el.querySelector(".scene__copy-wrap");
    sec.bloom = sec.el.querySelector(".scene__bloom");
    sec.sweep = sec.el.querySelector(".scene__sweep");
    sec.visible = false;
    sec.camState = { px: 0, py: 0, tx: 0, ty: 0 };

    sec.el.addEventListener(
      "pointermove",
      (e) => {
        const rect = sec.el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        sec.camState.tx = ((e.clientX - rect.left) / rect.width - 0.5) * -16;
        sec.camState.ty = ((e.clientY - rect.top) / rect.height - 0.5) * -11;
      },
      { passive: true }
    );

    sec.el.addEventListener(
      "pointerleave",
      () => {
        sec.camState.tx = 0;
        sec.camState.ty = 0;
      },
      { passive: true }
    );
  });

  // One scene: enter, hold, then break apart and show the scene below it
  function applySection(sec, p) {
    const enter = tau(p, sec.breakAt);
    const copyP = tau(p, sec.copyAt);
    const maskP = sec.maskAt ? tau(p, sec.maskAt) : 0;
    const fadeOut = 1 - smoothstep(0.78, 1, maskP);
    sec.maskP = maskP;
    sec.visible = enter > 0.002 && fadeOut > 0.002;

    sec.el.style.opacity = (smoothstep(0, 0.04, enter) * fadeOut).toFixed(4);
    sec.el.style.pointerEvents = sec.visible && maskP < 0.25 ? "auto" : "none";

    // Dust holes open from the edges until only specks are left
    const on = maskP > 0.004;
    sec.el.classList.toggle("is-snapping", on);
    if (on) {
      const k = smoothstep(0.02, 0.92, maskP);
      sec.el.style.setProperty(
        "--snap-cell",
        `${lerp(6, 150, Math.pow(k, 1.7)).toFixed(2)}px`
      );
    }

    // Bloom covers the hand-off while the scene above is still in pieces
    if (sec.bloom) {
      const b = smoothstep(0, 0.42, enter) * (1 - smoothstep(0.42, 0.9, enter));
      sec.bloom.style.opacity = b.toFixed(4);
    }

    // One soft light band crosses the frame as the scene reveals itself
    if (sec.sweep) {
      const s = smoothstep(0.05, 0.82, enter);
      sec.sweep.style.opacity = (Math.sin(Math.PI * s) * 0.5).toFixed(4);
      sec.sweep.style.transform = `translate3d(${(-140 + s * 280).toFixed(
        2
      )}%, 0, 0) rotate(6deg)`;
    }

    if (sec.video) {
      const vs = lerp(1.16, 1.035, smoothstep(0, 0.85, enter));
      sec.video.style.transform = `scale3d(${vs.toFixed(4)}, ${vs.toFixed(
        4
      )}, 1)`;
      if (sec.visible) {
        if (sec.video.paused) sec.video.play().catch(() => {});
      } else if (!sec.video.paused) {
        sec.video.pause();
      }
    }

    if (sec.copy) {
      const g = smoothstep(0, 1, copyP) * (1 - smoothstep(0, 0.35, maskP));
      sec.copy.style.opacity = g.toFixed(4);
      sec.copy.style.setProperty("--enter-y", `${((1 - g) * 46).toFixed(2)}px`);
      sec.copy.style.setProperty(
        "--enter-s",
        `${(0.96 + g * 0.04).toFixed(4)}`
      );
      sec.copy.style.filter =
        g > 0.985 ? "none" : `blur(${((1 - g) * 10).toFixed(2)}px)`;
      sec.copy.style.pointerEvents = g > 0.9 ? "auto" : "none";
    }
  }

  // ---------------------------------------------------------------------------
  // 4. FINALE — the astronaut still rises from the bottom, then the scroll
  //    scrubs the video and the copy lands on the frame with the astronaut.
  // ---------------------------------------------------------------------------
  const FINALE = {
    // A pure black curtain rises slowly over scene 03. As soon as it fills
    // the screen, the scrubbed film starts right away.
    intro: [0.78, 0.848],
    film: [0.848, 0.965],
    title: [0.55, 0.64],
    text: [0.65, 0.74],
    black: [0.965, 0.975],
    // Poster cards pop up from the black right after the film ends and stay
    // fully settled for a moment before the footer slides over them.
    cards: [0.973, 0.987],
  };

  // The film is re-encoded at 60 fps with every frame as a keyframe, so a
  // seek costs almost nothing. Keep it within half a frame of the scroll.
  const FILM_STEP = 1 / 60;
  let finaleDuration = 0;
  let finaleTarget = 0;

  function seekFinale() {
    if (!finaleVideo || finaleDuration <= 0) return;
    const drift = Math.abs(finaleVideo.currentTime - finaleTarget);
    if (drift <= FILM_STEP * 0.5) return;
    try {
      finaleVideo.currentTime = finaleTarget;
    } catch (err) {
      /* seeking can fail while the film is still loading */
    }
  }

  function applyFinale(p) {
    if (!finaleEl) return;

    const active = p > FINALE.intro[0] - 0.02;
    finaleEl.style.visibility = active ? "visible" : "hidden";
    if (!active) return;

    // Pure black curtain slides up from below until the screen is all black
    if (finaleIntro) {
      const introU = tau(p, FINALE.intro);
      const introEase = smoothstep(0, 1, introU);
      finaleIntro.style.setProperty(
        "--intro-y",
        `${((1 - introEase) * 101).toFixed(2)}%`
      );
    }

    // The film appears on the black screen and its time follows the scroll
    const filmU = tau(p, FINALE.film);
    if (finaleFilm) {
      finaleFilm.style.opacity = smoothstep(0, 0.012, filmU).toFixed(4);
    }
    finaleTarget = filmU * finaleDuration;
    if (finaleVideo) {
      finaleVideo.style.transform = `scale3d(${(1.06 - filmU * 0.06).toFixed(
        4
      )}, ${(1.06 - filmU * 0.06).toFixed(4)}, 1)`;
    }
    seekFinale();

    // First the line above, then the paragraph under it
    if (finaleTitle) {
      const t = smoothstep(FINALE.title[0], FINALE.title[1], filmU);
      finaleTitle.style.opacity = t.toFixed(4);
      finaleTitle.style.transform = `translate3d(0, ${((1 - t) * 26).toFixed(
        2
      )}px, 0)`;
      finaleTitle.style.filter =
        t > 0.995 ? "none" : `blur(${((1 - t) * 8).toFixed(2)}px)`;
    }
    if (finaleText) {
      const t = smoothstep(FINALE.text[0], FINALE.text[1], filmU);
      finaleText.style.opacity = t.toFixed(4);
      finaleText.style.transform = `translate3d(0, ${((1 - t) * 22).toFixed(
        2
      )}px, 0)`;
      finaleText.style.filter =
        t > 0.995 ? "none" : `blur(${((1 - t) * 7).toFixed(2)}px)`;
    }

    // The last part of the scroll fades everything to a blank black screen
    if (finaleBlack) {
      finaleBlack.style.opacity = smoothstep(
        FINALE.black[0],
        FINALE.black[1],
        p
      ).toFixed(4);
    }

    // Poster cards pop up on the black screen after the film ends
    if (finaleCards) {
      const cardsU = tau(p, FINALE.cards);
      const cardsEase = 1 - Math.pow(1 - cardsU, 3);
      finaleCards.style.opacity = smoothstep(0, 0.5, cardsU).toFixed(4);
      finaleCards.style.setProperty(
        "--cards-y",
        `${((1 - cardsEase) * 70).toFixed(2)}px`
      );
      finaleCards.style.setProperty(
        "--cards-s",
        (0.86 + cardsEase * 0.14).toFixed(4)
      );
      finaleCards.classList.toggle("is-live", cardsU > 0.6);
    }
  }

  if (finaleVideo) {
    const readDuration = () => {
      finaleDuration = Number.isFinite(finaleVideo.duration)
        ? finaleVideo.duration
        : 0;
      applyFinale(currentProgress);
    };
    if (finaleVideo.readyState >= 1) readDuration();
    else finaleVideo.addEventListener("loadedmetadata", readDuration, { once: true });
  }

  // --- Dust that flies off the breaking about scene --------------------------
  const dustCtx = dustCanvas ? dustCanvas.getContext("2d") : null;
  let dustParts = [];
  let dustDirty = false;

  function seedDust() {
    if (!dustCanvas || !dustCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    dustCanvas.width = Math.max(1, Math.floor(dustCanvas.clientWidth * dpr));
    dustCanvas.height = Math.max(1, Math.floor(dustCanvas.clientHeight * dpr));
    dustCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = dustCanvas.clientWidth;
    const h = dustCanvas.clientHeight;
    const count = Math.round(Math.min(1100, (w * h) / 1500));
    dustParts = [];
    for (let i = 0; i < count; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const dx = (x / w - 0.5) * 1.7;
      const dy = (y / h - 0.55) * 1.4;
      const dist = Math.min(1, Math.hypot(dx, dy));
      dustParts.push({
        x,
        y,
        r: 0.6 + Math.random() * 1.8,
        // outer areas turn to dust first, the middle lasts longest
        delay: clamp01(dist * 0.72 + Math.random() * 0.28),
        vx: (Math.random() - 0.5) * 70,
        vy: -18 - Math.random() * 95,
      });
    }
  }

  function drawDust(k) {
    if (!dustCtx || !dustCanvas) return;
    const w = dustCanvas.clientWidth;
    const h = dustCanvas.clientHeight;
    dustCtx.clearRect(0, 0, w, h);
    if (k <= 0.001) return;

    // The dust fades away once the break-up is complete
    const fade = 1 - smoothstep(0.62, 0.94, k);
    if (fade <= 0.01) return;

    dustCtx.globalCompositeOperation = "lighter";
    dustCtx.fillStyle = "#ffd79a";
    for (let i = 0; i < dustParts.length; i++) {
      const p = dustParts[i];
      const age = k - p.delay;
      if (age <= 0) continue;
      const alpha = Math.min(1, age * 3.6) * Math.max(0, 1 - age * 0.8);
      if (alpha <= 0.01) continue;
      dustCtx.globalAlpha = alpha * 0.8 * fade;
      dustCtx.beginPath();
      dustCtx.arc(
        p.x + p.vx * age,
        p.y + p.vy * age,
        p.r * (0.6 + age * 1.1),
        0,
        6.2832
      );
      dustCtx.fill();
    }
    dustCtx.globalAlpha = 1;
    dustCtx.globalCompositeOperation = "source-over";
  }

  function resizeAbyssCanvas() {
    if (!abyssCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(abyssCanvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(abyssCanvas.clientHeight * dpr));
    if (abyssCanvas.width !== w || abyssCanvas.height !== h) {
      abyssCanvas.width = w;
      abyssCanvas.height = h;
    }
  }

  function getAbyssCoverTransform() {
    const w = Math.max(1, abyssEl.clientWidth);
    const h = Math.max(1, abyssEl.clientHeight);
    const containerAspect = w / h;
    let renderedW;
    let renderedH;
    let offsetX = 0;
    let offsetY = 0;

    if (containerAspect > IMG_ASPECT) {
      renderedW = w;
      renderedH = w / IMG_ASPECT;
      offsetY = (h - renderedH) * 0.5;
    } else {
      renderedH = h;
      renderedW = h * IMG_ASPECT;
      offsetX = (w - renderedW) * 0.5;
    }

    return {
      offsetX: offsetX / w,
      offsetY: offsetY / h,
      scaleX: renderedW / w,
      scaleY: renderedH / h,
    };
  }

  // Additive WebGL layer: lensing swirl, photon ring, gold motes, cursor wake
  function initAbyssWebGL() {
    if (!abyssCanvas) return null;
    const gl =
      abyssCanvas.getContext("webgl", {
        alpha: true,
        antialias: false,
        premultipliedAlpha: false,
      }) || abyssCanvas.getContext("experimental-webgl", { alpha: true });
    if (!gl) return null;

    const vsSrc = `
      precision highp float;
      attribute vec2 aPosition;
      varying vec2 vUv;
      void main() {
        vUv = aPosition * 0.5 + 0.5;
        gl_Position = vec4(aPosition, 0.0, 1.0);
      }
    `;

    const fsSrc = `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uBoost;
      uniform float uRipple;
      uniform vec2 uImgOffsetTop;
      uniform vec2 uImgScale;
      uniform vec2 uMouseImg;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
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
        mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = m * p * 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 screenTop = vec2(vUv.x, 1.0 - vUv.y);
        vec2 imgUv = (screenTop - uImgOffsetTop) / uImgScale;
        vec3 col = vec3(0.0);

        vec2 C = vec2(0.502, 0.735);
        vec2 d = imgUv - C;
        vec2 p = vec2(d.x * 1.7778, d.y);
        float r = length(p);
        float ang = atan(p.y, p.x);
        float boost = uBoost;

        // Gravitational twist: inner dust turns faster than outer dust
        float lensTwist = 0.09 / (r + 0.03);
        float swirlAng = ang + lensTwist * (0.6 + 0.4 * boost) + uTime * 0.05;

        float spin = uTime * 0.14;
        float arms = 0.5 + 0.5 * sin(swirlAng * 3.0 - r * 17.0 + spin * 3.0);
        arms = pow(arms, 2.3);
        float dust = fbm(vec2(r * 9.0 - uTime * 0.2, swirlAng * 2.0 + uTime * 0.04));
        float ringMask = smoothstep(0.62, 0.26, r) * smoothstep(0.05, 0.1, r);
        vec3 goldA = vec3(1.0, 0.85, 0.52);
        vec3 goldB = vec3(1.0, 0.62, 0.22);
        col += mix(goldA, goldB, smoothstep(0.08, 0.42, r)) * arms *
               (0.22 + 0.95 * dust) * ringMask * 0.32;

        // Photon ring + gravitational rim glow
        float pulse = 0.75 + 0.25 * sin(uTime * 0.9);
        float rim = exp(-pow((r - 0.088) / 0.01, 2.0));
        float rimGlow = exp(-pow((r - 0.11) / 0.08, 2.0));
        col += vec3(1.0, 0.93, 0.74) * (rim * 0.8 + rimGlow * 0.32) * pulse *
               (0.5 + 0.55 * boost);

        // Travelling lensing arc
        float arc = exp(-pow((r - 0.15) / 0.013, 2.0)) *
                    (0.45 + 0.55 * sin(ang + uTime * 0.4));
        col += vec3(1.0, 0.88, 0.6) * arc * 0.18;

        // Polar light jet above and below the singularity
        float jetX = exp(-pow((imgUv.x - C.x) / 0.007, 2.0));
        float jetUp = smoothstep(0.0, 0.42, C.y - imgUv.y) *
                      smoothstep(0.72, 0.44, C.y - imgUv.y);
        float jetDown = smoothstep(0.0, 0.26, imgUv.y - C.y) *
                        smoothstep(0.5, 0.26, imgUv.y - C.y);
        float jetFlow = 0.5 + 0.5 * sin((imgUv.y - C.y) * 90.0 - uTime * 2.0);
        col += vec3(1.0, 0.9, 0.66) * jetX * (jetUp * 0.22 + jetDown * 0.12) *
               jetFlow * (0.7 + 0.4 * boost);

        // Slow gold motes drifting through the frame
        vec2 starGrid = imgUv * vec2(210.0, 118.0) + vec2(uTime * 0.015, uTime * 0.008);
        vec2 cell = floor(starGrid);
        vec2 f = fract(starGrid) - 0.5;
        float rnd = hash21(cell);
        if (rnd > 0.955) {
          float tw = pow(0.5 + 0.5 * sin(uTime * (1.1 + fract(rnd * 9.0)) + rnd * 60.0), 5.0);
          float pt = exp(-dot(f, f) * 26.0);
          col += mix(vec3(1.0, 0.94, 0.78), vec3(0.96, 0.86, 0.62), fract(rnd * 3.7)) *
                 pt * tw * (0.5 + 0.5 * boost);
        }

        // Cursor light + click ripple
        float md = length((imgUv - uMouseImg) * vec2(1.7778, 1.0));
        col += vec3(1.0, 0.88, 0.58) * exp(-md * 5.5) * (0.08 + 0.3 * boost);
        if (uRipple > 0.0) {
          float rip = exp(-pow((md - uRipple * 0.75) / 0.03, 2.0)) * (1.0 - uRipple);
          col += vec3(1.0, 0.9, 0.66) * rip * 0.45;
        }

        col = clamp(col, 0.0, 1.0);
        gl_FragColor = vec4(col, 1.0);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, "aPosition");
    const uniforms = {
      uTime: gl.getUniformLocation(prog, "uTime"),
      uBoost: gl.getUniformLocation(prog, "uBoost"),
      uRipple: gl.getUniformLocation(prog, "uRipple"),
      uImgOffsetTop: gl.getUniformLocation(prog, "uImgOffsetTop"),
      uImgScale: gl.getUniformLocation(prog, "uImgScale"),
      uMouseImg: gl.getUniformLocation(prog, "uMouseImg"),
    };

    return {
      render(time, mouse, boost, ripple) {
        resizeAbyssCanvas();
        const tr = getAbyssCoverTransform();
        gl.viewport(0, 0, abyssCanvas.width, abyssCanvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
        gl.uniform1f(uniforms.uTime, time);
        gl.uniform1f(uniforms.uBoost, boost);
        gl.uniform1f(uniforms.uRipple, ripple);
        gl.uniform2f(uniforms.uImgOffsetTop, tr.offsetX, tr.offsetY);
        gl.uniform2f(uniforms.uImgScale, tr.scaleX, tr.scaleY);
        gl.uniform2f(uniforms.uMouseImg, mouse.x, mouse.y);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
  }

  if (abyssEl) {
    abyssEl.addEventListener(
      "pointermove",
      (e) => {
        const rect = abyssEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const sx = (e.clientX - rect.left) / rect.width;
        const syTop = (e.clientY - rect.top) / rect.height;
        const tr = getAbyssCoverTransform();
        abyssMouse.x = (sx - tr.offsetX) / tr.scaleX;
        abyssMouse.y = (syTop - tr.offsetY) / tr.scaleY;

        if (abyssMouse.hasPrev) {
          const v = Math.hypot(sx - abyssMouse.prevX, syTop - abyssMouse.prevY);
          abyssMouse.boost = Math.min(1.6, abyssMouse.boost + v * 7.0);
        }
        abyssMouse.prevX = sx;
        abyssMouse.prevY = syTop;
        abyssMouse.hasPrev = true;

      },
      { passive: true }
    );

    abyssEl.addEventListener(
      "pointerdown",
      () => {
        abyssMouse.ripple = 0.001;
        abyssMouse.boost = Math.min(1.6, abyssMouse.boost + 0.9);
      },
      { passive: true }
    );

    abyssEl.addEventListener(
      "pointerleave",
      () => {
        abyssMouse.hasPrev = false;
      },
      { passive: true }
    );
  }

  const galaxyRenderer = reducedMotion.matches ? null : initAboutGalaxyWebGL();
  const abyssRenderer = reducedMotion.matches ? null : initAbyssWebGL();
  seedDust();
  let lastTime = performance.now();
  let galaxyClock = 0;

  if (reducedMotion.matches) {
    applyProgress(1);
    return;
  }

  targetProgress = computeScrollProgress();
  currentProgress = targetProgress;
  applyProgress(currentProgress);

  window.addEventListener(
    "scroll",
    () => {
      targetProgress = computeScrollProgress();
    },
    { passive: true }
  );
  window.addEventListener(
    "resize",
    () => {
      targetProgress = computeScrollProgress();
      seedDust();
    },
    { passive: true }
  );

  function tick(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    // Smooth damped scroll interpolation ("buttery" inertia)
    const diff = targetProgress - currentProgress;
    if (Math.abs(diff) > 0.00015) {
      currentProgress += diff * Math.min(1, dt * 5.2);
      applyProgress(currentProgress);
    } else if (currentProgress !== targetProgress) {
      currentProgress = targetProgress;
      applyProgress(currentProgress);
    }

    // Subtle spatial depth parallax + slow galaxy motion accelerated by cursor movement
    if (aboutActive) {
      camParallaxX = lerp(camParallaxX, targetCamParallaxX, Math.min(1, dt * 2.5));
      camParallaxY = lerp(camParallaxY, targetCamParallaxY, Math.min(1, dt * 2.5));
      if (galaxyRenderer) {
        aboutHoverBoost *= Math.exp(-dt * 1.8);
        const targetSpeed = 1.0 + aboutHoverBoost * 1.45;
        aboutSpeed = lerp(aboutSpeed, targetSpeed, Math.min(1, dt * 4.5));
        galaxyClock += dt * aboutSpeed;
        galaxyRenderer.render(galaxyClock, Math.min(1.5, aboutHoverBoost), mouse);
      }
    }

    // Camera follows the smoothed cursor parallax on every frame
    applyAboutCamera();

    // Dust from the scene that is breaking apart right now
    let breaking = aboutDissolve;
    for (let i = 0; i < sections.length; i++) {
      breaking = Math.max(breaking, sections[i].maskP || 0);
    }
    if (breaking > 0.001) {
      drawDust(breaking);
      dustDirty = true;
    } else if (dustDirty && dustCtx && dustCanvas) {
      dustCtx.clearRect(0, 0, dustCanvas.clientWidth, dustCanvas.clientHeight);
      dustDirty = false;
    }

    // Keep the scrubbed film on the scroll position even when the scroll rests
    if (finaleEl && finaleEl.style.visibility === "visible") {
      seekFinale();
    }

    // Story scenes: slow drift + cursor parallax keeps every frame alive
    for (let i = 0; i < sections.length; i++) {
      const sec = sections[i];
      if (!sec.cam) continue;
      if (!sec.visible) {
        if (sec.cam.style.transform) sec.cam.style.transform = "";
        continue;
      }
      const st = sec.camState;
      st.px = lerp(st.px, st.tx, Math.min(1, dt * 2.2));
      st.py = lerp(st.py, st.ty, Math.min(1, dt * 2.2));
      const driftX = Math.sin(now * 0.00013 + sec.phase) * 10;
      const driftY = Math.cos(now * 0.00011 + sec.phase) * 7;
      sec.cam.style.transform = `translate3d(${(st.px + driftX).toFixed(
        2
      )}px, ${(st.py + driftY).toFixed(2)}px, 0) scale3d(1.035, 1.035, 1)`;
    }

    // Black-hole sparkle layer on scene 01
    if (abyssRenderer && sections[0] && sections[0].visible) {
      abyssMouse.boost *= Math.exp(-dt * 2.1);
      if (abyssMouse.ripple > 0 && abyssMouse.ripple < 1) {
        abyssMouse.ripple = Math.min(1, abyssMouse.ripple + dt * 0.85);
      }
      abyssClock += dt * (1 + Math.min(1.2, abyssMouse.boost) * 0.7);
      abyssRenderer.render(
        abyssClock,
        abyssMouse,
        Math.min(1.5, abyssMouse.boost),
        abyssMouse.ripple
      );
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
