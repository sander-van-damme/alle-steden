import { mobilityIcon } from './planner-mobility.js';

const themes = [
  ['museum', 'Een museum op de route?'],
  ['nature', 'Even kijken waar het groen is…'],
  ['distance', 'De bochten aan elkaar knopen…'],
];

// Keep the live-region announcement stable. These frames illustrate the wait;
// they are not measured progress and never postpone showing a result.
export function routeLoader(status) {
  const doc = status.ownerDocument;
  const view = doc.defaultView;
  const visual = doc.createElement('div');
  visual.className = 'itinerary-loading';
  visual.hidden = true;
  visual.setAttribute('aria-hidden', 'true');
  const graphic = doc.createElement('span');
  const caption = doc.createElement('span');
  graphic.className = 'itinerary-loading-icon';
  visual.append(graphic, caption);
  status.after(visual);

  const reduced = view.matchMedia('(prefers-reduced-motion: reduce)');
  let introduction, rotation;
  function stop() {
    view.clearTimeout(introduction);
    view.clearInterval(rotation);
    visual.hidden = true;
    delete status.dataset.illustratedLoading;
  }
  function start(mode, label) {
    stop();
    const frames = [[mode === 'walk' ? 'walk' : 'cycle', 'We tekenen je route uit…'], ...themes];
    function render(index) {
      const [icon, message] = frames[index];
      visual.dataset.frame = icon;
      graphic.innerHTML = mobilityIcon(icon); // fixed application assets only
      caption.textContent = message;
    }
    introduction = view.setTimeout(() => {
      let frame = 0;
      render(frame);
      status.dataset.illustratedLoading = '';
      visual.hidden = false;
      if (reduced.matches) return;
      rotation = view.setInterval(() => {
        if (reduced.matches) {
          view.clearInterval(rotation);
          render(0);
          caption.textContent = label;
          return;
        }
        frame = (frame + 1) % frames.length;
        render(frame);
      }, 2600);
    }, 180);
  }
  return { start, stop };
}
