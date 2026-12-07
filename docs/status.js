const feed='https://raw.githubusercontent.com/ziegnougo/poroms-status/monitor-data/status.json';
const hour=60*60*1000;
const services=[
  ['site','Site vitrine','https://poroms.ci/'],
  ['app','Espace hôtelier','https://app.poroms.ci/app'],
  ['api','API de réservation et base de données',null],
  ['admin','Console Super Admin','https://admin.poroms.ci/superadmin'],
];
const labels={up:'Disponible',down:'Indisponible',unknown:'État non confirmé'};
const clock=new Intl.DateTimeFormat('fr-CI',{timeZone:'Africa/Abidjan',dateStyle:'short',timeStyle:'short'});
const counts=new Intl.NumberFormat('fr-CI',{style:'percent',maximumFractionDigits:1});
const summary=document.querySelector('#summary');
const result=document.querySelector('#result');
const checked=document.querySelector('#checked');
const container=document.querySelector('#services');
const refresh=document.querySelector('#refresh');
let inFlight=false;

function element(tag,text,className){
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  if(className)node.className=className;
  return node;
}

function serviceRow([id,label,url],latest,history,now,fresh){
  const article=element('article',null,'service');
  const head=element('div',null,'service-head');
  const name=element('h3');
  const link=element(url?'a':'span',label);
  if(url)link.href=url;
  name.append(link);
  const observation=fresh?latest.results.find(item=>item.id===id):null;
  const state=observation?.state??'unknown';
  const badge=element('span',labels[state]??labels.unknown,'state');
  badge.dataset.state=state;
  head.append(name,badge);

  const bars=element('div',null,'bars');
  bars.setAttribute('aria-hidden','true');
  const hourly=Array.from({length:24},()=>[]);
  for(const check of history){
    const age=Math.floor((now-Date.parse(check.checkedAt))/hour);
    const measurement=check.results.find(item=>item.id===id);
    if(age>=0&&age<24&&measurement)hourly[23-age].push(measurement.state);
  }
  for(const samples of hourly){
    const bar=element('span',null,'bar');
    bar.dataset.state=samples.includes('down')?'down':samples.includes('up')?'up':'unknown';
    bar.title=samples.length?`${samples.filter(sample=>sample==='up').length}/${samples.length} contrôles réussis`:'Pas de mesure';
    bars.append(bar);
  }
  const scale=element('div',null,'scale');
  scale.append(element('span','Il y a 24 h'),element('span','Maintenant'));
  const samples=hourly.flat();
  const ratio=samples.length?counts.format(samples.filter(sample=>sample==='up').length/samples.length):null;
  const sampleLabel=samples.length===1?'contrôle':'contrôles';
  const metric=element('p',ratio?`${ratio} de réussite sur ${samples.length} ${sampleLabel}`:'Aucune mesure disponible','metric');
  article.append(head,bars,scale,metric);
  return article;
}

function render(history,sourceAvailable){
  const now=Date.now();
  const latest=history.at(-1);
  const fresh=Boolean(latest&&Math.abs(now-Date.parse(latest.checkedAt))<=20*60*1000);
  const up=fresh?services.filter(([id])=>latest.results.some(item=>item.id===id&&item.state==='up')).length:0;
  summary.dataset.state=!fresh?'unknown':up===services.length?'up':up===0?'down':'partial';
  result.textContent={
    unknown:'État non confirmé',
    up:'Tous les services sont disponibles',
    partial:'Perturbation sur certains services',
    down:'Services indisponibles',
  }[summary.dataset.state];
  checked.textContent=latest?(fresh?'Dernière mesure · ':'Dernière mesure trop ancienne · ')+clock.format(new Date(latest.checkedAt)):
    sourceAvailable?'En attente du premier passage des sondes.':'Les résultats des sondes sont momentanément inaccessibles.';
  container.replaceChildren(...services.map(service=>serviceRow(service,latest,history,now,fresh)));
}

async function load(){
  if(inFlight)return;
  inFlight=true;
  refresh.disabled=true;
  try{
    const response=await fetch(feed,{cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw new Error('Feed unavailable');
    const {checks}=await response.json();
    if(!Array.isArray(checks)||checks.some(check=>!Number.isFinite(Date.parse(check.checkedAt))||!Array.isArray(check.results))){
      throw new Error('Invalid feed');
    }
    render(checks,true);
  }catch{
    render([],false);
  }finally{
    inFlight=false;
    refresh.disabled=false;
  }
}

refresh.addEventListener('click',load);
setInterval(()=>{if(!document.hidden)void load();},60_000);
void load();
