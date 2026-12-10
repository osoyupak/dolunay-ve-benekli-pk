import { createExperience } from './experience.js';

const get = id => document.getElementById(id);
const languageKey = 'playkubu.language';
const launchLanguage = new URLSearchParams(location.search).get('lang');
function isLanguage(value) {
  return value === 'tr' || value === 'en';
}
function savedLanguage() {
  try { return localStorage.getItem(languageKey); } catch { return null; }
}
let language = isLanguage(launchLanguage) ? launchLanguage : savedLanguage() === 'en' ? 'en' : 'tr';
const audio = get('narration');
const musicControl = get('music');
const music = new Audio();
music.preload = 'none';
music.loop = true;
music.volume = .1;
const narrationToggle = get('narration-toggle');
const narrationProgress = get('narration-progress');
const spread = get('spread');
const chapter = get('chapter');
const unityFonts = {
  '6536dec60cc2944d6b022dcb9b6f5e71': 'Temel',
  '693e98a2183e54894ac40f3362d64304': 'Caesar',
  'd1728ba5990034831bbe01f3a2578b70': 'Liberation',
  '51535e851d52f45859a8c7012aaf44a3': 'Tilt',
};
const stageNames = [
  ['Benekli ile tanış', 'Akbaba ile tanış', 'Meet Benekli', 'Meet the vulture'],
  ['Duvara el izi yap', 'Duvara el izi yap', 'Make a handprint', 'Make a handprint'],
  ['Çatalhöyük’ü keşfet', 'Çatalhöyük’ü keşfet', 'Explore Çatalhöyük', 'Explore Çatalhöyük'],
  ['Haydi dans edelim!', 'Haydi dans edelim!', 'Let’s dance!', 'Let’s dance!'],
];
const stops = new Map([[10, 0], [17, 1], [21, 2], [22, 3]]);
const selection = { animal: 'leopard', page: 0, completed: new Set() };
let data;
let loadFailed = false;
let openedStage;
const tr = (turkish, english) => language === 'tr' ? turkish : english;
const nameOf = animal => animal === 'vulture' ? tr('Akbaba', 'Vulture') : 'Benekli';
const stageName = (id, animal) => stageNames[id][(language === 'tr' ? 0 : 2) + (animal === 'vulture' ? 1 : 0)];

function button(title, onClick, quiet = false) {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = title;
  node.onclick = onClick;
  if (quiet) node.className = 'quiet';
  return node;
}

function leaf(content) {
  if (!content) return null;
  const node = document.createElement('article');
  node.className = 'leaf';
  if (content.art) {
    const img = new Image();
    img.src = content.art;
    img.alt = tr('Hikâye çizimi', 'Story illustration');
    node.append(img);
  }
  content.text.forEach((paragraph, index) => {
    if (!paragraph[language]) return;
    const p = document.createElement('p');
    p.textContent = paragraph[language];
    const box = content.layout?.[index];
    if (!box) {
      node.append(p);
      return;
    }
    const [left, top, width, height, size, color, horizontal, vertical, font] = box;
    const frame = document.createElement('div');
    frame.className = 'page-text';
    Object.assign(frame.style, {
      left: left + '%', top: top + '%', width: width + '%', height: height + '%',
      color, fontFamily: (unityFonts[font] || 'Temel') + ', Temel, sans-serif',
      fontSize: size + 'cqw', lineHeight: '1.15',
      textAlign: ({ 2: 'center', 4: 'right', 8: 'justify' })[horizontal] ?? 'left',
      justifyContent: ({ 512: 'center', 1024: 'flex-end' })[vertical] ?? 'flex-start',
    });
    frame.append(p);
    node.append(frame);
  });
  if (content.logos) {
    const logos = document.createElement('div');
    logos.className = 'logos';
    for (const path of content.logos) {
      const img = new Image();
      img.src = path;
      img.alt = '';
      logos.append(img);
    }
    node.append(logos);
  }
  return node;
}

function narrationFor(page) {
  const tracks = data.audio[language];
  const turkish = language === 'tr';
  if (page < 2) return tracks[turkish ? 'WelcomeAudiosTR' : 'WelcomeAudiosEN'][page];
  const alternateIndex = [11, 12, 18].indexOf(page);
  if (selection.animal === 'vulture' && alternateIndex >= 0) {
    return tracks[turkish ? 'turkishVultureClips' : 'englishVultureClips'][alternateIndex];
  }
  return tracks[turkish ? 'turkishAudioClips' : 'englishAudioClips'][page - 2];
}

function renderLanguage() {
  document.documentElement.lang = language;
  get('library').setAttribute('aria-label', tr('PlayKubu kütüphanesi', 'PlayKubu library'));
  get('parent-dashboard').textContent = tr('Ebeveyn paneli', 'Parent dashboard');
  get('language-switch').setAttribute('aria-label', tr('Dil', 'Language'));
  for (const option of get('language-switch').querySelectorAll('button')) {
    option.setAttribute('aria-pressed', String(option.dataset.language === language));
  }
  get('load-status').textContent = loadFailed
    ? tr('Kitap yüklenemedi. Sayfayı yenileyerek tekrar deneyebilirsin.', 'The book could not load. Refresh the page to try again.')
    : tr('Kitap açılıyor…', 'Opening the book…');
  get('page-navigation').setAttribute('aria-label', tr('Sayfalar', 'Pages'));
  spread.setAttribute('aria-label', tr('Kitap sayfaları', 'Book pages'));
  get('title').textContent = tr('Dolunay ve Benekli’nin Maceraları', 'The Adventures of Dolunay and Benekli');
  get('byline').textContent = tr('Yazan ve resimleyen İlayda Soyupak', 'Written and illustrated by İlayda Soyupak');
  get('previous').setAttribute('aria-label', tr('Önceki sayfa', 'Previous page'));
  get('next').setAttribute('aria-label', tr('Sonraki sayfa', 'Next page'));
  for (const direction of ['previous', 'next']) {
    get('edge-' + direction).setAttribute('aria-label', get(direction).getAttribute('aria-label'));
  }
  musicControl.setAttribute('aria-label', tr('Arka plan müziği', 'Background music'));
  syncNarrationControls();
  narrationProgress.setAttribute('aria-label', tr('Seslendirme ilerlemesi', 'Narration progress'));
  get('restart').textContent = tr('Başa dön', 'Start over');
  document.title = get('title').textContent + ' · PlayKubu';
}

function render({ autoplay = true } = {}) {
  const { animal, page, completed } = selection;
  const pages = animal === 'vulture' ? data.alternate : data.standard;
  renderLanguage();
  get('restart').hidden = page === 0;
  get('page-number').textContent = `${page + 1} / ${pages.length}`;
  spread.replaceChildren(...pages[page].map(leaf).filter(Boolean));
  spread.style.setProperty('--page-progress', (page / (pages.length - 1) * 100) + '%');
  const track = narrationFor(page);
  get('audio-controls').hidden = !track;
  if (track) {
    if (audio.getAttribute('src') !== track) audio.src = track;
    if (autoplay && !openedStage) playNarration();
  }
  if (!track && audio.hasAttribute('src')) {
    audio.removeAttribute('src');
    audio.load();
  }

  const station = stops.get(page);
  const required = station != null && !completed.has(station);
  get('previous').disabled = page === 0;
  get('next').disabled = page === pages.length - 1 || required;
  for (const direction of ['previous', 'next']) {
    get('edge-' + direction).hidden = get(direction).disabled;
  }
  chapter.hidden = station == null;
  if (station == null) return;
  get('chapter-title').textContent = station === 0
    ? tr('Kiminle tanışmak istersin?', 'Who would you like to meet?')
    : stageName(station, animal);
  get('chapter-note').textContent = tr('Hikâyeye devam etmek için kartı kameraya göster veya sahneyi ekranda aç.',
    'Scan the card or open the scene on screen to continue the story.');
  const scenes = station === 0 ? ['leopard', 'vulture'] : [animal];
  get('chapter-actions').replaceChildren(...scenes.map(choice => button(
    station === 0 ? nameOf(choice) : tr('Deneyimi aç', 'Open experience'),
    () => openExperience(station, choice)
  )));
}

function scrollBookToTop() {
  get('landscape-stage').scrollTo?.(0, 0);
  window.scrollTo(0, 0);
}

function turn(direction) {
  if ((direction < 0 ? get('previous') : get('next')).disabled) return;
  selection.page += direction;
  render();
  scrollBookToTop();
}

const experience = createExperience({ get, tr, button, soundFor(id) {
  return data.arPrompts?.[language]?.[id];
}, onClose(completed) {
  get('reader').hidden = false;
  const prior = openedStage;
  openedStage = null;
  if (completed) {
    if (prior.station === 0 && selection.animal !== prior.animal) {
      selection.completed.clear();
      selection.animal = prior.animal;
    }
    selection.completed.add(prior.station);
    selection.page++;
    render();
    scrollBookToTop();
  } else render({ autoplay: false });
  (chapter.hidden ? get('previous') : get('chapter-actions').querySelector('button'))?.focus();
} });

function openExperience(station, animal) {
  openedStage = { station, animal };
  audio.pause();
  get('reader').hidden = true;
  experience.open(station, animal, stageName(station, animal));
}

function syncNarrationControls() {
  narrationToggle.setAttribute('aria-label', audio.paused ? tr('Seslendirmeyi oynat', 'Play narration') : tr('Seslendirmeyi duraklat', 'Pause narration'));
  narrationToggle.querySelector('img').src = audio.paused ? './ui/play.png' : './ui/pause_button.png';
  narrationProgress.disabled = !Number.isFinite(audio.duration) || audio.duration <= 0;
  narrationProgress.value = narrationProgress.disabled ? 0 : 100 * audio.currentTime / audio.duration;
}
for (const event of ['play', 'pause', 'ended', 'timeupdate', 'durationchange', 'emptied']) {
  audio.addEventListener(event, syncNarrationControls);
}
function playNarration() {
  audio.play().catch(syncNarrationControls);
}

narrationToggle.onclick = () => {
  if (audio.paused) playNarration();
  else audio.pause();
};
narrationProgress.oninput = () => {
  if (!narrationProgress.disabled) audio.currentTime = Number(narrationProgress.value) * audio.duration / 100;
};
musicControl.onclick = async () => {
  if (!music.paused) music.pause();
  else await music.play().catch(() => {});
  musicControl.setAttribute('aria-pressed', String(!music.paused));
  musicControl.querySelector('img').src = music.paused ? './ui/muted.png' : './ui/mute_button.png';
};
function changeLanguage(value) {
  if (!isLanguage(value) || value === language) return;
  language = value;
  const url = new URL(location.href);
  url.searchParams.set('lang', language);
  history.replaceState(history.state, '', url);
  if (data && !openedStage) render();
  else renderLanguage();
}

get('language-switch').onclick = event => {
  const value = event.target.closest('button')?.dataset.language;
  if (!isLanguage(value)) return;
  try { localStorage.setItem(languageKey, value); } catch {}
  changeLanguage(value);
};
window.addEventListener('storage', event => {
  if (event.key === languageKey && !openedStage) changeLanguage(event.newValue);
});
renderLanguage();
get('previous').onclick = () => turn(-1);
get('next').onclick = () => turn(1);
get('edge-previous').onclick = () => turn(-1);
get('edge-next').onclick = () => turn(1);
get('restart').onclick = () => {
  selection.page = 0;
  selection.animal = 'leopard';
  selection.completed.clear();
  render();
  scrollBookToTop();
};
let touchStart;
spread.addEventListener('touchstart', event => {
  touchStart = event.changedTouches[0];
}, { passive: true });
spread.addEventListener('touchend', event => {
  if (!touchStart) return;
  const { clientX, clientY } = event.changedTouches[0];
  const rotated = window.matchMedia('(orientation: portrait) and (any-pointer: coarse)').matches;
  const dx = rotated ? clientY - touchStart.clientY : clientX - touchStart.clientX;
  const dy = rotated ? clientX - touchStart.clientX : clientY - touchStart.clientY;
  if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx > 0 ? -1 : 1);
  touchStart = null;
}, { passive: true });
window.addEventListener('keydown', event => {
  if (!data || openedStage || ['SELECT', 'AUDIO', 'BUTTON'].includes(document.activeElement?.tagName)) return;
  if (event.key === 'ArrowRight') turn(1);
  if (event.key === 'ArrowLeft') turn(-1);
});
window.addEventListener('pagehide', experience.dispose);

fetch('./story-data.json?v=reader-2').then(response => {
  if (!response.ok) throw Error('Story unavailable');
  return response.json();
}).then(story => {
  data = story;
  const tracks = story.music ?? [];
  musicControl.hidden = !tracks.length;
  if (tracks.length) music.src = tracks[Math.floor(Math.random() * tracks.length)];
  get('load-status').hidden = true;
  get('book').hidden = false;
  render();
}).catch(() => {
  loadFailed = true;
  renderLanguage();
});
