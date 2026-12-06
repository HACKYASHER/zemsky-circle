"use strict";

window.ZemskyMotion = (() => {
  const preferenceKey = "zemsky-circle-motion";
  const systemPreference = matchMedia("(prefers-reduced-motion: reduce)");
  const toggle = document.querySelector("#motionToggle");
  const canvas = document.createElement("canvas");
  canvas.className = "scene-particles";
  canvas.setAttribute("aria-hidden", "true");
  const context = canvas.getContext("2d");

  let preference;
  try { preference = JSON.parse(localStorage.getItem(preferenceKey)); } catch {}
  let container, mode, observer, frame = 0, particles = [], width, height, lastTime;

  function enabled() {
    return typeof preference === "boolean" ? preference : !systemPreference.matches;
  }

  function resize() {
    if (!container || !context) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio || 1, 1.25);
    canvas.width = Math.max(1, Math.floor(width * scale));
    canvas.height = Math.max(1, Math.floor(height * scale));
    context.setTransform(scale, 0, 0, scale, 0, 0);
    const count = Math.min(40, Math.max(14, Math.round(width / 35)));
    particles = Array.from({length: count}, () => ({
      x: Math.random() * width, y: Math.random() * height,
      size: .7 + Math.random() * 1.9, speed: .3 + Math.random() * .9,
      phase: Math.random() * Math.PI * 2
    }));
  }

  function draw(timestamp) {
    if (!lastTime || timestamp - lastTime >= 32) {
      const step = lastTime ? Math.min((timestamp - lastTime) / 33, 2) : 1;
      lastTime = timestamp;
      const rising = mode === "dawn" || mode === "council";
      const wind = mode === "storm";
      context.clearRect(0, 0, width, height);
      for (const mote of particles) {
        mote.x += ((wind ? 2.1 : .25) + Math.sin(timestamp / 1700 + mote.phase) * .6) * step;
        mote.y += (rising ? -.5 : .9) * mote.speed * step;
        if (mote.x > width + 10) mote.x = -10;
        if (mote.x < -10) mote.x = width + 10;
        if (mote.y > height + 10) mote.y = -10;
        if (mote.y < -10) mote.y = height + 10;
        context.globalAlpha = .24 + .46 * mote.speed / 1.2;
        context.fillStyle = rising ? "#f4cb87" : "#e6f2fd";
        context.beginPath();
        context.ellipse(mote.x, mote.y, mote.size * (wind ? 2.4 : 1), mote.size * (wind ? .45 : 1), wind ? .23 : 0, 0, 2 * Math.PI);
        context.fill();
      }
      context.globalAlpha = 1;
    }
    frame = requestAnimationFrame(draw);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    observer?.disconnect();
    observer = null;
    canvas.remove();
  }

  function refresh() {
    stop();
    const active = enabled();
    document.documentElement.dataset.motion = active ? "on" : "off";
    toggle.setAttribute("aria-pressed", String(active));
    toggle.textContent = active ? "Анимации включены" : "Анимации выключены";
    document.documentElement.classList.toggle("motion-paused", document.hidden);
    if (!active || document.hidden || !container || !context) return;
    container.append(canvas);
    resize();
    observer = new ResizeObserver(resize);
    observer.observe(canvas);
    frame = requestAnimationFrame(draw);
  }

  toggle.addEventListener("click", () => {
    preference = !enabled();
    try { localStorage.setItem(preferenceKey, JSON.stringify(preference)); } catch {}
    refresh();
  });
  document.addEventListener("visibilitychange", refresh);
  systemPreference.addEventListener("change", refresh);

  return {
    stage(nextContainer, nextMode) {
      if (container === nextContainer && mode === nextMode) return;
      container = nextContainer;
      mode = nextMode;
      refresh();
    }
  };
})();
window.ZemskyMotion.stage(document.querySelector("#homeScreen"), "snow");
