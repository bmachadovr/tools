'use strict';
const $=id=>document.getElementById(id);
const key='tools.templates.v1';
let native=[],baseChanges=[],baseDeleted=[],saved=[],favorites=[],editing=null,types={},values={},timer;
const validTemplate=t=>t&&typeof t.id==='string'&&typeof t.title==='string'&&typeof t.message==='string'&&typeof t.category==='string';
const templateList=x=>Array.isArray(x)?x.filter(validTemplate):[];
const stringList=x=>Array.isArray(x)?x.filter(v=>typeof v==='string'):[];
const baseLibrary=()=>{const merged=new Map(native.map(t=>[t.id,t]));baseChanges.forEach(t=>merged.set(t.id,t));return [...merged.values()].filter(t=>!baseDeleted.includes(t.id))};
const destination=()=>document.querySelector('input[name=destination]:checked').value;
function setDestination(value,locked=false){document.querySelectorAll('input[name=destination]').forEach(r=>{r.checked=r.value===value;r.disabled=locked});updateDestinationNote()}
function updateDestinationNote(){$('destination-note').textContent=destination()==='base'?'O modelo ficará na biblioteca Templates deste navegador.':'O modelo ficará em Meus templates, neste navegador.'}
const defaultTypes={cliente:'text',produto:'text',valor:'money',parcela:'money',prazo:'number',taxa:'percent',data:'date'};
const typeLabels={text:'Texto',money:'Moeda',number:'Número',percent:'Percentual',date:'Data'};
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const fieldsOf=s=>[...new Set([...s.matchAll(/\{\{([^{}\n]+)\}\}/g)].map(m=>m[1].trim()).filter(Boolean))];
const node=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
const btn=(txt,fn,cls)=>{const b=node('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b};
function status(s){$('status').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('status').textContent='',3200)}
function persist(){try{localStorage.setItem(key,JSON.stringify({saved,favorites,baseChanges,baseDeleted}));return true}catch{status('Não foi possível salvar neste navegador.');return false}}
try{const data=JSON.parse(localStorage.getItem(key)||'{}');saved=templateList(data.saved);favorites=stringList(data.favorites);baseChanges=templateList(data.baseChanges);baseDeleted=stringList(data.baseDeleted)}catch{}
function tab(t){document.querySelector('.layout').dataset.active=t;document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===t)))}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));
async function copy(s){if(!s.trim())return;try{await navigator.clipboard.writeText(s)}catch{const a=node('textarea');a.value=s;a.style.position='fixed';a.style.opacity='0';document.body.append(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch{}a.remove();if(!ok){status('Não foi possível copiar. Selecione o texto manualmente.');return}}status('Mensagem copiada.')}
function favorite(t){favorites=favorites.includes(t.id)?favorites.filter(x=>x!==t.id):[...favorites,t.id];persist();render()}
function removeTemplate(t,isBase){
  if(!confirm('Excluir este template '+(isBase?'base':'personalizado')+' deste navegador?'))return;
  if(isBase){baseChanges=baseChanges.filter(x=>x.id!==t.id);if(!baseDeleted.includes(t.id))baseDeleted.push(t.id)}
  else saved=saved.filter(x=>x.id!==t.id);
  favorites=favorites.filter(x=>x!==t.id);
  if(editing?.id===t.id)reset(false);
  const ok=persist();render();if(ok)status('Template excluído.');
}
function card(t,personal=false){
  const c=node('article','card'),h=node('div','card-head'),info=node('div');
  info.append(node('h3','',t.title),node('div','strategy',[personal?t.category:'',t.strategy||''].filter(Boolean).join(' · ')));
  const star=btn(favorites.includes(t.id)?'★':'☆',()=>favorite(t),'star'+(favorites.includes(t.id)?' on':''));
  star.setAttribute('aria-label',favorites.includes(t.id)?'Remover dos favoritos':'Adicionar aos favoritos');
  star.setAttribute('aria-pressed',String(favorites.includes(t.id)));h.append(info,star);
  const a=node('div','card-actions'),isBase=!saved.some(x=>x.id===t.id);
  a.append(btn('Adaptar',()=>load(t,false)),btn('Editar',()=>load(t,true,isBase)),btn('Excluir',()=>removeTemplate(t,isBase),'delete'));
  a.append(btn(fieldsOf(t.message).length?'Preencher':'Copiar',()=>fieldsOf(t.message).length?load(t,false):copy(t.message),'primary'));
  c.append(h,node('div','message',t.message),a);return c;
}
const matches=(t,q)=>norm([t.title,t.strategy,t.category,t.message].join(' ')).includes(q);
function render(){
  const base=baseLibrary(),container=$('groups'),open=new Set([...container.querySelectorAll('details[open]')].map(d=>d.dataset.category)),q=norm($('search').value.trim());
  container.replaceChildren();
  const cats=[...new Set(base.map(t=>t.category))];let hits=0;
  for(const category of cats){
    const group=base.filter(t=>t.category===category&&matches(t,q));if(!group.length)continue;
    hits+=group.length;const d=node('details');d.dataset.category=category;d.open=!!q||open.has(category);
    const sum=node('summary','',category);sum.append(node('small','',group.length));
    const inside=node('div','stack inside');group.forEach(t=>inside.append(card(t)));d.append(sum,inside);container.append(d);
  }
  if(!hits)container.append(node('p','empty',q?'Nenhum template encontrado.':'Nenhum template base. Crie um no editor.'));
  $('count').textContent=base.length+' modelos';
  const pq=norm($('personal-search').value.trim()),fav=[...base,...saved].filter(t=>favorites.includes(t.id)),filteredFav=fav.filter(t=>matches(t,pq)),filteredSaved=saved.filter(t=>matches(t,pq));
  for(const [id,list] of [['favorites',filteredFav],['custom',filteredSaved]]){
    const el=$(id);el.replaceChildren();list.forEach(t=>el.append(card(t,true)));
    if(pq&&list.length)el.closest('details').open=true;
    if(!list.length)el.append(node('p','empty',pq?'Nenhum resultado para esta busca.':id==='favorites'?'Marque uma estrela para acessar mensagens aqui.':'Seus modelos personalizados aparecerão aqui.'));
  }
  $('fav-count').textContent=pq?filteredFav.length+'/'+fav.length:fav.length;
  $('custom-count').textContent=pq?filteredSaved.length+'/'+saved.length:saved.length;
  $('categories').replaceChildren(...[...new Set([...cats,...saved.map(t=>t.category),'Outros'])].map(c=>{const o=node('option');o.value=c;return o}));
}
$('search').addEventListener('input',render);
$('personal-search').addEventListener('input',render);
document.querySelectorAll('input[name=destination]').forEach(r=>r.addEventListener('change',updateDestinationNote));
function reset(go=true){
  editing=null;types=Object.create(null);values=Object.create(null);$('form').reset();$('category').value='Outros';setDestination('personal');
  $('editor-title').textContent='Criar template';refreshFields();if(go){tab('editor');$('title').focus()}
}
function load(t,edit=false,isBase=false){
  editing=edit?{id:t.id,kind:isBase?'base':'personal'}:null;
  types=Object.assign(Object.create(null),t.fields||{});values=Object.create(null);$('field-name').value='';
  $('title').value=t.title;$('category').value=t.category;$('strategy').value=t.strategy||'';$('message').value=t.message;
  setDestination(edit&&isBase?'base':'personal',edit);
  $('editor-title').textContent=edit?'Editar template '+(isBase?'base':'personalizado'):'Adaptar template';refreshFields();tab('editor');$('title').focus();
}
$('clear-fields').addEventListener('click',()=>reset());
function insertField(name,type){name=name.trim().replace(/[{}\n]/g,'').trim();if(!name)return;const m=$('message'),start=m.selectionStart??m.value.length,end=m.selectionEnd??start;types[name]=type||types[name]||defaultTypes[name]||'text';m.setRangeText('{{'+name+'}}',start,end,'end');m.focus();refreshFields()}
for(const f of ['cliente','produto','valor','parcela','prazo','taxa','data'])$('quick-fields').append(btn('+ '+f,()=>insertField(f,defaultTypes[f])));
$('add-field').addEventListener('click',()=>{insertField($('field-name').value,$('field-type').value);$('field-name').value=''});
$('field-name').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('add-field').click()}});
$('message').addEventListener('input',refreshFields);
function parseBr(s){s=s.trim().replace(/\s|R\$|%/g,'');if(!s)return NaN;if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');return /^-?\d+(?:\.\d+)?$/.test(s)?Number(s):NaN}
function format(f){const v=(values[f]||'').trim(),t=types[f]||defaultTypes[f]||'text';if(!v)return null;if(t==='money'||t==='percent'||t==='number'){const n=parseBr(v);if(!Number.isFinite(n))return null;if(t==='money')return n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});return n.toLocaleString('pt-BR',{maximumFractionDigits:6})+(t==='percent'?'%':'')}if(t==='date'){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return null;return v.split('-').reverse().join('/')}return v}
function refreshPreview(){const m=$('message').value,fs=fieldsOf(m);$('preview').textContent=m.replace(/\{\{([^{}\n]+)\}\}/g,(_,k)=>format(k.trim())??'['+k.trim()+']')||'Sua mensagem aparecerá aqui.';$('copy-preview').disabled=!m.trim()||fs.some(f=>format(f)===null)}
function refreshFields(){const fs=fieldsOf($('message').value),wrap=$('fields');$('field-count').textContent=fs.length;wrap.replaceChildren();if(!fs.length)wrap.append(node('p','empty','Nenhum campo variável.'));for(const f of fs){const row=node('div','field-row'),lab=node('label','',f),sel=node('select'),inp=node('input');const id='field-'+fs.indexOf(f);inp.id=id;lab.htmlFor=id;types[f]=types[f]||defaultTypes[f]||'text';sel.setAttribute('aria-label','Tipo de '+f);for(const [k,v] of Object.entries(typeLabels)){const o=node('option','',v);o.value=k;sel.append(o)}sel.value=types[f];inp.type=types[f]==='date'?'date':'text';inp.inputMode=['money','number','percent'].includes(types[f])?'decimal':'text';inp.placeholder=types[f]==='money'?'Ex.: 1.500,00':types[f]==='percent'?'Ex.: 1,85':'Preencher '+f;inp.value=values[f]||'';sel.addEventListener('change',()=>{types[f]=sel.value;delete values[f];refreshFields()});inp.addEventListener('input',()=>{values[f]=inp.value;refreshPreview()});inp.addEventListener('blur',()=>{if(['money','number','percent'].includes(types[f])&&format(f)!==null){inp.value=format(f);values[f]=inp.value;refreshPreview()}});row.append(lab,sel,inp);wrap.append(row)}refreshPreview()}
$('copy-preview').addEventListener('click',()=>{if(!$('copy-preview').disabled)copy($('preview').textContent)});
$('form').addEventListener('submit',e=>{
  e.preventDefault();
  const title=$('title').value.trim(),message=$('message').value,category=$('category').value.trim();
  if(!title||!message.trim()||!category){status('Preencha título, categoria e mensagem.');return}
  const kind=editing?.kind||destination(),id=editing?.id||(kind==='base'?'base-':'custom-')+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random());
  const t={id,title,category,strategy:$('strategy').value.trim(),message,fields:Object.fromEntries(fieldsOf(message).map(f=>[f,types[f]||'text']))};
  if(kind==='base'){
    baseChanges=[...baseChanges.filter(x=>x.id!==id),t];baseDeleted=baseDeleted.filter(x=>x!==id);
  }else{
    saved=editing?saved.map(x=>x.id===id?t:x):[...saved,t];
  }
  editing={id,kind};setDestination(kind,true);$('editor-title').textContent='Editar template '+(kind==='base'?'base':'personalizado');
  if(persist())status('Template '+(kind==='base'?'base':'personalizado')+' salvo neste navegador.');
  render();
  if(kind==='base'){ $('search').value='';render();for(const d of $('groups').querySelectorAll('details'))if(d.dataset.category===category)d.open=true;tab('library')}
  else{$('personal-search').value='';render();$('custom').closest('details').open=true;tab('personal')}
});
async function init(){try{const r=await fetch('templates.json');if(!r.ok)throw Error('HTTP '+r.status);native=await r.json();render()}catch{render();status('Não foi possível carregar a biblioteca nativa.')}}reset(false);render();init();