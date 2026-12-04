import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { payment } from '../calculadora-credito/js/core/price.js';

const origin=process.env.TEST_URL||'http://127.0.0.1:8000/tools/';
const browsers={chromium,firefox,webkit};
const engine=process.env.TEST_BROWSER||'chromium';
const browser=await browsers[engine].launch({headless:true});
let checks=0;
function check(value,message){assert.ok(value,message);checks++}
async function visible(locator){await locator.waitFor({state:'visible'});checks++}
async function active(page,id){
  const tab=page.locator('#'+id);
  await page.waitForFunction(id=>document.getElementById(id)?.getAttribute('aria-selected')==='true',id);
  check(await tab.getAttribute('tabindex')==='0',id+' tabindex');
  check(await tab.evaluate(el=>el.classList.contains('active')),id+' active');
  const panel=page.locator('#'+await tab.getAttribute('aria-controls'));
  await visible(panel);
  const states=await page.locator('[role=tab]').evaluateAll(tabs=>tabs.map(t=>({
    selected:t.getAttribute('aria-selected')==='true',visible:!document.getElementById(t.getAttribute('aria-controls')).hidden,
    index:t.tabIndex
  })));
  check(states.filter(s=>s.selected).length===1,'exactly one selected');
  check(states.every(s=>s.selected===s.visible && s.index===(s.selected?0:-1)),'panel and tabindex synchronization');
}
async function noOverflow(page){check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow: '+page.url())}
async function newPage(viewport={width:1280,height:900}){
  const ctx=await browser.newContext({viewport,locale:'pt-BR',timezoneId:'America/Sao_Paulo'});
  await ctx.route('https://**/*',r=>r.abort()); // no external traffic or publication
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  return {ctx,page,errors};
}
async function navigate(page,path){await page.goto(new URL(path,origin).href,{waitUntil:'load'});}
const paths=['calculadora-credito/','calculadora-consorcio/','templates/'];
const expected=[6,3,3];

try {
  for(const width of [320,360,390,540,768,1024,1280,1440]){
    const {ctx,page,errors}=await newPage({width,height:900});
    try {
      await navigate(page,'');
      await noOverflow(page);
      for(let i=0;i<paths.length;i++){
        await page.locator('.suite-nav__links a').nth(i).click();
        await page.waitForURL('**/'+paths[i]);
        const tabs=page.locator('[role=tab]');
        check(await tabs.count()===expected[i],'tab count');
        check(await page.locator('.suite-nav [aria-current=page]').count()===1,'page indicator');
        await noOverflow(page);
        const ids=await tabs.evaluateAll(els=>els.map(t=>t.id));
        for(const id of ids){
          await page.locator('#'+id).click();
          await active(page,id);
          await noOverflow(page);
        }
        await page.keyboard.press('Home'); await active(page,ids[0]);
        await page.keyboard.press('ArrowLeft'); await active(page,ids.at(-1));
        await page.keyboard.press('ArrowRight'); await active(page,ids[0]);
        await page.keyboard.press('End'); await active(page,ids.at(-1));
        await page.keyboard.press('Tab');
        check(await page.evaluate(()=>{const t=document.querySelector('[role=tab][aria-selected=true]');return document.getElementById(t.getAttribute('aria-controls')).contains(document.activeElement)}),'focus in active panel');
        await page.keyboard.press('Shift+Tab');
        check(await page.evaluate(()=>document.activeElement===document.querySelector('[role=tab][aria-selected=true]')),'reverse focus');
        await page.locator('.suite-brand').click(); await page.waitForURL(origin);
      }
      check(errors.length===0,errors.join('\n'));
    } finally {await ctx.close();}
  }
  {
    const {ctx,page,errors}=await newPage({width:390,height:850});
    try {
      await navigate(page,paths[0]);
      for(const theme of ['white','black','color']){
        await page.locator('.theme-option[data-theme='+theme+']').click();
        check(await page.locator('body').getAttribute('data-theme')===theme,'theme');
        await page.locator('#credito-aba-1').click();await active(page,'credito-aba-1');
        await page.locator('#credito-aba-0').click();await active(page,'credito-aba-0');
      }
      await page.locator('[data-example=credit]').click();
      await page.locator('#simulate').click();
      await visible(page.locator('#simulationResult'));
      const amount=await page.locator('#simAmount').inputValue();
      await page.locator('#credito-aba-2').click();
      await page.locator('#credito-aba-0').click();
      check(await page.locator('#simAmount').inputValue()===amount,'credit form retained');
      await visible(page.locator('#simulationResult'));
      await page.locator('#simulationResult .offer-link').click();
      await active(page,'credito-aba-5');
      check(await page.locator('#sendWhatsApp').isDisabled(),'example WhatsApp blocked');
      check(await page.locator('#copyOffer').isDisabled(),'example copy blocked');

      await page.locator('#credito-aba-1').click();
      await page.locator('#pv').fill('37850,00');
      await page.locator('#pmt').fill(payment(37850,.0187,48).toFixed(2).replace('.',','));
      await page.locator('#n').fill('48');
      await page.locator('#portI').fill('1,20');
      await page.locator('#calculate').click();
      await visible(page.locator('#result'));
      check((await page.locator('#portOriginRate').innerText()).includes('1,87'),'rate recovered');
      await page.locator('#showEvolution').click();await visible(page.locator('#evolution'));
      await page.locator('#sendToUpdate').click();await active(page,'credito-aba-4');
      check((await page.locator('#upI').inputValue()).includes('1,87'),'rate copied');

      await page.locator('#credito-aba-2').click();
      for(const [id,value] of Object.entries({exBalance:'18000,00',exCurrentPayment:'900,00',exCurrentN:'24',exNewPayment:'850,00',exNewN:'24',exNewAmount:'18000,00'})) await page.locator('#'+id).fill(value);
      await page.locator('#exchange').click();await visible(page.locator('#exchangeResult'));
      check((await page.locator('#exAdjustedCurrentTotal').innerText()).includes('0,00'),'liquidated old balance');
      check((await page.locator('#exFinancialResult').innerText()).includes('1.200,00'),'liquidation economy');
      await page.locator('#exchangeResult .offer-link').click();await active(page,'credito-aba-5');
      check((await page.locator('#offerPreview').innerText()).includes('1.200,00'),'commercial result');
      check(!(await page.locator('#sendWhatsApp').isDisabled()),'real offer enabled');
      await page.locator('#credito-aba-0').click();
      await page.locator('#simulationResult .offer-link').click();await active(page,'credito-aba-5');
      check(await page.locator('#sendWhatsApp').isDisabled(),'older example remains blocked after real calculation');
      check((await page.locator('#offerPreview').innerText()).includes('EXEMPLO FICTÍCIO'),'example restored');
      await page.locator('#credito-aba-2').click();
      await page.locator('#exchangeResult .offer-link').click();await active(page,'credito-aba-5');
      check((await page.locator('#offerPreview').innerText()).includes('1.200,00'),'older real result restored');
      await page.locator('#credito-aba-2').click();await page.locator('#clearExchange').click();
      await page.locator('#credito-aba-5').click();
      check(await page.locator('#sendWhatsApp').isDisabled(),'cleared offer blocked');
      for(const [id,example,submit,result] of [['credito-aba-3','amortization','amortize','amortizationResult'],['credito-aba-4','future','calculateUpdateBalance','updatedBalanceResult']]){
        await page.locator('#'+id).click();await page.locator('[data-example='+example+']').click();await page.locator('#'+submit).click();await visible(page.locator('#'+result));
      }
      check(errors.length===0,errors.join('\n'));
    } finally {await ctx.close();}
  }
  {
    const {ctx,page,errors}=await newPage();
    try {
      await navigate(page,paths[1]);
      await page.locator('[data-example=comparar]').click();
      await page.locator('#form-comparar button[type=submit]').click();
      await visible(page.locator('#resultado-comparar .to-offer'));
      const carta=await page.locator('#c-carta').inputValue();
      await page.locator('#resultado-comparar .to-offer').click();await active(page,'tab-oferta');
      check((await page.locator('#o-previa').innerText()).trim().length>0,'proposal');
      check(await page.locator('#o-whatsapp').isDisabled(),'example WhatsApp blocked');
      await page.locator('#tab-comparar').click();check(await page.locator('#c-carta').inputValue()===carta,'comparison retained');
      await page.locator('#tab-patrimonio').click();await page.locator('#a-exemplo').click();
      await page.locator('#form-patrimonio button[type=submit]').click();
      await visible(page.locator('#resultado-patrimonio .to-offer'));
      const choices=page.locator('#resultado-patrimonio input[data-offer-scenario]');
      check(await choices.count()===3,'three scenarios');
      for(const c of await choices.all())await c.uncheck();
      check(await page.locator('#resultado-patrimonio .to-offer').isDisabled(),'empty selection blocked');
      await choices.first().check();
      await page.locator('#resultado-patrimonio .to-offer').click();await active(page,'tab-oferta');
      check(!(await page.locator('#o-imprimir').isDisabled()),'print enabled');
      const patrimonial=await page.locator('#o-previa').innerText();
      await page.locator('#tab-comparar').click();
      await page.locator('#resultado-comparar .to-offer').click();await active(page,'tab-oferta');
      check((await page.locator('#o-previa').innerText()).includes('COMPARAÇÃO DE ALTERNATIVAS'),'older comparison restored');
      await page.locator('#tab-patrimonio').click();
      await page.locator('#resultado-patrimonio .to-offer').click();await active(page,'tab-oferta');
      check((await page.locator('#o-previa').innerText())===patrimonial,'patrimonial selection restored');
      await page.emulateMedia({media:'print'});
      check(await page.locator('.suite-nav').isHidden(),'print nav hidden');
      check(await page.locator('.suite-tabs').isHidden(),'print tabs hidden');
      await page.emulateMedia({media:'screen'});
      check(errors.length===0,errors.join('\n'));
    } finally {await ctx.close();}
  }
  {
    const {ctx,page,errors}=await newPage();
    try {
      await navigate(page,paths[2]);
      await visible(page.locator('#groups details').first());
      await page.locator('#groups details summary').first().click();
      const base=page.locator('#groups details[open] .card').first();
      await visible(base);
      check(await base.getByRole('button',{name:'Editar',exact:true}).isDisabled(),'base edit disabled');
      check(await base.getByRole('button',{name:'Excluir',exact:true}).isDisabled(),'base delete disabled');
      await base.locator('.star').click();
      await page.locator('#templates-aba-personal').click();
      check((await page.locator('#fav-count').innerText())!=='0','favorite');
      await page.locator('#templates-aba-editor').click();
      check(await page.locator('input[name=destination][value=base]').isDisabled(),'base creation disabled');
      check(await page.locator('#save-template').isDisabled(),'required fields');
      await page.locator('#title').fill('Teste local de auditoria');
      await page.locator('#category').selectOption('__new_category__');
      await page.locator('#new-category').fill('Auditoria');
      await page.locator('#message').fill('Mensagem fictícia.');
      await page.locator('#templates-aba-library').click();await page.locator('#templates-aba-editor').click();
      check(await page.locator('#title').inputValue()==='Teste local de auditoria','draft retained');
      await page.locator('#save-template').click();await active(page,'templates-aba-personal');
      await visible(page.locator('#custom').getByText('Teste local de auditoria',{exact:true}));
      await page.reload();await page.locator('#templates-aba-personal').click();
      await page.locator('#custom').locator('..').locator('summary').click();
      const custom=page.locator('#custom .card').filter({hasText:'Teste local de auditoria'});
      await visible(custom);
      await custom.getByRole('button',{name:'Editar',exact:true}).click();await active(page,'templates-aba-editor');
      await page.locator('#title').fill('Teste editado');await page.locator('#save-template').click();
      const edited=page.locator('#custom .card').filter({hasText:'Teste editado'});
      await visible(edited);
      page.once('dialog',d=>d.accept());await edited.getByRole('button',{name:'Excluir',exact:true}).click();
      check(await edited.count()===0,'local delete');
      check(errors.length===0,errors.join('\n'));
    } finally {await ctx.close();}
  }
  for(let i=0;i<paths.length;i++){
    const {ctx,page,errors}=await newPage();
    try {
      await page.route('**/assets/tools-tabs.js*',r=>r.abort());
      await navigate(page,paths[i]);
      await visible(page.locator('.suite-tabs-fallback'));
      check(await page.locator('.suite-tabs').isHidden(),'fallback nav hidden');
      const states=await page.locator('.suite-tabs [role=tab]').evaluateAll(tabs=>tabs.map(t=>document.getElementById(t.getAttribute('aria-controls')).hidden));
      check(states.length===expected[i]&&states.every(x=>!x),'fallback linked panels only');
      if(i===0){await page.locator('[data-example=credit]').click();await page.locator('#simulate').click();await visible(page.locator('#simulationResult'));}
      if(i===2)await visible(page.locator('#groups details').first());
      check(errors.length===0,errors.join('\n'));
    } finally {await ctx.close();}
  }
  console.log(engine+': '+checks+' verificações aprovadas');
} finally { await browser.close(); }
