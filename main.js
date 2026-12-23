'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const en = document.documentElement.lang === 'en';
const languageLink = $('.top .languages a');
const stage = $('.stage');
const stories = all('.chapter');
let active = 0;

const rotation = $('.rotation');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
// Auch bei reduzierter Bewegung wechseln die Inhalte. Nur die Effekte entfallen.
let paused = false;
let inView = true;
let timer;
let origin;

function watchVisibility(element, update) {
  if (!('IntersectionObserver' in window)) return;
  new IntersectionObserver(entries => {
    // Bei schnellen Tabwechseln zählt die letzte Sichtbarkeitsmeldung.
    update(entries[entries.length - 1].isIntersecting);
  }).observe(element);
}

// Beim Sprachwechsel bleiben die aktuelle Folie und das gewählte Projekt erreichbar.
function languageTarget() {
  const url = new URL(languageLink.href);
  if (active) url.searchParams.set('folie', active + 1);
  else url.searchParams.delete('folie');
  url.hash = location.hash;
  languageLink.href = url.href;
}
window.addEventListener('hashchange', languageTarget);

// Nach jedem manuellen oder automatischen Wechsel beginnt die Wartezeit von vorn.
function schedule() {
  clearTimeout(timer);
  if (paused || document.hidden || !inView || origin ||
      stage.querySelector('.chapter :focus-visible') || $('#nav').classList.contains('visible')) return;
  timer = setTimeout(() => turn(1, false), 10000);
}
function setPaused(value) {
  paused = value;
  rotation.classList.toggle('paused', paused);
  const label = en ? (paused ? 'Start slideshow' : 'Pause slideshow')
    : (paused ? 'Automatischen Wechsel starten' : 'Automatischen Wechsel pausieren');
  rotation.setAttribute('aria-label', label);
  rotation.title = label;
  schedule();
}
function turn(step, announce = true) {
  active = (active + step + stories.length) % stories.length;
  stories.forEach((s, i) => {
    s.inert = i !== active;
    s.setAttribute('aria-hidden', String(i !== active));
  });
  $('#current').textContent = String(active + 1).padStart(2, '0');
  stage.style.setProperty('--slide', active);
  languageTarget();
  if (announce) {
    const title = stories[active].querySelector('h1,h2').innerText.replaceAll('\n', ' ');
    $('#announcement').textContent = (active+1) + (en ? ' of ' : ' von ') + stories.length + '. ' + title;
  }
  schedule();
}
$('.control-wrap').hidden = false;
const initialSlide = Number(new URLSearchParams(location.search).get('folie'));
if (Number.isInteger(initialSlide) && initialSlide > 1 && initialSlide <= stories.length) turn(initialSlide - 1, false);
else languageTarget();
setPaused(paused);
rotation.addEventListener('click', () => setPaused(!paused));
document.addEventListener('visibilitychange', schedule);
window.addEventListener('pageshow', schedule);
stage.addEventListener('focusin', schedule);
stage.addEventListener('focusout', () => queueMicrotask(schedule));
watchVisibility(stage, visible => {
  if (inView === visible) return;
  inView = visible;
  schedule();
});
all('.controls [data-step]').forEach(button => button.addEventListener('click', () => turn(Number(button.dataset.step))));
stage.addEventListener('keydown', e => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  if (!e.target.closest('.controls')) return;
  e.preventDefault();
  turn(e.key === 'ArrowRight' ? 1 : -1);
});
stage.addEventListener('touchstart', event => {
  origin = event.touches.length === 1 ? event.touches[0] : null;
  clearTimeout(timer);
},{passive:true});
stage.addEventListener('touchend', event => {
  const start = origin;
  origin = null;
  if (start && event.changedTouches.length) {
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy)*1.6) return turn(dx < 0 ? 1 : -1);
  }
  schedule();
},{passive:true});
stage.addEventListener('touchcancel', () => { origin = null; schedule(); }, {passive:true});

// Alle Projekte stehen auch ohne Skript im Dokument.
const tabs = all('.cases a');
const panels = all('.case');
const tabbar = $('.cases');
const film = $('#meistro-film');
const playFilm = $('.play-film');

// Je Durchlauf leuchtet genau eine Route auf. Die SVG-Pfade bestimmen auch die Bahn der Kugel.
function setupFlow() {
  const figure = $('#automation .process');
  const toggleFlow = $('.flow-toggle');
  const nodes = all('.flow .step');
  const routes = all('.routes path');
  const channels = all('.flow .channel');
  const dot = $('.signal');
  const lengths = [];
  const duration = 5200;
  let visible = !('IntersectionObserver' in window);
  let stopped = false;
  let elapsed = 0;
  let lastTime;
  let frame;
  let lit;
  let route;

  function draw() {
    const time = elapsed % duration;
    const index = Math.floor(elapsed / duration) % channels.length;
    const step = Math.floor(time / 900);
    const next = time >= 3880 && time < 4820 ? channels[index]
      : (time % 900 < 680 ? nodes[step] : undefined);
    if (lit !== next) {
      lit?.classList.remove('lit');
      next?.classList.add('lit');
      lit = next;
    }
    const destination = time >= 2580 && time < 3880 ? routes[index] : null;
    if (route !== destination) {
      route?.classList.remove('travelling');
      destination?.classList.add('travelling');
      dot.setAttribute('visibility', destination ? 'visible' : 'hidden');
      route = destination;
    }
    if (route && !motion.matches) {
      if (!lengths[index]) lengths[index] = route.getTotalLength();
      const progress = (time - 2580) / 1300;
      const {x,y} = route.getPointAtLength(lengths[index] * progress);
      dot.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
    }
  }
  function tick(now) {
    if (lastTime != null) elapsed += now - lastTime;
    lastTime = now;
    draw();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    lastTime = null;
    if (!stopped && visible && !document.hidden && !$('#automation').hidden) {
      frame = requestAnimationFrame(tick);
    }
    const label = en ? (stopped ? 'Play animation' : 'Pause animation')
      : (stopped ? 'Animation starten' : 'Animation pausieren');
    toggleFlow.classList.toggle('paused', stopped);
    toggleFlow.setAttribute('aria-label', label);
    toggleFlow.title = label;
  }
  watchVisibility(figure, inView => { visible = inView; sync(); });
  toggleFlow.hidden = false;
  toggleFlow.addEventListener('click', () => { stopped = !stopped; sync(); });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pageshow', sync);
  return () => {
    if ($('#automation').hidden) { elapsed = 0; draw(); }
    sync();
  };
}
const updateFlow = setupFlow();

// Das Stromangebot ist eine lokale Demo. Im Workflow teilen sich die
// letzten beiden Stationen einen Datenstrom und können einzeln gewählt werden.
function setupSequence(figure) {
  const panel = figure.closest('.case');
  const steps = Array.from(figure.querySelectorAll('[data-node]'));
  const toggle = figure.querySelector('.sequence-toggle');
  const next = figure.querySelector('.demo-next');
  const note = figure.querySelector('.sequence-note');
  const paths = Array.from(figure.querySelectorAll('.transfer path'));
  const packets = Array.from(figure.querySelectorAll('.packet'));
  const pages = Array.from(figure.querySelectorAll('.quote-scene'));
  const weekly = !!note;
  const details = steps.map((step,i) => {
    const text = weekly ? document.createElement('p') : pages[i];
    if (weekly) {
      text.textContent = step.dataset.detail;
      note.append(text);
    }
    text.id = panel.id + '-info-' + i;
    step.setAttribute('aria-describedby',text.id);
    return text;
  });

  // Das letzte automatische Bild zeigt beide Ergebnisse gleichzeitig.
  let summary;
  if (weekly) {
    summary = document.createElement('p');
    summary.textContent = en ? 'The report includes a decision for each ad and scripts for the next shoot.'
      : 'Für jede Anzeige gibt es eine Empfehlung. Die Skripte für den nächsten Dreh liegen bereit.';
    note.append(summary);
    note.hidden = false;
  } else {
    figure.querySelector('.quote-steps').hidden = next.hidden = false;
  }
  let current = 0;
  let stopped = false;
  let visible = !('IntersectionObserver' in window);
  let frame, timeout, startedAt;
  let elapsed = 0;
  function hold() {
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    if (startedAt != null) elapsed += performance.now() - startedAt;
    startedAt = null;
  }
  function show(index, combined = false) {
    hold();
    elapsed = 0;
    packets.forEach(packet => packet.setAttribute('visibility','hidden'));
    paths.forEach(path => path.classList.remove('moving'));
    current = (index + steps.length) % steps.length;
    figure.dataset.scene = current;
    figure.classList.toggle('complete',combined);
    steps.forEach((step,i) => {
      if (i===current) step.setAttribute('aria-current','step');
      else step.removeAttribute('aria-current');
      step.parentElement.classList.toggle('passed',i<current);
      details[i].classList.toggle('show',!combined && i===current);
    });
    if (weekly) {
      summary.classList.toggle('show',combined);
      paths.forEach((path,i) => path.classList.toggle('sent',i<3 ? i<current : combined || i+1===current));
    } else {
      next.querySelector('span').textContent = steps[current].dataset.action;
      next.setAttribute('aria-describedby',details[current].id);
    }
  }
  function advance() {
    if (!weekly) show(current+1);
    else if (current>=4) show(0);
    else show(current+1,current===3);
    scheduleStep();
  }
  function transfer() {
    const routes = current===3 ? paths.slice(3) : [paths[current]];
    const duration = current===3 ? 1100 : 650;
    routes.forEach(route => route.classList.add('moving'));
    if (motion.matches) {
      timeout = setTimeout(advance, Math.max(0, 1650 + duration - elapsed));
      return;
    }
    const lengths = routes.map(route => route.getTotalLength());
    routes.forEach((route,i) => {
      packets[i].setAttribute('visibility','visible');
    });
    function travel(time) {
      const t = Math.max(0,(time - startedAt + elapsed - 1650)/duration);
      if (t >= 1) return advance();
      routes.forEach((route,i) => {
        const {x,y} = route.getPointAtLength(lengths[i]*t);
        packets[i].setAttribute('transform','translate('+x+' '+y+')');
      });
      frame = requestAnimationFrame(travel);
    }
    travel(performance.now());
  }
  function scheduleStep() {
    if (stopped || !visible || document.hidden || panel.hidden) return;
    startedAt = performance.now();
    if (weekly && current<4) timeout = setTimeout(transfer,Math.max(0,1650-elapsed));
    else timeout = setTimeout(advance,Math.max(0,(weekly ? 3200 : 5400)-elapsed));
  }
  function sync() {
    hold();
    figure.classList.toggle('resting',stopped || !visible || document.hidden || panel.hidden);
    const label = en ? (stopped ? 'Play animation' : 'Pause animation')
      : (stopped ? 'Animation starten' : 'Animation pausieren');
    toggle.classList.toggle('paused', stopped);
    toggle.setAttribute('aria-label',label);
    toggle.title = label;
    scheduleStep();
  }
  function select(index) {
    show(index);
    sync();
  }
  next?.addEventListener('click',() => select(current+1));
  steps.forEach((step,i) => {
    step.addEventListener('click',() => select(i));
    step.addEventListener('keydown',e => {
      const target = {ArrowDown:i+1,ArrowRight:i+1,ArrowUp:i-1,ArrowLeft:i-1,Home:0,End:steps.length-1}[e.key];
      if (typeof target!=='number') return;
      e.preventDefault();
      select(target);
      steps[current].focus();
    });
  });
  toggle.addEventListener('click',() => { stopped=!stopped; sync(); });
  watchVisibility(figure, inView => { visible = inView; sync(); });
  window.addEventListener('pageshow',sync);
  document.addEventListener('visibilitychange',sync);
  toggle.hidden = false;
  show(0);
  return () => {
    if (panel.hidden && !stopped) show(0);
    sync();
  };
}
const sequences = all('[data-sequence]').map(setupSequence);

// Nur die Beispielwerte von Lead A ändern sich. Alle Angaben bleiben direkt auf der Seite.
function setupScoring() {
  const demo = $('#crm .scoring');
  const list = demo.querySelector('ol');
  const rows = Array.from(list.children);
  const pick = list.querySelector('.best-pick');
  const score = row => Number(row.querySelector('b').textContent);
  function rank() {
    const tops = rows.map(row => row.getBoundingClientRect().top);
    const total = Array.from(demo.querySelectorAll('input:checked'))
      .reduce((sum, answer) => sum + Number(answer.value), 0);
    demo.querySelector('[data-lead="A"] b').textContent = total;
    const sorted = rows.slice().sort((a,b) => score(b) - score(a));
    if (sorted.every((row,i) => row === list.children[i])) return;
    sorted[0].querySelector('b').before(pick);
    list.append(...sorted);
    if (motion.matches || !list.animate) return;
    rows.forEach((row,i) => {
      const dy = tops[i] - row.getBoundingClientRect().top;
      if (dy) row.animate([{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],
        {duration:280,easing:'ease-out'});
    });
  }
  demo.addEventListener('change',rank);
  window.addEventListener('pageshow',rank);
  rank();
}
setupScoring();

// Ohne JavaScript bleiben die nativen Bedienelemente verfügbar.
function showPoster() {
  film.controls = false;
  playFilm.hidden = false;
}
showPoster();
playFilm.addEventListener('click', () => {
  film.controls = true;
  playFilm.hidden = true;
  film.focus({preventScroll:true});
  film.play().catch(() => {
    // Bei blockiertem Start kann man die Browser-Steuerung direkt nutzen.
    film.controls = true;
  });
});
film.addEventListener('ended', () => {
  const restoreFocus = document.activeElement === film;
  film.load();
  showPoster();
  if (restoreFocus) playFilm.focus({preventScroll:true});
});
function choose(index) {
  panels.forEach((entry, i) => {
    if (i !== index && !entry.hidden) entry.querySelectorAll('video').forEach(video => video.pause());
    entry.hidden = i !== index;
    entry.classList.toggle('active', i === index);
    tabs[i].setAttribute('aria-selected', String(i === index));
    tabs[i].tabIndex = i === index ? 0 : -1;
  });
  updateFlow();
  sequences.forEach(update => update());
}
tabbar.setAttribute('role','tablist');
tabs.forEach((tab,i) => {
  tab.setAttribute('role','tab');
  tab.setAttribute('aria-controls',panels[i].id);
  panels[i].setAttribute('role','tabpanel');
  panels[i].setAttribute('aria-labelledby',tab.id);
  panels[i].tabIndex = 0;
  tab.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    choose(i);
    history.replaceState(null, '', tab.hash);
    languageTarget();
  });
  tab.addEventListener('keydown', e => {
    const target = {ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:tabs.length-1,' ':i}[e.key];
    if (typeof target !== 'number') return;
    e.preventDefault();
    const item = tabs[(target+tabs.length)%tabs.length];
    item.focus({preventScroll:true});
    item.click();
  });
});
function showTarget() {
  const target = location.hash === '#digitalisierung' ? '#projektmanagement' : location.hash;
  const idx = tabs.findIndex(tab => tab.hash === target);
  if (idx === -1) return;
  choose(idx);
  $('#projekte').scrollIntoView();
}
tabbar.hidden = false;
choose(0);
if (location.hash) {
  showTarget();
  // Beim ersten Laden springt der Browser nach der Tab-Auswahl noch zum
  // Artikelanker. Den sichtbaren Bereich nach dem Layout am Abschnitt ausrichten.
  const initialHash = location.hash;
  if (panels.some(panel => '#' + panel.id === initialHash)) {
    window.addEventListener('load', () => requestAnimationFrame(() => {
      if (location.hash === initialHash) $('#projekte').scrollIntoView({behavior:'instant'});
    }), {once:true});
  }
}
window.addEventListener('hashchange',showTarget);
// Beim erneuten Öffnen desselben Ankers entfällt das hashchange-Ereignis.
// Auch beim nativen Sprung bleiben Überschrift und Reiter über der Grafik.
if ('ResizeObserver' in window) {
  const heading = $('#work-title');
  new ResizeObserver(() => {
    const panel = panels.find(item => !item.hidden);
    if (panel && panel.offsetWidth) {
      panel.style.scrollMarginTop = (panel.offsetTop - heading.offsetTop + 22) + 'px';
    }
  }).observe(heading.parentElement);
}

const nav = $('#nav');
const toggle = $('.burger');
function menu(open) {
  const changed = nav.classList.contains('visible') !== open;
  nav.classList.toggle('visible',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',en ? (open ? 'Close menu' : 'Open menu') : (open ? 'Menü schließen' : 'Menü öffnen'));
  if (changed) schedule();
}
toggle.addEventListener('click', () => menu(!nav.classList.contains('visible')));
document.addEventListener('click',e => { if (!toggle.contains(e.target)) menu(false); });
document.addEventListener('focusin',e => { if (!toggle.contains(e.target) && !nav.contains(e.target)) menu(false); });
document.addEventListener('keydown',e => {
  if (!nav.classList.contains('visible')) return;
  if (e.key === 'Escape') {menu(false);toggle.focus();}
  if (e.key === 'Tab' && !e.shiftKey && e.target === toggle) {
    e.preventDefault();nav.querySelector('a').focus();
  }
});
window.matchMedia('(max-width: 719px)').addEventListener('change',()=>menu(false));
document.documentElement.classList.add('js');

if (navigator.clipboard?.writeText) {
  const copy = $('.copy-mail');
  let timer;
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText($('.email').textContent.trim());
      $('#copied').textContent = en ? 'Email address copied' : 'Adresse kopiert';
    } catch {
      const selection = window.getSelection();
      selection.removeAllRanges();
      const range = document.createRange();
      range.selectNodeContents($('.email').firstChild);
      selection.addRange(range);
      $('#copied').textContent = en ? 'Copy the selected email address' : 'Markierte Adresse kopieren';
    }
    timer = setTimeout(()=>{$('#copied').textContent = '';},2500);
  });
}
