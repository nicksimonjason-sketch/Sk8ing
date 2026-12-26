// Teste de ponta a ponta da interface (Playwright). Uso: node tests/ui.js [pasta-das-capturas]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const A=path.join(__dirname,'../app/assets'),out=process.argv[2];
(async()=>{
 const b=await chromium.launch();
 async function abrir(o={}){
  const c=await b.newContext({viewport:{width:o.w||390,height:800},colorScheme:o.cor||'light',locale:'pt-BR',timezoneId:'America/Bahia'});
  const p=await c.newPage();p.erros=[];p.on('pageerror',e=>p.erros.push(e.message));p.on('console',m=>{if(/Content Security/.test(m.text()))p.erros.push(m.text())});
  await p.clock.setFixedTime(new Date('2026-12-24T18:00:00-03:00'));
  await c.route('**/*',r=>{const u=new URL(r.request().url());
   if(u.hostname==='app.test')return r.fulfill({path:path.join(A,u.pathname)});
   if(u.hostname==='api.open-meteo.com'){const t=[],x=[];for(let d=24;d<32;d++)for(let h=0;h<24;h++){t.push(`2026-12-${d}T${String(h).padStart(2,'0')}:00`);x.push(h===12?35:27)}return r.fulfill({json:{hourly:{time:t,temperature_2m:x,precipitation_probability:x,wind_speed_10m:x}},headers:{'access-control-allow-origin':'*'}})}
   if(u.hostname==='www.youtube.com'||u.hostname==='www.google.com')return r.fulfill({contentType:'text/html',body:'<body style="background:#334;color:#fff">'+u.hostname+u.pathname});
   return r.abort()});
  if(o.ini)await c.addInitScript(o.ini);
  await p.goto('https://app.test/index.html');return p}
 const foto=async(p,n)=>{if(out)await p.screenshot({path:`${out}/${n}.png`})};
 const p=await abrir();const q=s=>p.locator(s);const d=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('role')));
 const semRolagem=async()=>assert(await p.evaluate(()=>document.querySelector('main').scrollWidth<=innerWidth),'rolagem lateral');
 await p.waitForSelector('.tempo');assert.match(await q('.placa').innerText(),/sábado, 26 de dezembro/);assert.match(await q('.conclusao').innerText(),/Pode chover/);await foto(p,'1');
 assert.equal(await q('.lista .cartao').count(),9);
 for(const [f,n] of [['street',8],['bowl',3],['flat',2],['fav',0],['novos',9]]){await q(`[data-a=filtro][data-v=${f}]`).click();assert.equal(await q('.lista .cartao').count(),n,f)}
 await q('[data-a=filtro][data-v=todos]').click();await q('.lista [data-v=imbui]').click();
 await q('[data-a=proximo]').click();await q('[data-a=fav]').click();await q('[data-n="4"]').click();await q('textarea').fill('piso <b>liso</b> "ok"');
 let s=await d();assert.deepEqual(s.picos.imbui,{fav:true,nota:4,anot:'piso <b>liso</b> "ok"'});assert.equal(s.proximo.pico,'imbui');assert(await q('.mapa iframe').count());await semRolagem();await foto(p,'2');
 await q('[data-a=voltar]').click();assert.match(await q('h1').innerText(),/Pista do Imbuí/);
 await q('nav [data-v=manobras]').click();assert.equal(await q('.linha').count(),29);await foto(p,'3');await semRolagem();
 for(const id of await p.evaluate(()=>MANOBRAS.map(m=>m.id))){await q(`.linha[data-v="${id}"]`).click();assert(await q('.passos li').count()>=4);await semRolagem();await q('[data-a=voltar]').click()}
 await q('.linha[data-v=ollie]').click();await q('.seg [data-s="1"]').click();assert.equal((await d()).manobras[0].status,1);await foto(p,'4');
 await q('.vid').last().click();assert.equal(await q('.player').count(),0);await p.evaluate(()=>{window.Nativo={navegar:(t,u)=>window.aberto=u}});await q('[data-a=assistir]').click();assert.match(await p.evaluate(()=>{delete window.Nativo;return aberto}),/embed\/hnqg_fkBkNM.*hl=pt-BR.*autoplay=1.*cc_lang_pref=pt/);await foto(p,'5');
 await q('nav [data-v=videos]').click();assert.equal(await q('.vid').count(),32);await foto(p,'6');
 for(const [f,n] of [['pt',25],['insta',5],['iq',7],['todas',32]]){await q(`[data-a=filtro][data-v=${f}]`).click();assert.equal(await q('.vid').count(),n,f)}
 // toda manobra tem videoaula, com as em português primeiro
 assert.deepEqual(await p.evaluate(()=>MANOBRAS.filter(m=>!m.videos.length||m.videos.map(video).some((v,i,l)=>i&&v.idioma==='PT'&&l[i-1].idioma==='EN')).map(m=>m.id)),[]);
 await q('.vid[data-v=yt-aOzaLK-yv_A]').click();assert.match(await q('.player iframe').getAttribute('src'),/embed\/aOzaLK-yv_A/);
 await q('nav [data-v=role]').click();await q('[data-a=novaSessao]').click();
 await q('[name=pico]').selectOption('usb');await q('[name=min]').fill('90');await q('[data-a=treino]').first().click();await foto(p,'7');await q('#folha .bt:not(.sec)').click();
 s=await d();assert.equal(s.sessoes.length,1);assert.equal(s.picos.usb.visitado,true);assert.deepEqual(s.sessoes[0].treino,['Ollie']);
 await q('[data-a=sugestao]').first().click();await q('[name=nome]').fill('No comply');await q('form[data-f=manobra] button').click();assert.equal((await d()).manobras.length,3);
 await q('[name=texto]').fill('3 picos novos');await q('form[data-f=meta] button').click();await q('[role=checkbox]').click();assert.equal((await d()).metas[0].feita,true);
 await q('main').evaluate(e=>e.scrollTop=0);await p.waitForTimeout(50);await foto(p,'8');await semRolagem();
 await q('[data-a=tirarMeta]').click();assert.equal((await d()).metas.length,0);await q('[data-a=desfazer]').click();assert.equal((await d()).metas.length,1);
 await q('[data-a=editarSessao]').click();await q('[data-a=apagarSessao]').click();assert.equal((await d()).sessoes.length,0);await q('[data-a=desfazer]').click();assert.equal((await d()).sessoes.length,1);
 await q('nav [data-v=picos]').click();await q('[data-a=novoPico]').click();await q('[name=nome]').fill('Quadra <img src=x>');await q('#folha .bt:not(.sec)').click();assert.equal(await q('h1').innerText(),'Quadra <img src=x>');
 await q('[data-a=apagarPico]').click();assert.equal((await d()).proprios.length,0);
 // backup: ida e volta, e arquivo inválido
 const copia=JSON.stringify(await d());await p.evaluate(()=>{D=VAZIO();salvar()});await p.evaluate(t=>receberBackup(t),copia);await q('#folha .bt:not(.sec)').click();assert.equal((await d()).sessoes.length,1);
 await p.evaluate(()=>receberBackup('{"a":1}'));assert(await q('#folha').isHidden());
 await p.reload();assert.equal((await d()).sessoes.length,1);assert.deepEqual(p.erros,[]);
 // o nome do autor só aparece no Sobre
 for(const t of ['picos','manobras','videos','role']){await q(`nav [data-v=${t}]`).click();assert(!/Salom|Sussuarana|sua base e|Perto da/i.test(await q('main').innerText()),t)}
 await q('[data-a=sobre]').click();assert.match(await q('main').innerText(),/Salomão Brito.*Todos os direitos reservados/s);await foto(p,'11');await q('[data-a=voltar]').click();await q('.sobre').scrollIntoViewIfNeeded();await foto(p,'12');
 // sábado depois das 18h pula pra semana seguinte
 assert.deepEqual(await p.evaluate(()=>[proximoSabado(new Date(2026,11,26,9)),proximoSabado(new Date(2026,11,26,18)),proximoSabado(new Date(2026,11,27,9))]),['2026-12-26','2027-01-02','2027-01-02']);
 // registros ilegíveis nunca são sobrescritos
 const r=await abrir({ini:()=>localStorage.setItem('role','{quebrado')});await r.locator('.lista [data-v=usb]').click();await r.locator('[data-a=fav]').click();assert.equal(await r.evaluate(()=>localStorage.getItem('role')),'{quebrado');
 const e=await abrir({cor:'dark',w:320});await foto(e,'9');await e.locator('nav [data-v=role]').click();assert(await e.evaluate(()=>document.querySelector('main').scrollWidth<=innerWidth),'rolagem 320');await foto(e,'10');
 await b.close();console.log('interface: tudo certo');
})().catch(e=>{console.error(e);process.exit(1)});
