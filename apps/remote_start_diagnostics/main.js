'use strict';
const fs=require('fs');
const path=require('path');
const mgu=require('./kit/mgu');
const M=require('./model');
const groups=[
 {iface:"de.bmw.infotainment.climate.climatemaster.ClimateMaster", fields:{statusAvailableParkingFunctionsRES:['RES availability',M.availability],parkingFunctionsRES:['ClimateMaster RES flag',M.master]}},
 {iface:"de.bmw.infotainment.climate.Climate2", fields:{statusAirConditionParkFunctions:['Climate2 RES setup',M.setup]}},
 {iface:"de.bmw.infotainment.vehicle.CDS", fields:{statusEngineStatus:['Engine status',M.engine],statusEngineSpeed2:['Engine speed (unscaled)',M.rpm]}}
];
mgu.run({async start(ctx){
 const {ui,log}=ctx, samples=Object.create(null), subs=Object.create(null), history=[];
 let busy=false, notice='Waiting for vehicle data', visible=true;
 const record=(g,f,v)=>{
   const key=g.iface+'.'+f;
   let raw;
   try { raw=JSON.parse(JSON.stringify(v)); } catch(e){ raw=null; }
   const value=g.fields[f][1](raw);
   const old=samples[key];
   samples[key]={value,raw,at:Date.now()};
   if(!old||old.value!==value){
     history.push({key,value,at:Date.now()});
     if(history.length>100)history.shift();
     log.info(key+': '+value);
   }
 };
 async function connect(){
   for(const g of groups){
     const handlers={};
     Object.keys(g.fields).forEach(f=>handlers[f]=v=>record(g,f,v));
     try{
       subs[g.iface]=await ctx.signals.watch(g.iface,'1',handlers,log);
     }catch(e){subs[g.iface]={error:String(e),available:false};}
   }
   notice='Select Refresh for a new read; Export JSON for evidence';
 }
 async function refresh(){
   if(busy||!visible)return;
   busy=true; notice='Reading available providers...';
   try{
     for(const g of groups){
       const sub=subs[g.iface];
       if(!visible)break;
       if(!sub||!sub.available||!sub.proxy)continue;
       for(const f of Object.keys(g.fields)){
         if(!visible)break;
         try{record(g,f,await sub.proxy.getValue(f,3000));}
         catch(e){log.warn('Read '+f+': '+e);}
       }
     }
     notice='Refresh finished; check age and provider status';
   }finally{busy=false;}
 }
 ui.onVisible((name,on)=>{if(name==='MAIN')visible=on;});
 ui.onClick('BTN_REFRESH',()=>{refresh().catch(e=>log.warn(String(e)));});
 ui.onClick('BTN_EXPORT',()=>{
   try{
     const target=path.join(ctx.dataDir,'res-diagnostics.json');
     const providers=groups.map(g=>({iface:g.iface,available:!!(subs[g.iface]&&subs[g.iface].available),error:subs[g.iface]&&subs[g.iface].error||null}));
     fs.mkdirSync(ctx.dataDir,{recursive:true});
     fs.writeFileSync(target+'.tmp',JSON.stringify({version:'0.1.0',at:new Date().toISOString(),readOnly:true,providers,samples,history},null,2));
     fs.renameSync(target+'.tmp',target);
     notice='Saved res-diagnostics.json in app data directory';
     log.info('RES export: '+target);
   }catch(e){notice='Export failed';log.warn(String(e));}
 });
 function draw(){
   const cv=ctx.canvas(1600,520).clear('#0a101b');
   const txt=(s,x,y,size,color)=>cv.text(String(s),x,y,size,color||'#f5f7fb',{literal:true});
   txt('REMOTE START DIAGNOSTICS  /  0.1.0',45,52,30);
   txt('READ ONLY - Engine start disabled - Compatibility not established',45,90,22,'#eabf75');
   let y=120;
   for(const g of groups){
     const sub=subs[g.iface];
     for(const f of Object.keys(g.fields)){
       const sample=samples[g.iface+'.'+f], age=sample?Math.max(0,Math.floor((Date.now()-sample.at)/1000)):null;
       const provider=!sub?'Connecting':sub.error?'Provider error':sub.available?'Connected':'Unavailable';
       cv.roundRect(45,y,1510,59,9,'#182333');
       txt(g.fields[f][0],65,y+37,24);
       txt(sample?sample.value:'No data',530,y+37,24);
       txt(provider+(age===null?'':' / '+age+'s ago'),1040,y+37,20,'#a6b5c9');
       y+=65;
     }
   }
   txt(notice,45,480,20,'#a6b5c9');
   return ui.image('MAIN_GFX',cv);
 }
 ctx.loop('MAIN',2,draw);
 draw().catch(e=>log.warn(String(e)));
 connect().catch(e=>{notice='Connection error';log.warn(String(e));});
}});
