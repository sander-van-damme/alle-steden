import { searchLocations } from './location-model.js';

export function installLocationSearch(root, model, initial, onChange, onQuery = () => {}) {
  const input = root.querySelector('input'), panel = root.querySelector('.location-choices'), picked = root.querySelector('.location-picked');
  const disclosure = root.querySelector('.location-disclosure'), announcement = root.querySelector('.location-announcement');
  let keys = [...initial], resetFocus = false;
  const element = (tag,text='') => {
    const node = root.ownerDocument.createElement(tag); node.textContent = text; return node;
  };
  function close() {
    panel.hidden = true; disclosure.setAttribute('aria-expanded','false'); announcement.textContent = '';
  }
  function renderChosen() {
    picked.replaceChildren(...keys.map((key)=>{
      const entry = model.entries.get(key), li = element('li'), button = element('button',entry.name + ' ×');
      button.type = 'button'; button.dataset.clearLocation = key; button.setAttribute('aria-label','Verwijder ' + entry.name);
      li.append(button); return li;
    }));
    picked.hidden = !keys.length;
  }
  function renderChoices() {
    const groups = searchLocations(model, input.value);
    panel.replaceChildren(...groups.map(([title,entries])=>{
      const group = element('section'), name = element('h3',title), list = element('ul');
      list.setAttribute('role','list');
      for (const entry of entries) {
        const row = element('li'), control = element('button',entry.name);
        control.type = 'button'; control.dataset.locationChoice = entry.key;
        control.setAttribute('aria-pressed',String(keys.includes(entry.key)));
        control.setAttribute('aria-label', entry.name + (entry.kind==='area' ? ', streek' :
          entry.kind==='province' ? ', provincie' : entry.kind==='capital' ? ', hoofdstadregio' : ', stad'));
        if (entry.hint) control.append(element('small',entry.hint));
        row.append(control); list.append(row);
      }
      group.append(name,list); return group;
    }));
    if (!groups.length) panel.append(element('p','Geen locaties gevonden.'));
    panel.hidden = false;
    disclosure.setAttribute('aria-expanded','true');
    const total = groups.reduce((sum,[,items])=>sum+items.length,0);
    announcement.textContent = total ? total + (total===1 ? ' locatie: ' : ' locaties: ') + groups.map(([label])=>label).join(', ') + '.' : 'Geen locaties gevonden.';
  }
  function set(next, focus = true) {
    keys = [...next];
    input.value = '';
    if (focus) {
      resetFocus = true;
      input.focus({ preventScroll:true });
      resetFocus = false;
    }
    close(); renderChosen();
  }
  function choose(key, { replace = false, focus = true } = {}) {
    if (!model.entries.has(key)) return;
    const next = replace ? [key] : keys.includes(key) ? keys.filter((value)=>value!==key) :
      [...keys.filter((value)=>!value.startsWith('legacy:')),key];
    set(next, focus);
    onChange(keys);
  }
  root.addEventListener('location:choose',(event)=>choose(event.detail?.key,{replace:event.detail?.replace===true,focus:false}));
  input.addEventListener('focus',()=>{ if(!resetFocus) renderChoices(); });
  disclosure.addEventListener('click',()=>{ if(panel.hidden) renderChoices(); else close(); });
  input.addEventListener('click',()=> { if(panel.hidden) renderChoices(); });
  input.addEventListener('input',()=>{ renderChoices(); onQuery(input.value); });
  root.addEventListener('click',(event)=>{
    const item = event.target.closest('[data-location-choice], [data-clear-location]');
    if (item) choose(item.dataset.locationChoice ?? item.dataset.clearLocation);
  });
  root.addEventListener('focusout',(event)=>{ if (!root.contains(event.relatedTarget)) close(); });
  root.addEventListener('keydown',(event)=>{
    const controls = [...panel.querySelectorAll('button')];
    if (event.key==='Escape') {
      if (!panel.hidden) { event.preventDefault(); input.focus(); close(); }
      return;
    }
    if (event.key==='Enter' && event.target===input && !panel.hidden && controls.length) {
      event.preventDefault(); choose(controls[0].dataset.locationChoice); return;
    }
    if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
    const index = controls.indexOf(event.target);
    if (event.target===input) {
      if (!event.key.startsWith('Arrow')) return;
      event.preventDefault();
      if(panel.hidden) renderChoices();
      (event.key==='ArrowUp' ? [...panel.querySelectorAll('button')].at(-1) : panel.querySelector('button'))?.focus();
    } else if (index>=0) {
      event.preventDefault();
      (event.key==='Home' ? controls[0] : event.key==='End' ? controls.at(-1) :
        controls[(index + (event.key==='ArrowDown' ? 1 : -1) + controls.length)%controls.length])?.focus();
    }
  });
  root.ownerDocument.addEventListener('pointerdown',(event)=>{ if(!root.contains(event.target)) close(); });
  renderChosen();
  return { set };
}
