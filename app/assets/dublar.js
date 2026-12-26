/* Roda dentro da página do YouTube. Ordem: dublagem pt-BR do YouTube > legenda pt narrada pela voz do celular > só legenda.
   O app chama __sk8.passo() a cada 300 ms e recebe {estado, falas, tocando}. */
(function(){
  if(window.__sk8)return;
  var vid='',estado='',t0=0,trocas=0,falas=[],vistas=[],antes=[],voz=true,baixou=false;
  var pt=function(s){return /^pt\b/i.test(s||'')},br=function(s){return /^pt[-_]br/i.test(s||'')};
  var tentar=function(f,p){try{var r=f();return r==null?p:r}catch(e){return p}};
  function info(t){return tentar(function(){var i=t.getLanguageInfo?t.getLanguageInfo():t;return{id:String(i.getId?i.getId():i.id),auto:!!(i.getIsAutoDubbed?i.getIsAutoDubbed():i.isAutoDubbed)}},{id:'',auto:false})}
  function volume(m,b){if(b===baixou)return;baixou=b;tentar(function(){m.setVolume(b?12:100)})}
  /* O id da faixa termina em .4 (original), .3 (dublagem do canal) ou .10 (dublagem automática). */
  function audio(m){
    var l=tentar(function(){return m.getAvailableAudioTracks()},[]),alvo=l.filter(function(t){return br(info(t).id)})[0]||l.filter(function(t){return pt(info(t).id)})[0];
    if(!alvo)return'';
    var a=info(tentar(function(){return m.getAudioTrack()},{})).id;
    if(a===info(alvo).id)return l.length>1&&!/\.4$/.test(a)?'dublado':'portugues';
    if(trocas>=32)return''; // 4 tentativas, uma a cada 2,4 s: cada troca recarrega o áudio
    if(trocas++%8===0)tentar(function(){m.setAudioTrack(alvo)});
    return'espera';
  }
  function legenda(m){
    tentar(function(){m.loadModule('captions')});
    var l=tentar(function(){return m.getOption('captions','tracklist',{includeAsr:true})},[]);
    if(!l.length)return'';
    var falada=l.filter(function(c){return c.kind==='asr'})[0];
    if(falada?pt(falada.languageCode):l.every(function(c){return pt(c.languageCode)}))return'portugues';
    var p=l.filter(function(c){return br(c.languageCode)})[0]||l.filter(function(c){return pt(c.languageCode)})[0];
    if(!p){
      var o=l.filter(function(c){return c.kind!=='asr'&&/^en/.test(c.languageCode)})[0]||falada||l[0];
      var tr=tentar(function(){return m.getOption('captions','translationLanguages')},[]);
      var d=tr.filter(function(x){return br(x.languageCode)})[0]||tr.filter(function(x){return pt(x.languageCode)})[0]||{languageCode:'pt',languageName:'Português'};
      p=Object.assign({},o,{translationLanguage:d});
    }
    tentar(function(){m.setOption('captions','track',p)});
    return'narrar';
  }
  /* Junta as linhas da legenda na tela, sem repetir as que sobem de posição ou crescem palavra por palavra. */
  function ler(m){
    var ls=[].map.call(m.querySelectorAll('.caption-visual-line'),function(e){return e.textContent});
    if(!ls.length)ls=[].map.call(m.querySelectorAll('.ytp-caption-segment'),function(e){return e.textContent});
    ls=ls.map(function(s){return s.replace(/\[[^\]]*\]|\([^)]*\)|♪|>>/g,' ').replace(/\s+/g,' ').trim()}).filter(Boolean);
    ls.forEach(function(s){
      if(antes.indexOf(s)<0||vistas.indexOf(s)>=0)return; // espera a linha parar de mudar
      var i=vistas.length-1;while(i>=0&&s.indexOf(vistas[i]+' ')!==0)i--;
      if(i>=0){falas.push(s.slice(vistas[i].length).trim());vistas[i]=s}else{falas.push(s);vistas.push(s)}
      if(vistas.length>6)vistas.shift();
    });
    if(!ls.length&&!antes.length)vistas=[];
    antes=ls;
  }
  window.__sk8={voz:function(v){voz=v;falas=[]},passo:function(){
    var m=document.getElementById('movie_player'),sai={estado:'',falas:[],tocando:false};
    if(!m||!m.getPlayerState||!/^\/(watch|embed|shorts)/.test(location.pathname)){vid='';return JSON.stringify(sai)}
    var id=tentar(function(){return m.getVideoData().video_id},'');
    if(id!==vid){vid=id;estado='espera';t0=0;trocas=0;falas=[];vistas=[];antes=[];volume(m,false)}
    var ad=m.classList.contains('ad-showing');
    sai.tocando=!ad&&m.getPlayerState()===1;
    if(sai.tocando){
      if(!t0)t0=Date.now();
      if(estado==='espera'){
        var a=audio(m);
        if(a&&a!=='espera')estado=a;
        else if(!a&&Date.now()-t0>1500){var c=legenda(m);if(c)estado=c;else if(Date.now()-t0>9000)estado='nada'}
      }
      if(estado==='narrar'&&voz)ler(m);
    }
    volume(m,estado==='narrar'&&voz&&!ad);
    sai.estado=estado;sai.falas=falas;falas=[];
    return JSON.stringify(sai);
  }};
})();
