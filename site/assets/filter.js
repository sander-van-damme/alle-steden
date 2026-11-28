import { belgiumMapSize, pinTarget } from './belgium-map.js';

const map = document.querySelector('.directory-map');
const svg = map?.querySelector('.directory-map-svg');
const highlight = svg?.querySelector('[data-highlight-layer]');
const pinName = svg?.querySelector('[data-pin-name]');
const labelLayer = svg?.querySelector('[data-map-labels]');
const controls = map?.querySelector('.directory-map-controls');
const pins = new Map([...document.querySelectorAll('[data-city-pin]')].map(pin => [pin.dataset.cityPin, pin]));
const entries = [...document.querySelectorAll('.city-card')].map((card) => ({
  card, id: card.dataset.citySlug, name: card.querySelector('strong')?.textContent, link: card.querySelector('a'),
  pin: pins.get(card.dataset.citySlug),
}));
const byId = new Map(entries.map(entry => [entry.id, entry]));
const mapped = entries.filter(({ pin }) => pin);
for (const entry of mapped) {
  entry.dot = entry.pin.querySelector('.directory-pin-dot');
  entry.center = [Number(entry.dot.getAttribute('cx')), Number(entry.dot.getAttribute('cy'))];
  entry.tick = entry.pin.querySelector('.directory-pin-tick');
  entry.hit = entry.pin.querySelector('.directory-pin-hit');
}
const scales = [1, 1.6, 2.4, 3.6, 5.2];
let view = { x:0, y:0, ...belgiumMapSize }, level = 0;
let focused, hovered, emphasized, roving = mapped[0]?.id, labels = new Set();
let drag, cancelClick = false, cancelTimer, animation;
const context = document.createElement('canvas').getContext('2d');
const sizes = new Map();
const ns = 'http://www.w3.org/2000/svg';
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const unit = () => view.width / (svg.clientWidth || belgiumMapSize.width);
const inside = ([x, y], border=0) => x >= view.x + border && x <= view.x + view.width - border &&
  y >= view.y + border && y <= view.y + view.height - border;
const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

function paint() {
  const next = hovered ?? focused;
  if (emphasized !== next) {
    const old = byId.get(emphasized), entry = byId.get(next);
    old?.card.classList.remove('is-active');
    old?.pin?.classList.remove('is-active');
    entry?.card.classList.add('is-active');
    entry?.pin?.classList.add('is-active');
    emphasized = next;
  }
  if (!highlight) return;
  const entry = byId.get(next);
  if (entry?.center && inside(entry.center)) {
    const [x,y] = entry.center;
    highlight.setAttribute('transform', `translate(${x} ${y})`);
    highlight.dataset.pinHighlight = next;
    highlight.removeAttribute('hidden');
    if (!labels.has(next)) {
      const right = x <= view.x + view.width / 2;
      const scale = unit();
      pinName.textContent = entry.name;
      pinName.setAttribute('text-anchor', right ? 'start' : 'end');
      pinName.setAttribute('x', x + (right ? 23 : -23) * scale);
      pinName.setAttribute('y', clamp(y, view.y + 16*scale, view.y + view.height - 16*scale));
      pinName.removeAttribute('hidden');
    } else pinName.setAttribute('hidden', '');
  } else {
    highlight.setAttribute('hidden', '');
    delete highlight.dataset.pinHighlight;
    pinName?.setAttribute('hidden', '');
  }
}

function textWidth(name) {
  if (!sizes.has(name)) {
    if (context) context.font = '650 12px system-ui, sans-serif';
    sizes.set(name, (context?.measureText(name).width ?? 7*name.length) + 5);
  }
  return sizes.get(name);
}
function drawLabels() {
  animation = undefined;
  labels = new Set();
  if (!labelLayer || level < 2) { labelLayer?.replaceChildren(); paint(); return; }
  const scale = unit(), inset = 3*scale;
  const inView = mapped.filter(({center}) => inside(center, 7*scale));
  const markerBoxes = mapped.filter(({center}) => inside(center,-8*scale)).map(({center:[x,y]}) =>
    ({left:x-8*scale, right:x+8*scale, top:y-8*scale, bottom:y+8*scale}));
  const placed = [];
  const nodes = [];
  for (const {id,name,center:[x,y]} of inView) {
    const width = textWidth(name)*scale, pad=11*scale, vertical=9*scale;
    const preferred = x < view.x+view.width/2 ? [1,-1] : [-1,1];
    for (const side of preferred) {
      const start=x+side*pad;
      const area={left:side>0?start:start-width,right:side>0?start+width:start,top:y-vertical,bottom:y+vertical};
      if (area.left<view.x+inset || area.right>view.x+view.width-inset ||
          area.top<view.y+inset || area.bottom>view.y+view.height-inset ||
          markerBoxes.some(marker=>overlap(marker,area)) || placed.some(box=>overlap(box,area))) continue;
      const label=document.createElementNS(ns,'text');
      label.setAttribute('class','directory-map-label');
      label.setAttribute('data-label-city',id);
      label.setAttribute('x',start);
      label.setAttribute('y',y);
      label.setAttribute('text-anchor',side>0?'start':'end');
      label.textContent=name;
      placed.push(area);
      labels.add(id);
      nodes.push(label);
      break;
    }
  }
  labelLayer.replaceChildren(...nodes);
  paint();
}

function setView(x,y,resize=false) {
  view.x = clamp(x,0,belgiumMapSize.width-view.width);
  view.y = clamp(y,0,belgiumMapSize.height-view.height);
  svg.setAttribute('viewBox', [view.x,view.y,view.width,view.height].join(' '));
  if (resize) {
    const factor = 1 / scales[level], scale = unit();
    svg.style.setProperty('--pin-radius', 3.7*factor+'px');
    svg.style.setProperty('--visited-pin-radius', 6.3*factor+'px');
    svg.style.setProperty('--map-label-size', 12*scale+'px');
    pinName.style.fontSize = 14*scale+'px';
    highlight.querySelector('.directory-highlight-tick').setAttribute('transform',`scale(${1.2*scale})`);
    for (const entry of mapped) {
      entry.tick.setAttribute('transform',`translate(${entry.center.join(' ')}) scale(${factor})`);
      entry.hit.setAttribute('d','M'+pinTarget(entry.center,mapped,Math.max(10,22*scale))
        .map(vertex=>vertex.join(' ')).join('L')+'Z');
    }
  }
  if (animation===undefined) animation=requestAnimationFrame(drawLabels);
  paint();
}
function zoom(target) {
  target=clamp(target,0,scales.length-1);
  if (target===level) return;
  const center = byId.get(hovered ?? focused)?.center ?? [view.x+view.width/2,view.y+view.height/2];
  level=target;
  view.width=belgiumMapSize.width/scales[level];
  view.height=belgiumMapSize.height/scales[level];
  map.toggleAttribute('data-zoomed',level>0);
  controls.querySelector('[data-map-zoom="in"]').disabled=level===scales.length-1;
  controls.querySelector('[data-map-zoom="out"]').disabled=level===0;
  controls.querySelector('[data-map-zoom="reset"]').disabled=level===0;
  setView(center[0]-view.width/2,center[1]-view.height/2,true);
}
function movePin(entry, key) {
  if (mapped.length < 2) return;
  const index = mapped.indexOf(entry);
  const other = key === 'Home' ? mapped[0] : key === 'End' ? mapped.at(-1) :
    mapped[(index + (key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1) + mapped.length) % mapped.length];
  other?.pin.focus({preventScroll:true});
}

for (const entry of entries) {
  for (const target of [entry.link, entry.pin].filter(Boolean)) {
    target.addEventListener('pointerenter', (event) => { if (event.pointerType !== 'touch' && !drag?.moved) { hovered = entry.id; paint(); } });
    target.addEventListener('pointerleave', () => { if (hovered === entry.id) { hovered = undefined; paint(); } });
    target.addEventListener('focus', () => {
      focused = entry.id;
      if (target.matches(':focus-visible')) hovered = undefined;
      if (target === entry.pin) {
        if (roving !== entry.id) {
          byId.get(roving)?.pin?.setAttribute('tabindex', '-1');
          roving = entry.id;
          entry.pin.setAttribute('tabindex', '0');
        }
        if (level && !inside(entry.center, 14*unit())) setView(
          entry.center[0]-view.width/2,entry.center[1]-view.height/2);
      }
      paint();
    });
    target.addEventListener('blur', () => {
      if (focused === entry.id) focused = undefined;
      paint();
    });
  }
  entry.pin?.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      hovered = undefined;
      movePin(entry, event.key);
    } else if (event.key === 'Escape') {
      hovered = undefined;
      entries[0]?.link?.focus();
    } else if (['+','-','0'].includes(event.key)) {
      event.preventDefault();
      zoom(event.key==='0'?0:level+(event.key==='+'?1:-1));
    }
  });
}
map?.addEventListener('pointerleave', () => { hovered = undefined; paint(); });

if (svg && controls) {
  controls.querySelector('[data-map-zoom="out"]').disabled=true;
  controls.querySelector('[data-map-zoom="reset"]').disabled=true;
  controls.hidden=false;
  controls.addEventListener('click',({target}) => {
    const action=target.closest('[data-map-zoom]')?.dataset.mapZoom;
    if (action) {
      zoom(action==='reset' ? 0 : level+(action==='in'?1:-1));
      // Preserve keyboard focus when the pressed control becomes disabled.
      if (target.closest('button')?.disabled) controls.querySelector('button:not(:disabled)')?.focus();
    }
  });
  svg.addEventListener('pointerdown',event=>{
    if (!level || !event.isPrimary || event.button!==0) return;
    drag={id:event.pointerId, x:event.clientX, y:event.clientY, originX:view.x,originY:view.y,moved:false};
  });
  svg.addEventListener('pointermove',event=>{
    if (drag?.id!==event.pointerId) return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<5) return;
    if (!drag.moved) {
      drag.moved=true;
      svg.setPointerCapture(event.pointerId);
      map.setAttribute('data-grabbing','');
      hovered=undefined;
    }
    setView(drag.originX-dx*unit(),drag.originY-dy*unit());
  });
  function release(event) {
    if (drag?.id!==event.pointerId) return;
    if (drag.moved) {
      cancelClick=true;
      clearTimeout(cancelTimer);
      cancelTimer=setTimeout(()=>{cancelClick=false;},250);
    }
    drag=undefined;
    map.removeAttribute('data-grabbing');
  }
  svg.addEventListener('pointerup',release);
  svg.addEventListener('pointercancel',release);
  svg.addEventListener('click',event=>{
    if (cancelClick && event.detail>0) { cancelClick=false; event.preventDefault(); event.stopImmediatePropagation(); }
  },true);
  if ('ResizeObserver' in window) new ResizeObserver(()=>setView(view.x,view.y,true)).observe(svg);
  else setView(0,0,true);
}
