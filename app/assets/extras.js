// Videoaulas acrescentadas depois do PDF, conferidas no YouTube em 26/12/2026.
(function(){
 const N=[
  ['nVneQmHXaws','Descubra a sua base no skate','Marcio Torres SB','PT',['descobrir-sua-base-regular-ou-goofy']],
  ['QcV3IGCVm_0','Como subir e equilibrar no skate','Skate in Roça','PT',['subir-e-equilibrar-no-shape']],
  ['HpNjTIi8mns','Como andar de skate: remar, frear e fazer curvas','TC Skateboard','PT',['empurrar-e-remar','frear-com-seguranca','curvas-carving']],
  ['RRUBpg0KIUc','Como fazer curvas no skate','Skate Ofice','PT',['curvas-carving']],
  ['u88Ad6GMvfs','Aprenda o drop sem medo','Natan por Aí','PT',['drop-in']],
  ['BTm6WbVA2o4','Básico para mini rampa + rock to fakie','sobreskate','PT',['rock-to-fakie']],
  ['myD95nqsuvo','Como mandar flip (kickflip)','LB Skate','PT',['kickflip']],
  ['YWLzadTtufg','Como mandar 50-50 frontside e backside no caixote','Holiday Skatevideo','PT',['50-50-grind']],
  ['zqMTDADw_k8','Como mandar 50-50 stall na mini ramp','Skate4All','PT',['axle-stall']],
  ['ryzDlVSj82M','Como mandar varial flip','sobreskate','PT',['varial-flip']],
  ['aOzaLK-yv_A','Como mandar 360 flip (aprendi com o Luan Oliveira)','Lobo Skate','PT',['360-flip-tre-flip']],
  ['wW3cTvcRbiQ','Como mandar hardflip','LB Skate','PT',['hardflip']],
  ['5pKOM3ibwYM','QIX Start — Frontside flip, com Kelvin Hoefler','Qix Skate','PT',['frontside-flip']],
  ['5EijSh1at-o','Fazer um nose manual','Sikana Brasil','PT',['nose-manual']],
  ['jNLuhIyLga4','BS 50-50 no corrimão','Canal OFF','PT',['50-50-em-corrimao']],
  ['zGngg_HP4gw','Tic tac e curvas no skate','Skate Tutors','EN',['tic-tac-kickturn']],
  ['21HCSzYdJec','Como cair do skate','Ramptech TV','EN',['cair-com-seguranca']]
 ];
 N.forEach(([y,titulo,autor,idioma,ms])=>{
  const id='yt-'+y,m=MANOBRAS.find(x=>x.id===ms[0]);
  VIDEOS.push({id,titulo,autor,idioma,manobra:m.nome,nivel:m.nivel,fonte:'YouTube',desc:'',url:'https://www.youtube.com/watch?v='+y});
  ms.forEach(k=>MANOBRAS.find(x=>x.id===k).videos.push(id));
 });
 // Sempre português primeiro; a playlist geral vem depois das aulas específicas.
 const peso=id=>{const v=VIDEOS.find(x=>x.id===id);return(v.idioma==='PT'?0:2)+(/list=/.test(v.url)?1:0)};
 MANOBRAS.forEach(m=>m.videos.sort((a,b)=>peso(a)-peso(b)));
})();
