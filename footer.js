(() => {
  "use strict";

  // Footer: WebGL portrait of the woman, interactive "LEO" lettering and
  // footer links that jump back into the scroll story.
  const footer = document.querySelector(".footer");
  if (!footer) return;

  const experience = document.querySelector(".experience");
  const canvas = footer.querySelector(".footer__woman-canvas");
  const letters = Array.from(footer.querySelectorAll(".leo-letter"));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // -------------------------------------------------------------------------
  // Footer links -> scroll to the matching part of the story
  // -------------------------------------------------------------------------
  footer.querySelectorAll("[data-goto]").forEach((link) => {
    link.addEventListener("click", (event) => {
      if (!experience) return;
      event.preventDefault();
      const p = parseFloat(link.getAttribute("data-goto"));
      if (!Number.isFinite(p)) return;
      const overlay = footer.offsetHeight || 0;
      const scrollable = Math.max(
        1,
        experience.offsetHeight - window.innerHeight - overlay
      );
      const top = Math.max(0, p * scrollable);
      window.scrollTo({
        top,
        behavior: reducedMotion.matches ? "auto" : "smooth",
      });
    });
  });

  if (reducedMotion.matches) {
    footer.classList.add("is-static");
    return;
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // -------------------------------------------------------------------------
  // 1. WebGL portrait
  // -------------------------------------------------------------------------
  function initWomanGL() {
    if (!canvas) return null;
    const opts = {
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    };
    const gl =
      canvas.getContext("webgl", opts) ||
      canvas.getContext("experimental-webgl", opts);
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
      uniform sampler2D uTex;
      uniform float uTime;
      uniform float uHover;
      uniform float uBeat;
      uniform vec2 uMouse;
      uniform vec2 uBeatPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 345.45));
        p += dot(p, p + 34.345);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 uv = vUv;
        float t = uTime;
        vec2 aspect = vec2(1.37931, 1.0);

        // Fade every pointer/beat effect to zero before the texture edge so
        // the canvas never shows a rectangle over the black footer.
        float edge =
          smoothstep(0.0, 0.16, vUv.x) *
          (1.0 - smoothstep(0.84, 1.0, vUv.x)) *
          smoothstep(0.0, 0.14, vUv.y) *
          (1.0 - smoothstep(0.86, 1.0, vUv.y));
        float hover = uHover * edge;
        float beat = uBeat * edge;

        // Gentle idle breathing
        uv.x += sin(uv.y * 5.0 + t * 0.8) * 0.0014;
        uv.y += sin(uv.x * 4.0 + t * 0.65) * 0.0014;

        // Cursor lens and ripple over the portrait
        vec2 d = (uv - uMouse) * aspect;
        float r = length(d);
        vec2 dir = r > 0.0001 ? d / r : vec2(0.0);
        float lens = exp(-r * r * 44.0) * hover;
        uv -= dir * lens * 0.011 / aspect;
        float wave = sin(r * 72.0 - t * 5.5) * exp(-r * 7.0) * hover;
        uv -= dir * wave * 0.0055 / aspect;

        // Moving ring after a click on LEO
        vec2 dB = (uv - uBeatPos) * aspect;
        float rB = length(dB);
        vec2 dirB = rB > 0.0001 ? dB / rB : vec2(0.0);
        float ringPos = (1.0 - uBeat) * 0.95;
        float ring = exp(-pow((rB - ringPos) / 0.07, 2.0)) * beat;
        uv -= dirB * sin((rB - ringPos) * 48.0) * ring * 0.008 / aspect;

        vec4 tex = texture2D(uTex, clamp(uv, 0.002, 0.998));
        float a = tex.a;
        vec3 col = tex.rgb;

        // Cursor spotlight warms the face and hair
        float spot = exp(-r * r * 15.0) * hover;
        col = mix(col, col * 1.10 + vec3(0.08, 0.05, 0.015), spot * 0.8);
        col += vec3(1.0, 0.77, 0.40) * spot * 0.08;
        col += vec3(1.0, 0.84, 0.55) * ring * 0.38;

        // Slow golden sheen across hair and jacket
        float sheen = pow(max(0.0, sin((uv.x * 0.8 + uv.y * 0.6) * 7.0 - t * 0.85)), 10.0);
        col += vec3(1.0, 0.88, 0.62) * sheen * (0.085 + 0.05 * hover);
        col += vec3(1.0, 0.86, 0.58) * beat * 0.06;

        // Twinkling golden dust, stronger near the cursor and during a beat
        vec3 sparks = vec3(0.0);
        for (int i = 0; i < 2; i++) {
          float sc = i == 0 ? 19.0 : 31.0;
          vec2 g = uv * aspect * sc + vec2(t * (i == 0 ? 0.09 : -0.06), t * 0.11);
          vec2 cell = floor(g);
          vec2 f = fract(g) - 0.5;
          float rnd = hash21(cell + float(i) * 19.7);
          vec2 off = vec2(hash21(cell + 5.1), hash21(cell + 11.3)) - 0.5;
          vec2 q = f - off * 0.55;
          float star = exp(-dot(q, q) * 110.0);
          float tw = pow(0.5 + 0.5 * sin(t * (1.2 + rnd * 2.4) + rnd * 60.0), 5.0);
          float gate = step(0.80, rnd);
          float near = exp(-r * r * 9.0) * hover;
          float amp = gate * tw * (0.10 * edge + 1.25 * near + 1.5 * beat);
          sparks += mix(vec3(1.0, 0.80, 0.45), vec3(1.0, 0.96, 0.86), fract(rnd * 9.0)) * star * amp;
        }
        float sparkMask = clamp(a * 0.8 + exp(-r * r * 8.0) * hover * 0.9 + beat * 0.3, 0.0, 1.0);
        sparks *= sparkMask;

        // Aura behind the portrait and a thin gold ring around the cursor
        float aura = exp(-r * r * 8.0) * hover;
        vec3 auraCol = vec3(1.0, 0.68, 0.32) * aura * 0.30;
        float cursorRing = exp(-pow((r - 0.085) / 0.010, 2.0)) * hover;
        auraCol += vec3(1.0, 0.86, 0.58) * cursorRing * 0.30;

        vec3 outRGB = auraCol + col * a + sparks * 0.75;
        float outA = clamp(
          a + aura * 0.55 + cursorRing * 0.45 +
            max(sparks.r, max(sparks.g, sparks.b)) * 0.4,
          0.0,
          1.0
        );
        outA = max(outA, max(outRGB.r, max(outRGB.g, outRGB.b)));
        outRGB = min(outRGB, vec3(outA));
        gl_FragColor = vec4(outRGB, outA);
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

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );
    const aPosition = gl.getAttribLocation(program, "aPosition");
    const uniforms = {
      uTex: gl.getUniformLocation(program, "uTex"),
      uTime: gl.getUniformLocation(program, "uTime"),
      uHover: gl.getUniformLocation(program, "uHover"),
      uBeat: gl.getUniformLocation(program, "uBeat"),
      uMouse: gl.getUniformLocation(program, "uMouse"),
      uBeatPos: gl.getUniformLocation(program, "uBeatPos"),
    };

    const texture = gl.createTexture();
    let ready = false;

    const img = new Image();
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      ready = true;
      canvas.classList.add("is-ready");
      footer.classList.add("has-webgl");
      // Draw one untouched frame right away so the portrait is never empty
      if (womanGL && glState) womanGL.render(glState);
    };
    img.src = "./assets/footer/woman.webp";

    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      ready = false;
      footer.classList.remove("has-webgl");
    });

    return {
      render(state) {
        if (!ready) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
        const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
        const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }

        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(aPosition);
        gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(uniforms.uTex, 0);
        gl.uniform1f(uniforms.uTime, state.time);
        gl.uniform1f(uniforms.uHover, state.hover);
        gl.uniform1f(uniforms.uBeat, state.beat);
        gl.uniform2f(uniforms.uMouse, state.mouseX, state.mouseY);
        gl.uniform2f(uniforms.uBeatPos, state.beatX, state.beatY);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
  }

  const womanGL = initWomanGL();

  const glState = {
    time: 0,
    hover: 0,
    targetHover: 0,
    beat: 0,
    mouseX: 0.5,
    mouseY: 0.66,
    targetMouseX: 0.5,
    targetMouseY: 0.66,
    beatX: 0.5,
    beatY: 0.66,
  };

  // -------------------------------------------------------------------------
  // 2. LEO letters: gold shimmer, magnetic tilt, beat on click
  // -------------------------------------------------------------------------
  const letterStates = letters.map((el) => ({
    el,
    stops: Array.from(el.querySelectorAll("stop")),
    width: 260,
    height: 290,
    prox: 0,
    nx: 0,
    ny: 0,
    px: 0.5,
    beat: 0,
    tProx: 0,
    tNx: 0,
    tNy: 0,
    tPx: 0.5,
    tBeat: 0,
  }));

  const CREAM = [243, 236, 218];
  const CREAM_HOT = [255, 229, 170];
  const CREAM_LOW = [228, 198, 146];
  const CENTER = [255, 248, 225];
  const CENTER_HOT = [255, 255, 246];

  const mixRGB = (a, b, t) => [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
  const cssRGB = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

  function paintLetter(st, p, hot) {
    if (st.stops.length < 5) return;
    const base = mixRGB(CREAM, CREAM_HOT, hot * 0.8);
    const low = mixRGB(base, CREAM_LOW, 0.35);
    const mid = mixRGB(CENTER, CENTER_HOT, hot);
    const spread = 0.3;
    const offsets = [
      0,
      clamp(p - spread, 0.015, p - 0.01),
      p,
      clamp(p + spread, p + 0.01, 0.985),
      1,
    ];
    st.stops[0].setAttribute("offset", offsets[0].toFixed(3));
    st.stops[0].setAttribute("stop-color", cssRGB(base));
    st.stops[1].setAttribute("offset", offsets[1].toFixed(3));
    st.stops[1].setAttribute("stop-color", cssRGB(base));
    st.stops[2].setAttribute("offset", offsets[2].toFixed(3));
    st.stops[2].setAttribute("stop-color", cssRGB(mid));
    st.stops[3].setAttribute("offset", offsets[3].toFixed(3));
    st.stops[3].setAttribute("stop-color", cssRGB(base));
    st.stops[4].setAttribute("offset", offsets[4].toFixed(3));
    st.stops[4].setAttribute("stop-color", cssRGB(low));
  }

  const pointer = { x: 0, y: 0, active: false };

  function updateLetterTargets() {
    for (let i = 0; i < letterStates.length; i++) {
      const st = letterStates[i];
      if (!pointer.active) {
        st.tProx = 0;
        st.tNx = 0;
        st.tNy = 0;
        st.tPx = 0.5;
        continue;
      }
      const r = st.el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.5;
      const dx = Math.max(0, Math.abs(pointer.x - cx) - r.width * 0.4);
      const dy = Math.max(0, Math.abs(pointer.y - cy) - r.height * 0.4);
      st.tProx = clamp(1 - Math.hypot(dx, dy) / (r.width * 0.78), 0, 1);
      st.tNx = clamp((pointer.x - cx) / (r.width * 0.62), -1, 1);
      st.tNy = clamp((pointer.y - cy) / (r.height * 0.62), -1, 1);
      st.tPx = clamp((pointer.x - r.left) / r.width, 0, 1);
    }
  }

  function triggerBeat(x, y) {
    if (reducedMotion.matches) return;
    const hit = { x: x == null ? -1e9 : x, y: y == null ? -1e9 : y };
    for (let i = 0; i < letterStates.length; i++) {
      const st = letterStates[i];
      const r = st.el.getBoundingClientRect();
      const inside =
        hit.x >= r.left - 12 &&
        hit.x <= r.right + 12 &&
        hit.y >= r.top - 12 &&
        hit.y <= r.bottom + 12;
      st.beat = Math.max(st.beat, inside ? 1 : 0.62 - i * 0.06);
    }
    glState.beat = 1;

    // Ripple starts where the pointer is on the portrait; otherwise from the face
    if (canvas) {
      const r = canvas.getBoundingClientRect();
      if (
        hit.x >= r.left &&
        hit.x <= r.right &&
        hit.y >= r.top &&
        hit.y <= r.bottom
      ) {
        glState.beatX = clamp((hit.x - r.left) / r.width, 0.05, 0.95);
        glState.beatY = clamp(1 - (hit.y - r.top) / r.height, 0.05, 0.95);
      } else {
        glState.beatX = 0.5;
        glState.beatY = 0.66;
      }
    }

    footer.classList.remove("is-beat");
    void footer.offsetWidth;
    footer.classList.add("is-beat");
    window.clearTimeout(triggerBeat.timer);
    triggerBeat.timer = window.setTimeout(() => {
      footer.classList.remove("is-beat");
    }, 720);
  }

  letterStates.forEach((st) => {
    st.el.addEventListener("pointerdown", (event) => {
      triggerBeat(event.clientX, event.clientY);
    });
    st.el.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        const r = st.el.getBoundingClientRect();
        triggerBeat(r.left + r.width * 0.5, r.top + r.height * 0.5);
      }
    });
  });

  // -------------------------------------------------------------------------
  // 3. Pointer tracking + render loop (runs only while the footer is visible)
  // -------------------------------------------------------------------------
  function updateWomanPointer(clientX, clientY) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const ux = (clientX - r.left) / r.width;
    const uy = (clientY - r.top) / r.height;
    glState.targetMouseX = clamp(ux, 0, 1);
    glState.targetMouseY = clamp(1 - uy, 0, 1);
    glState.targetHover = ux >= 0 && ux <= 1 && uy >= 0 && uy <= 1 ? 1 : 0;
  }

  footer.addEventListener(
    "pointermove",
    (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
      updateLetterTargets();
      updateWomanPointer(event.clientX, event.clientY);
    },
    { passive: true }
  );

  footer.addEventListener(
    "pointerdown",
    (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
      updateLetterTargets();
      updateWomanPointer(event.clientX, event.clientY);
    },
    { passive: true }
  );

  footer.addEventListener(
    "pointerleave",
    () => {
      pointer.active = false;
      updateLetterTargets();
      glState.targetHover = 0;
    },
    { passive: true }
  );

  let inView = false;
  let rafId = 0;
  let lastFrame = 0;

  function updateLetters(now, dt) {
    const ease = 1 - Math.exp(-dt * 9);
    for (let i = 0; i < letterStates.length; i++) {
      const st = letterStates[i];
      const el = st.el;
      const r = el.getBoundingClientRect();

      st.prox = lerp(st.prox, st.tProx, ease);
      st.nx = lerp(st.nx, st.tNx, ease);
      st.ny = lerp(st.ny, st.tNy, ease);
      st.px = lerp(st.px, st.tPx, ease);
      st.beat *= Math.exp(-dt * 3.6);
      if (st.beat < 0.002) st.beat = 0;

      const hot = clamp(Math.max(st.prox * 0.95, st.beat), 0, 1);
      const idle = 0.5 + 0.34 * Math.sin(now * 0.00055 + i * 1.9);
      const p = clamp(lerp(idle, st.px, st.prox * 0.9), 0.07, 0.93);
      paintLetter(st, p, hot);

      el.style.setProperty("--tx", `${(st.nx * st.prox * 3.2).toFixed(2)}%`);
      el.style.setProperty(
        "--ty",
        `${(-(st.prox * 3.4 + st.beat * 6.0)).toFixed(2)}%`
      );
      el.style.setProperty("--ry", `${(st.nx * st.prox * 15).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${(-st.ny * st.prox * 11).toFixed(2)}deg`);
      el.style.setProperty(
        "--sc",
        (1 + st.prox * 0.035 + st.beat * 0.085).toFixed(4)
      );

      if (hot > 0.015 && r.width) {
        const blur = r.width * (0.035 + hot * 0.085);
        el.style.filter = `drop-shadow(0 0 ${blur.toFixed(1)}px rgba(255, 198, 98, ${(
          hot * 0.7
        ).toFixed(2)}))`;
      } else if (el.style.filter) {
        el.style.filter = "";
      }
    }
  }

  function tick(now) {
    rafId = 0;
    if (!inView) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;

    glState.time += dt;
    const ease = 1 - Math.exp(-dt * 7);
    glState.mouseX = lerp(glState.mouseX, glState.targetMouseX, ease);
    glState.mouseY = lerp(glState.mouseY, glState.targetMouseY, ease);
    glState.hover = lerp(glState.hover, glState.targetHover, 1 - Math.exp(-dt * 5));
    glState.beat *= Math.exp(-dt * 3.2);
    if (glState.beat < 0.002) glState.beat = 0;

    if (womanGL) womanGL.render(glState);
    updateLetters(now, dt);

    rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (rafId || reducedMotion.matches) return;
    lastFrame = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries[0].isIntersecting;
        footer.classList.toggle("is-inview", inView);
        if (inView) startLoop();
        else stopLoop();
      },
      { threshold: 0.04 }
    );
    observer.observe(footer);
  } else {
    inView = true;
    footer.classList.add("is-inview");
    startLoop();
  }
})();
