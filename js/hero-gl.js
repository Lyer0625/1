/* 关系棱镜 · 首屏 WebGL 真 3D 棱镜（三阶色阶赛璐璐描边）
   依据：Harada & Kodama, 2025 —— 二次元预期更贴 2D 赛璐璐，
        所以这里用 MeshToonMaterial 的三档明暗 + EdgesGeometry 勾线，
        而不是写实折射/PBR 材质。
   依赖：本地 js/vendor/three.module.min.js（MIT），不请求任何外部域名。
   降级：加载或 WebGL 上下文失败时，CSS 3D 棱镜原样保留。 */

import * as THREE from './vendor/three.module.min.js';

function gradientMap() {
  // 三阶色阶：暗面 / 中间调 / 亮面，硬边过渡 = 赛璐璐
  var data = new Uint8Array([78, 78, 78, 255, 168, 168, 168, 255, 246, 246, 246, 255]);
  var tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export function mountHeroPrism(sceneEl) {
  if (!sceneEl || sceneEl.classList.contains('gl-on') || sceneEl.dataset.glBusy) return;
  sceneEl.dataset.glBusy = '1';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canvas = document.createElement('canvas');
  canvas.className = 'hero-gl';
  canvas.setAttribute('aria-hidden', 'true');

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch (error) {
    return;
  }
  renderer.setClearColor(0x000000, 0);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(38, 1, .1, 60);
  camera.position.set(0, .25, 6.4);

  var ramp = gradientMap();
  function toon(hex) {
    return new THREE.MeshToonMaterial({ color: new THREE.Color(hex), gradientMap: ramp });
  }

  var stage = new THREE.Group();
  scene.add(stage);

  /* 三棱柱：与 CSS 版同一只棱镜 */
  var prismGeo = new THREE.CylinderGeometry(1.16, 1.16, 2.02, 3, 1);
  var prism = new THREE.Mesh(prismGeo, toon('#ffe4ea'));
  prism.rotation.set(.18, -.62, .06);
  stage.add(prism);

  var edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(prismGeo, 24),
    new THREE.LineBasicMaterial({ color: 0x33263d, transparent: true, opacity: .82 })
  );
  edges.rotation.copy(prism.rotation);
  edges.scale.setScalar(1.004);
  stage.add(edges);

  /* 三个侧面各给一档色，转起来才有「分色」感 */
  var faceTints = ['#ffc7cd', '#e8ddff', '#ffedc2'];
  var shells = faceTints.map(function (hex, i) {
    var shell = new THREE.Mesh(
      new THREE.CylinderGeometry(1.02, 1.02, 1.78, 3, 1, true),
      new THREE.MeshToonMaterial({
        color: new THREE.Color(hex),
        gradientMap: ramp,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: .72
      })
    );
    shell.rotation.set(.18, -.62 + i * 2.094, .06);
    stage.add(shell);
    return shell;
  });

  /* 环绕碎片：四维度的小晶体，用同一套色阶 */
  var shardColors = ['#e45a73', '#ffd980', '#a8e6cf', '#8ecbff', '#c7a8ff'];
  var shards = shardColors.map(function (hex, i) {
    var geo = new THREE.TetrahedronGeometry(.19, 0);
    var mesh = new THREE.Mesh(geo, toon(hex));
    var line = new THREE.LineSegments(new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: 0x33263d, transparent: true, opacity: .6 }));
    mesh.add(line);
    var a = (i / shardColors.length) * Math.PI * 2;
    mesh.userData = { a: a, r: 2.05 + (i % 2) * .34, y: -.5 + i * .3 };
    stage.add(mesh);
    return mesh;
  });

  var key = new THREE.DirectionalLight(0xfff2e6, 1.35);
  key.position.set(-3.2, 4.2, 4.4);
  scene.add(key);
  scene.add(new THREE.AmbientLight(0xffe9f0, .72));
  var rim = new THREE.DirectionalLight(0xffc9d6, .8);
  rim.position.set(3.6, -1.4, -2.6);
  scene.add(rim);

  var target = { rx: 0, ry: 0, spin: 0 };
  var current = { rx: 0, ry: 0 };

  function size() {
    var rect = sceneEl.getBoundingClientRect();
    var w = Math.max(240, Math.round(rect.width * 1.12));
    var h = Math.max(200, Math.round(rect.height * 1.16));
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function draw() {
    stage.rotation.y = current.ry;
    stage.rotation.x = current.rx;
    var t = performance.now() / 1000;
    var split = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hero-split')) || 0;
    target.spin += reduce ? 0 : .0042;
    prism.rotation.y = -.62 + target.spin;
    edges.rotation.y = prism.rotation.y;
    shells.forEach(function (shell, i) {
      shell.rotation.y = -.62 + target.spin + i * 2.094;
      shell.scale.setScalar(1 + split * .06 * (i + 1));
    });
    shards.forEach(function (mesh, i) {
      var d = mesh.userData;
      var a = d.a + t * (.24 + i * .05) + target.spin * .6;
      var spread = 1 + split * .5;
      mesh.position.set(Math.cos(a) * d.r * spread, d.y + Math.sin(t * .8 + i) * .16, Math.sin(a) * d.r * .5);
      mesh.rotation.set(t * .7 + i, t * .9 + i, t * .5);
    });
    renderer.render(scene, camera);
  }

  var running = false;
  var raf = null;
  function loop() {
    current.rx += (target.rx - current.rx) * .08;
    current.ry += (target.ry - current.ry) * .08;
    draw();
    raf = running ? window.requestAnimationFrame(loop) : null;
  }
  function play() {
    if (running || reduce) return;
    running = true;
    loop();
  }
  function pause() {
    running = false;
    if (raf !== null) window.cancelAnimationFrame(raf);
    raf = null;
  }

  size();
  draw();
  sceneEl.appendChild(canvas);
  sceneEl.classList.add('gl-on');

  if (!reduce) {
    sceneEl.addEventListener('pointermove', function (event) {
      var rect = sceneEl.getBoundingClientRect();
      var x = (event.clientX - rect.left) / Math.max(1, rect.width) - .5;
      var y = (event.clientY - rect.top) / Math.max(1, rect.height) - .5;
      target.ry = x * .9;
      target.rx = -y * .5;
    }, { passive: true });
    sceneEl.addEventListener('pointerleave', function () {
      target.ry = 0;
      target.rx = 0;
    }, { passive: true });
    play();
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) play(); else pause();
      });
    }, { threshold: .12 });
    io.observe(sceneEl);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pause(); else play();
  });
  window.addEventListener('resize', function () {
    size();
    if (reduce) draw();
  }, { passive: true });
}
