// The native host owns the launch target. No target address ever enters this page.
(() => {
  'use strict';
  const host = location.origin === 'https://splash.invalid' ? window.chrome?.webview : null;
  const stage = document.getElementById('stage');
  const send = key => host?.postMessage(key);
  let finished = false, scene, start, raf, position = 0;
  function finish(event) {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    document.documentElement.dataset.result = event;
    send(event);
  }
  function resize() {
    const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight);
    const scale = Math.min(devicePixelRatio || 1, Math.sqrt(6000000 / (width * height)));
    stage.width = Math.max(1, Math.floor(width * scale));
    stage.height = Math.max(1, Math.floor(height * scale));
    scene.draw(position);
  }
  function frame(now) {
    if (finished) return;
    if (start == null) {
      start = now;
      send('started');
    }
    position = Math.min((now - start) / 1000, scene.duration);
    scene.draw(position);
    if (position >= scene.duration) finish('ended');
    else raf = requestAnimationFrame(frame);
  }
  window.addEventListener('error', () => finish('failed'));
  window.addEventListener('unhandledrejection', () => finish('failed'));
  window.addEventListener('keydown', e => {
    if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); finish('skip'); }
  });
  stage.addEventListener('pointerdown', () => {
    if (host) finish('skip');
    else if (finished) { finished = false; start = null; raf = requestAnimationFrame(frame); }
  });
  async function boot() {
    await document.getElementById('logo').decode();
    if (finished) return;
    scene = window.DoubaoScene.create(stage);
    window.addEventListener('resize', resize);
    resize();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      scene.draw(scene.duration);
      return finish('reduced');
    }
    // The first 2.5 seconds use the canvas only. Leave a frame for the window
    // compositor before starting the clock and initializing the silk shaders.
    requestAnimationFrame(() => {
      if (finished) return;
      scene.draw(3.57);
      scene.draw(5.38);
      scene.draw(0);
      raf = requestAnimationFrame(frame);
    });
  }
  boot().catch(() => finish('failed'));
})();
