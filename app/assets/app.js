'use strict';
const $=s=>document.querySelector(s);
const TOKEN=($('meta[name=token]')||{}).content;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const novoId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const STATUS=['Quero aprender','Treinando','Dominada'];
const SUGESTOES=['ollie','pop-shove-it','frontside-180','backside-180','kickflip','heelflip','manual','50-50-grind','boardslide','drop-in','rock-to-fakie','axle-stall'];

/* ---------- Dados do usuário ---------- */
const VAZIO=()=>({v:1,picos:{},proprios:[],proximo:null,sessoes:[],manobras:[],metas:[]});
let podeSalvar=true;
function normalizar(d){
  if(!d||typeof d!=='object'||d.v!==1)throw new Error('formato');
  const L=x=>Array.isArray(x)?x.filter(o=>o&&typeof o==='object'):[],T=x=>x==null?'':String(x);
  const r={v:1,picos:{},proprios:[],proximo:null,sessoes:[],manobras:[],metas:[]};
  const n=(x,a,b)=>Math.min(b,Math.max(a,Math.round(Number(x)||0)));
  for(const [k,p] of Object.entries(d.picos||{}))if(p&&typeof p==='object')r.picos[k]={fav:!!p.fav,visitado:!!p.visitado,nota:n(p.nota,0,5),anot:T(p.anot)};
  r.proprios=L(d.proprios).filter(p=>p.nome).map(p=>({id:T(p.id)||novoId(),nome:T(p.nome),bairro:T(p.bairro),tipo:T(p.tipo),onde:T(p.onde),desc:T(p.desc)}));
  if(d.proximo&&d.proximo.pico)r.proximo={data:T(d.proximo.data),pico:T(d.proximo.pico)};
  r.sessoes=L(d.sessoes).filter(s=>/^\d{4}-\d\d-\d\d$/.test(s.data)).map(s=>({id:T(s.id)||novoId(),data:s.data,pico:T(s.pico),min:n(s.min,0,1440),treino:(Array.isArray(s.treino)?s.treino:[]).map(T),nota:T(s.nota)}));
  r.manobras=L(d.manobras).filter(m=>m.nome).map(m=>({id:T(m.id)||novoId(),nome:T(m.nome),cat:T(m.cat),status:n(m.status,0,2)}));
  r.metas=L(d.metas).filter(m=>m.texto).map(m=>({id:T(m.id)||novoId(),texto:T(m.texto),feita:!!m.feita}));
  return r;
}
function carregar(){
  let t;
  try{t=window.Nativo?Nativo.carregar(TOKEN):localStorage.getItem('role');if(window.Nativo&&t==null)throw 0;return t?normalizar(JSON.parse(t)):VAZIO()}
  catch(e){podeSalvar=false;return VAZIO()} // não sobrescreve um arquivo que não conseguiu ler
}
let D=carregar();
function salvar(){
  if(!podeSalvar){avisar('Seus registros não abriram. Nada novo está sendo salvo.');return false}
  const t=JSON.stringify(D);let ok=true;
  try{if(window.Nativo)ok=Nativo.salvar(TOKEN,t);else localStorage.setItem('role',t)}catch(e){ok=false}
  if(!ok)avisar('Não deu pra salvar. Confere o espaço livre do celular.');
  return ok;
}
const navegar=(url,t)=>window.Nativo?Nativo.navegar(TOKEN,url,t):window.open(url);
const fora=url=>window.Nativo?Nativo.fora(TOKEN,url):window.open(url);

/* ---------- Consultas ---------- */
const picos=()=>PICOS.concat(D.proprios.map(p=>({...p,meu:true,tags:[]})));
const pico=id=>picos().find(p=>p.id===id);
const reg=id=>D.picos[id]||{};
const mexer=id=>D.picos[id]=D.picos[id]||{};
const manobra=id=>MANOBRAS.find(m=>m.id===id);
const video=id=>VIDEOS.find(v=>v.id===id);
const minha=id=>D.manobras.find(m=>m.id===id);
const p2=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const deIso=s=>{const [a,m,d]=s.split('-').map(Number);return new Date(a,m-1,d)};
const dataBr=(s,o)=>deIso(s).toLocaleDateString('pt-BR',o||{weekday:'short',day:'numeric',month:'short'});
const dur=m=>m<60?`${m} min`:`${Math.floor(m/60)}h${m%60?p2(m%60):''}`;
function proximoSabado(agora=new Date()){
  const d=new Date(agora.getFullYear(),agora.getMonth(),agora.getDate());
  let f=(6-d.getDay()+7)%7;if(f===0&&agora.getHours()>=18)f=7;
  d.setDate(d.getDate()+f);return iso(d);
}
const escolhido=()=>D.proximo&&D.proximo.data===proximoSabado()?pico(D.proximo.pico):null;
const urlMapa=p=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([p.nome,p.onde,'Salvador, BA'].filter(Boolean).join(', '));
const urlMapaDentro=p=>'https://www.google.com/maps?output=embed&hl=pt-BR&q='+encodeURIComponent([p.nome,p.onde,'Salvador, BA'].filter(Boolean).join(', '));
function youtube(v){
  const u=new URL(v.url);if(!/youtube\.com$/.test(u.hostname))return null;
  const l=u.searchParams.get('list'),id=u.searchParams.get('v');
  const extra='playsinline=1&rel=0&hl=pt-BR';
  return l?{embed:`https://www.youtube.com/embed/videoseries?list=${l}&${extra}`}:{embed:`https://www.youtube.com/embed/${id}?${extra}`,capa:`https://i.ytimg.com/vi/${id}/mqdefault.jpg`};
}

/* ---------- Previsão do tempo (Open-Meteo, sem chave) ---------- */
let tempo=null,buscando=false;
try{tempo=JSON.parse(localStorage.getItem('tempo'))}catch(e){}
async function buscarTempo(){
  if(buscando||!navigator.onLine||(tempo&&tempo.sab===proximoSabado()&&Date.now()-tempo.em<36e5))return;
  buscando=true;
  try{
    const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=-12.97&longitude=-38.50&hourly=temperature_2m,precipitation_probability,wind_speed_10m&timezone=America%2FBahia&forecast_days=8');
    if(!r.ok)throw 0;
    const h=(await r.json()).hourly,sab=proximoSabado();
    const horas=[9,12,16].map(x=>{const i=h.time.indexOf(`${sab}T${p2(x)}:00`);if(i<0)throw 0;return{h:x,t:h.temperature_2m[i],c:h.precipitation_probability[i],v:h.wind_speed_10m[i]}});
    tempo={sab,em:Date.now(),horas};localStorage.setItem('tempo',JSON.stringify(tempo));
    const e=$('#tempo');if(e)e.innerHTML=htmlTempo();
  }catch(e){}
  buscando=false;
}
function htmlTempo(){
  if(!tempo||tempo.sab!==proximoSabado())return navigator.onLine?'':'<p>Sem internet: a previsão do tempo aparece quando a conexão voltar.</p>';
  const c=Math.max(...tempo.horas.map(x=>x.c)),v=Math.max(...tempo.horas.map(x=>x.v));
  const f=c>=60?'Chance alta de chuva: tem um plano B coberto?':c>=30?'Pode chover: confere de novo antes de sair.':v>=25?'Sem cara de chuva, mas com vento forte na orla.':'Tempo bom pro rolê.';
  return `<div class="tempo">${tempo.horas.map(x=>`<div>${x.h}h<b>${Math.round(x.t)}°</b>chuva ${Math.round(x.c)}%<br>vento ${Math.round(x.v)} km/h</div>`).join('')}</div><p class="conclusao">${f}</p>`;
}

/* ---------- Ícones ---------- */
const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const I={picos:svg('<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
 manobras:svg('<path d="M2 9l3 3h14l3-3"/><circle cx="8" cy="16.5" r="2"/><circle cx="16" cy="16.5" r="2"/>'),
 videos:svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 9.2v5.6l4.6-2.8z"/>'),
 role:svg('<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>'),
 volta:svg('<path d="M15 5l-7 7 7 7"/>'),
 play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13l10.5-6.5z"/></svg>'};
const ABAS={picos:'Picos',manobras:'Manobras',videos:'Videoaulas',role:'Meu rolê'};

/* ---------- Navegação ---------- */
let pilha=[{t:'picos'}];
const F={picos:'todos',manobras:'Todas',videos:'todas'};
const atual=()=>pilha[pilha.length-1];
function ir(v){$('#aviso').className='';atual().y=$('#tela').scrollTop;pilha.push(v);pintar();$('#tela').scrollTop=0;$('#tela').focus({preventScroll:true})}
function aba(t){$('#aviso').className='';pilha=t==='picos'?[{t}]:[{t:'picos'},{t}];pintar();$('#tela').scrollTop=0}
function voltar(){
  if(!$('#folha').hidden){fecharFolha();return true}
  if(pilha.length<2)return false;
  pilha.pop();pintar();$('#tela').scrollTop=atual().y||0;return true;
}
window.voltar=voltar;
function pintar(){
  const v=atual(),raizAba=(pilha.filter(x=>ABAS[x.t]).pop()||{}).t,tela=$('#tela'),y=tela.scrollTop;
  tela.innerHTML=TELAS[v.t](v);tela.scrollTop=y;
  $('#abas').innerHTML=Object.entries(ABAS).map(([k,n])=>`<button data-a="aba" data-v="${k}"${k===raizAba?' aria-current="page"':''}>${I[k]}${n}</button>`).join('');
  if(v.t==='picos')buscarTempo();
}
const barra=t=>`<div class="barra"><button data-a="voltar" aria-label="Voltar">${I.volta}</button><b>${esc(t)}</b></div>`;
const chips=(g,ops)=>`<div class="chips">${ops.map(([k,n])=>`<button class="chip" data-a="filtro" data-g="${g}" data-v="${k}" aria-pressed="${F[g]===k}">${n}</button>`).join('')}</div>`;

/* ---------- Telas ---------- */
const FP={todos:()=>1,street:p=>p.tags.includes('street')||/street|plaza/i.test(p.tipo),bowl:p=>p.tags.includes('bowl')||/bowl|park/i.test(p.tipo),flat:p=>p.tags.includes('flat')||/flat/i.test(p.tipo),fav:p=>reg(p.id).fav,novos:p=>!reg(p.id).visitado};
function cartaoPico(p){
  const r=reg(p.id);
  const s=[r.fav&&'<span class="selo">★ Favorito</span>',r.visitado&&'<span class="selo ok">Já andei</span>',r.nota&&`<span class="selo">Nota ${r.nota}/5</span>`].filter(Boolean).join('');
  return `<button class="cartao" data-a="pico" data-v="${esc(p.id)}">${p.foto?`<img src="${p.foto}" alt="${esc(p.alt)}">`:''}<div class="in"><h3>${esc(p.nome)}</h3><p class="suave">${esc([p.bairro,p.tipo].filter(Boolean).join(' · '))}</p>${s?`<div class="selos">${s}</div>`:''}</div></button>`;
}
function linhaVideo(v){
  const y=youtube(v);
  return `<button class="vid" data-a="video" data-v="${v.id}"><span class="capa">${y&&y.capa?`<img src="${y.capa}" alt="" loading="lazy">`:''}${I.play}</span><span class="t"><b>${esc(v.titulo)}</b><small>${esc(v.autor)}<br>${v.fonte} · ${v.idioma==='PT'?'em português':'dublagem automática'}</small></span></button>`;
}
const grupo=x=>`<div class="cartao">${x}</div>`;
const linhaManobra=m=>{const s=minha(m.id);return `<button class="linha" data-a="manobra" data-v="${m.id}"><span><b>${esc(m.nome)}</b><small>${m.categoria===m.nivel?`${m.passos.length} passos`:`${m.categoria} · ${m.passos.length} passos`}</small></span>${s?`<span class="selo ${['','am','ok'][s.status]}">${STATUS[s.status]}</span>`:''}</button>`};
const seg=(id,s)=>`<div class="seg" role="group" aria-label="Status da manobra">${STATUS.map((n,i)=>`<button data-a="status" data-v="${esc(id)}" data-s="${i}" aria-pressed="${s===i}">${n}</button>`).join('')}</div>`;

function blocoRegistro(id){
  const p=pico(id),r=reg(id),esc_=escolhido();
  return `<button class="bt" data-a="proximo" data-v="${esc(id)}">${esc_&&esc_.id===id?'✓ É aqui no sábado (toque pra desmarcar)':'Vai ser aqui no sábado'}</button>
  <div class="par"><button class="chip" data-a="fav" data-v="${esc(id)}" aria-pressed="${!!r.fav}">${r.fav?'★ Favorito':'☆ Favoritar'}</button><button class="chip" data-a="visitado" data-v="${esc(id)}" aria-pressed="${!!r.visitado}">${r.visitado?'✓ Já andei aqui':'Marcar visitado'}</button></div>
  <div><p style="font-weight:600;font-size:15px">Sua nota</p><div class="estrelas">${[1,2,3,4,5].map(n=>`<button data-a="nota" data-v="${esc(id)}" data-n="${n}" class="${n<=(r.nota||0)?'on':''}" aria-label="Nota ${n} de 5" aria-pressed="${n===r.nota}">★</button>`).join('')}</div></div>`;
}
const TELAS={
picos(){
  const s=proximoSabado(),e=escolhido(),l=picos().filter(FP[F.picos]);
  const mens={fav:'Nenhum favorito ainda. Abre um pico e toca em Favoritar.',novos:'Você já andou em todos os picos da lista.'};
  return `<header class="topo"><span class="placa">Próximo rolê: ${dataBr(s,{weekday:'long',day:'numeric',month:'long'})}</span>
  ${e?`<h1 class="grande">Sábado: ${esc(e.nome)}</h1><div class="par"><button class="bt" data-a="rota" data-v="${esc(e.id)}">Como chegar</button><button class="bt sec" data-a="pico" data-v="${esc(e.id)}">Ver o pico</button></div>`
  :`<h1 class="grande">Onde vai ser o rolê?</h1><p>Abre um pico e marca onde vai ser o sábado.</p>`}
  <div id="tempo" style="display:grid;gap:10px">${htmlTempo()}</div></header>
  <div class="corpo"><section class="bloco"><h2>Pistas e picos de Salvador</h2>${chips('picos',[['todos','Todos'],['street','Street'],['bowl','Bowl / Park'],['flat','Flat'],['fav','★ Favoritos'],['novos','Não visitados']])}
  <div class="lista">${l.map(cartaoPico).join('')||`<p class="vazio">${mens[F.picos]||'Nenhum pico neste filtro.'}</p>`}</div></section>
  <button class="bt sec" data-a="novoPico">Adicionar um pico que você conhece</button></div>`},
pico({id}){
  const p=pico(id);
  return `${barra(p.nome)}${p.foto?`<img src="${p.foto}" alt="${esc(p.alt)}" style="display:block;width:100%;max-height:300px;object-fit:cover">`:''}
  <div class="corpo"><section class="bloco"><div><h1>${esc(p.nome)}</h1><p class="suave">${esc([p.bairro,p.tipo].filter(Boolean).join(' · '))}</p></div>
  ${p.desc?`<p>${esc(p.desc)}</p>`:''}${p.dica?`<p class="nota">${esc(p.dica)}</p>`:''}</section>
  <section class="bloco"><div class="bloco" id="reg">${blocoRegistro(id)}</div><label>Sua anotação<textarea data-c="anot" data-v="${esc(id)}" placeholder="Piso, movimento, melhor horário…">${esc(reg(id).anot)}</textarea></label></section>
  <section class="bloco"><h2>Como chegar</h2>${p.onde?`<p>${esc(p.onde)}</p>`:''}${p.horario?`<p><b>Horário:</b> ${esc(p.horario)}</p>`:''}
  ${navigator.onLine?`<div class="mapa"><iframe title="Mapa de ${esc(p.nome)}" src="${esc(urlMapaDentro(p))}" loading="lazy"></iframe></div>`:'<p class="vazio">Sem internet: o mapa aparece quando a conexão voltar.</p>'}
  <button class="bt" data-a="rota" data-v="${esc(id)}">Abrir no Google Maps</button>
  <button class="bt sec" data-a="buscar" data-q="${esc('skate '+p.nome+' Salvador')}">Ver vídeos deste pico</button>
  ${p.fonte?`<button class="lk" data-a="link" data-v="${esc(p.fonte[1])}" data-t="${esc(p.fonte[0])}">Fonte: ${esc(p.fonte[0])}</button>`:''}
  ${p.meu?`<div class="par"><button class="bt sec" data-a="editarPico" data-v="${esc(id)}">Editar pico</button><button class="bt per" data-a="apagarPico" data-v="${esc(id)}">Apagar pico</button></div>`:''}</section></div>`},
manobras(){
  const N=['Fundamentos','Iniciante','Intermediário','Avançado'];
  return `<header class="topo"><h1>Manobras, passo a passo</h1><p>Do fundamento ao avançado. Achou a próxima? Joga pra sua lista.</p></header><div class="corpo">
  ${chips('manobras',[['Todas','Todas'],...N.map(n=>[n,n])])}
  <div class="dica"><b>Segurança e progressão</b><p>Capacete sempre; joelheira e cotoveleira enquanto aprende. Suba um degrau de cada vez: manobra nova só depois que a anterior estiver consistente, e comece sempre na versão mais fácil (parado, devagar, obstáculo baixo).</p></div>
  ${N.filter(n=>F.manobras==='Todas'||F.manobras===n).map(n=>{const l=MANOBRAS.filter(m=>m.nivel===n);return `<section class="bloco"><h2>${n} · ${l.length} manobras</h2>${grupo(l.map(linhaManobra).join(''))}</section>`}).join('')}</div>`},
manobra({id}){
  const m=manobra(id),s=minha(id),i=MANOBRAS.indexOf(m),px=MANOBRAS[i+1];
  return `${barra(m.nome)}<div class="corpo"><section class="bloco"><div><h1>${esc(m.nome)}</h1><p class="suave">${m.categoria===m.nivel?m.nivel:`${m.categoria} · ${m.nivel}`}</p></div><p><b>Antes de tentar:</b> ${esc(m.antes)}</p>
  <div id="reg">${seg(id,s?s.status:-1)}</div></section>
  <section class="bloco"><h2>Passo a passo</h2><ol class="passos">${m.passos.map(p=>`<li><span>${esc(p)}</span></li>`).join('')}</ol></section>
  <section class="bloco"><h2>Erros comuns</h2>${m.erros.map(([a,b])=>`<div class="nota" style="font-weight:400"><b>${esc(a)}</b> ${esc(b)}</div>`).join('')}${m.dica?`<p class="dica"><b>Dica:</b> ${esc(m.dica)}</p>`:''}</section>
  <section class="bloco"><h2>Videoaulas</h2>${m.videos.length?grupo(m.videos.map(v=>linhaVideo(video(v))).join('')):''}<button class="bt sec" data-a="buscar" data-q="${esc('como mandar '+m.nome+' skate')}">Buscar mais vídeos no YouTube</button></section>
  ${px?`<button class="lk" data-a="manobra" data-v="${px.id}" data-troca="1">Próxima: ${esc(px.nome)}</button>`:''}</div>`},
videos(){
  const f={todas:()=>1,pt:v=>v.idioma==='PT',insta:v=>v.fonte==='Instagram',iq:v=>v.idioma==='EN'}[F.videos];
  const bl=(t,l,x='')=>l.length?`<section class="bloco"><h2>${t} · ${l.length} videoaulas</h2>${x}${grupo(l.map(linhaVideo).join(''))}</section>`:'';
  const l=VIDEOS.filter(f);
  return `<header class="topo"><h1>Videoaulas</h1><p>Tutoriais em português de canais brasileiros primeiro. Toca pra assistir aqui no app.</p></header><div class="corpo">
  <form class="par" data-f="busca" style="grid-template-columns:1fr auto"><input name="q" type="search" aria-label="Buscar vídeos de skate no YouTube" placeholder="Buscar no YouTube" enterkeyhint="search"><button class="bt" style="width:auto">Buscar</button></form>
  ${chips('videos',[['todas','Todas'],['pt','Em português'],['insta','Instagram'],['iq','Dublados']])}
  ${navigator.onLine?'':'<p class="vazio">Sem internet: os vídeos precisam de conexão. O passo a passo das manobras funciona offline.</p>'}
  ${bl('Em português',l.filter(v=>v.idioma==='PT'))}${bl('Dublados pelo app',l.filter(v=>v.idioma==='EN'),'<p class="suave">Aulas gringas sem equivalente em português. O app puxa a dublagem do YouTube ou narra em português com a voz do celular.</p>')}</div>`},
video({id}){
  const v=video(id),y=youtube(v),ms=MANOBRAS.filter(m=>m.videos.includes(id));
  return `${barra(v.titulo)}${y&&v.idioma==='PT'?(navigator.onLine?`<div class="player"><iframe title="${esc(v.titulo)}" src="${esc(y.embed)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`:'<div class="corpo"><p class="vazio">Sem internet. Conecta e abre o vídeo de novo.</p></div>'):''}
  <div class="corpo"><section class="bloco"><div><h2>${esc(v.titulo)}</h2><p class="suave">${esc(v.autor)} · ${v.idioma==='PT'?'em português':'original em inglês'}</p></div>
  ${v.desc?`<p>${esc(v.desc)}</p>`:''}${v.idioma==='EN'?'<p class="dica">O app puxa a dublagem em português do YouTube. Se o vídeo não tiver, a voz do celular narra em português.</p>':''}
  ${y&&v.idioma==='PT'?'':`<button class="bt" data-a="assistir" data-v="${id}">${y?'Assistir em português':v.fonte==='Sikana'?'Assistir na Sikana':'Assistir no Instagram'}</button>`}
  <button class="bt sec" data-a="fora" data-v="${esc(v.url)}">Abrir no app ${v.fonte==='Sikana'?'do navegador':'do '+v.fonte}</button></section>
  ${ms.length?`<section class="bloco"><h2>Passo a passo</h2>${grupo(ms.map(linhaManobra).join(''))}</section>`:''}</div>`},
role(){
  const hoje=new Date(),seg0=new Date(hoje.getFullYear(),hoje.getMonth(),hoje.getDate()-(hoje.getDay()+6)%7);
  const sem=[...Array(8)].map((_,i)=>{const a=new Date(seg0);a.setDate(a.getDate()-7*(7-i));const b=new Date(a);b.setDate(b.getDate()+7);const l=D.sessoes.filter(s=>s.data>=iso(a)&&s.data<iso(b));return{a,n:l.length,m:l.reduce((x,s)=>x+s.min,0)}});
  const mx=Math.max(1,...sem.map(s=>s.n)),tot=sem.reduce((x,s)=>x+s.n,0),mn=sem.reduce((x,s)=>x+s.m,0);
  const ss=[...D.sessoes].sort((a,b)=>b.data.localeCompare(a.data)),sug=SUGESTOES.filter(i=>!minha(i)).map(manobra);
  return `<header class="topo"><h1>Meu rolê</h1><p>Sessões, manobras e metas: o progresso é seu, registrado por você.</p><button class="bt" data-a="novaSessao">Registrar sessão</button></header><div class="corpo">
  <section class="bloco"><h2>Ritmo das últimas 8 semanas</h2>${tot?`<p class="suave">${tot} ${tot===1?'sessão':'sessões'}, ${dur(mn)} de skate</p><div role="img" aria-label="Sessões por semana: ${sem.map(s=>s.n).join(', ')}"><div class="graf">${sem.map(s=>`<div>${s.n||''}<i style="height:${s.n/mx*82}%"></i></div>`).join('')}</div><div class="eixo">${sem.map(s=>`<span>${p2(s.a.getDate())}/${p2(s.a.getMonth()+1)}</span>`).join('')}</div></div>`:'<p class="vazio">Nenhuma sessão nas últimas 8 semanas. Depois do próximo rolê, registra aqui e o gráfico começa a contar sua história.</p>'}</section>
  <section class="bloco"><h2>Sessões</h2>${ss.length?grupo(ss.map(s=>`<button class="linha" data-a="editarSessao" data-v="${esc(s.id)}"><span><b>${esc((pico(s.pico)||{nome:'Pico apagado'}).nome)}</b><small>${dataBr(s.data)} · ${dur(s.min)}${s.treino.length?'<br>'+esc(s.treino.join(', ')):''}${s.nota?'<br>'+esc(s.nota):''}</small></span></button>`).join('')):'<p class="vazio">Sua primeira sessão entra aqui. Depois do rolê, é só registrar onde foi, quanto tempo e o que treinou.</p>'}</section>
  <section class="bloco"><h2>Manobras</h2>${D.manobras.length?`<p class="suave">Toca num status pra mover a manobra.</p>`+[1,0,2].map(st=>{const l=D.manobras.filter(m=>m.status===st);return l.length?`<h3>${STATUS[st]} · ${l.length}</h3>${grupo(l.map(m=>`<div class="linha" style="display:grid;gap:8px"><div style="display:flex;justify-content:space-between;align-items:center"><span><b>${esc(m.nome)}</b><small>${esc(m.cat)}</small></span><span style="flex:none">${manobra(m.id)?`<button class="lk" data-a="manobra" data-v="${esc(m.id)}">Passos</button>`:''}<button class="x" data-a="tirarManobra" data-v="${esc(m.id)}" aria-label="Tirar ${esc(m.nome)} da lista">×</button></span></div>${seg(m.id,m.status)}</div>`).join(''))}`:''}).join(''):'<p class="vazio">Nenhuma manobra na lista ainda. Escolhe uma das sugestões abaixo ou escreve a sua: a lista é sua, do seu nível e do seu momento.</p>'}
  <form class="par" data-f="manobra" style="grid-template-columns:1fr auto"><input name="nome" maxlength="60" aria-label="Nome da manobra" placeholder="Escreve uma manobra"><button class="bt" style="width:auto">Adicionar</button></form>
  ${sug.length?`<h3>Sugestões pra adicionar</h3><div class="chips quebra">${sug.map(m=>`<button class="chip" data-a="sugestao" data-v="${m.id}">+ ${esc(m.nome)}</button>`).join('')}</div>`:''}</section>
  <section class="bloco"><h2>Metas</h2><p class="suave">Uma meta de cada vez já move o rolê: conhecer um pico novo, fechar uma manobra, andar toda semana.</p>${D.metas.length?grupo(D.metas.map(m=>`<div class="meta"><button data-a="meta" data-v="${esc(m.id)}" role="checkbox" aria-checked="${m.feita}" aria-label="${esc(m.texto)}"><span class="cx ${m.feita?'on':''}">${m.feita?'✓':''}</span></button><span class="${m.feita?'feita':''}">${esc(m.texto)}</span><button class="x" data-a="tirarMeta" data-v="${esc(m.id)}" aria-label="Apagar meta">×</button></div>`).join('')):'<p class="vazio">Nenhuma meta ainda. Qual é a primeira? Pode ser simples: “andar em 3 picos novos até o fim do ano”.</p>'}
  <form class="par" data-f="meta" style="grid-template-columns:1fr auto"><input name="texto" maxlength="140" aria-label="Nova meta" placeholder="Escreve uma meta"><button class="bt" style="width:auto">Adicionar</button></form></section>
  <section class="bloco"><h2>Backup</h2><p class="suave">Seus registros ficam só neste celular. Salva uma cópia antes de trocar de aparelho.</p><div class="par"><button class="bt sec" data-a="exportar">Salvar cópia</button><button class="bt sec" data-a="importar">Restaurar cópia</button></div></section>
  <button class="lk sobre" data-a="sobre">Sobre o aplicativo</button></div>`},
sobre(){
  return `${barra('Sobre o aplicativo')}<div class="corpo"><section class="bloco"><h1>Sk8ing</h1><p>Picos de Salvador, manobras passo a passo, videoaulas e o registro do seu rolê.</p>
  <p>Criado por <b>Salomão Brito</b>.<br>© 2026 Salomão Brito. Todos os direitos reservados.</p>
  <p class="suave">Vídeos, fotos e marcas de terceiros pertencem aos seus donos. Previsão do tempo: Open-Meteo.com.</p><p class="suave">Versão 1.4</p></section></div>`}
};

/* ---------- Folha (formulários e confirmação) ---------- */
let enviar=null,treinoSel=null;
function folha(h,fn){$('#aviso').className='';desfazer=null;enviar=fn;$('#folha').innerHTML=`<form data-f="folha" role="dialog" aria-modal="true" autocomplete="off">${h}</form>`;$('#folha').hidden=false}
function fecharFolha(){$('#folha').hidden=true;$('#folha').innerHTML='';enviar=null}
const botoes=t=>`<div class="par"><button type="button" class="bt sec" data-a="fechar">Cancelar</button><button class="bt">${t}</button></div>`;
function formSessao(s){
  const e=escolhido(),x=s||{data:iso(new Date()),pico:e?e.id:'',min:120,treino:[],nota:''};
  const nomes=[...new Set([...x.treino,...D.manobras.map(m=>m.nome),...SUGESTOES.slice(0,7).map(i=>manobra(i).nome)])];
  treinoSel=new Set(x.treino);
  folha(`<h2>${s?'Editar sessão':'Registrar sessão'}</h2>
  <label>Onde foi<select name="pico" required><option value="">Escolhe o pico</option>${picos().map(p=>`<option value="${esc(p.id)}"${p.id===x.pico?' selected':''}>${esc(p.nome)}</option>`).join('')}</select></label>
  <div class="par"><label>Dia<input type="date" name="data" required max="${iso(new Date())}" value="${x.data}"></label><label>Minutos<input type="number" name="min" inputmode="numeric" required min="1" max="1440" value="${x.min}"></label></div>
  <div class="bloco"><b style="font-size:15px">O que treinou</b><div class="chips quebra">${nomes.map(n=>`<button type="button" class="chip" data-a="treino" data-v="${esc(n)}" aria-pressed="${treinoSel.has(n)}">${esc(n)}</button>`).join('')}</div></div>
  <label>Como foi (opcional)<textarea name="nota" maxlength="500">${esc(x.nota)}</textarea></label>${botoes('Salvar sessão')}
  ${s?`<button type="button" class="bt per" data-a="apagarSessao" data-v="${esc(s.id)}">Apagar sessão</button>`:''}`,f=>{
    const n={id:s?s.id:novoId(),data:f.data.value,pico:f.pico.value,min:Math.round(+f.min.value),treino:[...treinoSel],nota:f.nota.value.trim()};
    if(s)D.sessoes[D.sessoes.findIndex(q=>q.id===s.id)]=n;else D.sessoes.push(n);
    mexer(n.pico).visitado=true;fecharFolha();if(salvar())avisar('Sessão salva');pintar();
  });
}
function formPico(p){
  const x=p||{};
  folha(`<h2>${p?'Editar pico':'Adicionar pico'}</h2><label>Nome<input name="nome" required maxlength="80" value="${esc(x.nome)}"></label>
  <label>Bairro<input name="bairro" maxlength="80" value="${esc(x.bairro)}"></label>
  <label>Tipo<select name="tipo">${['Street','Bowl / Park','Street + Park','Flat','Skate plaza','Outro'].map(t=>`<option${t===x.tipo?' selected':''}>${t}</option>`).join('')}</select></label>
  <label>Endereço ou referência<input name="onde" maxlength="160" value="${esc(x.onde)}"></label>
  <label>Como é o pico<textarea name="desc" maxlength="600">${esc(x.desc)}</textarea></label>${botoes('Salvar pico')}`,f=>{
    const nome=f.nome.value.trim();if(!nome){f.nome.focus();return}
    const n={id:p?p.id:novoId(),nome,bairro:f.bairro.value.trim(),tipo:f.tipo.value,onde:f.onde.value.trim(),desc:f.desc.value.trim()};
    if(p)D.proprios[D.proprios.findIndex(q=>q.id===p.id)]=n;else{D.proprios.push(n);F.picos='todos'}
    fecharFolha();if(salvar())avisar('Pico salvo');if(p)pintar();else ir({t:'pico',id:n.id});
  });
}
window.receberBackup=t=>{
  let n;try{n=normalizar(JSON.parse(t))}catch(e){avisar('Esse arquivo não é uma cópia do Sk8ing.');return}
  folha(`<h2>Restaurar esta cópia?</h2><p>Ela tem ${n.sessoes.length} sessões, ${n.manobras.length} manobras, ${n.metas.length} metas e ${n.proprios.length} picos seus. Os registros que estão no celular agora serão substituídos.</p>${botoes('Restaurar')}`,()=>{D=n;podeSalvar=true;fecharFolha();if(salvar())avisar('Cópia restaurada');pintar()});
};

/* ---------- Avisos com desfazer ---------- */
let tAviso,desfazer=null;
function avisar(t,volta){
  desfazer=volta||null;const e=$('#aviso');
  e.innerHTML=`<span>${esc(t)}</span>${volta?'<button data-a="desfazer">Desfazer</button>':''}`;e.className='on';
  clearTimeout(tAviso);tAviso=setTimeout(()=>{e.className='';desfazer=null},volta?7000:3200);
}
function apagar(texto,fn){const antes=JSON.stringify(D);fn();if(salvar())avisar(texto,()=>{D=JSON.parse(antes);salvar();pintar()});pintar()}

/* ---------- Ações ---------- */
function atualizarReg(){const v=atual(),e=$('#reg');if(e&&v.t==='pico')e.innerHTML=blocoRegistro(v.id);else if(e&&v.t==='manobra'){const m=minha(v.id);e.innerHTML=seg(v.id,m?m.status:-1)}else pintar()}
const buscarVideos=q=>navegar('https://m.youtube.com/results?hl=pt-BR&gl=BR&persist_hl=1&persist_gl=1&search_query='+encodeURIComponent(/portugu/i.test(q)?q:q+' em português'),'Busca: '+q);
const A={
  aba:d=>aba(d.v),voltar,sobre:()=>ir({t:'sobre'}),filtro(d){F[d.g]=d.v;const c=$('.chips'),x=c.scrollLeft;pintar();$('.chips').scrollLeft=x},
  pico:d=>ir({t:'pico',id:d.v}),manobra(d){if(d.troca)pilha.pop();ir({t:'manobra',id:d.v})},
  video(d){ir({t:'video',id:d.v})},
  assistir(d){const v=video(d.v),y=youtube(v);if(y)return navegar(y.embed+'&autoplay=1&cc_load_policy=1&cc_lang_pref=pt',v.titulo);navegar(v.fonte==='Instagram'?v.url+'embed/':v.url,v.titulo)},
  fora:d=>fora(d.v),link:d=>navegar(d.v,d.t),rota:d=>fora(urlMapa(pico(d.v))),buscar:d=>buscarVideos(d.q),
  proximo(d){const e=escolhido();D.proximo=e&&e.id===d.v?null:{data:proximoSabado(),pico:d.v};if(salvar())avisar(D.proximo?'Sábado marcado':'Sábado desmarcado');atualizarReg()},
  fav(d){const r=mexer(d.v);r.fav=!r.fav;salvar();atualizarReg()},
  visitado(d){const r=mexer(d.v);r.visitado=!r.visitado;salvar();atualizarReg()},
  nota(d){const r=mexer(d.v),n=+d.n;r.nota=r.nota===n?0:n;salvar();atualizarReg()},
  status(d){const s=+d.s,m=minha(d.v);if(!m){const g=manobra(d.v);D.manobras.push({id:g.id,nome:g.nome,cat:g.categoria,status:s});if(salvar())avisar('Na sua lista, em Meu rolê')}else{
    if(m.status===s&&atual().t==='manobra')return apagar('Saiu da sua lista',()=>D.manobras=D.manobras.filter(x=>x!==m));m.status=s;salvar()}atualizarReg()},
  sugestao(d){const g=manobra(d.v);D.manobras.push({id:g.id,nome:g.nome,cat:g.categoria,status:0});salvar();pintar()},
  tirarManobra(d){apagar('Manobra tirada da lista',()=>D.manobras=D.manobras.filter(m=>m.id!==d.v))},
  meta(d){const m=D.metas.find(x=>x.id===d.v);m.feita=!m.feita;salvar();pintar()},
  tirarMeta(d){apagar('Meta apagada',()=>D.metas=D.metas.filter(m=>m.id!==d.v))},
  novaSessao:()=>formSessao(),editarSessao:d=>formSessao(D.sessoes.find(s=>s.id===d.v)),
  apagarSessao(d){fecharFolha();apagar('Sessão apagada',()=>D.sessoes=D.sessoes.filter(s=>s.id!==d.v))},
  treino(d,b){const on=!treinoSel.has(d.v);on?treinoSel.add(d.v):treinoSel.delete(d.v);b.setAttribute('aria-pressed',on)},
  novoPico:()=>formPico(),editarPico:d=>formPico(D.proprios.find(p=>p.id===d.v)),
  apagarPico(d){pilha.pop();apagar('Pico apagado',()=>{D.proprios=D.proprios.filter(p=>p.id!==d.v);delete D.picos[d.v];if(D.proximo&&D.proximo.pico===d.v)D.proximo=null})},
  exportar(){if(salvar()&&window.Nativo)Nativo.exportar(TOKEN,`sk8ing-${iso(new Date())}.json`)},
  importar(){if(window.Nativo)Nativo.importar(TOKEN)},
  fechar:fecharFolha,desfazer(){const f=desfazer;$('#aviso').className='';desfazer=null;if(f)f()}
};
document.addEventListener('click',e=>{
  if(e.target.id==='folha')return fecharFolha();
  const b=e.target.closest('[data-a]');if(b&&A[b.dataset.a])A[b.dataset.a](b.dataset,b);
});
document.addEventListener('submit',e=>{
  e.preventDefault();const f=e.target,k=f.dataset.f;
  if(k==='folha'){if(enviar)enviar(f)}
  else if(k==='busca'){const q=f.q.value.trim();if(q)buscarVideos(/skate/i.test(q)?q:q+' skate')}
  else if(k==='meta'){const t=f.texto.value.trim();if(t){D.metas.push({id:novoId(),texto:t,feita:false});salvar();pintar()}}
  else if(k==='manobra'){const t=f.nome.value.trim();if(!t)return;
    if(D.manobras.some(m=>m.nome.toLowerCase()===t.toLowerCase()))return avisar('Essa já está na sua lista');
    const g=MANOBRAS.find(m=>m.nome.toLowerCase()===t.toLowerCase());
    D.manobras.push({id:g?g.id:novoId(),nome:g?g.nome:t,cat:g?g.categoria:'Sua manobra',status:0});salvar();pintar()}
});
document.addEventListener('input',e=>{const d=e.target.dataset;if(d.c==='anot'){mexer(d.v).anot=e.target.value;salvar()}});
document.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.style.display='none'},true);
window.addEventListener('online',()=>{if(['pico','video'].includes(atual().t)&&document.activeElement.tagName!=='TEXTAREA'||['picos','videos'].includes(atual().t))pintar()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&atual().t==='picos')pintar()});
pintar();
if(!podeSalvar)avisar('Seus registros não abriram. Restaura uma cópia em Meu rolê.');
