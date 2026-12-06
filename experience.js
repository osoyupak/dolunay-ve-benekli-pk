import modelParts from './model-parts.js';

const targetIds = ['leopard', 'vulture', 'handprint_leopard', 'handprint_vulture', 'catalhoyuk', 'dance'];
const aframeUrl = 'https://aframe.io/releases/1.6.0/aframe.min.js';
const mindUrl = 'https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-aframe.prod.js';
const scripts = new Map();
const assets = new Map();

function script(url) {
  if (!scripts.has(url)) {
    scripts.set(url, new Promise((resolve, reject) => {
      const element = document.createElement('script');
      element.src = url;
      element.onload = resolve;
      element.onerror = reject;
      document.head.append(element);
    }).catch(error => {
      scripts.delete(url);
      throw error;
    }));
  }
  return scripts.get(url);
}

function binary(key, paths, type) {
  if (!assets.has(key)) {
    assets.set(key, Promise.all(paths.map(async path => {
      const result = await fetch(path);
      if (!result.ok) throw Error(path);
      return result.arrayBuffer();
    })).then(async pieces => {
      const stream = new Blob(pieces).stream().pipeThrough(new DecompressionStream('gzip'));
      return URL.createObjectURL(new Blob([await new Response(stream).arrayBuffer()], { type }));
    }).catch(error => {
      assets.delete(key);
      throw error;
    }));
  }
  return assets.get(key);
}

function entity(tag, attributes = {}) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

function sceneModels(station, animal) {
  const vulture = animal === 'vulture';
  const prefix = vulture ? 'akbaba' : 'benekli';
  if (station === 0) return [[animal, 1, 0, 0, 0, prefix + '_intro']];
  if (station === 1) return [
    ['stone', .86, 0, 0, -.18, 'hand_stone_' + prefix],
    ['child', .49, -.43, 0, .05, 'cocuk_' + prefix + '_el_basma'],
    [animal, .45, .42, 0, .07, vulture ? 'akbaba_el' : 'benekli_hand_stone'],
  ];
  if (station === 2) return [['ground', 1.65, 0, -.08, 0], ['town', 1.52, 0, 0, 0]];
  return [
    ['child', .62, 0, 0, .16, 'cocuk_dans'],
    ['leopard', .68, -.54, 0, -.12, 'benekli_dans'],
    ['vulture', .58, .55, 0, -.12, 'akbaba_dans'],
  ];
}

function targetFor(station, animal) {
  if (station === 0) return animal;
  if (station === 1) return 'handprint_' + animal;
  return station === 2 ? 'catalhoyuk' : 'dance';
}

export function createExperience({ get, tr, button, soundFor, onClose }) {
  const scanner = get('scanner');
  const stage = get('scene');
  const status = get('scan-status');
  const actions = get('scan-actions');
  let current;
  let scene;
  let timer;
  let stampTimer;
  let stamps = [];
  const instruction = new Audio();
  let generation = 0;
  const mixers = [];

  function dispose() {
    generation++;
    clearTimeout(timer);
    clearTimeout(stampTimer);
    stamps = [];
    const system = scene?.systems?.['mindar-image-system'];
    if (system?.controller && system.video?.srcObject) system.stop();
    else system?.video?.srcObject?.getTracks().forEach(track => track.stop());
    stage.replaceChildren();
    scene = null;
    mixers.splice(0);
  }

  function close(completed) {
    instruction.pause();
    dispose();
    current = null;
    scanner.hidden = true;
    onClose(completed);
  }

  function speak(id) {
    const path = soundFor(id);
    if (!path) return;
    instruction.src = path;
    instruction.play().catch(() => {});
  }

  function play() {
    if (stamps.length) {
      clearTimeout(stampTimer);
      for (const stamp of stamps) stamp.visible = false;
      stampTimer = setTimeout(() => { for (const stamp of stamps) stamp.visible = true; }, 4000);
    }
    for (const clip of mixers) {
      clip.reset().setLoop(window.AFRAME.THREE.LoopOnce, 1);
      clip.clampWhenFinished = true;
      clip.play();
    }
  }

  function menu(message, allowReading = false) {
    dispose();
    const id = targetFor(current.station, current.animal);
    const img = new Image();
    img.src = './' + id + '.webp';
    img.alt = tr('Taranacak kart', 'Card to scan');
    img.className = 'target-preview';
    stage.append(img);
    status.textContent = message ?? tr('Kamerayı açıp bu kartı tara veya 3B sahneyi ekranda incele.',
      'Open the camera and scan this card, or view the 3D scene on screen.');
    actions.replaceChildren(
      button(tr('Kamerayı aç', 'Open camera'), () => start(true)),
      button(tr('Ekranda aç', 'Open on screen'), () => start(false), true)
    );
    if (allowReading) {
      actions.replaceChildren(button(tr('Hikâyeye devam et', 'Continue story'), () => close(true)));
    }
  }

  async function start(camera) {
    dispose();
    const token = generation;
    const { station, animal } = current;
    const id = targetFor(station, animal);
    status.textContent = tr('3B sahne yükleniyor…', 'Loading 3D scene…');
    actions.replaceChildren();
    try {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) {
        menu(tr('Bu tarayıcıda 3B grafikler kullanılamıyor. Kartı inceleyip hikâyeye devam edebilirsin.',
          '3D graphics are unavailable in this browser. You can view the card and continue the story.'), true);
        return;
      }
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      if (camera && !navigator.mediaDevices?.getUserMedia) throw Error('Camera unavailable');
      await script(aframeUrl);
      if (camera) await script(mindUrl);
      const entries = sceneModels(station, animal);
      const [urls, targets] = await Promise.all([
        Promise.all(entries.map(([key]) => binary(key, modelParts[key], 'model/gltf-binary'))),
        camera ? binary('targets', ['./targets-00', './targets-01', './targets-02'], 'application/octet-stream') : null,
      ]);
      if (token !== generation) return;
      const root = entity('a-scene', {
        embedded: '', 'vr-mode-ui': 'enabled: false', 'device-orientation-permission-ui': 'enabled: false',
        renderer: 'alpha: true; colorManagement: true',
      });
      scene = root;
      const cameraNode = entity('a-camera', { position: camera ? '0 0 0' : '0 1.15 3.25',
        rotation: camera ? '0 0 0' : '-11 0 0', 'look-controls': 'enabled: false', 'wasd-controls': 'enabled: false' });
      root.append(cameraNode,
        entity('a-entity', { light: 'type: ambient; intensity: 1.45' }),
        entity('a-entity', { light: 'type: directional; intensity: 1.8', position: '-2 4 3' }));
      const content = entity('a-entity');
      let found = !camera;
      let shown = false;
      let remaining = entries.length;

      function update() {
        if (token !== generation || remaining) return;
        if (!found) {
          status.textContent = tr('Kartı kameraya göster.', 'Show the card to the camera.');
          return;
        }
        clearTimeout(timer);
        if (shown) {
          status.textContent = tr('Kart bulundu.', 'Card found.');
          return;
        }
        shown = true;
        status.textContent = station === 2
          ? tr('Yerleşimi farklı açılardan incelemek için çevir.', 'Rotate to explore the settlement.')
          : tr('Sahne hazır.', 'The scene is ready.');
        const options = [];
        if (station === 2) {
          let angle = 0;
          options.push(button(tr('Çevir', 'Rotate'), () => {
            angle += 45;
            content.object3D.rotation.y = angle * Math.PI / 180;
          }, true));
        } else if (station === 1) {
          options.push(button(tr('İz bırak', 'Make a print'), play, true));
        } else {
          if (station === 0 && animal === 'leopard') speak('12.2');
          play();
          options.push(button(tr('Tekrar oynat', 'Replay'), play, true));
        }
        options.push(button(tr('Hikâyeye devam et', 'Continue story'), () => close(true)));
        actions.replaceChildren(...options);
      }

      if (camera) {
        root.setAttribute('mindar-image', 'imageTargetSrc: ' + targets + '; autoStart: false; uiLoading: no; uiScanning: no; uiError: no');
        const anchor = entity('a-entity', { 'mindar-image-target': 'targetIndex: ' + targetIds.indexOf(id) });
        const stand = entity('a-entity', { position: '0 -.1 .03', rotation: '85 0 0', scale: '.65 .65 .65' });
        stand.append(content);
        anchor.append(stand);
        root.append(anchor);
        root.addEventListener('loaded', async () => {
          if (token !== generation) return;
          const system = root.systems['mindar-image-system'];
          try {
            await system.start();
            if (token !== generation) system.video?.srcObject?.getTracks().forEach(track => track.stop());
          } catch {
            if (token === generation) menu(tr('Kamera açılamadı. Kamera iznini kontrol et veya sahneyi ekranda aç.',
              'The camera could not open. Check permissions or view the scene on screen.'));
          }
        }, { once: true });
        root.addEventListener('arReady', update, { once: true });
        root.addEventListener('arError', () => {
          if (token === generation) menu(tr('Kamera açılamadı. Sahneyi ekranda açabilirsin.',
            'The camera could not open. You can view the scene on screen.'));
        }, { once: true });
        anchor.addEventListener('targetFound', () => { found = true; update(); });
        anchor.addEventListener('targetLost', () => {
          found = false;
          status.textContent = tr('Kartı yeniden kameraya göster.', 'Show the card to the camera again.');
        });
      } else {
        root.append(entity('a-sky', { color: '#382947' }), content);
      }

      const { Box3, Vector3, AnimationMixer } = window.AFRAME.THREE;
      root.addEventListener('renderstart', () => {
        const tick = time => {
          if (token !== generation) return;
          for (const clip of mixers) clip.getMixer().update(Math.min((time - tick.last) / 1000 || 0, .05));
          tick.last = time;
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }, { once: true });
      entries.forEach(([key, size, x, y, z, animation], index) => {
        const holder = entity('a-entity', { position: x + ' ' + y + ' ' + z });
        const model = entity('a-entity', { 'gltf-model': 'url(' + urls[index] + ')' });
        model.addEventListener('model-loaded', event => {
          if (token !== generation) return;
          const mesh = event.detail.model;
          const box = new Box3().setFromObject(mesh);
          const span = box.getSize(new Vector3());
          const center = box.getCenter(new Vector3());
          const factor = size / Math.max(span.x, span.y, span.z, .001);
          mesh.scale.multiplyScalar(factor);
          mesh.position.sub(new Vector3(center.x, box.min.y, center.z).multiplyScalar(factor));
          if (key === 'stone') {
            const chosen = animal === 'vulture' ? 'akbaba_stamp' : 'benekli_stamp';
            mesh.traverse(node => {
              if (!node.name.endsWith('_stamp')) return;
              node.visible = false;
              if (node.name === chosen || node.name === 'cocuk_stamp') stamps.push(node);
            });
          }
          if (animation) {
            const track = mesh.animations.find(clip => clip.name === animation);
            if (track) mixers.push(new AnimationMixer(mesh).clipAction(track));
          }
          remaining--;
          update();
        }, { once: true });
        model.addEventListener('model-error', () => {
          if (token === generation) menu(tr('3B model yüklenemedi. Tekrar deneyebilirsin.',
            'The 3D model could not load. You can try again.'));
        }, { once: true });
        holder.append(model);
        content.append(holder);
      });
      stage.append(root);
      timer = setTimeout(() => {
        if (token === generation && (remaining || camera && !systemVideoReady())) {
          menu(tr('Sahne açılamadı. Tekrar deneyebilirsin.', 'The scene could not open. You can try again.'));
        }
      }, 25000);
      function systemVideoReady() {
        return root.systems['mindar-image-system']?.video?.readyState >= 2;
      }
    } catch {
      if (token === generation) menu(tr('Sahne açılamadı. Tekrar deneyebilirsin.',
        'The scene could not open. You can try again.'));
    }
  }

  get('stop').onclick = () => close(false);
  return {
    open(station, animal, title) {
      current = { station, animal };
      get('stop').textContent = tr('← Kitaba dön', '← Back to book');
      get('scan-title').textContent = title;
      scanner.hidden = false;
      menu();
      speak(['12.1', '20', '25', '27'][station]);
      get('stop').focus();
    },
    dispose,
  };
}
