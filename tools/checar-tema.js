#!/usr/bin/env node
// Checagem do molde de tema do RevalidaPro.
// Uso: node tools/checar-tema.js            (todos os temas prontos)
//      node tools/checar-tema.js ap         (um tema)
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
const J=p=>JSON.parse(fs.readFileSync(path.join(ROOT,p),'utf8'));
const plat=J('data/plataforma.json'), VERB=J('data/verbetes.json'), REFS=J('data/referencias.json');
const alvo=process.argv[2];
const ids=plat.TEMAS.filter(t=>t.pronto).map(t=>t.id).filter(id=>!alvo||id===alvo);

// Seções obrigatórias (sufixo do id; o prefixo varia por tema)
const OBRIG_LER=['intro','ficha','pratica','referencias'];
const OBRIG_TREINAR=['pegadinhas','caso','questoes','flashcards'];
const MIN={questoes:10,flashcards:10,caso:4,pegadinhas:8,cortes:8,doses:4};

let falhas=0,avisos=0;
const erro=(t,m)=>{falhas++;console.log(`  ✗ [${t}] ${m}`);};
const aviso=(t,m)=>{avisos++;console.log(`  ! [${t}] ${m}`);};

for(const id of ids){
  console.log(`\nTema: ${id} (${plat.TEMAS.find(t=>t.id===id).nome})`);
  let html,data;
  try{html=fs.readFileSync(path.join(ROOT,`temas/${id}.html`),'utf8');}catch{erro(id,'arquivo temas/'+id+'.html não existe');continue;}
  try{data=J(`temas/${id}.json`);}catch{erro(id,'arquivo temas/'+id+'.json ausente ou inválido');continue;}

  // estrutura
  if(!html.includes(`data-tema="${id}"`)) erro(id,'fragmento sem data-tema correto');
  if(!/<section class="hero/.test(html)) erro(id,'sem cabeçalho (hero)');
  if(!/class="modes"/.test(html)) erro(id,'sem seletor Ler/Treinar');
  const attr=(t,a)=>{const m=t.match(new RegExp(a+'="([^"]*)"'));return m?m[1]:null;};
  const secs=[...html.matchAll(/<section class="sec"[^>]*>/g)].map(m=>({mode:attr(m[0],'data-mode'),id:attr(m[0],'id'),title:attr(m[0],'data-title')}));
  const has=suf=>secs.find(s=>s.id===suf||s.id.endsWith('-'+suf));
  for(const s of OBRIG_LER){const x=has(s);if(!x)erro(id,`falta a seção obrigatória "${s}"`);else if(x.mode!=='ler')erro(id,`"${s}" deveria estar no modo Ler`);}
  for(const s of OBRIG_TREINAR){const x=has(s);if(!x)erro(id,`falta a seção obrigatória "${s}"`);else if(x.mode!=='treinar')erro(id,`"${s}" deveria estar no modo Treinar`);}
  const conteudo=secs.filter(s=>s.mode==='ler'&&!OBRIG_LER.some(o=>s.id===o||s.id.endsWith('-'+o)));
  if(conteudo.length<5) aviso(id,`só ${conteudo.length} seções de conteúdo no modo Ler`);
  const allIds=[...html.matchAll(/id="([\w-]+)"/g)].map(m=>m[1]);
  const dup=allIds.filter((v,i)=>allIds.indexOf(v)!==i);if(dup.length)erro(id,'ids repetidos: '+[...new Set(dup)].join(', '));

  // texto-base e fixe agora
  for(const s of conteudo){
    const blk=html.slice(html.indexOf(`id="${s.id}"`)); const fim=blk.indexOf('</section>'); const body=blk.slice(0,fim);
    if(!body.includes('class="explain"')) erro(id,`seção "${s.title}" sem texto-base (explain)`);
    else if(!/class="rf"/.test(body)) aviso(id,`seção "${s.title}" sem referência numerada no texto-base`);
    const fx=(data.fixe||{})[s.id];
    if(!fx) erro(id,`seção "${s.title}" sem "Fixe agora"`);
    else if(fx.length<2) aviso(id,`"Fixe agora" de "${s.title}" com menos de 2 itens`);
  }
  if(!html.includes('class="figure"')) aviso(id,'tema sem ilustração');
  if(!html.includes('class="sheet"')) erro(id,'tema sem ficha da apostila');
  if(!html.includes('class="flow"')) aviso(id,'tema sem fluxograma');

  // referências
  if(!Array.isArray(data.referencias)||!data.referencias.length) erro(id,'sem lista de referências');
  (data.referencias||[]).forEach(k=>{if(!REFS[k])erro(id,`referência "${k}" não existe em data/referencias.json`);});
  const nref=(data.referencias||[]).length;
  [...html.matchAll(/data-ref="ref-([\w]+)-(\d+)"/g)].forEach(m=>{if(m[1]!==id)erro(id,`citação aponta para outro tema: ref-${m[1]}-${m[2]}`);else if(+m[2]>nref)erro(id,`citação [${m[2]}] sem referência correspondente (há ${nref})`);});
  const naoConf=(data.referencias||[]).filter(k=>REFS[k]&&REFS[k].conferida===false);
  if(naoConf.length) aviso(id,`${naoConf.length} referência(s) ainda não conferida(s) na fonte: ${naoConf.join(', ')}`);
  if(!data.diretriz||!data.revisado) erro(id,'sem diretriz de base ou data de revisão');

  // verbetes
  [...html.matchAll(/data-v=['"]([\w]+)['"]/g)].forEach(m=>{if(!VERB[m[1]])erro(id,`verbete "${m[1]}" não existe em data/verbetes.json`);});
  JSON.stringify(data.caso||[]).replace(/data-v='([\w]+)'/g,(_,v)=>{if(!VERB[v])erro(id,`verbete "${v}" (caso) não existe`);});

  // regra: todo remédio citado precisa de bula (alias em data/verbetes.json)
  { const ALI=new Set(Object.values(VERB).flatMap(v=>(v.alias||[]).map(a=>a.toLowerCase())));
    const LEX=fs.readFileSync(path.join(ROOT,'tools/lexico-remedios.txt'),'utf8').split('\n').map(s=>s.trim()).filter(Boolean);
    const txt=html.replace(/<[^>]+>/g,' ').toLowerCase();
    const falta=LEX.filter(t=>new RegExp('(^|[^\\p{L}])'+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}])','u').test(txt)&&!ALI.has(t));
    if(falta.length) erro(id,`remédio citado sem bula (adicione em data/verbetes.json com alias): ${falta.join(', ')}`); }

  // questões
  const Q=data.questoes||[];
  if(Q.length<MIN.questoes) aviso(id,`${Q.length} questões (mínimo sugerido ${MIN.questoes})`);
  Q.forEach(q=>{
    const tag=`questão ${q.id}`;
    if(q.tema!==id) erro(id,`${tag}: tema "${q.tema}" diferente`);
    if(!q.sub) erro(id,`${tag}: sem subtema`);
    if(!Array.isArray(q.ops)||q.ops.length!==4) erro(id,`${tag}: precisa de 4 alternativas (tem ${q.ops&&q.ops.length})`);
    if(!(q.certa>=0&&q.certa<(q.ops||[]).length)) erro(id,`${tag}: gabarito inválido`);
    if(!q.exp||q.exp.length<40) erro(id,`${tag}: explicação da certa ausente ou curta`);
    (q.ops||[]).forEach((_,j)=>{if(j===q.certa)return;if(!q.erradas||!q.erradas[j])erro(id,`${tag}: falta explicar por que a alternativa ${"ABCD"[j]} está errada`);});
    if((q.enun||'').replace(/<[^>]+>/g,'').length<120) aviso(id,`${tag}: enunciado curto para nível Revalida`);
  });
  const subs=new Set(Q.map(q=>q.sub));if(subs.size<4)aviso(id,`só ${subs.size} subtemas nas questões`);
  const dist=[0,0,0,0];Q.forEach(q=>dist[q.certa]++);if(Q.length&&Math.max(...dist)>Q.length*0.5)aviso(id,`gabarito concentrado: ${dist.map((n,i)=>"ABCD"[i]+"="+n).join(' ')}`);

  // fase 2: erro→texto, o que mudou, post-it
  const mapa=data.mapa||{};new Set(Q.map(q=>q.sub)).forEach(sb=>{if(!mapa[sb])erro(id,`subtema "${sb}" sem seção ligada (mapa) para "Revisar no texto"`);else if(!secs.find(x=>x.id===mapa[sb]))erro(id,`mapa: seção "${mapa[sb]}" não existe`);});
  if(!(data.mudancas||[]).length)erro(id,'sem lista "O que mudou"');
  if(!data.postit)erro(id,'sem ficha post-it');
  if(!/class="call banca"/.test(html))aviso(id,'sem destaque "Diretriz vs. banca"');
  if(!/class="call real"/.test(html))aviso(id,'sem destaque "Vida real vs. livro"');

  // caso, flashcards, véspera
  const C=data.caso||[];if(C.length<MIN.caso)erro(id,`caso clínico com ${C.length} etapas (mínimo ${MIN.caso})`);
  C.forEach((s,i)=>{if(!s.fb)erro(id,`caso etapa ${i+1} sem explicação`);(s.ops||[]).forEach((_,j)=>{if(j!==s.certa&&!(s.errado||[])[j])erro(id,`caso etapa ${i+1}: falta explicar a opção ${j+1}`);});});
  const F=data.flashcards||[];if(F.length<MIN.flashcards)aviso(id,`${F.length} flashcards (mínimo sugerido ${MIN.flashcards})`);
  const fids=F.map(f=>f[0]);if(new Set(fids).size!==fids.length)erro(id,'ids de flashcard repetidos');
  const traps=(html.match(/class="trap"/g)||[]).length;if(traps<MIN.pegadinhas)aviso(id,`${traps} pegadinhas (mínimo sugerido ${MIN.pegadinhas})`);
  const V=data.vespera||{};if((V.cortes||[]).length<MIN.cortes)aviso(id,`véspera com ${(V.cortes||[]).length} números de corte`);if((V.doses||[]).length<MIN.doses)aviso(id,`véspera com ${(V.doses||[]).length} doses/condutas`);
}

// globais
console.log('\nGlobal');
for(const [k,v] of Object.entries(VERB)){
  if(v.calc){if(!v.faixas||!v.faixas.length)erro('verbetes',`${k}: escore sem faixas de interpretação`);
    const max=v.calc.reduce((s,c)=>s+Math.max(...c[1].map(x=>x[1])),0);
    for(let t=0;t<=max;t++)if(!(v.faixas||[]).some(([a,b])=>t>=a&&t<=b)){erro('verbetes',`${k}: total ${t} sem interpretação`);break;}}
  if(!v.campos||!v.campos.length)aviso('verbetes',`${k}: sem campos`);
}
const allF=ids.flatMap(id=>J(`temas/${id}.json`).flashcards.map(f=>f[0]));if(new Set(allF).size!==allF.length)erro('global','ids de flashcard repetidos entre temas');
const allQ=ids.flatMap(id=>J(`temas/${id}.json`).questoes.map(q=>q.id));if(new Set(allQ).size!==allQ.length)erro('global','ids de questão repetidos entre temas');

console.log(`\n${falhas?'REPROVADO':'APROVADO'}: ${falhas} erro(s), ${avisos} aviso(s).`);
process.exit(falhas?1:0);
