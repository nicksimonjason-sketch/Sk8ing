// Testa app/assets/dublar.js com um player falso que imita a API do YouTube; com --real, abre o player de verdade.
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs');
const S=fs.readFileSync(__dirname+'/../app/assets/dublar.js','utf8');
const falso=o=>{document.body.innerHTML='<div id="movie_player"><div class="c"></div></div>';const m=document.getElementById('movie_player');
 const T=(id,auto)=>({getLanguageInfo:()=>({getId:()=>id,getName:()=>id,getIsAutoDubbed:()=>!!auto})});const L=(o.audio||[]).map(x=>T(x,true));let cur=L[0]||null;
 window.F={vid:o.vid||'a',vol:100,st:1,opt:null};Object.assign(m,{getPlayerState:()=>F.st,getVideoData:()=>({video_id:F.vid}),getAvailableAudioTracks:()=>L,getAudioTrack:()=>cur,setAudioTrack:t=>{if(!o.travado)cur=t;F.trocou=(F.trocou||0)+1},
 setVolume:v=>F.vol=v,loadModule(){},getOption:(a,b)=>b==='tracklist'?(o.leg||[]):[{languageCode:'pt',languageName:'Português'},{languageCode:'es'}],setOption:(a,b,c)=>F.opt=c})};
(async()=>{const b=await chromium.launch();const c=await b.newContext({locale:'pt-BR'});
 const caso=async o=>{const p=await c.newPage();await p.clock.install();await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<body>'}));await p.goto('https://www.youtube.com/embed/a');await p.evaluate(falso,o);await p.evaluate(S);
  p.passos=async n=>{let r={falas:[]},f=[];for(let i=0;i<n;i++){r=JSON.parse(await p.evaluate(()=>__sk8.passo()));f.push(...r.falas);await p.clock.runFor(300)}r.falas=f;return r};
  p.tela=l=>p.evaluate(l=>{document.querySelector('.c').innerHTML='';l.forEach(t=>{const d=document.createElement('div');d.className='caption-visual-line';d.textContent=t;document.querySelector('.c').append(d)})},l);return p};
 let p=await caso({audio:['en.4','pt-PT.3','pt-BR.3']});assert.equal((await p.passos(4)).estado,'dublado');assert.equal(await p.evaluate(()=>document.getElementById('movie_player').getAudioTrack().getLanguageInfo().getId()),'pt-BR.3');assert.equal(await p.evaluate(()=>F.trocou),1);
 p=await caso({audio:['pt.4'],leg:[{languageCode:'pt',kind:'asr'}]});assert.equal((await p.passos(3)).estado,'portugues');
 p=await caso({audio:['pt-BR.4','en.10']});assert.equal((await p.passos(3)).estado,'portugues');
 p=await caso({leg:[{languageCode:'pt',kind:'asr'}]});assert.equal((await p.passos(8)).estado,'portugues');assert.equal(await p.evaluate(()=>F.vol),100);
 p=await caso({leg:[{languageCode:'en',kind:'asr'},{languageCode:'en'}]});assert.equal((await p.passos(8)).estado,'narrar');assert.deepEqual(await p.evaluate(()=>[F.vol,F.opt]),[12,{languageCode:'en',translationLanguage:{languageCode:'pt',languageName:'Português'}}]);
 let f=[];for(const t of [['Coloque'],['Coloque o pé'],['Coloque o pé','[Música]'],['Coloque o pé','no tail'],['no tail'],['no tail','e pule'],[],[],['no tail'],['no tail']]){await p.tela(t);f.push(...(await p.passos(2)).falas)}
 assert.deepEqual(f,['Coloque','o pé','no tail','e pule','no tail']);
 await p.evaluate(()=>__sk8.voz(false));await p.passos(1);assert.equal(await p.evaluate(()=>F.vol),100);
 await p.evaluate(()=>{F.vid='b'});assert.equal((await p.passos(1)).estado,'espera');
 p=await caso({audio:['en.4','pt-BR.3'],travado:true,leg:[{languageCode:'en'},{languageCode:'pt'}]});assert.equal((await p.passos(50)).estado,'narrar');assert.equal(await p.evaluate(()=>F.trocou),4);assert.deepEqual(await p.evaluate(()=>F.opt),{languageCode:'pt'});
 p=await caso({});assert.equal((await p.passos(40)).estado,'nada');
 console.log('dublagem (simulada): tudo certo');
 if(process.argv[2]==='--real'){const x=await b.newContext({locale:'pt-BR',userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36',isMobile:true,hasTouch:true,viewport:{width:393,height:700}});const r=await x.newPage();
  await r.goto('https://www.youtube.com/embed/6ENme3IZfkg?playsinline=1&hl=pt-BR&autoplay=1',{referer:'https://appassets.androidplatform.net/'});await r.waitForTimeout(9000);await r.evaluate(S);
  console.log('player real:',await r.evaluate(()=>{const m=document.getElementById('movie_player');return m?[__sk8.passo(),['getAvailableAudioTracks','setAudioTrack','getAudioTrack','getOption','setOption','loadModule','setVolume','getVideoData'].filter(k=>typeof m[k]!=='function').join()||'todas as funções existem',document.title].join(' | '):'sem player: '+document.body.innerText.slice(0,200)}))}
 await b.close()})().catch(e=>{console.error(e);process.exit(1)});
