'use strict';
const $=id=>document.getElementById(id);
const key='tools.templates.v1';
let native=[],saved=[],favorites=[],editing=null,types={},values={},timer,busy=false,libraryReady=false;
const repoApi='https://api.github.com/repos/bmachadovr/tools/contents/templates/templates.json';
const newCategory='__new_category__';
const allowBaseCreation=false;
const allowBaseMaintenance=false;
const fixedTriggers=['Curiosidade','FOMO','Escassez','Urgência','Prova social','Antecipação','Aspiração','Economia','Segurança','Reciprocidade','Empatia','Autoridade','Benefício','Desejo','Oportunidade','Prevenção','Conquista','Recompensa','Transparência','Proximidade','Solução'];
const validTemplate=t=>t&&typeof t.id==='string'&&typeof t.title==='string'&&typeof t.message==='string'&&typeof t.category==='string';
const templateList=x=>Array.isArray(x)?x.filter(validTemplate):[];
const stringList=x=>Array.isArray(x)?x.filter(v=>typeof v==='string'):[];
const baseLibrary=()=>native;
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random();
const destination=()=>document.querySelector('input[name=destination]:checked').value;
function setDestination(value,locked=false){
  if(value==='base'&&!allowBaseCreation&&editing?.kind!=='base')value='personal';
  document.querySelectorAll('input[name=destination]').forEach(r=>{r.checked=r.value===value;r.disabled=locked||(r.value==='base'&&!allowBaseCreation)});updateDestinationNote();
}
function updateDestinationNote(){$('destination-note').textContent=destination()==='base'?'O modelo será publicado para todos os usuários. Requer autorização do GitHub.':'O modelo ficará em Meus templates, neste navegador.'+(!allowBaseCreation&&!editing?' Criação de templates base temporariamente indisponível.':'');$('save-template').textContent=destination()==='base'?'Publicar template base':'Salvar template';updateCategoryVisibility()}
const defaultTypes={cliente:'text',produto:'text',valor:'money',parcela:'money',prazo:'number',taxa:'percent',data:'date'};
const typeLabels={text:'Texto',money:'Moeda',number:'Número',percent:'Percentual',date:'Data'};
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const fieldsOf=s=>[...new Set([...s.matchAll(/\{\{([^{}\n]+)\}\}/g)].map(m=>m[1].trim()).filter(Boolean))];
const node=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
const btn=(txt,fn,cls)=>{const b=node('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b};
function status(s){$('status').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('status').textContent='',3200)}
function persist(){try{localStorage.setItem(key,JSON.stringify({saved,favorites}));return true}catch{status('Não foi possível salvar neste navegador.');return false}}
let recovered=0;
try{const data=JSON.parse(localStorage.getItem(key)||'{}');saved=templateList(data.saved);favorites=stringList(data.favorites);const old=templateList(data.baseChanges);for(const t of old){const id='custom-recovered-'+t.id;if(!saved.some(x=>x.id===id)){saved.push({...t,id});recovered++}if(favorites.includes(t.id)&&!favorites.includes(id))favorites.push(id)}if(old.length||stringList(data.baseDeleted).length)persist()}catch{}
function tab(t){document.querySelector('.layout').dataset.active=t;document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===t)))}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));
async function copy(s){if(!s.trim())return;try{await navigator.clipboard.writeText(s)}catch{const a=node('textarea');a.value=s;a.style.position='fixed';a.style.opacity='0';document.body.append(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch{}a.remove();if(!ok){status('Não foi possível copiar. Selecione o texto manualmente.');return}}status('Mensagem copiada.')}
function favorite(t){favorites=favorites.includes(t.id)?favorites.filter(x=>x!==t.id):[...favorites,t.id];persist();render()}
function requestToken(){
  const dialog=$('github-dialog'),form=$('github-form'),input=$('github-token');input.value='';
  return new Promise(resolve=>{
    let result=null;
    const close=()=>{input.value='';form.removeEventListener('submit',submit);$('github-cancel').removeEventListener('click',cancel);resolve(result)};
    const submit=e=>{e.preventDefault();const token=input.value.trim();if(!token.startsWith('github_pat_')){input.setCustomValidity('Use um token fine-grained do GitHub.');input.reportValidity();return}result=token;dialog.close()};
    const cancel=()=>dialog.close();
    input.setCustomValidity('');input.oninput=()=>input.setCustomValidity('');
    form.addEventListener('submit',submit);$('github-cancel').addEventListener('click',cancel);dialog.addEventListener('close',close,{once:true});dialog.showModal();input.focus();
  });
}
function decodeLibrary(data){
  if(data.encoding!=='base64'||typeof data.content!=='string'||typeof data.sha!=='string')throw Error('Resposta inesperada do GitHub.');
  const bytes=Uint8Array.from(atob(data.content.replace(/\s/g,'')),c=>c.charCodeAt(0));
  const list=JSON.parse(new TextDecoder().decode(bytes));
  if(!Array.isArray(list)||!list.every(validTemplate)||new Set(list.map(t=>t.id)).size!==list.length)throw Error('Biblioteca pública inválida. Nenhuma alteração feita.');
  return list;
}
function encodeLibrary(list){
  const bytes=new TextEncoder().encode(JSON.stringify(list,null,2)+'\n');
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);
}
const signature=t=>t?JSON.stringify([t.id,t.category,t.title,t.strategy||'',t.message,t.fields||{}]):'';
function mutateLibrary(latest,id,replacement,expected){
  const current=latest.find(t=>t.id===id);
  if(signature(current)!==signature(expected))throw Error('Este template mudou no GitHub. A biblioteca foi atualizada; abra o modelo novamente antes de editar.');
  return replacement?(current?latest.map(t=>t.id===id?replacement:t):[...latest,replacement]):latest.filter(t=>t.id!==id);
}
async function publishBase(id,replacement,expected){
  if(busy||(expected?!allowBaseMaintenance:!allowBaseCreation))return false;
  busy=true;$('save-template').disabled=true;$('clear-fields').disabled=true;$('form').inert=true;
  let token;
  try{
    token=await requestToken();if(!token)return false;
    const headers={Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2026-03-10'};
    const r=await fetch(repoApi+'?ref=main',{headers,cache:'no-store',redirect:'error'});
    if(!r.ok)throw Error('GitHub recusou a consulta (HTTP '+r.status+'). Confira o token e o repositório.');
    const file=await r.json(),latest=decodeLibrary(file);
    native=latest;libraryReady=true;render();
    const next=mutateLibrary(latest,id,replacement,expected);
    const response=await fetch(repoApi,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},redirect:'error',body:JSON.stringify({message:replacement?(expected?'Atualiza template base':'Cria template base'):'Exclui template base',content:encodeLibrary(next),sha:file.sha,branch:'main'})});
    if(!response.ok)throw Error(response.status===409?'A biblioteca mudou durante o salvamento. Tente novamente.':'GitHub recusou a publicação (HTTP '+response.status+'). Confira as permissões de escrita.');
    native=next;libraryReady=true;render();status('Alteração publicada no GitHub. O Pages será atualizado automaticamente.');return true;
  }catch(e){status(e.message||'Falha na publicação. Nenhuma gravação foi confirmada.');return false}
  finally{token=null;busy=false;$('clear-fields').disabled=false;$('form').inert=false;updateSaveState()}
}
async function removeTemplate(t,isBase){
  if(busy||(isBase&&!allowBaseMaintenance))return;
  if(!confirm(isBase?'Excluir este template da biblioteca pública para todos os usuários?':'Excluir este template personalizado deste navegador?'))return;
  if(isBase){if(!await publishBase(t.id,null,t))return}
  else saved=saved.filter(x=>x.id!==t.id);
  favorites=favorites.filter(x=>x!==t.id);
  if(editing?.id===t.id)reset(false);
  const ok=persist();render();if(ok&&!isBase)status('Template excluído.');
}
function card(t,personal=false){
  const c=node('article','card'),h=node('div','card-head'),info=node('div');
  info.append(node('h3','',t.title),node('div','strategy',[personal?t.category:'',t.strategy||''].filter(Boolean).join(' · ')));
  const star=btn(favorites.includes(t.id)?'★':'☆',()=>favorite(t),'star'+(favorites.includes(t.id)?' on':''));
  star.setAttribute('aria-label',favorites.includes(t.id)?'Remover dos favoritos':'Adicionar aos favoritos');
  star.setAttribute('aria-pressed',String(favorites.includes(t.id)));h.append(info,star);
  const a=node('div','card-actions'),isBase=!saved.some(x=>x.id===t.id);
  const editButton=btn('Editar',()=>load(t,true,isBase)),deleteButton=btn('Excluir',()=>removeTemplate(t,isBase),'delete');
  if(isBase&&!allowBaseMaintenance){editButton.disabled=true;deleteButton.disabled=true;editButton.title=deleteButton.title='Manutenção dos templates base temporariamente indisponível.'}
  a.append(btn('Adaptar',()=>load(t,false)),editButton,deleteButton);
  a.append(btn(fieldsOf(t.message).length?'Preencher':'Copiar',()=>fieldsOf(t.message).length?load(t,false):copy(t.message),'primary'));
  c.append(h,node('div','message',t.message),a);return c;
}
const matches=(t,q)=>norm([t.title,t.strategy,t.category,t.message].join(' ')).includes(q);
function render(){
  const base=baseLibrary(),container=$('groups'),open=new Set([...container.querySelectorAll('details[open]')].map(d=>d.dataset.category)),q=norm($('search').value.trim());
  container.replaceChildren();
  const cats=[...new Set(base.map(t=>t.category))].sort((a,b)=>a.localeCompare(b,'pt-BR'));let hits=0;
  for(const category of cats){
    const group=base.filter(t=>t.category===category&&matches(t,q));if(!group.length)continue;
    hits+=group.length;const d=node('details');d.dataset.category=category;d.open=!!q||open.has(category);
    const sum=node('summary','',category);sum.append(node('small','',group.length));
    const inside=node('div','stack inside');group.forEach(t=>inside.append(card(t)));d.append(sum,inside);container.append(d);
  }
  if(!hits)container.append(node('p','empty',q?'Nenhum template encontrado.':'Nenhum template base disponível.'));
  $('count').textContent=base.length+' modelos';
  const pq=norm($('personal-search').value.trim()),fav=[...base,...saved].filter(t=>favorites.includes(t.id)),filteredFav=fav.filter(t=>matches(t,pq)),filteredSaved=saved.filter(t=>matches(t,pq));
  for(const [id,list] of [['favorites',filteredFav],['custom',filteredSaved]]){
    const el=$(id);el.replaceChildren();list.forEach(t=>el.append(card(t,true)));
    if(pq&&list.length)el.closest('details').open=true;
    if(!list.length)el.append(node('p','empty',pq?'Nenhum resultado para esta busca.':id==='favorites'?'Marque uma estrela para acessar mensagens aqui.':'Seus modelos personalizados aparecerão aqui.'));
  }
  $('fav-count').textContent=pq?filteredFav.length+'/'+fav.length:fav.length;
  $('custom-count').textContent=pq?filteredSaved.length+'/'+saved.length:saved.length;
  refreshOptions();
}
function options(select,items,placeholder,selected,allowNew=false){
  const first=node('option','',placeholder);first.value='';select.replaceChildren(first);
  for(const item of items){const o=node('option','',item);o.value=item;select.append(o)}
  if(allowNew){const o=node('option','','+ Nova categoria');o.value=newCategory;select.append(o)}
  select.value=selected&&[...select.options].some(o=>o.value===selected)?selected:'';
}
function selectedCategory(){return $('category').value===newCategory?$('new-category').value.trim():$('category').value.trim()}
function canSaveTemplate(){return !busy&&!!$('title').value.trim()&&!!selectedCategory()&&!!$('message').value.trim()&&($('title').value.length<=100)&&selectedCategory().length<=60&&(destination()!=='base'||(editing?.kind==='base'?allowBaseMaintenance:allowBaseCreation))}
function updateSaveState(){$('save-template').disabled=!canSaveTemplate()}
function updateCategoryVisibility(){const creating=$('category').value===newCategory;$('new-category-wrap').hidden=!creating;$('new-category').required=creating;updateSaveState()}
function refreshOptions(category=$('category').value,strategy=$('strategy').value){
  const cats=[...new Set(native.map(t=>t.category))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  if(category&&category!==newCategory&&!cats.includes(category))cats.push(category);
  const triggers=[...new Set([...fixedTriggers,...native.map(t=>t.strategy).filter(Boolean),...saved.map(t=>t.strategy).filter(Boolean),...(strategy?[strategy]:[])])].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  options($('category'),cats,'Selecione uma categoria',category,true);
  options($('strategy'),triggers,'Sem gatilho definido',strategy);
  updateCategoryVisibility();
}
$('category').addEventListener('change',updateCategoryVisibility);
$('form').addEventListener('input',updateSaveState);
$('form').addEventListener('change',updateSaveState);
$('search').addEventListener('input',render);
$('personal-search').addEventListener('input',render);
document.querySelectorAll('input[name=destination]').forEach(r=>r.addEventListener('change',updateDestinationNote));
function reset(go=true){
  editing=null;types=Object.create(null);values=Object.create(null);$('form').reset();$('new-category').value='';refreshOptions('','');setDestination('personal');
  $('editor-title').textContent='Criar template';refreshFields();if(go){tab('editor');$('title').focus()}
}
function load(t,edit=false,isBase=false){
  if(busy||(edit&&isBase&&!allowBaseMaintenance))return;
  editing=edit?{id:t.id,kind:isBase?'base':'personal',original:t}:null;
  types=Object.assign(Object.create(null),t.fields||{});values=Object.create(null);$('field-name').value='';
  $('title').value=t.title;$('new-category').value='';refreshOptions(t.category,t.strategy||'');$('message').value=t.message;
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
function refreshPreview(){const m=$('message').value,fs=fieldsOf(m);$('preview').textContent=m.replace(/\{\{([^{}\n]+)\}\}/g,(_,k)=>format(k.trim())??'['+k.trim()+']')||'Sua mensagem aparecerá aqui.';$('copy-preview').disabled=!m.trim()||fs.some(f=>format(f)===null);updateSaveState()}
function refreshFields(){const fs=fieldsOf($('message').value),wrap=$('fields');$('field-count').textContent=fs.length;wrap.replaceChildren();if(!fs.length)wrap.append(node('p','empty','Nenhum campo variável.'));for(const f of fs){const row=node('div','field-row'),lab=node('label','',f),sel=node('select'),inp=node('input');const id='field-'+fs.indexOf(f);inp.id=id;lab.htmlFor=id;types[f]=types[f]||defaultTypes[f]||'text';sel.setAttribute('aria-label','Tipo de '+f);for(const [k,v] of Object.entries(typeLabels)){const o=node('option','',v);o.value=k;sel.append(o)}sel.value=types[f];inp.type=types[f]==='date'?'date':'text';inp.inputMode=['money','number','percent'].includes(types[f])?'decimal':'text';inp.placeholder=types[f]==='money'?'Ex.: 1.500,00':types[f]==='percent'?'Ex.: 1,85':'Preencher '+f;inp.value=values[f]||'';sel.addEventListener('change',()=>{types[f]=sel.value;delete values[f];refreshFields()});inp.addEventListener('input',()=>{values[f]=inp.value;refreshPreview()});inp.addEventListener('blur',()=>{if(['money','number','percent'].includes(types[f])&&format(f)!==null){inp.value=format(f);values[f]=inp.value;refreshPreview()}});row.append(lab,sel,inp);wrap.append(row)}refreshPreview()}
$('copy-preview').addEventListener('click',()=>{if(!$('copy-preview').disabled)copy($('preview').textContent)});
$('form').addEventListener('submit',async e=>{
  e.preventDefault();if(!canSaveTemplate())return;
  const title=$('title').value.trim(),message=$('message').value;
  let category=selectedCategory();
  category=native.find(t=>norm(t.category)===norm(category))?.category||category;
  if(!title||!message.trim()||!category){status('Preencha título, categoria e mensagem.');return}
  const kind=editing?.kind||destination(),id=editing?.id||(kind==='base'?'base-':'custom-')+uid();
  const t={id,title,category,strategy:$('strategy').value.trim(),message,fields:Object.fromEntries(fieldsOf(message).map(f=>[f,types[f]||'text']))};
  if(kind==='base'){
    if(!confirm('Publicar este template base para todos os usuários? Não inclua dados pessoais ou de clientes.'))return;
    if(!await publishBase(id,t,editing?.original))return;
  }else{
    saved=editing?saved.map(x=>x.id===id?t:x):[...saved,t];
    if(persist())status('Template personalizado salvo neste navegador.');
  }
  editing={id,kind,original:t};setDestination(kind,true);refreshOptions(category,t.strategy);
  $('editor-title').textContent='Editar template '+(kind==='base'?'base':'personalizado');
  if(kind==='base'){$('search').value='';render();for(const d of $('groups').querySelectorAll('details'))if(d.dataset.category===category)d.open=true;tab('library')}
  else{$('personal-search').value='';render();$('custom').closest('details').open=true;tab('personal')}
});
async function init(){
  try{const r=await fetch('templates.json',{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);const list=await r.json();if(!Array.isArray(list)||!list.every(validTemplate))throw Error('Biblioteca inválida');if(!libraryReady){native=list;libraryReady=true;render()}if(recovered)status('Alterações locais anteriores preservadas em Meus templates. A base agora é pública.')}
  catch{render();status('Não foi possível carregar a biblioteca pública.')}
}
reset(false);render();init();