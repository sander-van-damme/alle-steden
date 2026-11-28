const normalize = value => value.trim().normalize('NFKD').replace(/\p{M}/gu,'')
  .toLocaleLowerCase('nl-BE').replace(/[^\p{L}\p{N}]+/gu,' ').trim();

export function bindPlannerPlace(input, cities, { search, currentLocation, status, onEdit, onPick } = {}) {
  const root=input.closest('[data-planner-place]');
  const list=root.querySelector('[role=listbox]');
  const catalog=cities.map(city=>({city,names:[...new Set([city.name,city.slug,...(city.names??[])].map(normalize))]}));
  const exact=value=>{
    const matches=catalog.filter(({names})=>names.includes(normalize(value)));
    return matches.length===1 ? matches[0].city : undefined;
  };
  let timer, controller, generation=0, index=-1, choices=[], opened=false;
  function clearPending(){
    clearTimeout(timer); controller?.abort(); generation++;
  }
  function close(){
    opened=false; clearPending(); list.hidden=true; input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant'); choices=[]; index=-1;
  }
  function select(i){
    const choice=choices[i];
    if(!choice)return;
    if(choice.location){close(); currentLocation(); return;}
    input.value=choice.name; onPick?.(choice); close();
  }
  function render(data){
    index=-1; choices=data;
    list.replaceChildren(...choices.map((choice,i)=>{
      const li=document.createElement('li');
      li.id=list.id+'-'+i; li.setAttribute('role','option'); li.setAttribute('aria-selected','false');
      li.dataset.index=i; li.textContent=choice.name;
      if(choice.detail){const small=document.createElement('small'); small.textContent=choice.detail; li.append(small);}
      return li;
    }));
    input.removeAttribute('aria-activedescendant');
    list.hidden=!choices.length; input.setAttribute('aria-expanded',String(!list.hidden));
  }
  function update(){
    if(input.disabled)return;
    opened=true; clearPending();
    const value=input.value, key=normalize(value);
    const rank=names=>Math.min(...names.filter(n=>n.includes(key)).map(n=>(n.startsWith(key)?0:100)+n.length));
    const local=key ? catalog.filter(({names})=>names.some(name=>name.includes(key)))
      .sort((a,b)=>rank(a.names)-rank(b.names))
      .slice(0,4).map(({city})=>({name:city.name,city,detail:'Stad'})) : [];
    const first=currentLocation ? [{name:'Gebruik mijn huidige locatie',location:true}] : [];
    render([...first,...local]);
    if(!search || key.length<5 || exact(value))return;
    const token=generation;
    timer=setTimeout(async()=>{
      controller=new AbortController();
      try {
        const suggestions=await search(value,{signal:controller.signal});
        if(!opened || token!==generation)return;
        if(index>=0)return; // Do not replace an option whilst it has keyboard focus.
        render([...first,...local.slice(0,2),...suggestions.slice(0,4)]);
      } catch(error) {
        if(opened && token===generation && error.name!=='AbortError') status?.('Adressuggesties niet beschikbaar. Typ een stad of een volledig adres met postcode.');
      }
    },400);
  }
  function highlight(i){
    index=i;
    Array.from(list.children).forEach((li,n)=>li.setAttribute('aria-selected',String(i===n)));
    input.setAttribute('aria-activedescendant',list.children[i].id);
    list.children[i].scrollIntoView({block:'nearest'});
  }
  input.addEventListener('focus',update);
  input.addEventListener('input',event=>{onEdit?.(); if(!event.isComposing)update();});
  input.addEventListener('compositionend',update);
  input.addEventListener('keydown',event=>{
    if(event.isComposing)return;
    if(event.key==='Escape' && opened){event.preventDefault();close();return;}
    if(event.key==='Tab'){close();return;}
    if(event.key==='Enter' && !list.hidden && index>=0){event.preventDefault();select(index);return;}
    if(!['ArrowDown','ArrowUp'].includes(event.key))return;
    if(list.hidden)update();
    if(!choices.length)return;
    event.preventDefault();
    const dir=event.key==='ArrowDown'?1:-1;
    highlight(index<0?(dir===1?0:choices.length-1):(index+dir+choices.length)%choices.length);
  });
  // Hold focus during a mouse choice, but leave touch scrolling intact.
  list.addEventListener('mousedown',event=>event.preventDefault());
  let blurTimer;
  input.addEventListener('blur',()=>{blurTimer=setTimeout(close,180);});
  input.addEventListener('focus',()=>clearTimeout(blurTimer));
  list.addEventListener('click',event=>{
    const item=event.target.closest('[data-index]');
    if(item){clearTimeout(blurTimer);select(Number(item.dataset.index));}
  });
  return { city:()=>exact(input.value),close };
}
