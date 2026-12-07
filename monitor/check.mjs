import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const services=[
  {id:'site',url:'https://poroms.ci/',title:'POROMS | Logiciel de gestion hôtelière'},
  {id:'app',url:'https://app.poroms.ci/app',title:'POROMS — Gestion hôtelière'},
  {id:'api',url:'https://app.poroms.ci/api/ready'},
  {id:'admin',url:'https://admin.poroms.ci/superadmin',title:'POROMS — Gestion hôtelière'},
];

export async function probe(service,request=fetch){
  const started=performance.now();
  const result={id:service.id,state:'down',ms:null};
  try{
    const response=await request(service.url,{redirect:'error',signal:AbortSignal.timeout(20_000)});
    if(!response.ok){
      await response.body?.cancel();
      return result;
    }
    let valid;
    if(service.title){
      const html=await response.text();
      valid=html.includes('<title>'+service.title+'</title>');
    }else{
      const data=await response.json();
      valid=data.status==='ready'&&data.service==='poroms-api';
    }
    if(valid){
      result.state='up';
      result.ms=Math.round(performance.now()-started);
    }
  }catch{
    // Publish the outcome only. Network and server error bodies stay private.
  }
  return result;
}

export async function update(file){
  let previous={checks:[]};
  try{previous=JSON.parse(await readFile(file,'utf8'));}
  catch(error){if(error.code!=='ENOENT')throw error;}
  const results=await Promise.all(services.map(service=>probe(service)));
  const checkedAt=new Date().toISOString();
  const cutoff=Date.parse(checkedAt)-25*60*60*1000;
  const checks=previous.checks.filter(check=>Date.parse(check.checkedAt)>=cutoff);
  checks.push({checkedAt,results});
  await writeFile(file,JSON.stringify({checks})+'\n');
  return results;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const results=await update(process.argv[2]);
  console.log(results.map(({id,state})=>`${id} ${state}`).join('\n'));
}
