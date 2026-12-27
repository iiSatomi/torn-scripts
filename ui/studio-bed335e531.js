/* Frostbite local render hooks v1 */
// The editor and the export pack share the same color grading.
const Outpost=(()=>{
 const colors={
  Glacier:['#87ceff',null],
  Aurora:['#3de8c4',['040d19','07233b','065662','0b9b8d','60e3c5','cbfff1','ffffff']],
  Violet:['#b995ff',['0a071a','21153d','52318d','8651ce','c899f8','f0deff','fffefe']],
  Gold:['#f1b859',['0b0e1c','1d2433','664733','c08238','f8c36b','fff1cb','fffefa']],
  Crimson:['#ff5a66',['0e0912','240d1a','761326','ce283e','ff797e','ffdbd5','fff9fa']],
  Rose:['#ff96cb',['120e22','301632','802a62','d24b97','f994cc','ffe2f3','fffafd']],
  Silver:['#ccd6e0',['05070f','151b26','3f4d5a','737e8c','b3c0cd','e7f2fc','ffffff']]
 };
 const lut={};
 for(const [key,[,r]] of Object.entries(colors)){
  if(!r)continue;
  const at=[0,35,76,124,171,221,255],rgb=r.map(h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)));
  let items=lut[key]=[];
  for(let l=0,i=1;l<256;l++){
   if(l>at[i])i++;let a=rgb[i-1],b=rgb[i],k=(l-at[i-1])/(at[i]-at[i-1]);
   items.push(a.map((x,j)=>x*(1-k)+b[j]*k));
  }
 }
 const limit=v=>v<0?0:v>1?1:v;
 function grade(p,key){
  const table=lut[key];if(!table)return;
  for(let i=0;i<p.length;i+=4){
   let r=p[i],g=p[i+1],b=p[i+2],l=(r*56+g*154+b*46+128)>>8;
   // Take the strongest hue from the sky and blue ice. Protect fur, glints, lanterns and firelight.
   const warm=limit((r-b-2)*.025),cool=limit((b-r-6)*.018),gray=limit((l-140)*.009);
   let k=(.24+.7*cool+.16*(1-gray))*(1-.90*warm);
   k=Math.min(.96,k);const a=table[l],s=k*.93;
   p[i]=r+(a[0]-r)*s;p[i+1]=g+(a[1]-g)*s;p[i+2]=b+(a[2]-b)*s;
  }
 }
 function render(c,s,im,v){
  c.save();c.drawImage(im,0,0,1800,450);
  if(lut[s.palette]){let frame=c.getImageData(0,0,1800,450);grade(frame.data,s.palette);c.putImageData(frame,0,0)}
  const line=v?.[0];
  if(line?.text?.trim()&&line.scale){
   let center=s.center,mid=center?226:384,sz=(center?88:65)*line.scale/100;
   if(center){
    c.save();c.translate(900,225);c.scale(1,.46);let g=c.createRadialGradient(0,0,50,0,0,617);g.addColorStop(0,'#010717ee');g.addColorStop(.68,'#010717b9');g.addColorStop(1,'#01071700');c.fillStyle=g;c.fillRect(-670,-530,1340,1060);c.restore();
   }else{
    let g=c.createLinearGradient(0,250,0,450);g.addColorStop(0,'#00041500');g.addColorStop(.68,'#010714cc');g.addColorStop(1,'#000414f2');c.fillStyle=g;c.fillRect(0,248,1800,202);
   }
   c.textAlign='center';c.textBaseline='alphabetic';c.fillStyle=line.color;c.font=sz+'px fbtech';
   c.shadowColor='#000619';c.shadowBlur=9;c.shadowOffsetY=3;if('letterSpacing'in c)c.letterSpacing=.075*sz+'px';
   let m=c.measureText(line.text),max=center?1020:1600,y=mid+((m.actualBoundingBoxAscent||.72*sz)-(m.actualBoundingBoxDescent||0))*.5;
   c.fillText(line.text,900,y,max);
   let w=Math.min(max,m.width);
   if(w<max-160){c.shadowBlur=0;c.shadowOffsetY=0;c.fillStyle=colors[s.palette][0];
    for(let sign of [-1,1]){c.save();c.translate(900,mid);c.scale(sign,1);c.fillRect(w/2+51,-1.5,Math.min(198,(max-w)/2-57),3);c.translate(w/2+32,0);c.rotate(Math.PI/4);c.fillRect(-6,-6,12,12);c.restore()}
   }
  }
  c.restore();
 }
 return {colors,grade,render};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Outpost;

;
// Live lettering and editorial ornaments for the winter series.
window.FBWinter=(()=>{
 const W=1800,H=450;
 const make=()=>{let e=document.createElement('canvas');e.width=W;e.height=H;return e};
 const temp=make(),mask=temp.getContext('2d',{willReadFrequently:true});
 const foil=make(),paper=foil.getContext('2d');let sample;
 const rgba=(s,t)=>'rgba('+[1,3,5].map(j=>parseInt(s.slice(j,j+2),16)).join(',')+','+t+')';
 const paint=(c,x,y,u,v,stops)=>{let g=c.createLinearGradient(x,y,u,v);for(let [t,o] of stops)g.addColorStop(t,o);return g};
 function rnd(z=6){return ()=>((z=z*16807%2147483647)/2147483647)}
 function dot(c,x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
 function poly(c,col,p){c.beginPath();for(let [x,y] of p)c.lineTo(x,y);c.closePath();c.fillStyle=col;c.fill()}
 function gem(c,x,y,r,col){poly(c,col,[[x-r,y],[x,y-r],[x+r,y],[x,y+r]])}
 function flare(c,x,y,r,col){c.save();c.translate(x,y);let grad=c.createRadialGradient(0,0,0,0,0,r);grad.addColorStop(0,'#ffffff');grad.addColorStop(.12,col+'ae');grad.addColorStop(1,col+'00');dot(c,0,0,r,grad);c.scale(r,r);c.fillStyle='#ffffff';for(let i=0;i<4;i++){c.beginPath();c.moveTo(-.09,0);c.quadraticCurveTo(-.026,-.046,0,-1.2);c.quadraticCurveTo(.026,-.046,.09,0);c.fill();c.rotate(Math.PI/2)}c.restore()}
 function flake(c,x,y,r,col){c.save();c.strokeStyle=col;c.lineWidth=Math.max(r/12,1.4);c.lineCap='round';c.translate(x,y);c.scale(r/50,r/50);c.lineWidth=4;
 for(let i=0;i<6;i++){c.rotate(Math.PI/3);c.beginPath();c.moveTo(0,0);c.lineTo(0,-45);c.moveTo(-11,-39);c.lineTo(0,-27);c.lineTo(11,-39);c.moveTo(-6,-20);c.lineTo(0,-13);c.lineTo(6,-20);c.stroke();gem(c,0,-46,4,col)}c.restore()}
 function rails(c,x,y,inner,outer,color,type=0){
 for(let sign of [-1,1]){
 c.save();c.translate(x,y);c.scale(sign,1);
 const g=paint(c,inner,0,outer,0,[[0,color],[.68,color+'9d'],[1,color+'00']]);c.fillStyle=g;
 if(type===1){poly(c,g,[[inner,0],[inner+13,-9],[inner+25,0],[inner+13,9]]);c.fillRect(inner+25,-2,outer-inner-25,3);c.fillRect(inner+47,6,outer-inner-62,1.5)}
 else if(type===2){for(let k=0;k<3;k++){let dx=inner+22*k;poly(c,k===2?'#f8feff':color,[[dx-5,-10],[dx+6,-10],[dx+15,10],[dx+4,10]])}c.fillRect(inner+68,-1,outer-inner-68,2)}
 else{gem(c,inner,0,6,color);c.fillRect(inner+13,-1,outer-inner-13,2.4)}
 c.restore()}
 }
 function base(c,s,im){
  c.save();c.drawImage(im,0,0,W,H);let [deep,mid,tone,white,ac]=s.paint,r=rnd(173),m=s.mode;
  let star=(x,y,n)=>flare(c,x,y,n,tone);
  if(m==='frost'){for(let i=0;i<910;i++){let x=r()*W,y=r()*H,e=r()**6*2.8+.5;dot(c,x,y,e,rgba(white,r()*.48+.11))}
  for(let [x,y,k]of [[286,92,29],[1246,342,11],[1532,105,9],[473,380,22],[1320,53,14]])star(x,y,k);
  for(let i=0;i<2;i++){let y=i?391:46;rails(c,900,y,48,344,ac);flake(c,900,y,i?18:21,tone)}
  }else if(m==='spire'){
   rails(c,900,69,136,502,ac,1);for(let [x,y] of [[259,140],[1465,334],[1615,94],[438,353]])star(x,y,24);
   rails(c,900,392,40,362,ac);gem(c,900,392,13,white);gem(c,900,392,7,mid);
  }else if(m==='alps'){for(let [x,y,z] of [[285,165,14],[1462,106,17],[1148,63,9],[1300,265,13],[569,61,8]])star(x,y,z)}
  else if(m==='court'){
   for(let a of [-1,1])for(let b of [-1,1]){c.save();c.translate(a<0?1800:0,b<0?450:0);c.scale(a,b);let g=paint(c,0,0,570,0,[[0,tone],[.47,ac],[1,ac+'55']]);c.strokeStyle=g;
    for(let i=0;i<3;i++){let d=20+i*9;c.beginPath();c.moveTo(900,d);c.lineTo(90-i*6,d);c.lineTo(d,90-i*2);c.lineTo(d,225);c.lineWidth=i===1?1:2.6;c.stroke()}
    poly(c,ac,[[22,23],[57,23],[23,57]]);gem(c,65,65,9,tone);gem(c,88,88,5,tone);c.restore()}
   rails(c,900,77,145,620,ac,1);rails(c,900,370,72,624,ac,1);flake(c,900,370,36,tone);
   for(let i of [142,1658]){gem(c,i,221,22,ac);gem(c,i,221,17,deep);gem(c,i,221,8,white)}
  }else if(m==='cap'){rails(c,900,80,172,634,ac,2);for(let [x,y,z] of [[81,122,47],[1686,96,31],[1733,365,51],[176,411,16],[443,86,24],[1230,383,17]]){c.save();c.globalAlpha=.6;flake(c,x,y,z,white);c.restore()}}
  else if(m==='neon'){
   for(let i=0;i<2;i++){c.beginPath();c.moveTo(224,391-i*12);c.bezierCurveTo(385,367,1186,331-i*12,1546,323-i*9);c.quadraticCurveTo(856,349+i*2,224,395-i*12);c.fillStyle=i?'#ffbcf4':ac;c.shadowColor=i?'#ff1884':ac;c.shadowBlur=18;c.fill()}c.shadowBlur=0;
   star(243,192,34);star(1552,203,24);star(1501,162,12);
  }else if(m==='guardians'){
   rails(c,900,75,62,344,tone,1);rails(c,900,372,42,288,tone);flake(c,900,75,32,tone);gem(c,900,372,13,ac);gem(c,900,372,6,white)
  }else {
   const x=s.lines[1].x,y=s.lines[0].cy,w=s.lines[1].w/2;
   const mode=m==='cup'?1:m==='watch'||m==='rules'?2:0;
   rails(c,x,y,m==='watch'?145:m==='payout'?330:m==='cup'?385:m==='rules'?340:352,w,ac,mode);
   if(m==='watch'||m==='rules'){
    for(let sign of [-1,1]){c.save();c.translate(x,376);c.scale(sign,1);poly(c,ac,[[6,-12],[15,-12],[24,4],[38,4],[46,10],[19,10]]);c.fillStyle=paint(c,60,0,w,0,[[0,ac],[1,ac+'16']]);c.fillRect(55,5,w-55,2);c.restore()}
   }else{
    let yy=m==='cup'?367:374;rails(c,x,yy,48,w,ac,1);if(m==='cup')poly(c,ac,Array.from({length:10},(_,i)=>[x+Math.sin(i*Math.PI/5)*(i%2?12:28),yy-Math.cos(i*Math.PI/5)*(i%2?12:28)]));else flake(c,x,yy,21,tone)
   }
  }
  c.restore()
 }
 function noise(){
 if(sample)return sample;
 let tile=document.createElement('canvas');tile.width=tile.height=222;
 let c=tile.getContext('2d'),a=c.createImageData(222,222),r=rnd(89);
 for(let i=0;i<a.data.length;i+=4){let col=r()>.54?255:0;for(let k=0;k<3;k++)a.data[i+k]=col;a.data[i+3]=Math.round(r()**2*59)}
 c.putImageData(a,0,0);for(let i=0;i<120;i++){let x=r()*222,y=r()*222;poly(c,i%2?'#ffffff20':'#18325218',[[x,y],[x+1,y-1],[x-6-r()*14,y+r()*14]])}return sample=tile
 }
 function frost(c,px,x0,x1,y0,y1,mode,ac,mid,white){
 const r=rnd(1772),heavy=mode==='block',cap=heavy?19:mode==='slab'?6:3.1;
 let end=-1,tops=[],bottoms=[];
 for(let x=x0;x<x1;x++){
  for(let y=y0;y<y1;y++){if(px[(y*W+x)*4+3]>172){tops[x]=y;break}}
  for(let y=y1-1;y>=y0;y--){if(px[(y*W+x)*4+3]>172){bottoms[x]=y;break}}
 }
 for(let x=x0;x<x1;x++){
  let y=tops[x];if(!y)continue;
  if((heavy||mode==='slab')&&tops[x-4]&&tops[x+5]&&Math.abs(tops[x-4]-tops[x+5])<6){
   let lift=(Math.sin(x*.053)*.19+Math.cos(x*.091)*.11+.64)*cap;
   if(x%2===0)dot(c,x,y-lift*.51,lift*.90+r()*3,'#cdeafa');
  }
 }
 if(heavy||mode==='slab')for(let x=x0;x<x1;x+=2){
  let y=tops[x];if(y&&tops[x-4]&&tops[x+5]&&Math.abs(tops[x-4]-tops[x+5])<6){
   let lift=(Math.sin(x*.053)*.19+Math.cos(x*.091)*.11+.64)*cap;
   dot(c,x,y-lift*.95,lift*.71+r()*2.2,'#f7fdff');if(r()>.72)dot(c,x,y-lift*1.8-r()*3,r()*2+1,'#ffffff')
  }
 }
 for(let x=x0+4;x<x1-4;x++){
   const y=bottoms[x];if(!y||x<=end||!bottoms[x+4]||Math.abs(bottoms[x-3]-bottoms[x+3])>7)continue;
   if(r()>(heavy?.18:mode==='slab'?.13:.05))continue;
   let len=(heavy?62:mode==='slab'?38:19)*r()**2+7,ww=2.4+len*.094;
   let tip=x+ww*(r()-.5)*.67;
   poly(c,paint(c,x-ww,0,x+ww,0,[[0,mid],[.28,ac],[.56,white],[.74,ac],[1,mid]]),[[x-ww,y-4],[x+ww,y-4],[x+ww*.6,y+len*.25],[tip,y+len],[x-ww*.48,y+len*.39]]);
   end=x+ww+3;
 }
 }
 function type(c,s,l,v,fonts){
  const [deep,mid,tone,lit,ac]=s.paint,mode=l.effect,tag=mode==='tag',str=String(v.text||'').replace(/[\r\n]+/g,' ');
  if(!str.trim())return;
  const custom=v.color.toLowerCase()!==l.color.toLowerCase(),white=custom?v.color:lit,light=custom?v.color:tone,main=custom?v.color:ac;
  const font=fonts[l.font],r=rnd(339);
  let set=(ctx,px)=>{ctx.font=px+'px "'+font+'"';ctx.letterSpacing=px*(l.tracking||0)/1000+'px';ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.lineJoin='round';ctx.lineCap='round'};
  set(mask,300);let m=mask.measureText(str),mw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight||m.width,mh=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent||200;
  const sample=mask.measureText(l.text),wh=(sample.actualBoundingBoxAscent+sample.actualBoundingBoxDescent)||210,ww=sample.actualBoundingBoxLeft+sample.actualBoundingBoxRight||sample.width;
  let size=300*l.h/wh,ratio=l.w*wh/ww/l.h;
  let scale=Math.min(l.w/Math.max(mw*size*ratio/300,1),l.h/Math.max(mh*size/300,1),1)*v.scale/100;
  size*=scale;set(mask,size);let metric=mask.measureText(str);
  let x=l.x+(metric.actualBoundingBoxLeft-metric.actualBoundingBoxRight)*ratio/2,y=l.cy+(metric.actualBoundingBoxAscent-metric.actualBoundingBoxDescent)/2;
  let wid=(metric.actualBoundingBoxLeft+metric.actualBoundingBoxRight)*ratio,ht=metric.actualBoundingBoxAscent+metric.actualBoundingBoxDescent;
  const left=l.x-wid/2,top=l.cy-ht/2,bottom=top+ht;
  const meta={name:l.name,text:str,font:l.font,size,centerX:x+metric.width*ratio/2,baseline:y,scaleX:ratio,color:v.color,tracking:l.tracking||0};
  let write=(ctx,fill,w=0,shift=0)=>{
    ctx.save();set(ctx,size);ctx.translate(x,y+shift);ctx.scale(ratio,1);
    if(w){ctx.strokeStyle=fill;ctx.lineWidth=w;ctx.strokeText(str,0,0)}else{ctx.fillStyle=fill;ctx.fillText(str,0,0)}
    ctx.restore()
  };
  c.save();
  if(tag){c.shadowColor=deep;c.shadowBlur=13;c.shadowOffsetY=3;write(c,main);c.restore();return meta}
  mask.clearRect(0,0,W,H);write(mask,'#ffffff');
  const f=mode==='flow',thin=f||mode==='simple',thick=mode==='block',neon=mode==='neon';
  let strength=Math.max(.3,Math.min(1.4,ht/170));
  c.shadowColor='#00091e';c.shadowOffsetY=7*strength;c.shadowBlur=17*strength;write(c,'#01102a',thin?5:12*strength,3*strength);
  c.shadowOffsetY=0;c.shadowBlur=0;
  if(neon){
    c.save();c.shadowBlur=52;c.shadowColor=main;write(c,main,6);write(c,main,5);c.shadowBlur=20;c.shadowColor='#ff278e';write(c,'#fa1cac',10,12);c.shadowBlur=11;c.shadowColor=main;write(c,main,6);c.restore()
  }else{
   let depth=thick?14:thin?1:mode==='tech'?10:5;
   if(!thin)write(c,light,6*strength,depth+2);
   for(let i=depth;i>=1;i-=2)write(c,mid,4.8*strength,i);
   if(!f)write(c,deep,4.8*strength,2);
   if(f){c.shadowBlur=22;c.shadowColor=tone;write(c,tone,3);c.shadowBlur=0}
   write(c,white,(f?.9:mode==='simple'?1.9:3.4)*strength,-1)
  }
  let colors=custom?[[0,'#ffffff'],[.34,white],[1,white]]:mode==='carve'||mode==='tech'?[[0,'#ffffff'],[.31,lit],[.494,light],[.503,ac],[.51,light],[.54,ac],[.88,white],[1,light]]:mode==='slab'||thick?[[0,'#ffffff'],[.23,'#f4feff'],[.5,white],[.73,light],[.92,ac],[1,'#efffff']]:neon?[[0,white],[.46,'#ffffff'],[1,tone]]:[[0,white],[.35,'#ffffff'],[.7,white],[1,light]];
  const grad=paint(c,0,top-y,0,bottom-y,colors);write(c,grad);
  if(!thin&&!neon){
    paper.clearRect(0,0,W,H);paper.save();paper.drawImage(temp,0,0);paper.globalCompositeOperation='source-in';
    paper.fillStyle=paper.createPattern(noise(),'repeat');paper.fillRect(0,0,W,H);paper.restore();c.drawImage(foil,0,0);
    paper.clearRect(0,0,W,H);paper.save();paper.drawImage(temp,0,0);paper.globalCompositeOperation='destination-out';paper.drawImage(temp,2,3);paper.restore();c.drawImage(foil,0,0);
   }
  if(['block','slab','gothic'].includes(mode)){
    const pixels=mask.getImageData(0,0,W,H).data;
    frost(c,pixels,Math.max(1,Math.floor(left)),Math.min(W-1,Math.ceil(left+wid)+1),Math.max(0,Math.floor(top)-1),Math.min(H,Math.ceil(bottom)+2),mode,light,mid,white)
  }
  if(!thin&&!neon){for(let i=0;i<5;i++){let xx=left+wid*(.07+.2*i+.065*r()),yy=top+ht*(i%2?.92:.037);flare(c,xx,yy,6+r()*14,white)}}
  c.restore();return meta
 }
 function render(ctx,s,v,im,fonts,records){
  base(ctx,s,im);if(records)records.base=ctx.canvas.toDataURL('image/png');
  s.lines.forEach((l,i)=>{let canvas=records?make():null,cc=records?canvas.getContext('2d'):ctx;
    let row=type(cc,s,l,v[i],fonts);if(records){records.lines.push({...row,png:canvas.toDataURL('image/png')});ctx.drawImage(canvas,0,0)}
  })
 }
 return {render,type,flake,rails,gem,flare}
})();

;
// Titles stay as text and the artwork stays clean. All dimensions here are in 1800 × 450 banner pixels.
const Summit=(()=>{
 const familyFonts={'Anton-Regular':'Anton','BarlowCondensed-Bold':'Barlow Condensed','Teko-Bold':'Teko','Tomorrow-ExtraBold':'Tomorrow','RussoOne-Regular':'Russo One','Cinzel-ExtraBold':'Cinzel','CinzelDecorative-Black':'Cinzel Decorative','Bungee-Regular':'Bungee','PirataOne-Regular':'Pirata One','MetalMania-Regular':'Metal Mania','Lobster-Regular':'Lobster','Oxanium-Bold':'Oxanium','RacingSansOne-Regular':'Racing Sans'};
 const titles={
  'Recruitment':['RECRUITMENT','NOW RECRUITING','WELCOME','NEW MEMBERS','JOIN THE TEAM','APPLICATIONS OPEN'],
  'Training':['TRAINING','STEADFAST','GYM GAINS','STAT GOALS','TRAINING EVENT','TRAINING GUIDE'],
  'Promotions':['PROMOTIONS','MEMBER OF THE MONTH','MILESTONE','AWARDS','MVP','HALL OF FAME'],
  'Giveaway':['GIVEAWAY','RAFFLE','PRIZE DRAW','WINNERS','LOTTERY','GIVEAWAY RESULTS'],
  'Faction bank':['FACTION BANK','PAYOUTS','BALANCES','DEPOSITS','WITHDRAWALS','LOANS'],
  'Armory':['ARMORY','ARMOURY','LOADOUTS','GEAR LOANS','RESTOCK','ARMOR CHECK'],
  'Revives':['REVIVES','MEDICAL','MEDICAL SUPPORT','REVIVE REQUEST','REVIVE TEAM','REVIVES NEEDED'],
  'Travel':['TRAVEL','FLIGHT PLAN','RETURN HOME','TRAVEL NOTICE','FLYING GUIDE','LANDING TIMES'],
  'Mountain crest':['THE FROSTBITE','FROSTBITE','STEADFAST CALENDAR','FACTION RULES','RECRUITMENT','HALL OF FAME'],
  'Organized crimes':['ORGANIZED CRIMES','OC EFFICIENCY','OC REQUIREMENTS','OC UPDATE','OC SIGNUPS','OC REPORT'],
  'War report':['WAR REPORT','WAR RESULTS','WAR RECAP','WAR PAYOUTS','AFTER ACTION','WAR STATS'],
  'War ends':['WAR ENDS','WAR ENDS SOON','FINAL PUSH','LAST CALL','CEASEFIRE'],
  'War over':['WAR OVER','WAR ENDED','VICTORY','WAR WON','WAR LOST','STAND DOWN'],
  'Newsletter':['NEWSLETTER','WEEKLY NEWS','FACTION UPDATE','ANNOUNCEMENT','MONTHLY UPDATE','FACTION NEWS'],
  'War starts':['WAR STARTS','WAR BRIEFING','WAR MATCHED','WAR PREP','RANKED WAR','WAR LIVE'],
  'Chain call':['CHAIN CALL','CHAIN TARGET','CHAIN LIVE','CHAIN COMPLETE','CHAIN ROSTER','CHAIN WATCH']
 };
 const mix=(a,b,t)=>'#'+[1,3,5].map(j=>Math.round(parseInt(a.slice(j,j+2),16)*(1-t)+parseInt(b.slice(j,j+2),16)*t).toString(16).padStart(2,'0')).join('');
 const plates=new Map();
 function plate(s,im){
   if(plates.has(s.id))return plates.get(s.id);
   let tile;
   if(plates.size>1){let k=plates.keys().next().value;tile=plates.get(k);plates.delete(k)}
   else{tile=document.createElement('canvas');tile.width=1800;tile.height=450}
   Outpost.render(tile.getContext('2d',{willReadFrequently:true}),s,im,[]);
   plates.set(s.id,tile);return tile
 }
 function textOnly(c,t,x,y,w,h,tr,color,font){
  if(!t.trim())return 0;
  c.save();c.font='100px "'+font+'"';c.textAlign='left';c.textBaseline='alphabetic';
  if('letterSpacing' in c)c.letterSpacing=tr+'px';
  const m=c.measureText(t),ww=m.actualBoundingBoxLeft+m.actualBoundingBoxRight||m.width||1,hh=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent||72;
  const sc=Math.min(h/hh,w/ww);
  c.translate(x,y);c.scale(sc,sc);
  c.shadowColor='#000717';c.shadowBlur=10;c.shadowOffsetY=3;c.fillStyle=color;c.fillText(t,((m.actualBoundingBoxLeft||0)-(m.actualBoundingBoxRight||ww))/2,((m.actualBoundingBoxAscent||0)-(m.actualBoundingBoxDescent||0))/2);
  c.restore();return ww*sc
 }
 function render(c,s,lines,im,fonts){
  c.drawImage(plate(s,im),0,0);
  const {type,flake,gem,rails,flare}=FBWinter;
  const [label,title,detail]=lines;
  if(!lines.some(a=>a.text.trim()&&a.scale))return;
  const x=s.x,w=s.w,center=s.layout==='crest',hasLabel=!!label.text.trim(),hasDetail=!!detail.text.trim(),main=!!title.text.trim();
  const accent=Outpost.colors[s.palette][0],shine=mix(accent,'#ffffff',.51),metal=mix(accent,'#07172e',.66),dark=mix(accent,'#010812',.9);
  const paint=[dark,metal,shine,'#f5fcff',accent],rail=s.fx==='tech'?2:s.fx==='carve'?1:0;
  // The upper and lower lines can both be omitted. A long title remains within its own column.
  const cap=center?hasLabel&&hasDetail?72:hasLabel||hasDetail?92:115:hasDetail?116:129;
  const cy=center?hasLabel?(hasDetail?337:359):hasDetail?320:346:hasDetail?219:225;
  const topY=center?263:main?(hasDetail?93:96):hasDetail?174:225;
  const lowY=center?407:main?359:hasLabel?272:225;
  const pen=fonts['Oxanium-Bold'];
  c.save();
  if(!center){
   const a=c.createRadialGradient(x,210,30,x,210,w*.62);a.addColorStop(0,dark+'59');a.addColorStop(1,dark+'00');c.fillStyle=a;c.fillRect(0,0,1800,450)
  }else if(hasLabel||hasDetail){
   const a=c.createLinearGradient(0,204,0,364);a.addColorStop(0,dark+'00');a.addColorStop(1,dark+'a6');c.fillStyle=a;c.fillRect(0,204,1800,246)
  }
  if(hasLabel){
   let extent=textOnly(c,label.text,x,topY,w*.87,Math.min(center?34:51,(center?29:39)*label.scale/100),13,label.color,pen);
   if((w-extent)/2>115)rails(c,x,topY,extent/2+25,w/2,label.color,rail)
  }
  if(main){
   const font=familyFonts[title.face]?title.face:s.font;
   const fx=s.fx,track=fx==='slab'?2:font.includes('Cinzel')?20:font.includes('Teko')?33:11;
   c.save();c.font='300px "'+fonts[font]+'"';if('letterSpacing' in c)c.letterSpacing=track*.3+'px';
   const m=c.measureText(title.text),mw=(m.actualBoundingBoxLeft+m.actualBoundingBoxRight)||m.width, mh=(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)||210;
   c.restore();
   let sc=Math.min(1.28,Math.max(.12,title.scale/100)),span=Math.min(w*(center?1.15:1.045),w*sc);
   let h=Math.min(cap*sc,cap*(center?1.08:1.13),span*mh/Math.max(mw,1)*(center?1.08:1.33));
   let target=Math.min(span,h*mw/mh*(center?1.22:1.13));
   let attr={name:'Title',font,x,cy,h,w:target,text:title.text,color:'#f5fcff',tracking:track,effect:fx};
   type(c,{paint},attr,{...title,scale:100},fonts);
   if(center&&target/2<695){
    for(let sign of [-1,1]){
     const shift=x+sign*(target/2+53);
     flake(c,shift,cy,22,shine);
     c.save();c.translate(shift,cy);c.scale(sign,1);
     let end=745-target/2;let r=c.createLinearGradient(28,0,end,0);r.addColorStop(0,shine);r.addColorStop(1,accent+'00');c.fillStyle=r;c.fillRect(33,-1,end-33,2);c.restore()
    }
   }
  }
  if(hasDetail){
   let extent=textOnly(c,detail.text,x,lowY,w*.91,Math.min(center?32:52,(center?26:38)*detail.scale/100),8,detail.color,pen);
   if((w-extent)/2>106)rails(c,x,lowY,extent/2+25,w/2,accent,0)
  }else if(!center&&main){
   const mid=365;
   rails(c,x,mid,44,w*.48,accent,rail===2?0:rail);
   if(rail===2){for(let k of [-1,0,1])gem(c,x+k*20,mid,k?5:11,k?accent:shine)}
   else if(s.layout==='over'||s.layout==='report'){gem(c,x,mid,18,accent);gem(c,x,mid,12,dark);gem(c,x,mid,6,shine)}
   else flake(c,x,mid,23,shine)
  }
  c.restore()
 }
 return {render,familyFonts,titles};
})();

;
(function () {
  'use strict';
  const W=1800,H=450;
  const api=window.FBanners={init,prepare,draw,keepPair,list:[],fonts:{},scenes:[],extras:[],typefaces:{}};
  const models=new Map(),bitmaps=new Map(),loads=new Map(),prepared=new Set(),frames=new Map();
  const canvas=()=>{const element=document.createElement('canvas');element.width=W;element.height=H;return element};
  const mask=canvas(),ink=mask.getContext('2d');
  let data,boot;

  function init(){
    if(boot)return boot;
    boot=(async()=>{
      const script=document.getElementById('bannerData');
      if(!script)throw new Error('Missing bannerData.');
      data=JSON.parse(script.textContent);
      api.typefaces=data.typefaces;
      for(let p of data.scenery)api.scenes.push({...p,src:data.images[p.im]});
      for(let p of data.extras)api.extras.push({...p,src:data.images[p.im]});
      for(const spec of data.designs){
        const {id,title,thumb}=spec;
        models.set(id,spec);
        if(spec.mode==='header')api.scenes.push({id,title,series:spec.series,thumb:spec.rawThumb,keywords:spec.keywords,palette:spec.palette,group:'Headers',src:data.images[spec.art[0].img]});
        if(spec.mode==='footer'){
          api.scenes.push({id,title,series:spec.series,thumb,keywords:spec.keywords,palette:spec.palette,group:'Footers',src:data.images[spec.art[0].img]});
        }
        api.list.push({id,title,thumb,series:spec.series,half:spec.half,badge:spec.badge,alt:spec.alt,foot:spec.foot,family:spec.family,keywords:spec.keywords,group:spec.group,palette:spec.palette,variants:spec.variants,lines:spec.lines.map(({text,color,name})=>({text,color,name}))});
        if(spec.scene)api.scenes.push({id,title,thumb,group:'Original',src:data.images[spec.art[0].img]});
      }
      await Promise.all(Object.entries(data.fonts).map(async([name,def])=>{
        const face=new FontFace(def.alias,'url('+def.src+')');
        await face.load();
        document.fonts.add(face);
        api.fonts[name]=def.alias;
      }));
      return api;
    })();
    return boot;
  }
  function load(index){
    if(!loads.has(index)){
      const img=new Image();
      const loading=new Promise((resolve,reject)=>{
        img.onload=()=>{bitmaps.set(index,img);resolve(img)};
        img.onerror=()=>{loads.delete(index);reject(new Error('Unable to load banner image '+index+'.'))};
        img.src=data.images[index];
      });
      loads.set(index,loading);
    }
    return loads.get(index);
  }
  // Several colors share one photo. Retain both visible sources while either side is loading.
  let visible=new Set();
  const recent=new Map(),inFlight=new Map();
  function keepPair(a,b){visible=new Set([a,b].map(k=>models.get(k)?.art[0]?.img))}
  function trim(){
    for(let i of recent.keys()){
      if(recent.size<=8)break;
      if(visible.has(i)||inFlight.has(i))continue;
      recent.delete(i);
      for(let k of prepared)if(models.get(k).art[0].img===i)prepared.delete(k);
      loads.delete(i);bitmaps.delete(i);
    }
  }
  async function prepare(id){
    await init();
    const spec=models.get(id);
    if(!spec)throw new Error('Unknown banner design '+id+'.');
    const index=spec.art[0].img;
    if(spec.mode)inFlight.set(index,1+(inFlight.get(index)||0));
    try{
      if(!prepared.has(id)||!bitmaps.has(index)){
        const layers=spec.art.concat(spec.lines.flatMap(l=>l.clip?[l.clip]:[]));
        const decoded=await Promise.all(layers.map(l=>load(l.img)));
        layers.forEach((l,j)=>bitmaps.set(l.img,decoded[j]));
        prepared.add(id);
      }
      if(spec.mode){recent.delete(index);recent.set(index,true);trim()}
      return id;
    }finally{
      if(spec.mode){let count=inFlight.get(index)-1;if(count)inFlight.set(index,count);else inFlight.delete(index)}
    }
  }
  function style(c,layer,color){
    c.font=layer.size+'px "'+api.fonts[layer.font]+'"';
    c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=color;
    if('fontKerning' in c)c.fontKerning='normal';
    if('letterSpacing' in c)c.letterSpacing=((layer.tracking||0)*layer.size/1000)+'px';
  }
  function renderLine(dest,l,v){
    if(!v.text || !v.scale)return;
    const clip=l.clip, c=clip?ink:dest;
    if(clip)c.clearRect(0,0,W,H);
    c.save();
    style(c,l,v.color);
    const delta=l.size*(l.tracking||0)/1000;
    const manual=delta&&!('letterSpacing' in c);
    const m=c.measureText(v.text);
    const width=m.width+(manual?Array.from(v.text).length*delta:0);
    const cap=c.measureText('H').actualBoundingBoxAscent || .7*l.size;
    const cy=l.y-.5*cap;
    // Keep the original optical center, including when a long edit needs smaller type.
    const span=Math.max(width,width+2*(m.actualBoundingBoxLeft||0),2*(m.actualBoundingBoxRight||0)-width);
    const maxW=l.maxWidth||W, sx=l.scaleX||1;
    const fit=v.text===l.text?1:Math.min(1,maxW/Math.max(1,span*sx));
    const scale=fit*v.scale/100;
    c.translate(l.x,cy);c.scale(scale,scale);
    c.save();c.scale(sx,1);
    if(manual){
      let pos=-width/2;
      for(const ch of v.text){c.fillText(ch,pos,cap/2);pos+=c.measureText(ch).width+delta}
    }else c.fillText(v.text,-width/2,cap/2);
    c.restore();
    if(clip){
      c.globalCompositeOperation='source-atop';
      c.drawImage(bitmaps.get(clip.img),clip.x-l.x,clip.y-cy);
      if(v.color.toLowerCase()!==l.color.toLowerCase()){
        // Preserve the original ice, metallic or chrome detail underneath a custom tint.
        c.fillStyle=v.color;c.globalAlpha=.82;
        c.fillRect(-W,-H*2,2*W,4*H);
      }
    }
    c.restore();
    if(clip)dest.drawImage(mask,0,0);
  }
  function values(spec,lines){
    return spec.lines.map((orig,i)=>{
      const item=lines?.[i];
      const text=String((typeof item==='string'?item:item?.text)??orig.text).replace(/[\r\n]+/g,' ');
      const color=/^#[0-9a-f]{6}$/i.test(item?.color)?item.color:orig.color;
      const num=Number(item?.scale??100);
      return {text,color,face:item?.face,scale:Number.isFinite(num)?Math.max(0,Math.min(1000,num)):100};
    });
  }
  function frame(spec,lines){
    const v=values(spec,lines),key=spec.id+'|'+JSON.stringify(v);
    if(frames.has(key)){const item=frames.get(key);frames.delete(key);frames.set(key,item);return item}
    let item;
    if(frames.size>=3){const first=frames.keys().next().value;item=frames.get(first);frames.delete(first)}
    else item=canvas();
    const c=item.getContext('2d');
    c.clearRect(0,0,W,H);
    if(spec.mode==='header'){
      Summit.render(c,spec,v,bitmaps.get(spec.art[0].img),api.fonts);frames.set(key,item);return item
    }
    if(spec.mode==='footer'){
      Outpost.render(c,spec,bitmaps.get(spec.art[0].img),v);frames.set(key,item);return item
    }
    if(spec.mode){FBWinter.render(c,spec,v,bitmaps.get(spec.art[0].img),api.fonts);frames.set(key,item);return item}
    for(const l of spec.art)c.drawImage(bitmaps.get(l.img),l.x,l.y);
    spec.lines.forEach((l,i)=>renderLine(c,l,v[i]));
    frames.set(key,item);
    return item;
  }
  function draw(ctx,id,lines,x=0,y=0,w=W,h=w/4){
    if(!prepared.has(id))return false;
    const item=frame(models.get(id),lines);
    // Drawing a bounded offscreen canvas clips even deliberately oversize lettering.
    ctx.save();
    try{
      ctx.imageSmoothingEnabled=true;
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(item,x,y,w,h);
    }finally{ctx.restore()}
    return true;
  }
})();

;
// Frostbite chart renderer. Coordinates are in the 1800 px master canvas.
(function () {
  'use strict';

  const LEFT = 78, RIGHT = 1722, WIDTH = RIGHT - LEFT;
  const statColors = { DEFENSE: '#72d4ff', DEXTERITY: '#87f1cc', STRENGTH: '#ffd087', SPEED: '#bcb4ff' };
  const faces = { tech: 'fbtech', bold: 'fbbold', semi: 'fbsemi' };
  const titles = { oc: ['LEVEL  /  OC', 'MINIMUM EFFICIENCY BY ROLE'], calendar: ['MONTH', 'PRIMARY', 'SECONDARY'], table: [] };
  const limit = (v, low, high) => Math.min(high, Math.max(low, v));
  const number = (v, fallback) => Number.isFinite(+v) ? +v : fallback;
  const str = v => v == null ? '' : String(v).trim();
  const within = (v, low, high, fallback = 1) => limit(number(v, fallback), low, high);
  const cellsOf = r => Array.isArray(r?.cells) ? r.cells : [];
  const bandSizes = n => n <= 3 ? [n] : [Math.ceil(n / 2), Math.floor(n / 2)];

  function channels(color) {
    let hex = color.replace(/^#/, '');
    if (hex.length === 3) hex = hex.split('').map(ch => ch + ch).join('');
    let n = parseInt(hex.slice(0, 6), 16);
    return [n >>> 16, (n >>> 8) & 255, n & 255];
  }
  function rgba(rgb, alpha) { return 'rgba(' + rgb.join(',') + ',' + alpha + ')'; }
  function blend(a, b, t) { return a.map((x, i) => Math.round(x + (b[i] - x) * t)); }
  function gradient(c, x, y, xx, yy, stops) {
    const g = c.createLinearGradient(x, y, xx, yy);
    stops.forEach(([p, col]) => g.addColorStop(p, col));
    return g;
  }
  function path(c, points, color, weight = 0) {
    c.beginPath();
    points.forEach(([x,y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    if (weight) {
      c.lineWidth = weight;
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
  }
  function rule(c, x1, x2, y, col, w = 2) {
    c.fillStyle = col;
    c.fillRect(x1, y - w / 2, x2 - x1, w);
  }
  function upright(c, x, top, bottom, col, w = 2) {
    c.fillStyle = col;
    c.fillRect(x - w / 2, top, w, bottom - top);
  }
  function diamond(c, x, y, r, color) {
    path(c, [[x, y-r], [x+r, y], [x, y+r], [x-r, y]], color);
  }

  function geometry(config) {
    const kind = config.kind === 'oc' || config.kind === 'calendar' ? config.kind : 'table';
    const density = within(config.density, .8, 1.5), scale = within(config.scale, .75, 1.4);
    const rows = Array.isArray(config.rows) ? config.rows : [];
    const headers = Array.isArray(config.headers) ? config.headers : [];
    const markers = config.markers || 'roman';
    const markerSpace = markers !== 'none';
    const headerH = Math.round(83 * density);
    let cols = headers.length - 1;
    if (kind === 'table') for (const row of rows) cols = Math.max(cols, cellsOf(row).length);
    cols = kind === 'calendar' ? 2 : kind === 'oc' ? 1 : limit(cols, 1, 5);
    const rawDivider = kind === 'calendar' ? 651 : kind === 'oc' ? 655 : [0, 710, 640, 590, 532, 481][cols];
    const divider = rawDivider - (markerSpace ? 0 : 94);
    const step = (kind === 'calendar' ? 109 : 130.8) * density;
    // Accumulate fractional pitch without a rounding drift on longer tables.
    let bottom = headerH;
    const layout = rows.map((row, index) => {
      const bands = kind === 'oc' ? bandSizes(limit(cellsOf(row).length, 1, 6)) : [cols];
      const top = Math.round(bottom);
      bottom += step * bands.length;
      return {row: row || {}, index, top, height: Math.round(bottom) - top, bands};
    });
    return {kind, scale, density, markers, headerH, divider, cols, layout, headers, height: Math.round(bottom)};
  }
  function roman(num) {
    if (num > 3999) return String(num);
    let answer = '';
    for (const [v, glyph] of [[1000,'M'], [900,'CM'], [500,'D'], [400,'CD'], [100,'C'], [90,'XC'], [50,'L'], [40,'XL'], [10,'X'], [9,'IX'], [5,'V'], [4,'IV'], [1,'I']]) {
      while (num >= v) { answer += glyph; num -= v; }
    }
    return answer;
  }

  function statIcon(c, x, y, size, stat, color) {
    c.save();
    c.translate(x, y);
    c.scale(size / 100, size / 100);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.fillStyle = c.strokeStyle = color;
    c.lineWidth = 6;
    const line = (points, weight = 5) => path(c, points, color, weight);
    if (stat === 'DEFENSE') {
      c.beginPath();
      c.moveTo(0,-43); c.lineTo(37,-30); c.lineTo(34,2); c.quadraticCurveTo(32,24,0,43);
      c.quadraticCurveTo(-33,24,-34,2); c.lineTo(-37,-30); c.closePath(); c.stroke();
      c.beginPath();
      c.moveTo(0,-32); c.lineTo(26,-23); c.lineTo(24,2); c.quadraticCurveTo(22,16,0,31); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-23,-20); c.lineTo(-23,-3); c.quadraticCurveTo(-22,10,-10,18);
      c.lineWidth = 4; c.stroke();
    } else if (stat === 'DEXTERITY') {
      for (const [a,b,d,e,f,g,h,i,j,k] of [[-42,36,-20,-24,5,-40,-8,-9,-3,-10],[-14,37,10,-23,31,-37,19,-8,24,-10],[12,38,30,-6,47,-22,40,0,44,-2]]) {
        c.beginPath(); c.moveTo(a,b); c.quadraticCurveTo(d,e,f,g); c.lineTo(h,i); c.lineTo(j,k); c.closePath(); c.fill();
      }
    } else if (stat === 'STRENGTH') {
      c.beginPath(); c.moveTo(-40,22); c.quadraticCurveTo(-29,33,-3,34); c.bezierCurveTo(42,35,49,0,26,-8);
      c.quadraticCurveTo(9,-15,0,-6); c.quadraticCurveTo(-4,-19,-21,-15); c.lineTo(-13,-29); c.lineTo(-1,-26);
      c.lineTo(7,-36); c.lineTo(-4,-44); c.lineTo(-21,-43); c.quadraticCurveTo(-33,-32,-41,6);
      c.closePath(); c.lineWidth = 6.3; c.stroke();
      c.beginPath(); c.moveTo(-18,7); c.quadraticCurveTo(-3,-8,12,3); c.moveTo(3,-7); c.quadraticCurveTo(-3,-1,-3,5);
      c.lineWidth = 5; c.stroke();
      c.beginPath(); c.moveTo(-33,12); c.quadraticCurveTo(-12,33,25,18); c.quadraticCurveTo(-3,38,-34,18); c.closePath(); c.fill();
    } else if (stat === 'SPEED') {
      path(c, [[5,-42],[-20,7],[-2,7],[-15,44],[36,-11],[12,-10],[32,-42]], color);
      line([[-34,-21],[-16,-21]]); line([[-46,-5],[-24,-5]]); line([[-37,14],[-25,14]]);
    }
    c.restore();
  }

  function medallion(c, x, y, r, a, i, p) {
    const t = (fraction, alpha = 1) => rgba(blend(p, a, fraction), alpha);
    const silver = gradient(c, x-r, y-r, x+r, y+r, [
      [0,rgba(i,1)], [.27,rgba(blend(i,a,.25),1)], [.5,t(.38)], [.74,rgba(a,1)], [1,t(.3)]
    ]);
    diamond(c,x,y,r,silver);
    diamond(c,x,y,r-4,rgba(blend(p,[0,5,26],.48),1));
    diamond(c,x,y,r-9,gradient(c,x-r,y-r,x+r,y+r,[[0,t(.34)],[.42,t(.13)],[1,rgba(blend(p,[0,8,20],.9),1)]]));
    path(c,[[x-r+9,y],[x,y-r+9],[x+r-9,y]],rgba(i,.51),1.4);
  }

  function draw(c, config = {}, y = 0) {
    const g = geometry(config);
    const {kind, scale, markers, headerH, divider, cols, layout, headers} = g;
    const accent = config.accent || '#71eefa', ink = config.ink || '#f1f9ff', panel = config.panel || '#06233b';
    const a = channels(accent), i = channels(ink), p = channels(panel);
    const op = within(config.opacity, 0, 1, .9), ruled = config.lines !== false;
    const ruleInk = rgba(blend(i, a, .45), .31), ruleLight = rgba(blend(i, a, .65), .51);
    const ruleBright = rgba(blend(i, a, .78), .9);
    const ice = rgba(blend(i, blend(p, a, .68), .31), 1);
    const targets = [], topY = number(y,0), baseY = topY + headerH, endY = topY + g.height;
    const colorByValue = (label) => {
      const v = Number(label);
      if (kind === 'oc' && str(label) && Number.isFinite(v)) {
        if (v >= 70) return '#ffd38a';
        if (v < 65) return '#79efcd';
      }
      return accent;
    };
    const hit = (x, y, w, h, row, col) => {
      const target = {x, y, w, h, row, col, parts: []};
      targets.push(target);
      return target;
    };
    const part = (target, key, x, y, w, h) => { target.parts.push({x,y,w,h,key}); };
    c.save();
    c.lineCap = 'butt';
    c.lineJoin = 'miter';
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
    c.direction = 'ltr';
    c.beginPath();
    c.rect(0, topY, 1800, g.height);
    c.clip();

    // Fit by actual ink bounds. Reduce horizontal width only a little before shrinking the whole line.
    function text(key, value, face, size, x, centerY, maxWidth, maxHeight, color, tracking = 0, align = 'center', wrap = false) {
      const raw = str(value);
      if (!raw || maxWidth < 1 || maxHeight < 1) return 0;
      const style = config.styles?.[key] || {};
      const px = size * scale * within(style.scale, 5, 500, 100) / 100;
      c.font = px + 'px ' + faces[face] + ', sans-serif';
      if ('letterSpacing' in c) c.letterSpacing = (tracking * px / 1000) + 'px';
      c.fillStyle = style.color || color;
      const measure = value => {
        const m = c.measureText(value);
        const ascent = m.actualBoundingBoxAscent || px * .7;
        const descent = m.actualBoundingBoxDescent || 0;
        const left = m.actualBoundingBoxLeft || 0;
        const width = (m.actualBoundingBoxRight || m.width) + left;
        return {value, ascent, descent, left, width: Math.max(1, width), height: Math.max(1, ascent + descent)};
      };
      const single = measure(raw.replace(/\s*\n\s*/g, ' '));
      let lines = [single];
      if (wrap && single.width / maxWidth > 1.45 && /\s/.test(raw) && raw.length < 350) {
        const words = raw.split(/\s+/);
        let best = Infinity, pair;
        const middle = raw.length / 2;
        // Only test the few word breaks near the middle. This stays fast on long pasted instructions.
        const candidates = words.map((_,idx) => idx).slice(1).sort((a,b) =>
          Math.abs(words.slice(0,a).join(' ').length - middle) - Math.abs(words.slice(0,b).join(' ').length - middle));
        for (const cut of candidates.slice(0,6)) {
          const l = measure(words.slice(0,cut).join(' '));
          const r = measure(words.slice(cut).join(' '));
          const cost = Math.max(l.width,r.width) + .07 * Math.abs(l.width-r.width);
          if (cost < best) { best = cost; pair = [l,r]; }
        }
        if (pair && Math.min(maxHeight / (pair[0].height + pair[1].height + .21 * px), maxWidth / best) > 1.08 * maxWidth / single.width) lines = pair;
      }
      const stack = lines.reduce((n,line) => n + line.height,0) + (lines.length - 1) * .21 * px;
      const widest = Math.max(...lines.map(line => line.width));
      const sy = Math.min(1, maxHeight / stack, maxWidth / widest / .80);
      const sx = Math.min(sy, maxWidth / widest);
      let yy = centerY - stack * sy / 2;
      for (const line of lines) {
        const xpos = x + sx * (line.left - (align === 'left' ? 0 : line.width * .5));
        c.save();
        c.translate(xpos, yy + line.ascent * sy);
        c.scale(sx, sy);
        c.fillText(line.value,0,0);
        c.restore();
        yy += sy * (line.height + .21 * px);
      }
      return widest * sx;
    }

    const cut = 18, x0 = LEFT, x1 = RIGHT, topLine = topY + 1.5;
    const outline = [[x0,baseY],[x0,topLine+cut],[x0+cut,topLine],[x1-cut,topLine],[x1,topLine+cut],[x1,baseY]];
    path(c, outline, gradient(c,0,topLine,0,baseY,[
      [0,rgba(blend(p,a,.18),op)], [.43,rgba(blend(p,a,.12),op)], [1,rgba(blend(p,a,.06),op)]
    ]));
    if (ruled) path(c,outline,ruleBright,2.4);
    if (layout.length) {
      c.fillStyle = rgba(p,op);
      c.fillRect(x0,baseY,WIDTH,endY-baseY);
      c.fillStyle = gradient(c,x0,0,x1,0,[
        [0,rgba(a,.017*op)], [.33,rgba(a,0)], [.6,rgba(a,.02*op)], [1,rgba(a,0)]
      ]);
      c.fillRect(x0,baseY,WIDTH,endY-baseY);
    }
    const colWidth = (x1-divider) / cols;
    for (let j=0;j<=cols;j++) {
      const x = j ? divider+(j-1)*colWidth : x0;
      const width = j ? colWidth : divider - x0;
      const key = 'headers.'+j, target = hit(x,topY,width,headerH,-1,j);
      part(target,key,x,topY,width,headerH);
      const heading = headers[j] ?? titles[kind][j] ?? '';
      text(key,heading,'tech',38,x+width/2,topY+headerH*.51,width-40,headerH*.65,accent,82,'center',true);
    }
    for (const item of layout) {
      const {row, index: r, height: h, bands} = item;
      const yy = topY + item.top, cy = yy+h/2, firstWidth = divider - x0;
      const rowKey = 'rows.' + r, cells = cellsOf(row);
      if (config.stripe !== false && r % 2 === 0) {
        c.fillStyle = rgba(blend(a,[50,123,195],.62),.105*op);
        c.fillRect(x0,yy,WIDTH,h);
      }
      if (ruled && r > 0) rule(c,x0,x1,yy,ruleInk,1.9);
      const target = hit(x0,yy,firstWidth,h,r,0);
      const markerW = markers === 'none' ? 0 : Math.min(150,firstWidth*.299);
      let startX = x0;
      if (markerW) {
        const mx = x0 + markerW*.54;
        const radius = Math.min(kind === 'calendar' ? 46 : 49,h*.423,markerW*.388);
        medallion(c,mx,cy,radius,a,i,p);
        const label = str(row.marker) || (markers === 'decimal' ? String(r+1) : roman(r+1));
        const key = rowKey + '.marker';
        part(target,key,x0,yy,markerW,h);
        text(key,label,'tech',35,mx,cy,radius*1.23,radius*.61,ink,-35);
        startX += markerW;
      }
      const labelX = startX + (markerW ? 12 : 35), room = divider - labelX - 23;
      const hasSub = !!str(row.sub), hasTitle = !!str(row.title);
      const titleKey = rowKey + '.title', subKey = rowKey + '.sub';
      if (hasSub && hasTitle) {
        const split = h*.45;
        part(target,titleKey,startX,yy,divider-startX,split);
        part(target,subKey,startX,yy+split,divider-startX,h-split);
        const unit = Math.min(h,151);
        text(titleKey,row.title,'tech',36,labelX,cy-.234*unit,room,unit*.317,accent,42,'left',true);
        text(subKey,row.sub,'bold',51,labelX,cy+.177*unit,room,unit*.403,ink,10,'left',true);
      } else {
        const key = hasSub ? subKey : titleKey;
        part(target,key,startX,yy,divider-startX,h);
        text(key,hasSub ? row.sub : row.title,kind === 'oc' ? 'tech' : 'bold',kind === 'oc' ? 47 : 61,
          labelX,cy,room,h*.77,ink,kind === 'oc' ? 42 : 30,'left',true);
      }
      let n = 0;
      bands.forEach((count,b) => {
        const bh = h/bands.length, startY = yy+b*bh, midY = startY+bh/2;
        if (b && ruled) rule(c,divider+18,x1-18,startY,ruleInk,1.9);
        const cw = (x1-divider)/count;
        for (let j=0;j<count;j++,n++) {
          const x = divider+j*cw, mx=x+cw/2;
          const cell = cells[n] || {}, label = str(cell.label), value = str(cell.value);
          const labelKey = rowKey+'.cells.'+n+'.label', valKey = rowKey+'.cells.'+n+'.value';
          const cellTarget = hit(x,startY,cw,bh,r,n+1);
          if (j && ruled && kind === 'oc') upright(c,x,startY+bh*.145,startY+bh*.855,ruleInk,2);
          if (kind === 'calendar' && !value) {
            const stat = label.toUpperCase().replace(/^DEFENCE$/, 'DEFENSE');
            part(cellTarget,labelKey,x,startY,cw,bh);
            if (Object.prototype.hasOwnProperty.call(statColors, stat)) {
              statIcon(c,x+82,midY,Math.min(78*scale,bh*.76,98),stat,cell.color || statColors[stat]);
              text(labelKey,label,'bold',59,x+166,midY,cw-188,bh*.72,ink,26,'left');
            } else {
              text(labelKey,label,'bold',59,mx,midY,cw-48,bh*.73,cell.color || ink,25,'center',true);
            }
          } else if (label && value) {
            const centerSplit = startY+bh*.436;
            part(cellTarget,labelKey,x,startY,cw,centerSplit-startY);
            part(cellTarget,valKey,x,centerSplit,cw,startY+bh-centerSplit);
            const labelW = text(labelKey,label,'semi',count===1?42:41,mx,midY-.246*bh,cw-29,bh*.32,ice,34,'center',true);
            const valueW = text(valKey,value,'tech',72,mx,midY+.191*bh,cw-24,bh*.475,cell.color || colorByValue(value),12);
            if (ruled && kind === 'oc' && cells.length === 1) {
              const from = Math.max(190,Math.max(labelW,valueW)/2+36);
              const to = cw*.39;
              if (from+42 < to) for (const side of [-1,1]) {
                const xA=mx+side*from, xB=mx+side*to;
                const lineGradient = gradient(c,xA,0,xB,0,[[0,rgba(a,.38)],[1,rgba(a,0)]]);
                rule(c,Math.min(xA+side*14,xB),Math.max(xA+side*14,xB),midY,lineGradient,1.7);
                diamond(c,xA,midY,4,rgba(a,.55));
              }
            }
          } else {
            const key = value ? valKey : labelKey;
            part(cellTarget,key,x,startY,cw,bh);
            text(key,value||label,value?'tech':'bold',value?67:55,mx,midY,cw-34,bh*.73,
              cell.color || (value ? colorByValue(value) : ink),24,'center',true);
          }
        }
      });
    }
    if (ruled) {
      for (let j=0;j<cols;j++) upright(c,divider+j*colWidth,topLine+1,endY-2,ruleLight,1.8);
      for (const x of [x0,x1]) upright(c,x,baseY,Math.max(baseY,endY-2),ruleLight,1.8);
      if (layout.length) {
        rule(c,x0,x1,baseY,ruleBright,3);
        for (const x of [x0,x1]) diamond(c,x,baseY,6,accent);
      }
      rule(c,x0,x1,endY-2,ruleBright,3);
      for (const x of [x0,x1]) {
        const dir = x === x0 ? 1 : -1;
        path(c,[[x-5*dir,endY-1],[x-5*dir,endY-6],[x+1*dir,endY-12],[x+1*dir,endY-7],[x+9*dir,endY-1]],accent);
      }
    }
    c.restore();
    return targets;
  }
  window.FChart = {height: config => geometry(config || {}).height, draw};
})();

;
'use strict';
const $=s=>document.getElementById(s),readData=k=>{let a=JSON.parse($(k).textContent);$(k).remove();return a},A=readData('assets'),B=window.FBanners,T=window.FChart,L=A.legacy;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),deep=o=>JSON.parse(JSON.stringify(o)),esc=(s='')=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),get=(o,path)=>path.split('.').reduce((a,k)=>a?.[k],o),set=(o,path,value)=>{let p=path.split('.'),f=p.pop();for(let k of p){if(['__proto__','constructor','prototype'].includes(k))throw Error('Unknown field');o=o[k]}o[f]=value};
const num=(v,fallback=0)=>Number.isFinite(+v)?+v:fallback;
const clone=deep,faceMap={Frost1:'fbtech',Frost2:'fbtitle',Frost3:'fbbold',Frost4:'fbsemi',Frost5:'fblogo'};
const presets={oc:'OC Efficiency Guide',calendar:'Steadfast Calendar',table:'Custom table',recruit:'Recruitment poster',free:'Blank canvas',wide:'Wide banner'};
const builtins={crest:'Polar crest',patrol:'Igloo patrol',guard:'Polar guard',ice:'Glacier',bear:'Bear crest',badge:'Avatar',iceRule:'Crest divider',goldRule:'Vault divider',redRule:'War divider'};
const themes=[['Arctic','#03152e','#0c3a56','#71eefa','#072844','#f1f9ff'],['Ember','#180f1d','#641f29','#ff9b86','#311923','#fff4ec'],['Gilded','#101821','#403524','#ffdc8b','#252431','#fff9ef'],['Aurora','#021b22','#0e5056','#69ffcd','#092f35','#f6ffff'],['Nebula','#10132d','#343269','#c7b2ff','#1d1c47','#ffffff'],['Graphite','#101418','#2b313b','#dbebf7','#1f252b','#ffffff']];
for(const [id,poster] of Object.entries(A.posters))presets[id]=poster.name+' poster';
let designGroup='core';
const footerKey=id=>typeof id==='string'&&id.startsWith('Footer_');
const headerKey=id=>typeof id==='string'&&id.startsWith('Header_');
const badgeKey=id=>typeof id==='string'&&id.startsWith('VanguardBadge_');
const gradedKey=id=>headerKey(id)||footerKey(id);
const edgeLines=o=>headerKey(o.id)&&o.hideText?o.lines.map(l=>({...l,text:''})):o.lines;
function uniqueHeading(d,k){
 const same=t=>String(t||'').toUpperCase().replace(/\s+/g,' ').trim();
 return !!d[k]&&(!headerKey(d.top.id)||d.top.opacity<25||!edgeLines(d.top).some(l=>same(l.text)===same(d[k])));
}
const blankSlot=id=>({id,lines:[],zoom:100,x:50,y:50,opacity:100});
const cell=(label='',value='')=>({label,value,color:''}),blankRow=(n=1)=>({title:'',sub:'',marker:'',cells:Array.from({length:n},()=>cell())});
const baseLayer=type=>({type,x:50,y:50,w:850,h:350,opacity:100,angle:0,locked:false,hidden:false,ratio:true,shadow:0,fit:'contain',color:'#f1f9ff',size:120,font:'fbtitle',spacing:0,align:'center',text:'',stroke:0,edge:'#001623',fill:'solid',shape:'rect',lineGap:1.12,style:'normal',src:''});
function makeDoc(id){
 if(Object.hasOwn(A.posters,id))return deep(A.posters[id].doc);
 const k=['free','recruit','wide'].includes(id)?'free':id,chart=k!=='free';
 const d={id,name:presets[id],kind:k,rows:[],headers:[],layers:[],title:'',eyebrow:'',subtitle:'',foot:'',styles:{},width:1800,height:id==='wide'?450:id==='recruit'?2760:1800,output:id==='wide'?1800:1800,
   top:blankSlot(chart?'original':'none'),bottom:blankSlot(chart?'original':'none'),topMargin:0,bottomMargin:0,frame:id!=='wide'&&id!=='free',glacier:true,
   bg:{src:'',base:'#03152e',end:'#0c3a56',mode:'radial',angle:90,alpha:85,zoom:100,x:50,y:50,shade:15,blur:0,snow:id==='wide'?0:32,brightness:100,saturation:100},
   accent:'#71eefa',ink:'#f1f9ff',panel:'#072844',stripe:true,markers:'roman',density:1,scale:1,opacity:.9,lines:true,showTitle:chart,showFoot:chart,
   decoration:id==='recruit',layout:'auto',fixed:2860};
 if(id==='oc'||id==='calendar'){
  let cal=id==='calendar';d.rows=Array.from({length:cal?12:10},()=>blankRow(cal?2:3));
  for(let l of L.posters[+cal].layers)if(!l.path.endsWith('.marker'))set(d,l.path,l.text);
  for(let r of d.rows)r.cells=r.cells.filter(c=>c.label||c.value);
 }else if(id==='table'){
  d.eyebrow='THE FROSTBITE';d.title='CHAIN ROSTER';d.subtitle='SHIFT TIMES IN TCT';d.foot='COLD HEARTS.  SHARP MINDS.  DEADLY FORCE.';d.headers=['SHIFT','START','END','WATCHER'];d.markers='decimal';
  d.rows=['00','04','08','12','16','20'].map((v,i)=>({...blankRow(),title:'SHIFT '+(i+1),cells:[cell(v+':00'),cell(('0'+((i+1)*4%24)).slice(-2)+':00'),cell('OPEN')]}));
 }else if(id==='recruit'){
  for(let [i,l] of L.posters[2].layers.entries()){
   d.layers.push({...baseLayer('text'),text:l.text,x:l.x/18,y:(l.y-l.size*.335)/27.6,w:i===1?1640:i===8?970:i>=11?248:i>=3&&i<=6?221:1630,font:faceMap[l.font],size:l.size,color:l.color,spacing:l.tracking/10,fill:[1,8].includes(i)?'ice':'solid',stretch:[1,8].includes(i),legacy:{y:l.y,sx:l.scaleX}});
  }
 }else if(id==='wide'){d.top=chooseBanner('Header_Crown_Glacier');d.bg.snow=0}
 if(chart){
  if(id!=='table')d.top={...blankSlot(id==='calendar'?'Header_Still_Glacier':'Header_Crown_Glacier'),lines:[{name:'Top line',text:'',color:'#87ceff',scale:100},{name:'Title',text:'THE FROSTBITE',color:'#f5fcff',scale:100},{name:'Detail',text:'',color:'#f5fcff',scale:100}]};
  const footer=id==='calendar'?'Desk':id==='table'?'Lake':'Guard';
  d.bottom={...blankSlot('Footer_'+footer+'_Glacier'),lines:[{name:footer==='Lake'?'Center caption':'Caption',text:'',scale:100,color:'#ffffff'}]};
 }
 return d;
}
let app={active:'oc',docs:{oc:makeDoc('oc')},library:{}},D=app.docs.oc,uploads={},cache=new Map();
let tab='chart',editMode='row',row=0,layer=-1,slot='top',special='',selectedKey='',sheetMode='left',fitMode='fit',zoom=1,fitScale=1,H=2860,hits=[],ready=false,redrawToken=0,dirty=false,timer,drag=null,closing=false;
let historyBack=[],historyNext=[],lastToken='',lastTime=0,savedState=JSON.stringify(app);
const narrow=matchMedia('(max-width:1080px)'),phone=matchMedia('(max-width:760px) and (orientation:portrait), (max-width:575px)');
function notice(t,fail=false){clearTimeout(timer);$('toast').textContent=t;$('toast').hidden=false;$('toast').classList.toggle('warn',fail);timer=setTimeout(()=>$('toast').hidden=true,fail?6000:phone.matches?1850:2900)}
function currentLayer(){return D.layers[layer]}
function chooseBanner(id){let spec=B.list.find(x=>x.id===id);return {...blankSlot(id),lines:deep(app.library[id]||spec?.lines||[]).map(l=>({...l,scale:l.scale??100}))}}
function track(token=''){
 let time=Date.now();if(!token||token!==lastToken||time-lastTime>900){historyBack.push(snapshot());if(historyBack.length>60)historyBack.shift()}
 lastToken=token;lastTime=time;historyNext.length=0;dirty=true;status();
}
function snapshot(){return {data:JSON.stringify(app),row,layer,slot,editMode,tab,special,selectedKey}}
function status(){ $('undo').disabled=!historyBack.length;$('redo').disabled=!historyNext.length;$('save').classList.toggle('changed',dirty);$('docname').textContent=D.name||'Untitled';document.title=$('start').hidden?(D.name||'Untitled')+' · Frostbite Image Tool':'Frostbite Image Tool';$('start').classList.toggle('changed',dirty) }
function historyStep(redo){
 let from=redo?historyNext:historyBack,to=redo?historyBack:historyNext;if(!from.length)return;
 to.push(snapshot());let s=from.pop();lastToken='';app=JSON.parse(s.data);D=app.docs[app.active];({row,layer,slot,editMode,tab,special,selectedKey}=s);dirty=s.data!==savedState;update();
}
function rowStyle(r,i){return Object.fromEntries(Object.entries(D.styles).filter(([k])=>k.startsWith('rows.'+i+'.')).map(([k,s])=>[k.slice(('rows.'+i+'.').length),s]))}
function updateRows(fn){
 let a=D.rows.map((r,i)=>({r,s:rowStyle(r,i)}));fn(a);D.rows=a.map(o=>o.r);for(let k of Object.keys(D.styles))if(k.startsWith('rows.'))delete D.styles[k];a.forEach(({s},i)=>{for(let k in s)D.styles['rows.'+i+'.'+k]=s[k]});
 selectedKey='';row=clamp(row,0,D.rows.length-1);
}
const shortName=r=>r?.title||r?.sub||'Untitled';
function mergeInfo(i){
 const a=D.rows[i],b=D.rows[i+1];if(!a||!b)return null;
 const parse=s=>/^\s*(?:levels?\s*)?(\d+)(?:\s*[-–—]\s*(\d+))?\s*$/i.exec(s);
 const p=parse(a.title),q=parse(b.title);let title=[a.title,b.title].filter(Boolean).filter((s,i,z)=>z.indexOf(s)===i).join(' + ');
 if(p&&q){let a1=+p[1],a2=+(p[2]||p[1]),b1=+q[1],b2=+(q[2]||q[1]);if(a2+1>=b1&&b2+1>=a1){let lo=Math.min(a1,b1),hi=Math.max(a2,b2);title=lo===hi?'LEVEL '+lo:'LEVELS '+lo+'–'+hi}}
 const sig=c=>JSON.stringify([String(c.label).toUpperCase().trim(),String(c.value).trim()]);
 let same=a.cells.length===b.cells.length&&JSON.stringify(a.cells.map(sig).sort())===JSON.stringify(b.cells.map(sig).sort());
 const clean=s=>s?.trim().toUpperCase()==='ANY'?'':s;
 let sub=[clean(a.sub),clean(b.sub)].filter(Boolean).filter((s,i,z)=>z.indexOf(s)===i).join(' / ');
 let cells=same?deep(a.cells):[a,b].flatMap(r=>r.cells.map(c=>({...c,label:(clean(r.sub)||r.title)+' · '+c.label})));
 return {title,sub:sub||((a.sub||b.sub).toUpperCase()==='ANY'?'ANY':''),cells,same};
}
const imgSrc=id=>A.img[id]||uploads[id]?.src||B.scenes.find(s=>s.id===id)?.src||B.extras.find(s=>s.id===id)?.src;
const picture=id=>cache.get(id)?.img;
function need(id){
 if(!id||id==='none'||id==='original')return Promise.resolve();
 if(cache.has(id))return cache.get(id).promise;let src=imgSrc(id);if(!src)return Promise.reject(Error('Missing picture'));
 let img=new Image();let promise=new Promise((ok,no)=>{img.onload=()=>{
   if(!gradedKey(id)&&!badgeKey(id))return ok(img);
   try{
    const item=cache.get(id);
    if(!item||item.img!==img)return ok(img);
    const cv=document.createElement('canvas');
    if(badgeKey(id)){
      cv.width=img.naturalWidth;cv.height=img.naturalHeight;
      const c=cv.getContext('2d');c.drawImage(img,0,0);
      const frame=c.getImageData(0,0,cv.width,cv.height);
      Outpost.grade(frame.data,id.split('_').at(-1));c.putImageData(frame,0,0);
      item.img=cv;return ok(cv)
    }
    cv.width=1800;cv.height=450;
    Outpost.render(cv.getContext('2d',headerKey(id)?{willReadFrequently:true}:{}),{palette:id.split('_').at(-1)},img,[]);
    item.img=cv;ok(cv);
   }catch(e){cache.delete(id);no(e)}
 };img.onerror=()=>{cache.delete(id);no(Error('Could not open this picture.'))};img.src=src});
 cache.set(id,{img,promise});return promise;
}
function sourceKeys(d){return [...new Set(['ice',d.top.id==='original'||d.decoration?'crest':'',d.bottom.id==='original'?'patrol':'',d.decoration?'guard':'',d.decoration?'insignia':'',d.bg.src,...[d.top,d.bottom].filter(o=>o.id.startsWith('user-')).map(o=>o.id),...d.layers.filter(l=>l.type==='image'&&!l.hidden).map(l=>l.src)].filter(Boolean))]}
async function prepare(d){
 B.keepPair(d.top.id,d.bottom.id);
 const used=sourceKeys(d);
 if(cache.size>12) for(let id of cache.keys())if((gradedKey(id)||badgeKey(id))&&!used.includes(id))cache.delete(id);
 await Promise.all([...used.map(need),...[d.top,d.bottom].map(o=>B.list.some(b=>b.id===o.id)?B.prepare(o.id):null)])}
const designH=d=>d.kind==='free'?Math.round(d.height*1800/d.width):0;
function geometry(d){
 let chart=d.kind!=='free',hTop=d.top.id==='none'?0:d.top.id==='original'?464:450,hBottom=d.bottom.id==='none'?0:d.bottom.id==='original'?560:450;
 if(!chart)return {h:designH(d),hTop,hBottom};
 let t=hTop+Number(d.topMargin)+(d.showTitle?((uniqueHeading(d,'eyebrow')?84:0)+(uniqueHeading(d,'title')?152:0)+(uniqueHeading(d,'subtitle')?62:0)+31):58);
 let fh=(d.showFoot&&d.foot?116:52)+Number(d.bottomMargin),hh=T.height(d);
 let h=Math.ceil(hh+t+fh+hBottom);let pad=d.layout==='fixed'?Math.max(0,d.fixed-h):0;
 return {h:h+pad,hTop,hBottom,t:t+pad/2,hh,fh:fh+pad/2};
}
function switchDoc(id,reset=false){
 if(!Object.hasOwn(presets,id))return;
 if(reset)track();if(reset||!app.docs[id])app.docs[id]=makeDoc(id);
 app.active=id;D=app.docs[id];designGroup=A.posters[id]?'posters':'core';libraryView.banner={};row=0;layer=D.layers.length?0:-1;slot='top';tab=D.kind==='free'?id==='wide'?'banners':'layers':'chart';editMode='row';selectedKey=special='';fitMode='fit';sheetMode='left';lastToken='';update();
}


;
// The reader builds a candidate project first. It never mutates the open workspace.
function readWorkspace(raw) {
  'use strict';
  const check = (ok,s='Invalid project data. Choose a saved Frostbite project.') => {if (!ok) throw new Error(s)};
  const plain = x => x && typeof x==='object' && !Array.isArray(x) && Object.getPrototypeOf(x)===Object.prototype;
  const isOwn = (obj,k) => Object.prototype.hasOwnProperty.call(obj,k);
  const safeKey = k => !['__proto__','constructor','prototype'].includes(k);
  const record = obj => {check(plain(obj) && Object.keys(obj).every(safeKey));return obj};
  const pick = (x,allowed) => {check(allowed.includes(x));return x};
  const text = (v,n=4096) => {
    check(typeof v==='string' && v.length<=n && !/[\x00-\x08\x0B\x0C\x0E-\x1F]|<\s*\/?[a-z!][^<>]*>/i.test(v),'Use plain text without HTML in project fields.');
    return v;
  };
  const numVal = (v,lo=-100000,hi=100000) => {
    check(Number.isFinite(v) && v>=lo && v<=hi,'Check the sizes and numeric settings in this project.');
    return v;
  };
  const bool = v => {check(typeof v==='boolean');return v};
  const color = (v,empty=false) => {
    check((empty&&v==='')||typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v),'Use a six-digit hex value for each color.');
    return v;
  };
  const list = (v,lo,hi,f) => {check(Array.isArray(v)&&v.length>=lo&&v.length<=hi);return v.map(f)};
  const token = v => {check(typeof v==='string'&&/^[a-z0-9_ -]{1,96}$/i.test(v)&&safeKey(v));return v};
  const toStyle = v => {
    record(v);
    const style={};
    if(isOwn(v,'color'))style.color=color(v.color,true);
    if(isOwn(v,'scale'))style.scale=numVal(v.scale,0,500);
    return style;
  };
  const design = id => B.list.find(s=>s.id===id);
  const bannerLines = (lines,spec) => {
    check(!!spec,'This project uses an unknown banner.');
    return list(lines,spec.lines.length,spec.lines.length,(v,i)=>{
      record(v);
      let line={text:text(v.text),name:spec.lines[i].name,color:color(v.color),scale:isOwn(v,'scale')?numVal(v.scale,0,500):100};
      if(spec.group==='Headers'&&i===1&&isOwn(v,'face'))line.face=pick(v.face,['',...Object.keys(Summit.familyFonts)]);
      return line;
    });
  };

  function legacy(v) {
    const poster=v.collection===L.postersId;
    check(poster||v.collection===L.bannersId,'This edit file belongs to a different collection.');
    const templates=poster?L.posters:L.banners;
    check(Number.isInteger(v.active) && !!templates[v.active]);
    const active=poster?['oc','calendar','recruit'][v.active]:'wide';
    const ids=new Set(templates.flatMap(p=>(p.layers||p.lines).map(l=>l.id)));
    const edits=new Map();
    check(Array.isArray(v.edits) && v.edits.length<=ids.size);
    for(const pair of v.edits){
      check(Array.isArray(pair)&&pair.length===2&&ids.has(pair[0])&&!edits.has(pair[0]));
      const [id,item]=pair;
      record(item);
      edits.set(id,{text:text(item.text,300),scale:numVal(item.scale,10,200),color:color(item.color)});
    }
    const next=deep(app);
    next.active=active;
    if(poster){
      L.posters.forEach((p,i)=>{
        const key=['oc','calendar','recruit'][i];
        if(i!==v.active && !p.layers.some(l=>edits.has(l.id)))return;
        const d=next.docs[key]=makeDoc(key);
        if(key!=='recruit'){d.top=blankSlot('original');d.bottom=blankSlot('original')}
        p.layers.forEach((l,k)=>{
          const change=edits.get(l.id);
          if(!change)return;
          const {text:t,scale,color:c}=change;
          if(key==='recruit'){
            const target=d.layers[k];
            target.text=t;
            target.size=target.size*scale/100;
            target.color=c;
            if(c.toLowerCase()!==l.color.toLowerCase())target.fill='solid';
          }else{
            if(!l.path.endsWith('.marker')||t!==l.text)set(d,l.path,t);
            d.styles[l.path]={scale,color:l.path==='title'&&c.toLowerCase()===l.color.toLowerCase()?'':c};
          }
        });
      });
    }else{
      L.banners.forEach((p,i)=>{
        const spec=B.list[i];
        check(spec&&spec.lines.length===p.lines.length,'A matching banner could not be found.');
        const lines=p.lines.map(l=>({name:l.name,text:l.text,color:l.color,scale:100,...edits.get(l.id)}));
        next.library[spec.id]=lines;
      });
      const spec=B.list[v.active];
      const d=next.docs.wide=makeDoc('wide');
      d.top={...blankSlot(spec.id),lines:deep(next.library[spec.id])};
    }
    return {app:next,uploads:{...uploads}};
  }

  // Inspect the raster headers before placing data on an image element.
  function dimensions(src,kind){
    let b;
    try {b=atob(src.slice(0,262144))}catch{throw Error('An embedded image is damaged.')}
    const u=i=>b.charCodeAt(i),le=i=>u(i)+256*u(i+1),be=i=>u(i)*256+u(i+1);
    if(kind==='png'&&b.startsWith('\x89PNG\r\n\x1a\n')&&b.slice(12,16)==='IHDR'){
      return [be(16)*65536+be(18),be(20)*65536+be(22)];
    }
    if(kind==='webp'&&b.startsWith('RIFF')&&b.slice(8,12)==='WEBP'){
      switch(b.slice(12,16)){
        case 'VP8X':return [1+le(24)+u(26)*65536,1+le(27)+u(29)*65536];
        case 'VP8 ':return [le(26)&16383,le(28)&16383];
        case 'VP8L':return [1+(le(21)&16383),1+((le(22)>>6)|(u(24)<<10)&16383)];
      }
    }
    if(kind==='jpeg'&&be(0)===0xffd8){
      for(let i=2;i+8<b.length&&u(i)===255;){
        while(u(i)===255)i++;
        const m=u(i++),n=be(i);
        if(m>=192&&m<=207&&![196,200,204].includes(m))return [be(i+5),be(i+3)];
        if(m===218||m===217||!Number.isInteger(n)||n<2)break;
        i+=n;
      }
    }
    throw Error('One of the images is damaged. Use a PNG, JPEG or WebP image.');
  }
  function assets(files){
    const result={};
    let bytes=0;
    for(const [id,item] of Object.entries(record(files))){
      record(item);
      check(/^user-[a-z0-9_-]{1,100}$/i.test(id));
      const {src,w,h}=item;
      check(typeof src==='string');
      bytes+=src.length;
      check(bytes<=32*1024*1024,'The project’s embedded images exceed 32 MB.');
      const match=/^data:image\/(png|jpeg|webp);base64,/.exec(src);
      check(!!match,'Only embedded PNG, JPEG and WebP images are supported.');
      const content=src.slice(match[0].length);
      check(content.length%4===0&&/^[a-z0-9+/]+={0,2}$/i.test(content),'An embedded image is damaged.');
      const [width,height]=dimensions(content,match[1]);
      check(width===w && height===h && Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w*h<=32000000&&Math.max(w,h)<=16384,'Check the dimensions of the embedded images.');
      result[id]={name:text(item.name,512),src,w,h};
    }
    return result;
  }

  if(typeof raw==='string'){
    try{raw=JSON.parse(raw)}catch{throw Error('This file isn’t valid JSON. Choose a saved project.')}
  }
  record(raw);
  if(raw.version===1)return legacy(raw);
  check(['Frostbite Image Tool','Frostbite OC Chart Maker'].includes(raw.format) && raw.version===2,'Choose a Frostbite Image Tool project or an earlier chart project.');
  const files=assets(raw.uploads||{});
  const source=(s,empty=true)=>{
    check(typeof s==='string'&&safeKey(s)&&((empty&&s==='')||isOwn(A.img,s)||isOwn(files,s)||(B.scenes.some(a=>a.id===s)||B.extras.some(a=>a.id===s))),'This project refers to an unknown picture.');
    return s;
  };
  const slotData=v=>{
    record(v);
    const {id}=v,spec=design(id);
    check(typeof id==='string'&&(['none','original'].includes(id)||isOwn(files,id)||!!spec),'This project refers to an unknown banner.');
    return {id,...(spec?.group==='Headers'&&isOwn(v,'hideText')?{hideText:bool(v.hideText)}:{}),lines:spec?bannerLines(v.lines,spec):[],x:numVal(v.x),y:numVal(v.y),zoom:numVal(v.zoom,1,2000),opacity:numVal(v.opacity,0,100)};
  };
  function layerData(v){
    record(v);
    const l=baseLayer(pick(v.type,['text','image','shape']));
    for(const k of ['x','y','angle','spacing'])l[k]=numVal(v[k]);
    for(const k of ['w','h'])l[k]=numVal(v[k],.001,60000);
    for(const k of ['shadow','stroke'])l[k]=numVal(v[k],0,1000);
    l.size=numVal(v.size,.01,5000);
    l.lineGap=numVal(v.lineGap,.01,100);
    l.opacity=numVal(v.opacity,0,100);
    for(const k of ['locked','hidden','ratio'])l[k]=bool(v[k]);
    for(const k of ['stretch','wrap'])if(isOwn(v,k))l[k]=bool(v[k]);
    for(const k of ['radius','thickness'])if(isOwn(v,k))l[k]=numVal(v[k],0,60000);
    for(const k of ['color2','end','endColor'])if(isOwn(v,k))l[k]=color(v[k],true);
    for(const k of ['font','fit','shape','fill','style'])l[k]=token(v[k]);
    l.align=pick(v.align,['left','center','right']);
    l.color=color(v.color);l.edge=color(v.edge);
    l.src=source(v.src,l.type!=='image');l.text=text(v.text,16000);
    if(isOwn(v,'legacy')&&v.legacy){
      record(v.legacy);
      l.legacy={y:numVal(v.legacy.y),sx:numVal(v.legacy.sx,0,100)};
    }
    return l;
  }
  function docData(id,v) {
    record(v);
    const d=makeDoc(id);
    check(v.id===id&&v.kind===d.kind);
    for(const k of ['name','title','eyebrow','subtitle','foot'])d[k]=text(v[k]);
    d.width=numVal(v.width,200,4096);
    d.height=numVal(v.height,100,6000);
    const aspect=d.height/d.width;
    check(aspect>=.18&&aspect<=3.8,'Check the canvas aspect ratio.');
    d.output=numVal(v.output,1,8192);
    d.layout=pick(v.layout,['auto','fixed']);
    for(const k of ['top','bottom'])d[k]=slotData(v[k]);
    for(const k of ['topMargin','bottomMargin'])d[k]=numVal(v[k],-1000,3000);
    d.fixed=numVal(v.fixed,1,18000);
    for(const k of ['frame','glacier','stripe','lines','showTitle','showFoot','decoration'])d[k]=bool(v[k]);
    for(const k of ['ink','accent','panel'])d[k]=color(v[k]);
    d.opacity=numVal(v.opacity,0,1);d.scale=numVal(v.scale,.05,5);d.density=numVal(v.density,.1,5);
    d.markers=pick(v.markers,['roman','decimal','none']);
    const b=record(v.bg);
    d.bg.mode=pick(b.mode,['solid','linear','radial','transparent']);
    d.bg.src=source(b.src);
    d.bg.base=color(b.base);d.bg.end=color(b.end);
    for(const k of ['x','y','angle'])d.bg[k]=numVal(b[k]);
    for(const k of ['snow','alpha','shade'])d.bg[k]=numVal(b[k],0,100);
    for(const k of ['brightness','saturation'])d.bg[k]=numVal(b[k],0,2000);
    d.bg.zoom=numVal(b.zoom,1,2000);d.bg.blur=numVal(b.blur,0,200);
    d.layers=list(v.layers,0,80,layerData);
    d.headers=list(v.headers,d.kind==='free'?0:2,6,s=>text(s));
    const nc=d.kind==='calendar'?2:d.kind==='table'?d.headers.length-1:null;
    d.rows=list(v.rows,d.kind==='free'?0:1,36,r=>{
      record(r);
      return {title:text(r.title),sub:text(r.sub),marker:text(r.marker),cells:list(r.cells,nc||1,nc||6,c=>{
        record(c);
        return {label:text(c.label),value:text(c.value),color:color(c.color,true)};
      })};
    });
    d.styles={};
    for(const [k,s] of Object.entries(record(v.styles))){
      check(/^(title|eyebrow|subtitle|foot|headers\.[0-5]|rows\.\d{1,2}\.(title|sub|marker|cells\.[0-5]\.(label|value)))$/.test(k));
      d.styles[k]=toStyle(s);
    }
    return d;
  }
  const payload=record(raw.app),next={active:payload.active,docs:{},library:{}};
  if(isOwn(payload,'news'))next.news=News.read(record(payload.news));
  if(isOwn(payload,'grid'))next.grid=Grid.read(record(payload.grid));
  if(isOwn(payload,'buttons'))next.buttons=Forge.read(record(payload.buttons));
  for(const [id,v] of Object.entries(record(payload.docs))){
    check(isOwn(presets,id),'Unknown project template.');
    next.docs[id]=docData(id,v);
  }
  check(typeof next.active==='string' && isOwn(next.docs,next.active),'The active design is missing.');
  for(const [id,lines] of Object.entries(record(payload.library)))next.library[id]=bannerLines(lines,design(id));
  return {app:next,uploads:files};
}

;
'use strict';
(function installLayerDrawing(){
 const W=1800, TAU=2*Math.PI;
 const n=(v,d)=>Number.isFinite(Number(v))?Number(v):d;
 const between=(v,low,high)=>Math.max(low,Math.min(high,v));
 const hex=(v,fallback)=>typeof v==='string'&&/^#([a-f0-9]{6}|[a-f0-9]{3})$/i.test(v)?v:fallback;
 const readyImage=id=>{const a=picture(id);return a&&(a.naturalWidth||a.width)>0&&(a.naturalHeight||a.height)>0?a:null};
 const color=l=>hex(l.color,'#f1f9ff');
 function paint(c,l,x,y,w,h){
   const start=color(l);
   if(l.fill==='gradient'){
     const g=c.createLinearGradient(x,y,x,y+Math.max(1,h));
     g.addColorStop(0,start);
     g.addColorStop(1,hex(l.color2,hex(l.end,hex(l.endColor,typeof D==='object'?D.accent:'#71eefa'))));
     return g;
   }
   if(l.fill==='ice'){
     const ice=readyImage('ice');
     if(ice){
       const p=c.createPattern(ice,'repeat');
       if(p?.setTransform){
         p.setTransform({a:w/(ice.naturalWidth||ice.width),d:h/(ice.naturalHeight||ice.height),e:x,f:y});
         return p;
       }
       if(p)return p;
     }
   }
   return start;
 }
 function shadow(c,amount){
   if(amount){
     c.shadowColor='rgba(0,5,16,'+(.34+amount*.0055)+')';
     c.shadowBlur=amount*.48;c.shadowOffsetY=amount*.16;c.shadowOffsetX=0;
   }else{
     c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetX=c.shadowOffsetY=0;
   }
 }
 function shape(c,l,w,h,stroke,shade){
   const x=-w/2,y=-h/2,p=new Path2D();
   switch(l.shape){
     case 'ellipse':p.ellipse(0,0,w/2,h/2,0,0,TAU);break;
     case 'diamond':p.moveTo(0,y);p.lineTo(-x,0);p.lineTo(0,-y);p.lineTo(x,0);p.closePath();break;
     case 'line':
     case 'round':{
       const r=l.shape==='line'?Math.min(w,h)/2:between(n(l.radius,Math.min(54,w*.17,h*.17)),0,Math.min(w,h)/2);
       if(p.roundRect)p.roundRect(x,y,w,h,r);
       else{
         p.moveTo(x+r,y);p.arcTo(-x,y,-x,-y,r);p.arcTo(-x,-y,x,-y,r);
         p.arcTo(x,-y,x,y,r);p.arcTo(x,y,-x,y,r);p.closePath();
       }
       break;
     }
     default:p.rect(x,y,w,h);
   }
   c.fillStyle=paint(c,l,x,y,w,h);shadow(c,shade);
   if(stroke){c.stroke(p);shadow(c,0)}
   c.fill(p);
 }
 function image(c,l,w,h,stroke,shade){
   const im=readyImage(l.src);
   if(!im)return [w,h];
   const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;
   let sx=0,sy=0,sw=iw,sh=ih;
   if(l.fit==='cover'){
     const scale=Math.max(w/iw,h/ih);
     sw=w/scale;sh=h/scale;sx=(iw-sw)/2;sy=(ih-sh)/2;
   }else if(l.fit!=='stretch'){
     const scale=Math.min(w/iw,h/ih);w=iw*scale;h=ih*scale;
   }
   c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
   shadow(c,shade);c.drawImage(im,sx,sy,sw,sh,-w/2,-h/2,w,h);
   if(stroke){shadow(c,0);c.lineWidth=stroke;c.strokeRect(-w/2,-h/2,w,h)}
   return [w,h];
 }
 function wrapped(lines,width,measure){
   const result=[];
   for(const line of lines){
     if(!line.trim()||measure(line)<=width){result.push(line);continue}
     let current='';
     for(const token of line.trim().split(/\s+/u)){
       const candidate=current?current+' '+token:token;
       if(measure(candidate)<=width){current=candidate;continue}
       if(current)result.push(current);
       current=token;
       if(measure(token)<=width)continue;
       current='';
       for(const letter of token){
         if(current&&measure(current+letter)>width){result.push(current);current=''}
         current+=letter;
       }
     }
     result.push(current);
   }
   return result;
 }
 function text(c,l,w,stroke,shade){
   const size=between(n(l.size,120),10,450),gap=between(n(l.lineGap,1.12),.2,5)*size;
   const tracking=between(n(l.spacing,0),-30,30)*size/100;
   const face=String(l.font||'fbtitle').replace(/["\\\n\r]/g,'');
   c.font=(l.style==='italic'?'italic ':'')+size+'px "'+face+'"';
   c.textAlign='left';c.textBaseline='alphabetic';
   if('fontKerning' in c)c.fontKerning='normal';
   const manual=tracking!==0&&!('letterSpacing' in c);
   if(!manual && 'letterSpacing' in c)c.letterSpacing=tracking+'px';
   const measure=s=>c.measureText(s).width+(manual?tracking*Array.from(s).length:0);
   let lines=String(l.text??'').replace(/\r\n?/g,'\n').split('\n');
   if(l.wrap)lines=wrapped(lines,w,measure);
   const cap=c.measureText('H').actualBoundingBoxAscent||.67*size;
   const first=(l.legacy?.y != null ? .335*size : cap/2)-(lines.length-1)*gap/2;
   const alignment=l.align==='left'||l.align==='right'?l.align:'center';
   let hitW=0,hitH=Math.max(16,(lines.length-1)*gap+cap);
   for(const [i,s] of lines.entries()){
     if(!s)continue;
     const metric=c.measureText(s),natural=Math.max(.01,measure(s));
     const overL=Math.max(0,metric.actualBoundingBoxLeft||0),overR=Math.max(0,(metric.actualBoundingBoxRight||0)-natural);
     const available=w/Math.max(.01,natural+overL+overR);
     const requested=l.stretch?w/natural:Math.min(1,available);
     const legacy=n(l.legacy?.sx,requested);
     const sx=l.legacy&&Math.abs(legacy-requested)<.002?legacy:requested;
     const used=natural*sx,bx=alignment==='left'?-w/2:alignment==='right'?w/2-used:-used/2;
     const baseline=first+i*gap,ascent=metric.actualBoundingBoxAscent||cap,descent=metric.actualBoundingBoxDescent||0;
     hitW=Math.max(hitW,2*Math.abs(bx-overL*sx),2*Math.abs(bx+used+overR*sx));
     hitH=Math.max(hitH,2*Math.abs(baseline-ascent),2*Math.abs(baseline+descent));
     c.save();c.translate(bx,baseline);c.scale(sx,1);
     const exactIce=l.legacy&&l.fill==='ice';
     c.fillStyle=exactIce?paint(c,l,(-864-bx)/sx,-cap-7,1728/sx,cap+16):
       paint(c,l,-overL-1,-ascent-1,natural+overL+overR+2,ascent+descent+2);
     function run(method){
       if(!manual){c[method](s,0,0);return}
       let x=0;
       for(const char of s){c[method](char,x,0);x+=c.measureText(char).width+tracking}
     }
     shadow(c,shade);
     if(stroke){run('strokeText');shadow(c,0)}
     run('fillText');c.restore();
   }
   return [hitW||w,hitH];
 }
 window.drawLayer=function drawLayer(c,l,H){
   const cx=W*n(l.x,50)/100,cy=H*n(l.y,50)/100;
   let w=Math.max(1,n(l.w,850)),h=Math.max(1,n(l.h,350));
   const angle=n(l.angle,0),stroke=between(n(l.stroke,0),0,30),shade=between(n(l.shadow,0),0,100);
   if(l.type==='shape'&&l.shape==='line')h=Math.max(1,n(l.thickness,Math.min(h,Math.max(3,.014*w))));
   if(!l.hidden){
     c.save();
     try{
       c.translate(cx,cy);if(angle)c.rotate(angle*Math.PI/180);
       c.globalAlpha*=between(n(l.opacity,100)/100,0,1);
       c.strokeStyle=hex(l.edge,'#001623');c.lineWidth=stroke*2||1;c.lineJoin='round';c.lineCap='round';
       if(l.type==='text')[w,h]=text(c,l,w,stroke,shade);
       else if(l.type==='image')[w,h]=image(c,l,w,h,stroke,shade);
       else shape(c,l,w,h,stroke,shade);
     }finally{c.restore()}
   }
   const pad=l.type==='image'?stroke/2:stroke;
   return {x:cx-w/2-pad,y:cy-h/2-pad,w:w+pad*2,h:h+pad*2,angle};
 };
 // Each feathered painting is rendered once, independent of the editable backdrop.
 const fades=new WeakMap();
 function feather(im,height,stops){
   if(fades.has(im))return fades.get(im);
   const tile=document.createElement('canvas');tile.width=W;tile.height=height;
   const c=tile.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(im,0,0,W,height);
   c.globalCompositeOperation='destination-in';
   const fade=c.createLinearGradient(0,0,0,height);
   for(const [pos,alpha] of stops)fade.addColorStop(pos,'rgba(255,255,255,'+alpha+')');
   c.fillStyle=fade;c.fillRect(0,0,W,height);fades.set(im,tile);
   return tile;
 }
 window.drawRecruit=function drawRecruit(c,H){
   const crest=readyImage('crest'),guard=readyImage('guard'),badges=readyImage('insignia');
   c.save();
   try{
     c.scale(1,H/2760);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
     if(crest)c.drawImage(feather(crest,600,[[0,1],[.67,1],[.745,238/255],[.85,31/255],[.91,0],[1,0]]),0,0);
     if(guard)c.drawImage(feather(guard,1441,[[0,0],[.07,1],[.605,1],[.753,105/255],[.93,19/255],[1,0]]),0,824);
     if(badges)c.drawImage(badges,0,0,W,2760);
   }finally{c.restore()}
 };
})();

;
const board=$('art'),c=board.getContext('2d'),stage=$('surface'),spacer=$('spacer'),sheet=$('sheet'),hl=$('highlight');
let frameReq=0,drawTask=Promise.resolve(),paintedId='',selection=false;
function draw(){if(!frameReq)frameReq=requestAnimationFrame(()=>{frameReq=0;drawTask=paint()})}
async function flush(){if(frameReq){cancelAnimationFrame(frameReq);frameReq=0}await (drawTask=paint());await drawTask}
function cover(ctx,img,x,y,w,h,scale=100,xx=50,yy=50){
 let f=Math.max(w/img.width,h/img.height)*scale/100,iw=w/f,ih=h/f;ctx.drawImage(img,(img.width-iw)*xx/100,(img.height-ih)*yy/100,iw,ih,x,y,w,h);
}
const masked=document.createElement('canvas');masked.width=1800;masked.height=600;
function fogImage(img,top,y,h){
 const m=masked.getContext('2d');m.clearRect(0,0,1800,600);m.drawImage(img,0,0,1800,600);
 m.globalCompositeOperation='destination-in';let g=m.createLinearGradient(0,0,0,600);
 for(let [v,a] of top?[[0,1],[.65,1],[.78,.85],[.98,0],[1,0]]:[[0,0],[.13,.85],[.22,1],[1,1]])g.addColorStop(v,'rgba(0,0,0,'+a+')');
 m.fillStyle=g;m.fillRect(0,0,1800,600);m.globalCompositeOperation='source-over';c.drawImage(masked,0,y,1800,h);
}
let snowSeed=1417;const random=()=>((snowSeed=(Math.imul(1664525,snowSeed)+1013904223)>>>0)/4294967296);
const snow=Array.from({length:6800},()=>[random()*1800,random(),Math.pow(random(),4)*3+.55,random()*.58+.11]);
function backdrop(bg){
 const {mode,base,end}=bg;let f=base;
 if(mode==='linear'||mode==='radial'){
 const a=bg.angle*Math.PI/180,x=Math.cos(a),y=Math.sin(a),r=(Math.abs(x)*1800+Math.abs(y)*H)/2;
 f=mode==='linear'?c.createLinearGradient(900-x*r,H/2-y*r,900+x*r,H/2+y*r):c.createRadialGradient(900,H*.43,10,900,H*.45,Math.max(1100,H*.59));
 f.addColorStop(0,mode==='linear'?base:end);f.addColorStop(1,mode==='linear'?end:base)}
 if(mode!=='transparent'){c.fillStyle=f;c.fillRect(0,0,1800,H)}
 if(bg.src&&picture(bg.src)){
 c.save();c.globalAlpha=bg.alpha/100;c.filter='brightness('+bg.brightness+'%) saturate('+bg.saturation+'%) blur('+bg.blur+'px)';
 cover(c,picture(bg.src),0,0,1800,H,bg.zoom,bg.x,bg.y);c.restore();
 if(bg.shade){c.save();c.globalAlpha=bg.shade/100;c.fillStyle=base;c.fillRect(0,0,1800,H);c.restore()}}
 if(bg.snow>0){c.save();c.fillStyle='#d2f6ff';for(let i=0;i<Math.min(6800,Math.round(bg.snow*Math.min(68,H/32)));i++){let [x,y,r,a]=snow[i];c.globalAlpha=a;c.beginPath();c.arc(x,y*H,r,0,Math.PI*2);c.fill()}c.restore()}
}
function border(){let m=Math.min(25,H*.032);c.save();c.lineWidth=2.4;c.strokeStyle=D.accent+'99';c.beginPath();c.roundRect(m,m,1800-2*m,H-2*m,8);c.stroke();
 for(let s of [1,-1])for(let t of [1,-1]){c.save();c.translate(s>0?0:1800,t>0?0:H);c.scale(s,t);c.beginPath();c.moveTo(m,Math.min(H*.29,158));c.lineTo(m,m+29);c.lineTo(m+29,m);c.lineTo(185,m);c.strokeStyle=D.ink;c.lineWidth=5;c.stroke();c.beginPath();c.moveTo(m+10,Math.min(H*.21,102));c.lineTo(m+10,m+34);c.lineTo(m+34,m+10);c.lineTo(120,m+10);c.strokeStyle=D.accent;c.lineWidth=3;c.stroke();c.fillStyle=D.accent;c.translate(m,m);c.rotate(Math.PI/4);c.fillRect(-6,-6,12,12);c.restore()}c.restore()}
function edge(key,top,g){
 let o=D[key],name=o.id;if(name==='none')return;
 let h=name==='original'?(top?g.hTop:g.hBottom):Math.min(450,H/(D.kind==='free'&&D.top.id!=='none'&&D.bottom.id!=='none'?2:1)),y=top?0:H-h;
 c.save();c.globalAlpha=o.opacity/100;
 if(name==='original')fogImage(picture(top?'crest':'patrol'),top,top?0:H-600,top?563:600);
 else if(name.startsWith('user-'))cover(c,picture(name),0,y,1800,h,o.zoom,o.x,o.y);
 else if(h<450){let w=h*4;B.draw(c,name,edgeLines(o),(1800-w)/2,y,w,h)}else B.draw(c,name,edgeLines(o),0,y,1800,h);
 if(!top&&D.kind!=='free'&&footerKey(name)){
  // Let only the first few pixels of the scene blend into the chart. Keep the flag and ears clear.
  const blend=c.createLinearGradient(0,y,0,y+18);
  blend.addColorStop(0,D.bg.base+'af');blend.addColorStop(1,D.bg.base+'00');
  c.fillStyle=blend;c.fillRect(0,y,1800,18);
  c.fillStyle=D.accent+'88';c.fillRect(0,y,1800,2);
 }
 c.restore();hits.push({type:'edge',key,x:0,y,w:1800,h});
}
function mast(key,y,h,sz,font,space,max,color,stretch=false){
 let text=D[key];if(!text)return 0;
 let style=D.styles[key]||{};sz*=clamp((style.scale||100)/100,.1,2);sz=Math.min(sz,h*1.24);
 c.save();c.textAlign='center';c.textBaseline='alphabetic';c.font=sz+'px '+font;c.letterSpacing=space*sz+'px';
 let m=c.measureText(text),cy=y+h/2,bh=c.measureText('H').actualBoundingBoxAscent||sz*.68;
 let wt=Math.min(max,m.width*(stretch?1.44:1)),yy=cy+bh/2;
 if(key==='title'&&D.glacier&&!style.color){
  let tmp=masked.getContext('2d');tmp.clearRect(0,0,1800,600);tmp.save();tmp.textAlign='center';tmp.font=c.font;tmp.letterSpacing=c.letterSpacing;tmp.fillStyle='#ffffff';tmp.translate(900,300+bh/2);tmp.scale(wt/Math.max(m.width,1),1);tmp.fillText(text,0,0);tmp.restore();
  tmp.globalCompositeOperation='source-in';tmp.drawImage(picture('ice'),0,300-bh/2-18,1800,bh+65);tmp.globalCompositeOperation='source-over';c.drawImage(masked,0,cy-300)
 }else{c.fillStyle=style.color||color;c.translate(900,yy);c.scale(wt/Math.max(m.width,1),1);c.fillText(text,0,0);c.restore();c.save()}
 c.restore();
 if(key==='eyebrow'||key==='foot'){for(let s of [-1,1]){c.save();c.translate(900,cy);c.scale(s,1);let start=wt*.5+43;c.fillStyle=D.accent+'99';if(start<767)c.fillRect(start+18,-1,766-start,2);c.translate(start,0);c.rotate(Math.PI/4);c.fillStyle=D.accent;c.fillRect(-5,-5,10,10);c.restore()}}
 hits.push({type:'heading',key,x:70,y,w:1660,h});return h;
}
async function paint(){
 const tok=++redrawToken,d=D;
 try{
 await prepare(d);if(d!==D||tok!==redrawToken)return;
 const g=geometry(d);H=g.h;
 if(H>24000||!Number.isFinite(H)||H<100)throw Error('Reduce the canvas height or split the chart before exporting.');
 const dragging=!!(drag?.started && drag.l);
 const natural=outDims(1800)[0],tw=dragging ? Math.min(natural,Math.max(540,Math.ceil(zoom*2160))) : natural,th=Math.round(H*tw/1800);
 if(board.width!==tw)board.width=tw;if(board.height!==th)board.height=th;
 c.setTransform(tw/1800,0,0,th/H,0,0);c.clearRect(0,0,1800,H);c.imageSmoothingEnabled=true;c.imageSmoothingQuality=dragging?'low':'high';hits=[];backdrop(D.bg);
 if(D.decoration)drawRecruit(c,H);
 edge('top',true,g);edge('bottom',false,g);
 if(D.kind!=='free'){
  if(D.showTitle){
   let y=g.hTop+14+D.topMargin+(g.t-(D.topMargin+g.hTop+(uniqueHeading(D,'eyebrow')?84:0)+(uniqueHeading(D,'title')?152:0)+(uniqueHeading(D,'subtitle')?62:0)+31))/2;
   if(uniqueHeading(D,'eyebrow'))y+=mast('eyebrow',y,84,54,'fbtech',.197,915,D.accent);if(uniqueHeading(D,'title'))y+=mast('title',y,152,183,'fbtitle',.012,1610,D.ink,true);if(uniqueHeading(D,'subtitle'))mast('subtitle',y,62,40,'fbtech',.09,1550,D.ink)}
  c.save();hits.push(...T.draw(c,d,g.t).map(x=>({...x,type:'cell'})));c.restore();
  if(D.showFoot)mast('foot',g.t+g.hh,116,47,'fbbold',.084,1460,D.ink)
 }
 if(D.frame)border();
 for(let [i,l] of D.layers.entries())if(!l.hidden){c.save();let b=drawLayer(c,l,H);c.restore();if(b)hits.push({...b,type:'layer',i})}
 ready=true;paintedId=d.id;fit();$('size').textContent=outDims(D.output).join(' × ')+' px';$('loading').hidden=true;
 }catch(e){if(tok===redrawToken){console.error(e);paintedId='';$('loading').hidden=true;notice(e.message||'Could not display the artwork.',true)}}
}
function outDims(w){let aspect=D.kind==='free'?D.height/D.width:H/1800;w=Math.round(Math.min(w,Math.floor(Math.sqrt(16000000/aspect)),Math.floor(15800/aspect)));return [w,Math.round(w*aspect)]}
function fit(){
 if(!H)return;let pad=phone.matches?20:52,ww=Math.max(70,stage.clientWidth-pad),hh=Math.max(50,stage.clientHeight-(phone.matches?54:81));fitScale=Math.min(ww/1800,hh/H);
 if(fitMode==='fit')zoom=fitScale;if(fitMode==='width')zoom=ww/1800;
 zoom=clamp(zoom,.012,2);let w=1800*zoom,h=H*zoom;sheet.style.width=w+'px';sheet.style.height=h+'px';spacer.style.width=Math.max(stage.clientWidth,Math.ceil(w)+pad-1)+'px';spacer.style.height=Math.max(stage.clientHeight,Math.ceil(h)+(phone.matches?54:81))+'px';$('level').textContent=Math.round(zoom*100)+'%';outline();
}
function outline(){
 let box;if(tab==='layers')box=hits.find(x=>x.type==='layer'&&x.i===layer);
 else if(tab==='chart'&&selection){if(editMode==='row'){let cells=hits.filter(x=>x.row===row);if(cells.length)box={x:78,y:cells[0].y,w:1644,h:Math.max(...cells.map(o=>o.y+o.h))-cells[0].y}}
 else if(selectedKey)box=hits.find(o=>o.type==='heading'&&o.key===selectedKey)}
 else if(tab==='banners'&&selection)box=hits.find(x=>x.type==='edge'&&x.key===slot);
 hl.hidden=!box||document.body.classList.contains('focus');if(!box)return;
 Object.assign(hl.style,{left:box.x/18+'%',top:box.y/H*100+'%',width:box.w/18+'%',height:box.h/H*100+'%',transform:'rotate('+(box.angle||0)+'deg)'});
 $('resize').hidden=box.type!=='layer'||currentLayer()?.locked;
}
function xy(e){let r=board.getBoundingClientRect();return {x:(e.clientX-r.left)*1800/r.width,y:(e.clientY-r.top)*H/r.height}}
function inside(q,b){let x=q.x-(b.x+b.w/2),y=q.y-(b.y+b.h/2),a=(b.angle||0)*Math.PI/180;return Math.abs(x*Math.cos(a)+y*Math.sin(a))<=b.w/2&&Math.abs(-x*Math.sin(a)+y*Math.cos(a))<=b.h/2}
function hitAt(q){return hits.slice().reverse().find(b=>inside(q,b))}
function zoomTo(z,ax=stage.clientWidth/2,ay=stage.clientHeight/2){
 let r=sheet.getBoundingClientRect(),s=stage.getBoundingClientRect(),dx=(s.left+ax-r.left)/zoom,dy=(s.top+ay-r.top)/zoom;
 fitMode='manual';zoom=clamp(z,fitScale*.6,2);fit();let t=sheet.getBoundingClientRect();stage.scrollLeft+=t.left-s.left+dx*zoom-ax;stage.scrollTop+=t.top-s.top+dy*zoom-ay;
}

;
function ic(id,n=17){return `<svg class="ic" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${A.icons[id]||A.icons.Square}</svg>`}
for(let e of document.querySelectorAll('[data-icon]'))e.outerHTML=ic(e.dataset.icon,18);
function btn(a,t='',icon='',cls='',v='',title='',off=false){return `<button type="button" data-act="${a}" data-v="${esc(v)}" class="${cls}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''} ${off?'disabled':''}>${icon?ic(icon):''}${t?'<span>'+esc(t)+'</span>':''}</button>`}
const tool=(a,ic,title,off=false,v='',cl='')=>btn(a,'',ic,'icon '+cl,v,title,off);
const section=(title,content,actions='')=>`<section class="group"><div class="gtitle"><h3>${esc(title)}</h3>${actions}</div>${content}</section>`;
const hint=text=>`<p class="hint">${esc(text)}</p>`;
const line=(...items)=>'<div class="line">'+items.join('')+'</div>',cols=(...items)=>'<div class="cols">'+items.join('')+'</div>';
const heading=(s,desc='',extra='',back=false)=>`<div class="heading">${back&&narrow.matches?tool('back','ChevronLeft','Back'):''}<div><h2>${esc(s)}</h2>${desc?'<p>'+esc(desc)+'</p>':''}</div>${extra}${narrow.matches?tool('closePane','X','Collapse tools'):''}</div>`;
const scrolled=(body,foot='',id='')=>`<div class="scroll" id="${id}">${body}</div>${foot?'<div class="footbar">'+foot+'</div>':''}`;
const tag=t=>`<small class="tag">${esc(t)}</small>`;
function inp(k,label='',ph='',maxlength=175,area=false){
 let v=get(D,k)??'',attrs=`data-key="${k}" aria-label="${esc(label||ph||k)}" maxlength="${maxlength}" placeholder="${esc(ph)}" autocomplete="off"`;
 return `<label class="field">${label?'<span>'+esc(label)+'</span>':''}${area?'<'+'textarea '+attrs+' rows="3">'+esc(v)+'</textarea>':'<input type="text" '+attrs+' value="'+esc(v)+'">'}</label>`}
function sel(k,t,opts){
 let v=get(D,k);return `<label class="field">${t?'<span>'+esc(t)+'</span>':''}<select data-key="${k}" aria-label="${esc(t||k)}">${Object.entries(opts).map(([id,name])=>`<option value="${esc(id)}" ${String(v)===id?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`}
function slider(k,t,a,b,st=1,suffix='',factor=1){
 let val=num(get(D,k));return `<label class="slider"><span>${esc(t)}<output>${Math.round(val*factor*100)/100}${suffix}</output></span><input data-key="${k}" data-factor="${factor}" data-suf="${suffix}" type="range" min="${a}" max="${b}" step="${st}" value="${val}"></label>`}
function toggle(k,t){return `<label class="switch"><span>${esc(t)}</span><input type="checkbox" data-key="${k}" ${get(D,k)?'checked':''}><b></b></label>`}
function color(k,t,def='#71eefa'){let v=get(D,k)||def;return `<label class="color" title="${esc(t)}"><input type="color" aria-label="${esc(t)}" data-key="${k}" value="${esc(v)}"><span>${esc(t)}</span></label>`}
function segmented(action,items,value){return '<div class="seg">'+Object.entries(items).map(([k,t])=>btn(action,t,'',value===k?'chosen':'',k)).join('')+'</div>'}
function viewNav(){
 if($('nav').children.length){for(let el of $('nav').querySelectorAll('[data-act=tab]')) el.classList.toggle('current',el.dataset.v===tab);return}
 let menu=[['templates','LayoutTemplate','Designs'],['chart','Table2','Chart'],['banners','PanelsTopLeft','Banners'],['buttons','SquareMousePointer','Buttons'],['bg','Wallpaper','Backdrop'],['layers','Layers','Layers'],['settings','SlidersHorizontal','Canvas']];
 $('nav').innerHTML=menu.map(([k,i,title])=>btn('tab',title,i,k===tab?'current':'',k)).join('')+btn('help','Help','CircleHelp','help');
}
function chartLeft(){
 if(D.kind==='free')return heading('Charts')+scrolled(section('Choose a chart',hint('Each design keeps its own edits. Return to your canvas from Designs.')+['oc','calendar','table'].map(id=>btn('use',presets[id],'Table2','block',id)).join('')));
 const oc=D.kind==='oc',cal=D.kind==='calendar',n=D.rows.length;
 const rows=D.rows.map((r,i)=>`<button data-act="row" data-v="${i}" draggable="true" class="rowitem ${i===row&&editMode==='row'?'active':''}"><span class="grip">${ic('GripVertical',14)}</span><span class="index">${('0'+(i+1)).slice(-2)}</span><span class="rowtext"><strong>${esc(r.title||'Untitled')}</strong>${r.sub?'<small>'+esc(r.sub)+'</small>':''}</span>${oc?'<em>'+esc(r.cells.length===1?r.cells[0].value||'–':r.cells.length+' roles')+'</em>':cal?'<em>'+esc(r.cells[0]?.label?.slice(0,3)||'')+'</em>':''}</button>`).join('');
 return heading(cal?'Calendar':oc?'OC chart':'Custom table','',btn('data','Data','FileSpreadsheet','light data-button','','Paste or export table data'))+
 `<div class="inner">${segmented('mode',{row:'Rows',head:'Headings',style:'Style'},editMode)}<div class="rowcount">${n} ${cal?'months':oc?'crime rows':'rows'}<span>${ic('ListOrdered',15)} Auto layout</span></div></div>`+
 scrolled('<div id="rowitems">'+rows+'</div>',btn('addRow',cal?'Add month':'Add row','Plus','block soft','', '',n>=36),'rowlist');
}
function rowInspector(){
 let r=D.rows[row];if(!r)return '';
 let code='rows.'+row+'.',oc=D.kind==='oc',cal=D.kind==='calendar',next=mergeInfo(row),roster=oc?'Role requirements':cal?'Attributes':'Values';
 let ctrls=line(tool('upRow','ArrowUp','Move row up',row===0),tool('downRow','ArrowDown','Move row down',row===D.rows.length-1),tool('duplicateRow','Copy','Duplicate row',D.rows.length>=36),tool('deleteRow','Trash2','Remove row',D.rows.length===1,'','danger'));
 let fields=inp(code+'title',oc?'Level':cal?'Month':D.headers[0]||'Row label','Row label',90)+(!cal?inp(code+'sub',oc?'Crime name':'Second line','Optional',125):'');
 let roleUI='';
 for(let [i,cell] of r.cells.entries()){
  let pre=code+'cells.'+i+'.',rm=oc&&r.cells.length>1?tool('delCell','X','Remove role',false,i):'';
  if(cal)roleUI+=inp(pre+'label',D.headers[i+1]||'Attribute')+'<div class="statset">'+['Defense','Strength','Speed','Dexterity'].map(s=>btn('stat',s.slice(0,3),'',cell.label.toUpperCase()===s.toUpperCase()?'on':'',i+'-'+s,s)).join('')+'</div>';
  else roleUI+=`<div class="roles ${oc?'':'generic'}">${inp(pre+'label',oc?'Role '+(i+1):D.headers[i+1]||'Label','Label',120)}${inp(pre+'value',oc?'Min.':'Value',oc?'65':'Optional',oc?30:120)}${rm}</div>`;
 }
 let combine=oc&&next?btn('merge','Merge with '+shortName(D.rows[row+1]),'Merge','block merge')+
  hint(next.same?'Same requirements. New row will be '+next.title+'.':'Requirements differ. Review both rows before merging.'):'';
 let nav=`<div class="stepper">${tool('prev','ChevronLeft','Previous row',row===0)}<b>${row+1} / ${D.rows.length}</b>${tool('next','ChevronRight','Next row',row===D.rows.length-1)}</div>`;
 let body=section('Details',(narrow.matches?combine:'')+fields,ctrls)+section(roster,roleUI+(oc?btn('addCell','Add role','Plus','block light','', '',r.cells.length>=6):''))+
 (combine&&!narrow.matches?section('Combine rows',combine):'')+(oc&&row>0?btn('mergePrev','Merge with row above','Merge','block flat'):'')+
 section('Text formatting',formatUI([code+'title',...(!cal?[code+'sub']:[]),...r.cells.flatMap((a,i)=>[code+'cells.'+i+'.label',...(!cal?[code+'cells.'+i+'.value']:[])]),code+'marker'])+inp(code+'marker','Custom marker','Automatic',9));
 return heading('Edit row','',nav,true)+scrolled(body,'','inspector');
}
function formatUI(keys){
 let key=keys.includes(selectedKey)?selectedKey:keys[0],s=D.styles[key]||{};
 return `<label class="field"><select id="styleKey" aria-label="Text to style">${keys.map(k=>`<option value="${k}" ${key===k?'selected':''}>${esc(get(D,k)||k.split('.').pop())}</option>`).join('')}</select></label>
 <div class="line"><label class="color"><input type="color" data-stylekey="${key}" value="${esc(s.color||D.ink)}">Color</label><label class="slider"><span>Size<output>${s.scale||100}%</output></span><input type="range" min="20" max="180" data-stylekey="${key}" value="${s.scale||100}"></label>${tool('clearStyle','RotateCcw','Reset formatting',false,key)}</div>`
}
function headerUI(){
 let keys=['eyebrow','title','subtitle',...D.headers.map((_,i)=>'headers.'+i),'foot'];
 return heading('Chart headings','','',true)+scrolled(section('Title area',toggle('showTitle','Show heading')+inp('eyebrow','Faction name')+inp('title','Title')+inp('subtitle','Subtitle')+toggle('glacier','Ice texture on title'))+
 section('Columns',D.headers.map((_,i)=>inp('headers.'+i,'Column '+(i+1),'Column heading',80)).join('')+(D.kind==='table'?cols(btn('addCol','Add','Plus','light','','',D.headers.length>=6),btn('delCol','Remove','Minus','light','','',D.headers.length<=2)):''))
 +section('Footer',toggle('showFoot','Show closing line')+inp('foot','Closing line'))+section('Text formatting',formatUI(keys)),'','inspector')
}
function themesUI(){return '<div class="themes">'+themes.map(([name,a,b,c],i)=>`<button data-act="theme" data-v="${i}" class="${D.accent===c?'active':''}"><b style="background:linear-gradient(115deg,${a} 40%,${b} 40% 73%,${c} 73%)"></b>${name}</button>`).join('')+'</div>'}
function styleUI(){return heading('Chart style','','',true)+scrolled(section('Color themes',themesUI())+section('Table colors',line(color('accent','Accent'),color('ink','Text'),color('panel','Fill'))+slider('opacity','Fill opacity',0,1,.01,'%',100))+
section('Rows',sel('markers','Numbering',{roman:'Roman numerals',decimal:'Numbers',none:'None'})+slider('density','Row height',.8,1.5,.05,'%',100)+slider('scale','Text size',.75,1.4,.05,'%',100)+toggle('stripe','Alternating rows')+toggle('lines','Grid lines')+toggle('frame','Decorative frame'))+
section('Sizing',sel('layout','Chart height',{auto:'Fit content',fixed:'Keep minimum height'})+(D.layout==='fixed'?slider('fixed','Minimum height',1200,5900,10,' px'):'')+hint('Rows, numbers and artwork reflow together. The chart grows as needed.')),'','inspector')}
// Filter state belongs to the workspace, never to a saved design or undo entry.
const catalogs={
 banner:{name:'Banners',action:'banner',groups:['Headers','Footers','Wordmarks','Faction','Posts','Original']},
 bg:{name:'Backdrops',action:'bgPic',groups:['Snow','Scenes','Headers','Footers','Original','Uploads']},
 art:{name:'Artwork',action:'addArt',groups:['Badges','Crests','Dividers','Accents','Snow','Scenes','Headers','Footers','Original','Uploads']}
};
const libraryView={banner:{},bg:{},art:{}};
function footerOrder(entries){
 let palettes=Object.keys(Outpost.colors);
 return entries.slice().sort((a,b)=>Number(b.series==='Vanguard')-Number(a.series==='Vanguard')||palettes.indexOf(a.palette)-palettes.indexOf(b.palette));
}
function footerSwatches(pane,chosen=''){
 return '<div class="swatches '+pane+'" role="group" aria-label="Banner colors">'+Object.entries(Outpost.colors).map(([name,[color]])=>'<button type="button" data-act="'+pane+'" data-v="'+name+'" aria-label="'+name+'" aria-pressed="'+(name===chosen)+'" title="'+name+'" style="--t:'+color+'"></button>').join('')+'</div>';
}
function catalogItems(kind){
 if(kind==='banner'){
  let normal=[...B.list.filter(x=>x.group&&!gradedKey(x.id)),...B.list.filter(x=>!x.group)].map(b=>({...b,group:b.group||'Original'}));
  let footers=footerOrder(B.list.filter(x=>x.group==='Footers'));
  let heads=footerOrder(B.list.filter(x=>x.group==='Headers'));
  return slot==='bottom'?[...footers,...normal,...heads]:[...heads,...normal,...footers];
 }
 let out=[],seen=new Set();
 function add(item,group){
  if(!item?.id||seen.has(item.id))return;
  seen.add(item.id);out.push({...item,group:item.group||group});
 }
 if(kind==='art')for(const item of [...B.extras].sort((a,b)=>Number(b.group==='Badges')-Number(a.group==='Badges')))add(item,'Accents');
 for(const item of B.scenes)if(!gradedKey(item.id))add(item,'Scenes');
 for(const item of footerOrder(B.scenes.filter(x=>x.group==='Headers')))add(item,'Headers');
 for(const item of footerOrder(B.scenes.filter(x=>x.group==='Footers')))add(item,'Footers');
 const originals=kind==='art'?Object.keys(builtins):['crest','guard','patrol','ice'];
 for(const id of originals){
  const transparent=/Rule$/.test(id)||id==='bear'||id==='badge';
  const thumb=(transparent?A.img[id]:A.thumb[id])||A.img[id];
  if(thumb)add({id,title:builtins[id],thumb},/Rule$/.test(id)?'Dividers':/^(bear|badge)$/.test(id)?'Crests':'Original');
 }
 for(const [id,img] of Object.entries(uploads))add({id,title:img.name,thumb:img.thumb||img.src},'Uploads');
 return out;
}
function catalogName(item){
 const title=item.title||item.id,p=item.palette||'';
 return p&&!title.toLowerCase().includes(p.toLowerCase())?title+' · '+p:title;
}
function catalogKey(text){return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[_\-./]+/g,' ').replace(/\s+/g,' ').trim()}
function catalogMatches(words,group,terms,filter,palette){
 if(filter==='New headers'||filter==='New footers'){
  if(!words.includes('vanguard'))return false;
  filter=filter==='New headers'?'Headers':'Footers';
 }
 if(['Footers','Headers','Badges'].includes(filter)&&terms.length===1&&Object.keys(Outpost.colors).some(k=>k.toLowerCase()===terms[0]))return group===filter&&palette?.toLowerCase()===terms[0];
 return (!filter||filter===group)&&terms.every(t=>/^(?:oc|\d+)$/.test(t)?words.split(' ').includes(t):words.includes(t));
}
function catalogUI(kind,big=false){
 const spec=catalogs[kind],state=libraryView[kind],items=catalogItems(kind);
 const groups=[...new Set([...spec.groups,...items.map(b=>b.group)])].filter(g=>items.some(b=>b.group===g));
 groups.splice(kind==='art'?1:0,0,'New headers','New footers');
 const query=state.query||'',terms=catalogKey(query).split(' '),group=groups.includes(state.group)?state.group:'';
 const banner=kind==='banner',art=kind==='art',selected=banner?D[slot].id:art?null:D.bg.src;
 const cls=banner?(big?'bannerGallery':'bannerTiles'):art?'artlist':'bgTiles';
 const target=big?'galleryGrid':banner?'bannerGrid':'photoGrid';
 let count=0;
 const tiles=items.map(item=>{
  const {id,group:g}=item,name=catalogName(item),on=id===selected;
  const aliases={Glacier:'arctic blue ice',Violet:'purple nebula lilac',Silver:'grey gray graphite white',Aurora:'teal green mint jade',Gold:'golden amber copper yellow',Crimson:'red ember scarlet',Rose:'pink cherry'};
  const words=catalogKey([name,g,id,item.keywords||'',g==='Footers'?'bottom polar '+aliases[item.palette]:g==='Headers'?'top polar bear '+aliases[item.palette]:g==='Badges'?aliases[item.palette]:'',...(item.lines||[]).map(l=>l.text)].join(' '));
  const shown=catalogMatches(words,g,terms,group,item.palette);
  if(shown)count++;
  // Assign the thumbnail after parsing, so large data URLs never pass through innerHTML.
  return `<button type="button" class="tile ${on?'active':''}" data-act="${spec.action}" data-v="${esc(id)}" data-group="${esc(g)}" data-words="${esc(words)}" data-palette="${esc(item.palette||'')}" title="${esc(name)}" ${art?'':'aria-pressed="'+on+'"'} ${shown?'':'hidden'}>
   <img alt="" loading="lazy" decoding="async"><span><b>${esc(name)}</b>${on?ic('Check',14):''}</span></button>`;
 }).join('');
 const colorList=banner?'<div class="footSwatchBar">'+footerSwatches(slot==='bottom'?'filterFeet':'filterHeads',(slot==='bottom'?['Footers','New footers']:['Headers','New headers']).includes(group)?query:'')+'</div>':'';
 const filter=`<div class="mediaFilter">
  <label><svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.25"/><path d="m16 16 5 5"/></svg>
   <input type="search" placeholder="Search" enterkeyhint="search" maxlength="90" autocomplete="off" spellcheck="false" value="${esc(query)}" data-search="${kind}" aria-controls="${target}" aria-label="Search ${spec.name.toLowerCase()}"></label>
  <select data-filter="${kind}" aria-controls="${target}" aria-label="Filter ${spec.name.toLowerCase()} by category"><option value="">All (${items.length})</option>${groups.map(g=>'<option value="'+esc(g)+'" '+(group===g?'selected':'')+'>'+esc(g)+'</option>').join('')}</select>
 </div>`;
 let quick='';
 if(banner){
  const orig=slot==='top'?'Polar crest':'Igloo patrol';
  quick=btn('banner','None','Slash',selected==='none'?'chosen':'','none')+(D.kind==='free'?btn('upload','Upload','Upload','','banner'):btn('banner',orig,'Image',selected==='original'?'chosen':'','original'));
 }else if(!art){
  quick=btn('bgPic','No photo','Slash',!selected?'chosen':'','')+btn('upload','Upload','Upload','','bg');
 }
 const filtered=!!(group||query.trim());
 const extras=kind==='bg'&&!big?'<div class="themeShelf">'+themesUI()+'</div>':'';
 const body=`<div class="mediaDefaults" ${filtered?'hidden':''}>${extras}${quick?'<div class="mediaQuick">'+quick+'</div>':''}</div>
 <div class="mediaSummary" ${filtered?'':'hidden'}><small aria-live="polite">${count} of ${items.length}</small>${btn('clearFilter','Clear filters','X')}</div>
 <div id="${target}" class="tiles ${cls}">${tiles}</div>
 <div class="mediaEmpty" ${count?'hidden':''}><h3>No matching ${spec.name.toLowerCase()}</h3>${hint('Try a different search or category.')}</div>`;
 return `<div class="mediaPane" data-catalog="${kind}">${filter}${colorList}${scrolled(body,'',big?'mediaResults':banner?'bannerlist':'bglist')}</div>`;
}
function loadCatalog(pane){
 if(!pane)return;
 const kind=pane.dataset.catalog,items=catalogItems(kind),map=new Map(items.map(b=>[b.id,b.thumb||b.src]));
 pane.querySelectorAll('[data-words]:not([hidden])').forEach(el=>{
  const img=el.querySelector('img'),src=map.get(el.dataset.v);
  if(src&&!img.hasAttribute('src')&&!img.dataset.full){if(window.frostbitePreview)window.frostbitePreview(img,src);else img.src=src}
 });
}
function galleryUI(kind){
 const title=kind==='art'?'Frostbite artwork':kind==='bg'?'Choose a backdrop':slot==='top'?'Choose a top banner':'Choose a bottom banner';
 modal(title,catalogUI(kind,true),'',true);
 $('popup').classList.add('gallery');
 const pane=$('popup').querySelector('.mediaPane'),scroll=pane.querySelector('.scroll');
 loadCatalog(pane);
 if(kind==='art')scroll.scrollTop=libraryView.art.scroll||0;
}
function galleryTools(kind){
 const name=kind==='bg'?'background':'banner';
 return '<div class="line">'+tool('upload','Upload','Upload '+name,false,kind)+tool('gallery','Maximize2','Expand '+name+' gallery',false,kind)+'</div>';
}
function bannerLeft(){
 const edit=narrow.matches&&D[slot].id!=='none'?btn('inspect','Edit','Pencil','soft','','Edit selected banner'):'';
 return heading('Banners','',galleryTools('banner'))+'<div class="mediaSlots">'+segmented('slot',{top:'Top',bottom:'Bottom'},slot)+edit+'</div>'+catalogUI('banner');
}
function panUI(prefix){return slider(prefix+'zoom','Zoom',100,350,1,'%')+slider(prefix+'x','Horizontal crop',0,100,1,'%')+slider(prefix+'y','Vertical crop',0,100,1,'%')}
function recommendedFooter(id){
 let pairs={Snowbound:'Guard',IceSpires:'Gate',SilentNight:'Camp',WinterCourt:'Ridge',Snowcap:'Desk',Afterglow:'Ride',TwinGuardians:'Gate',NightWatch:'Lake',HallofFame:'Ridge',Giveaway:'Gold',WarPayouts:'Gold',FactionRules:'Guard'};
 let legacy={Frostbite_Black_Ice:'Guard',Post_War_Report:'Map',Frostbite_Red_Standard:'Ride',Post_War_Briefing:'Map',Frostbite_The_Vault:'Gold',Post_Organized_Crimes:'Map',Frostbite_Deep_Freeze:'Ship',Post_Chain_Call:'Lake',Frostbite_Northern_Lights:'Base',Post_Faction_News:'Camp',Frostbite_Night_Run:'Ride',Post_Recruitment:'Ridge',Signature_Satomi:'Desk'};
 let pick=headerKey(id)?B.list.find(b=>b.id===id)?.foot:id==='original'?(D.kind==='calendar'?'Desk':D.kind==='table'?'Lake':'Guard'):pairs[id.split('_')[1]]||legacy[id];
 if(!pick||footerKey(id))return null;
 return B.list.find(b=>b.id==='Footer_'+pick+'_'+findGrade());
}
function pairedFooter(){
 if(slot!=='top'||(D.kind==='free'&&designH(D)<900))return '';
 let pick=recommendedFooter(D.top.id);
 if(!pick)return '';
 let active=D.bottom.id===pick.id;
 return section('Matching footer','<div class="pairPreview"><img alt="" src="'+pick.thumb+'"><span>'+esc(catalogName(pick))+'</span></div>'+btn('pairBottom',active?'Edit footer':D.bottom.id==='none'?'Add matching footer':'Set as bottom banner',active?'Pencil':'PanelBottom','block soft',pick.id));
}
function badgeControl(b){
 if(!b?.badge)return '';
 const item=B.extras.find(x=>x.id===b.badge);
 if(!item)return '';
 return '<button class="matchBadge" type="button" data-act="addArt" data-v="'+esc(item.id)+'" title="Add '+esc(catalogName(item))+' as a separate layer"><img alt="" src="'+item.thumb+'"><span>Add matching badge</span>'+ic('Plus',15)+'</button>';
}
function headerOptions(b,o,palette){
 const alt=B.list.find(v=>v.id===b.alt),other=slot==='top'?D.bottom:D.top;
 const detail=b.family==='Newsletter'?'Issue, date or byline':b.family.startsWith('War')?'Opponent, date or TCT time':'Motto, date or reminder';
 const k=slot+'.lines.',style=(i)=>line(color(k+i+'.color','Tint'),slider(k+i+'.scale','Size',20,130,1,'%'));
 const choices='<label class="field"><span>Title presets</span><select data-headpreset="1" aria-label="Title presets"><option value="">Choose a title</option>'+Summit.titles[b.family].map(v=>'<option>'+esc(v)+'</option>').join('')+'</select></label>';
 const advanced='<details class="headStyles"><summary>Font, size and tint</summary><div>'+sel(k+'1.face','Title font',{'':'Original font',...Summit.familyFonts})+[1,0,2].map(i=>'<div><strong>'+['Top line','Title','Detail'][i]+'</strong>'+style(i)+'</div>').join('')+'</div></details>';
 const altUI='<button class="altPreview" type="button" data-act="altHeader" data-v="'+esc(alt.id)+'"><img alt="" src="'+alt.thumb+'"><span>'+ic('RefreshCw',15)+'Alternate art</span></button>';
 const picture=section(b.title,palette+footerSwatches('pickHeader',b.palette)+altUI+
  (footerKey(other.id)?btn('matchHeader',slot==='top'?'Match bottom':'Match top','WandSparkles','block soft'):''));
 const lettering=section('Header text',toggle(slot+'.hideText','Hide lettering')+
  (!o.hideText?inp(k+'1.text','Title','Your headline',90)+inp(k+'0.text','Top line','Optional faction name',70)+inp(k+'2.text','Detail',detail,100)+choices+advanced+btn('revertBanner','Reset lettering','RotateCcw','block light'):'')+
  btn('headerPNG','Save header PNG','Download','block soft','','Save this header at 1800 × 450')+btn('compactPNG','Save at 400 × 100','ImageDown','block light','','Save this header at 400 × 100'));
 const tools=section('On the canvas',slider(slot+'.opacity','Opacity',0,100,1,'%')+(D.kind!=='free'?slider(slot+'Margin','Space inside chart',0,650,5,' px')+btn('matchDesign','Apply palette to chart','Palette','block light'):''));
 return picture+lettering+badgeControl(b)+pairedFooter()+tools;
}
function bannerRight(){
 let o=D[slot],b=B.list.find(x=>x.id===o.id);
 let title=b?.title||({original:slot==='top'?'Polar crest':'Igloo patrol',none:'No artwork'}[o.id]||'Your image');
 const variants=Array.isArray(b?.variants)?[...new Set([...b.variants,b.id])].map(id=>B.list.find(t=>t.id===id)).filter(Boolean):[];
 const palette=variants.length>1?'<label class="field"><span>Colorway</span><select data-colorway="'+slot+'" aria-label="Banner colorway">'+variants.map(t=>'<option value="'+esc(t.id)+'" '+(o.id===t.id?'selected':'')+'>'+esc(t.palette||t.title)+'</option>').join('')+'</select></label>':'';
 let body=section(title,palette+(o.id==='none'?hint('Choose a banner or upload an image.'):slider(slot+'.opacity','Opacity',0,100,1,'%'))+(o.id.startsWith('user-')?panUI(slot+'.'):'')+(D.kind!=='free'?slider(slot+'Margin','Space inside chart',0,650,5,' px'):''));
 body+=pairedFooter();
 if(b?.group==='Headers'){
  body=headerOptions(b,o,palette);
 }else if(b?.group==='Footers'){
  const k=slot+'.lines.0.';
  const swatch=footerSwatches('pickFoot',b.palette);
  const pairing=slot==='bottom'?btn('matchFoot',D.top.id!=='none'&&D.top.id!=='original'&&!D.top.id.startsWith('user-')?'Match top':'Match chart','WandSparkles','block soft'):'';
  body=section(title,palette+swatch+pairing+badgeControl(b)+btn('footerPNG','Save footer PNG','Download','block light','','Save this banner at 1800 × 450')+btn('compactPNG','Save at 400 × 100','ImageDown','block light','','Save this footer at 400 × 100'))+
   section('Optional caption',inp(k+'text',b.lines[0].name,'Leave blank for artwork only',85)+line(color(k+'color','Tint'),slider(k+'scale','Size',15,150,1,'%'))) +
   section('On the canvas',slider(slot+'.opacity','Opacity',0,100,1,'%')+(D.kind!=='free'?slider(slot+'Margin','Space inside chart',0,650,5,' px'):'')+(D.kind!=='free'?btn('matchDesign','Apply palette to chart','Palette','block light'):''));
 }else if(b)body+=section('Banner lettering',o.lines.map((l,i)=>{let k=slot+'.lines.'+i+'.';return '<div class="bannerline">'+inp(k+'text',l.name||'Line '+(i+1),'Type here')+line(color(k+'color','Tint'),slider(k+'scale','Size',15,150,1,'%'))+'</div>'}).join('')+btn('revertBanner','Reset lettering','RotateCcw','block light'));
 if(o.id!=='none')body+=section('Placement',btn('swapEdges','Swap top and bottom','RefreshCw','block light')+btn('banner','Remove banner','Trash2','block flat danger','none'));
 return heading(slot==='top'?'Top banner':'Bottom banner','','',true)+scrolled(body,'','inspector')
}

function bgLeft(){
 const edit=narrow.matches?btn('inspect','Adjust','Settings2','soft','','Color & adjustments'):'';
 return heading('Background','',edit+galleryTools('bg'))+catalogUI('bg');
}
function bgRight(){
 let m=D.bg.mode;
 return heading('Appearance','','',true)+scrolled(section('Background fill',sel('bg.mode','',{radial:'Radial gradient',linear:'Linear gradient',solid:'Solid color',transparent:'Transparent'})+(m==='transparent'?hint('Hide the snow, frame and picture for a clear canvas.'):line(color('bg.base','Base'),m!=='solid'?color('bg.end','Second color'):''))+(m==='linear'?slider('bg.angle','Angle',0,360,1,'°'):''))+
 (D.bg.src?section('Picture',slider('bg.alpha','Opacity',0,100,1,'%')+slider('bg.shade','Color wash',0,100,1,'%')+panUI('bg.')+slider('bg.brightness','Brightness',0,200,1,'%')+slider('bg.saturation','Saturation',0,200,1,'%')+slider('bg.blur','Blur',0,45,1,' px')+btn('bgPic','Remove picture','Trash2','block flat danger','')):'')+
 section('Details',slider('bg.snow','Snowfall',0,100,1,'%')+toggle('frame','Decorative frame')+(D.id==='recruit'?toggle('decoration','Original bears and insignia'):'')+btn('resetBg','Reset background','RotateCcw','block light')),'','inspector')
}
function listLayers(){
 return D.layers.map((l,i)=>`<div class="lyrow ${i===layer?'active':''}"><button data-act="layer" data-v="${i}">${ic(l.type==='image'?'Image':l.type==='shape'?'Square':'Type',16)}<span>${esc(l.type==='text'?l.text||'Empty text':l.type==='image'?builtins[l.src]||uploads[l.src]?.name||'Picture':l.shape)}</span></button>${tool('lock',l.locked?'Lock':'LockOpen',l.locked?'Unlock':'Lock',false,i)}${tool('visible',l.hidden?'EyeOff':'Eye',l.hidden?'Show':'Hide',false,i)}</div>`).reverse().join('')
}
function layersLeft(){return heading('Layers','',tag(D.layers.length))+
 '<div class="inner"><div class="addtools">'+btn('addText','Text','Type')+btn('upload','Image','ImagePlus','','layer')+btn('addShape','Shape','SquarePlus')+'</div>'+line(btn('artwork','Artwork','Images','block light'),btn('shelf','Library','BookOpen','block soft'))+'</div>'+
 scrolled('<div id="layerlist">'+listLayers()+'</div>'+(!D.layers.length?'<div class="welcome">'+ic('Layers',36)+'<h3>Add a layer</h3>'+hint('Drag text, images and shapes on the canvas. The top layer appears in front.')+'</div>':''),'','layerpane')}
function layerRight(){
 let l=currentLayer();if(!l)return heading('Layer details','','',true)+scrolled(section('Start creating',hint('Add text, images or shapes. Use the Designs tab for a blank canvas or a recruitment poster.')+btn('addText','Add text','Type','block soft')+btn('use','Blank canvas','FilePlus2','block light','free')));
 let key='layers.'+layer+'.',txt=l.type==='text',pic=l.type==='image',shape=l.type==='shape';
 let fonts={fbtitle:'Teko',fbtech:'Oxanium',fbbold:'Barlow Condensed Bold',fbsemi:'Barlow Condensed',fblogo:'Tomorrow',...Object.fromEntries(Object.entries(B.fonts).filter(([ps])=>/^(Anton|Cinzel|Racing|Permanent)/.test(ps)).map(([ps,alias])=>[alias,ps.split('-')[0].replace(/([a-z])([A-Z])/g,'$1 $2')]))};
 Object.assign(fonts,B.typefaces||{});
 let actions=line(tool('front','ArrowUp','Bring forward',layer===D.layers.length-1),tool('backward','ArrowDown','Send backward',layer===0),tool('dupLayer','Copy','Duplicate layer'),tool('delLayer','Trash2','Delete layer',false,'','danger'));
 let style=txt?inp(key+'text','Text','Enter text',2800,true)+sel(key+'font','Font',fonts)+slider(key+'size','Text size',10,450,1,' px')+segmented('align',{left:'Left',center:'Center',right:'Right'},l.align)+toggle(key+'wrap','Wrap words')+toggle(key+'stretch','Stretch to width')+
 slider(key+'spacing','Letter spacing',-3,35,.5,'%')+slider(key+'lineGap','Line spacing',.7,2,.05,'×'):'';
 if(shape)style=sel(key+'shape','Shape',{rect:'Rectangle',round:'Rounded rectangle',ellipse:'Ellipse',line:'Rule',diamond:'Diamond'});
 if(pic)style=sel(key+'fit','Fit',{contain:'Fit inside',cover:'Crop to fill',stretch:'Stretch'})+btn('upload','Replace image','RefreshCw','block light','replace');
 let fill=pic?'':section('Finish',sel(key+'fill','Fill',{solid:'Solid',ice:'Ice texture',gradient:'Gradient'})+(l.fill==='ice'?'':line(color(key+'color','Color'),l.fill==='gradient'?color(key+'color2','End',D.accent):''))+slider(key+'stroke','Outline',0,30,1,' px')+color(key+'edge','Outline color'));
 let pos=slider(key+'w',txt?'Text area width':'Width',10,3000,1,' px')+(!txt?slider(key+'h','Height',10,Math.max(2400,H),1,' px')+toggle(key+'ratio','Keep proportions'):'')+cols(btn('centerX','Center X','MoveHorizontal','light'),btn('centerY','Center Y','Crosshair','light'))+
 slider(key+'x','Horizontal position',0,100,.1,'%')+slider(key+'y','Vertical position',0,100,.1,'%')+slider(key+'angle','Rotation',-180,180,1,'°')+slider(key+'opacity','Opacity',0,100,1,'%')+slider(key+'shadow','Shadow',0,100);
 return heading(txt?'Text layer':pic?'Image layer':'Shape layer','',actions,true)+scrolled((l.locked?section('Locked',btn('lock','Unlock layer','LockOpen','block soft',layer)):'')+`<fieldset ${l.locked?'disabled':''}><section class="group">${style}</section>${fill}${section('Position & size',pos)}</fieldset>`,'','inspector')
}
const sizes={'1800x1800':'Square · 1800 × 1800','1080x1350':'Portrait · 1080 × 1350','1920x1080':'Landscape · 1920 × 1080','1800x450':'Wide · 1800 × 450','400x100':'Torn banner · 400 × 100','1080x1920':'Story · 1080 × 1920'};
function settingsUI(){
 let dim=`<div class="cols"><label class="field"><span>Width</span><input id="cw" type="number" min="200" max="4096" value="${D.width}"></label><label class="field"><span>Height</span><input id="ch" type="number" min="100" max="6000" value="${D.height}"></label></div>`;
 return section('Document',inp('name','Project name','Untitled',90)+toggle('frame','Decorative frame')+(D.id==='recruit'?toggle('decoration','Recruitment artwork'):''))+
 (D.kind==='free'?section('Canvas size',dim+btn('resize','Apply size','Check','block soft')+Object.entries(sizes).map(([id,name])=>btn('resize',name,'','block light',id)).join('')):section('Chart size',sel('layout','Height',{auto:'Fit content',fixed:'Keep minimum height'})+(D.layout==='fixed'?slider('fixed','Minimum height',1200,5900,10,' px'):'')+slider('density','Row height',.8,1.5,.05,'%',100)+hint('Top and bottom banners stay outside the table. The chart grows automatically.')))+section('Project files',btn('save','Save all designs','Save','block light')+btn('load','Open project','FolderOpen','block light')+btn('reset','Reset current design','RotateCcw','block flat danger'))
}
function designUI(){
 const start=heading('Designs','',btn('home','All tools','LayoutGrid','light data-button'))+'<div class="pickDesign">'+segmented('designGroup',{core:'Essentials',posters:'Posters (8)'},designGroup)+'</div>';
 if(designGroup==='posters'){
  const cards=Object.entries(A.posters).map(([id,p])=>'<button type="button" class="posterCard" data-act="use" data-v="'+id+'" aria-pressed="'+(app.active===id)+'"><img alt="" src="'+p.thumb+'"><span>'+esc(p.name)+(app.active===id?ic('Check',14):'')+'</span></button>').join('');
  return start+scrolled('<div class="inner">'+hint('Vanguard posters keep their own layers and edits. Replace bracketed text before posting.')+'<div class="posterShelf">'+cards+'</div></div>',btn('load','Open project','FolderOpen','block light'));
 }
 return start+scrolled('<div class="inner">'+hint('Each design keeps its own edits in this project.')+btn('buttonMaker','Buttons and menus','SquareMousePointer','block soft')+'<div class="designGroup">'+Object.entries(presets).filter(([id])=>!A.posters[id]).map(([id,n])=>`<button data-act="use" data-v="${id}" class="design ${app.active===id?'active':''}">${A.previews[id]?'<img alt="" src="'+A.previews[id]+'">':id==='wide'?'<img alt="" src="'+(B.list.find(b=>b.id==='Header_Crown_Glacier')||B.list[0]).thumb+'">':'<b>'+ic(id==='free'?'FilePlus2':'Table2',32)+'</b>'}<div><strong>${esc(n)}</strong><small>${esc(({oc:'Levels and roles',calendar:'Monthly attributes',table:'Build your own',free:'Text, images and shapes',wide:'4:1 banner',recruit:'Editable poster'})[id])}</small></div>${app.active===id?ic('Check'):ic('ChevronRight',14)}</button>`).join('')+'</div></div>',btn('load','Open project','FolderOpen','block light'));
}
function refreshPanels(){
 const left=$('left'),right=$('right');let a=left.querySelector('.scroll')?.scrollTop||0,b=right.querySelector('.scroll')?.scrollTop||0;
 const oldPane=left.querySelector('.mediaPane'),prior=oldPane?.dataset.catalog;
 if(oldPane?.offsetHeight&&!libraryView[prior].restart)libraryView[prior].scroll=a;
 if(tab==='chart'){left.innerHTML=chartLeft();right.innerHTML=D.kind==='free'?heading('Canvas')+scrolled(settingsUI()):editMode==='row'?rowInspector():editMode==='style'?styleUI():headerUI()}
 if(tab==='banners'){left.innerHTML=bannerLeft();right.innerHTML=bannerRight()}
 if(tab==='bg'){left.innerHTML=bgLeft();right.innerHTML=bgRight()}
 if(tab==='layers'){left.innerHTML=layersLeft();right.innerHTML=layerRight()}
 if(tab==='templates'||tab==='settings'){left.innerHTML=designUI();right.innerHTML=heading('Canvas settings','','',true)+scrolled(settingsUI(),'','inspector')}
 document.body.dataset.pane=sheetMode;document.body.dataset.tab=tab;
 const media=left.querySelector('.mediaPane');
 if(media)loadCatalog(media);
 if(special!=='start'){let ls=left.querySelector('.scroll'),rs=right.querySelector('.scroll');if(ls&&!media)ls.scrollTop=a;if(rs&&special!=='top')rs.scrollTop=b}
 if(media?.offsetHeight){
  const state=libraryView[media.dataset.catalog],scroll=media.querySelector('.scroll');
  scroll.scrollTop=state.restart?0:state.scroll||0;state.restart=false;
  if(state.reveal){
   let chosen=media.querySelector('.tile.active:not([hidden])');
   if(chosen){
    let box=chosen.getBoundingClientRect(),frame=scroll.getBoundingClientRect();
    if(box.top<frame.top||box.bottom>frame.bottom)scroll.scrollTop+=box.top-frame.top-Math.max(0,(frame.height-box.height)/2);
   }else if(media.querySelector('.mediaQuick .chosen'))scroll.scrollTop=0;
   state.reveal=false;
  }
 }
 special='';
 const active=left.querySelector('.active.rowitem,.active.lyrow');
 if(active&&active.offsetParent){let p=active.closest('.scroll');if(p){let rect=active.getBoundingClientRect(),r=p.getBoundingClientRect();if(rect.top<r.top)p.scrollTop-=r.top-rect.top;if(rect.bottom>r.bottom)p.scrollTop+=rect.bottom-r.bottom}}
}
function update(){status();viewNav();refreshPanels();draw()}
function modal(title,body,footer='',large=false){
 $('popup').className=large?'large':'';$('modal').innerHTML='<div class="heading">'+btn('home','Main menu','House','mainMenu')+'<h2>'+esc(title)+'</h2>'+tool('dismiss','X','Close')+'</div><div class="dialogBody">'+body+'</div>'+(footer?'<div class="dialogFoot">'+footer+'</div>':'');if(!$('popup').open)$('popup').showModal();
}
function showData(){
 const oc=D.kind==='oc',cal=D.kind==='calendar';
 let rows=D.rows.map(r=>oc?[r.title,r.sub,...r.cells.flatMap(c=>[c.label,c.value])]:cal?[r.title,...r.cells.map(c=>c.label)]:[r.title+(r.sub?' | '+r.sub:''),...r.cells.map(c=>c.label+(c.value?' | '+c.value:''))]);
 if(D.kind==='table')rows.unshift(D.headers);
 modal('Edit table data',hint(oc?'One row per line. Paste tab-separated values from a spreadsheet or use commas. Enter level, crime name, then a role and minimum for each requirement. Keep a blank field for a missing crime name.':cal?'Paste one month per line with its primary and secondary attributes. Use tabs or commas between columns.':'Paste a header line followed by the rows. Use tabs or commas between cells. Separate an optional second line in a value with |.')+`<textarea id="bulk" rows="12" spellcheck="false" aria-label="Table data">${esc(rows.map(r=>r.join('\t')).join('\n'))}</textarea>`+hint('Applying replaces the rows and resets individual text formatting. Undo restores the previous table.')+'<div class="error" id="bulkErr"></div>',btn('tsv','Save TSV','Download','light')+btn('applyData','Apply data','Check','primary'),true)
}
function exportUI(){
 modal('Export image',`<div class="exp"><img id="proof" alt="Output preview"><div><label class="field"><span>File format</span><select id="fmt"><option>PNG</option><option>JPEG</option><option>WebP</option></select></label><label class="field"><span>Image width</span><select id="outW">${[...new Set([D.output,1800,1200,900,400,2400,3000])].map(w=>`<option value="${w}">${outDims(w).join(' × ')} px</option>`).join('')}</select></label>${hint('PNG preserves transparency. JPEG uses the base color behind transparent areas.')}</div></div>`+hint('Save in the top bar keeps an editable project. Large exports are capped at 16 megapixels.'),btn('dismiss','Cancel','','light')+btn('getImage','Download image','Download','primary'));
 let r=document.createElement('canvas');r.width=300;r.height=Math.round(300*H/1800);r.getContext('2d').drawImage(board,0,0,r.width,r.height);$('proof').src=r.toDataURL();
}
function helpUI(){
 modal('Using Frostbite Image Tool',`<div class="helpbody"><h3>Your project</h3><p>The home screen opens each tool in the same workspace. Image library lets you copy a direct link or add a picture to your blank canvas. To add art to your current design, use Layers and choose Library. Choose Main menu at the top left of any tool to return without losing your edits. Resume reopens your last tool. Save project stores your chart, posters, spreadsheet, newsletter and button menu together. Use Open project to load a saved JSON file, including older Frostbite projects.</p><h3>Buttons and menus</h3><p>Open Buttons and choose a style, badge and color. Add entries and arrange them in Menu builder. Assign each one a destination. Premade buttons already have hosted image URLs. For original artwork, export the PNGs, upload them and paste their direct links in Torn HTML. The editor can fill links from a public folder. Copy the finished code into Torn's source editor and check the links in a test message. Save keeps the editable menu with this project.</p><h3>Vanguard collection</h3><p>Choose Designs, then Posters to open one of eight editable announcements. Change text in Layers and replace the bracketed fields before sharing. Each poster saves its own changes.</p><p>In Banners, filter by New headers or New footers. Try Recruitment, Training, Promotions, Giveaway, Faction bank, Armory, Revives or Travel. Each has two editable headers, one matching footer and a badge in seven colors. Select a header and choose Alternate art to keep your text.</p><p>Add matching badge puts the emblem on its own layer. Move or resize it on the canvas. Browse more in Layers under Frostbite artwork, then Badges. Use Export to include all layers. Save header PNG and Save footer PNG include only the individual banner and its own text.</p><h3>Summit headers</h3><p>Open Banners and select Top. Choose a color above the gallery or search for a subject such as newsletter or war report. On a phone, tap Edit. Use Alternate art to switch scenes and keep your text. Match bottom takes the color of the current footer.</p><p>Write your own title or pick a preset. Add a date, opponent or TCT time in Detail. Hide lettering gives you plain art without deleting the text. Matching chart headings are hidden while the same wording is visible in a header. Save header PNG exports just the full 1800 × 450 banner at full opacity.</p><p>To pair a set, choose a matching footer below the header controls. You can also apply the palette to your chart. For a standalone banner, open Designs and choose Wide banner.</p><h3>Outpost footers</h3><p>In Banners, choose Bottom. Each color dot above the gallery filters the 20 scenes. On a chart, select a Top design to see a matching footer suggestion. Select a scene, then tap Edit on a phone. Choose a color, match the top banner, or add a caption. Match chart uses the accent when the top has no preset color. Apply palette to chart applies a coordinating theme to your table and backdrop. Save footer PNG exports the full 1800 × 450 scene with your caption at full opacity, without the chart frame.</p><p>Find all 140 images in Backdrop and Layers under Footers. Try Northern Watch to put text between two bears. Choose Igloo patrol to restore the original chart scenery.</p><h3>Winter banner collection</h3><p>Choose Wide banner in Designs to start with a standalone banner. In Banners, select the top or bottom, then filter by Wordmarks, Faction or Posts. Switch colors in the Colorway menu to keep your wording. Find text-free scenes in Backdrop and transparent frames, crests and dividers in Layers under Frostbite artwork.</p><h3>Remove or merge levels</h3><p>Pick a row in Chart. Use the trash icon to delete it or Merge to combine it with the next row. Drag rows to reorder them or use the up and down arrows. Numbering and artwork move with the rows.</p><h3>Start another design</h3><p>Designs switches between the OC guide, calendar, custom table, recruitment poster, blank canvas and wide banner. Your edits stay with each design. Canvas changes the size or resets just one design.</p><h3>Customize your layout</h3><p>Use Banners to choose the top and bottom separately. Backdrop changes the palette and background. In Layers, add text, images or shapes. Drag a layer to move it or use the corner handle to resize it. Arrow keys nudge the selected layer. Shift moves it farther.</p><h3>Work on a phone</h3><p>Tap the artwork to edit a row or layer. Close the tool panel with the X for more room. Use the zoom controls to inspect the detail.</p><h3>Keep your project</h3><p>Save downloads all designs and their images as one editable JSON file. Open restores the project or reads edits from the earlier Frostbite editors. Export creates a finished image for sharing. Everything works locally in your browser.</p></div>`,btn('dismiss','Got it','Check','primary'))
}


;
// Local project I/O. Images and fonts stay on the device.
function download(blob,filename){
  if(!blob || !blob.size)throw Error('The file is empty. Try a smaller image.');
  const a=document.createElement('a'), url=URL.createObjectURL(blob);
  a.href=url;a.download=filename;a.style.display='none';document.body.appendChild(a);
  try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
}
const fileStem = ()=>'Frostbite-'+((D.name||'').trim().replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80)||D.id);
function usedPictures(){
  const used=new Set();
  for(const d of Object.values(app.docs)){
    for(const id of [d.bg.src,d.top.id,d.bottom.id,...d.layers.map(l=>l.src)]){
      if(id?.startsWith('user-'))used.add(id);
    }
  }
  return Object.fromEntries(Array.from(used,id=>[id,uploads[id]]));
}
function saveProject(){
  try{
    const editing=Home.mode();const record={format:'Frostbite Image Tool',version:2,app,uploads:usedPictures(),editing};
    readWorkspace(record);
    const blob=new Blob([JSON.stringify(record)],{type:'application/json'});
    if(blob.size>40*1024*1024)throw Error('This project exceeds 40 MB. Remove a few large images first.');
    download(blob,({buttons:'Frostbite-Buttons',news:'Frostbite-Newsletter',grid:'Frostbite-Spreadsheet',home:'Frostbite-Image-Tool'}[editing]||fileStem())+'-Project.json');
    savedState=JSON.stringify(app);dirty=false;lastToken='';status();notice('Project download started. Open the JSON file here to resume.');return true;
  }catch(e){notice(e.message||'Unable to save this project.',true);if($('forge').open||$('news').open||$('grid').open)throw e}
}
function openProject(){
  if($('popup').open)$('popup').close();
  $('project').value='';$('project').click();
}
let fileRequest=0;
$('project').addEventListener('change',async e=>{
  const f=e.currentTarget.files[0];e.currentTarget.value='';
  if(!f)return;
  try{await restoreFrostbiteLocal(f)}
  catch(e){notice(e.message||'This project could not be opened.',true)}
});
async function restoreFrostbiteLocal(f){
    const ticket=++fileRequest;
    if(!(f instanceof Blob))throw Error('Choose a local Frostbite project file.');
    if(f.size>40*1024*1024)throw Error('Choose a project file under 40 MB.');
    let raw;
    try{raw=JSON.parse(await f.text())}catch{throw Error('Choose a Frostbite project or edits JSON file.')}
    if(ticket!==fileRequest)return;
    const legacy=raw?.version===1, next=readWorkspace(raw);
    if(dirty&&!confirm(legacy?'Import these edits over the matching designs? Other designs are kept.':'Replace the current project? Unsaved changes will be lost.'))return;
    if(Home.mode()!=='home')Home.main(true);
    if(legacy)track();
    else {historyBack.length=historyNext.length=0;lastToken=''}
    redrawToken++;cache.clear();paintedId='';selection=false;drag=null;
    app=next.app;uploads=next.uploads;
    if(!legacy){savedState=JSON.stringify(app);dirty=false}
    switchDoc(app.active);Home.restore(raw.editing);
    if(raw.editing==='buttons'&&raw.buttonView)Forge.returnToView(raw.buttonView);
    notice(legacy?'Edits imported. Save to keep a new project file.':'Project opened.');
    return true
}

let photoTarget=null;
function uploadPicture(mode){
  if(!['bg','layer','replace','banner'].includes(mode))return;
  if(mode==='replace'&&currentLayer()?.type!=='image'){notice('Choose an image layer first.');return}
  if(mode==='layer'&&D.layers.length>=80){notice('A design can have up to 80 layers.',true);return}
  if($('popup').open)$('popup').close();
  photoTarget={mode,doc:D,position:slot,item:currentLayer()};
  $('photo').value='';$('photo').click();
}
async function readPicture(file){
  if(file.size>40*1024*1024)throw Error('Choose an image under 40 MB.');
  const head=String.fromCharCode(...new Uint8Array(await file.slice(0,64).arrayBuffer()));
  const mime=head.startsWith('\x89PNG\r\n\x1a\n')?'png':head.startsWith('\xff\xd8\xff')?'jpeg':
    head.startsWith('RIFF')&&head.slice(8,12)==='WEBP'?'webp':/^GIF8[79]a/.test(head)?'gif':
    head.slice(4,8)==='ftyp'&&/avif|avis/.test(head)?'avif':null;
  if(!mime)throw Error('Choose a PNG, JPEG, WebP, AVIF or GIF image.');
  const blob=file.slice(0,file.size,'image/'+mime);
  let image,url,cv;
  try{
    if(typeof createImageBitmap==='function'){
      try{image=await createImageBitmap(blob)}catch{}
    }
    if(!image){
      const img=new Image();url=URL.createObjectURL(blob);
      await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(Error('Picture could not be decoded. Try a PNG or JPEG file.'));img.src=url});
      image=img;
    }
    const {width,height}=image;
    if(!width||!height)throw Error('This image has no visible area.');
    const s=Math.min(1,3000/Math.max(width,height)),w=Math.max(1,Math.round(width*s)),h=Math.max(1,Math.round(height*s));
    cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const ctx=cv.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,w,h);
    const src=cv.toDataURL(mime==='png'&&w*h<=500000?'image/png':'image/webp',.94);
    if(!src.startsWith('data:image/'))throw Error('Try a smaller image.');
    const name=file.name.replace(/\.[a-z0-9]+$/i,'').replace(/[<>\x00-\x1f]/g,'').trim().slice(0,100)||'My image';
    return {src,name,w,h};
  }finally{if(url)URL.revokeObjectURL(url);image?.close?.();if(cv)cv.width=cv.height=1}
}
$('photo').addEventListener('change',async e=>{
  const t=photoTarget,f=e.currentTarget.files[0];e.currentTarget.value='';photoTarget=null;
  if(!t||!f)return;
  const ticket=++fileRequest;
  try{
    const pic=await readPicture(f);
    if(ticket!==fileRequest||t.doc!==D)return;
    const {mode,position,item}=t;
    if(mode==='replace'&&(!D.layers.includes(item)||item.type!=='image'))return;
    if(mode==='layer'&&D.layers.length>=80)throw Error('A design can have up to 80 layers.');
    let size=pic.src.length;
    for(const old of Object.values(uploads))size+=old.src.length;
    if(size>32*1024*1024)throw Error('Images exceed 32 MB. Save and reopen to drop unused pictures, or choose a smaller image.');
    const id='user-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
    uploads[id]=pic;
    if(mode==='layer'){
      const scale=Math.min(1080/pic.w,geometry(D).h*.6/pic.h);
      addLayer({...baseLayer('image'),src:id,w:Math.max(1,Math.round(pic.w*scale)),h:Math.max(1,Math.round(pic.h*scale))});
    }else{
      track();
      if(mode==='bg'){
        Object.assign(D.bg,{src:id,x:50,y:50,zoom:100,alpha:100,shade:0});
        tab='bg';
      }else if(mode==='banner'){
        D[position]=blankSlot(id);slot=position;tab='banners';selection=true;
      }else{
        item.src=id;layer=D.layers.indexOf(item);tab='layers';selection=true;
      }
      sheetMode='right';update();
    }
    notice('Picture added.');
  }catch(e){notice(e.message||'Could not open this picture.',true)}
});

let savingImage=false;
async function downloadImage(){
  if(savingImage||!$('fmt')||!$('outW'))return;
  const chosen=$('fmt').value.toLowerCase(),requested=Number($('outW').value),doc=D,popup=$('popup'),btn=popup.querySelector('[data-act="getImage"]');
  savingImage=true;if(btn)btn.disabled=true;
  let cv;
  try{
    await flush();
    if(!popup.open||doc!==D||!btn?.isConnected)return;
    if(paintedId!==D.id)throw Error('The artwork is still loading. Please retry.');
    const [w,h]=outDims(requested);
    if(!(w>=1&&h>=1))throw Error('Check your export dimensions.');
    cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const ctx=cv.getContext('2d');
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    if(chosen==='jpeg'){ctx.fillStyle=D.bg.base;ctx.fillRect(0,0,w,h)}
    ctx.drawImage(board,0,0,w,h);
    const file=await new Promise(ok=>cv.toBlob(ok,'image/'+chosen,.95));
    if(!popup.open||doc!==D||!btn.isConnected)return;
    if(!file)throw Error('Export failed. Try a smaller image width.');
    const actual=file.type.split('/')[1]||'png',ext=actual==='jpeg'?'jpg':actual;
    download(file,fileStem()+'-'+w+'x'+h+'.'+ext);
    popup.close();
    notice(actual===chosen?'Download started. '+w+' × '+h+' px.':'This browser exported a '+actual.toUpperCase()+' file instead.');
  }catch(e){if(popup.open)popup.close();notice(e.message||'Image export failed.',true)}
  finally{savingImage=false;if(btn)btn.disabled=false;if(cv)cv.width=cv.height=1}
}

;
// Draw the button as one transparent bitmap. The selected link is assigned by the HTML exporter.
const ButtonArt=(()=>{
 const styles={glacier:'Glacier crest',aurora:'Northern lights',armored:'Field armor',crown:'Winter court',stealth:'Black ops',prism:'Crystal shards',frost:'Snowcap',flare:'Comet',vault:'The vault',ribbon:'Victory ribbon',signal:'Command deck',ivory:'Porcelain',seal:'Royal seal',patrol:'Polar guard',drift:'Snow drift',ruins:'Ice runes',classic:'Midnight',neon:'Neon trail'};
 const fonts={auto:'Style default',anton:'Anton',teko:'Teko',barlow:'Barlow Condensed',cinzel:'Cinzel',oxanium:'Oxanium',tomorrow:'Tomorrow',russo:'Russo One',bungee:'Bungee',pirata:'Pirata One',racing:'Racing Sans One',marker:'Permanent Marker',lobster:'Lobster'};
 const icons={none:'No icon',bear:'Polar bear',paw:'Paw print',oc:'Organized crimes',war:'War',chain:'Chain',calendar:'Calendar',mail:'Newsletter',shield:'Shield',chat:'Chat',trophy:'Trophy',stats:'Stats',igloo:'Igloo',enlist:'Recruitment',gym:'Training',honor:'Promotions',prize:'Giveaway',bank:'Faction bank',armory:'Armory',medic:'Revives',flight:'Travel'};
 const faces={anton:'Anton-Regular',teko:'Teko-Bold',barlow:'BarlowCondensed-Bold',cinzel:'Cinzel-ExtraBold',oxanium:'Oxanium-Bold',tomorrow:'Tomorrow-ExtraBold',russo:'RussoOne-Regular',bungee:'Bungee-Regular',pirata:'PirataOne-Regular',racing:'RacingSansOne-Regular',marker:'PermanentMarker-Regular',lobster:'Lobster-Regular'};
 const defaultFace={glacier:'tomorrow',aurora:'barlow',armored:'anton',crown:'cinzel',stealth:'racing',prism:'russo',frost:'bungee',flare:'marker',vault:'cinzel',ribbon:'barlow',signal:'oxanium',ivory:'cinzel',seal:'lobster',patrol:'anton',drift:'racing',ruins:'pirata',classic:'teko',neon:'oxanium'};
 const available={
  glacier:['Scn_Quartz_Glacier'],aurora:['Scn_Alps_Alpine','trimAuroraIce'],armored:[],crown:['Scn_Palace_Platinum','trimDecoIce'],
  stealth:[],prism:['ice'],frost:['Scn_Cap_Ice'],flare:['Scn_Neon_Cyan'],vault:[],ribbon:[],signal:[],
  ivory:['ice'],seal:['Scn_Blizzard_Arctic','trimAuroraIce'],patrol:['Scn_Guard_Signal'],drift:['Scn_Cap_Ice'],ruins:['ice'],classic:[],neon:['Scn_Neon_Cyan']
 };
 const pending=new WeakMap(),painted=new Map();
 const limit=(val,lo,hi)=>Math.max(lo,Math.min(hi,val));
 function mix(a,b,k){
  const rgb=Number.parseInt(a.slice(1),16),to=Number.parseInt(b.slice(1),16);
  return '#'+[16,8,0].map(s=>Math.round((rgb>>s&255)*(1-k)+(to>>s&255)*k).toString(16).padStart(2,'0')).join('');
 }
 function pic(id,palette){
  if(!id||id==='none')return Promise.resolve(null);
  const cacheKey=id+'_'+palette;
  let saved=painted.get(cacheKey);
  if(saved){painted.delete(cacheKey);painted.set(cacheKey,saved);return saved}
  const via=A.buttonIcons?.[id]||imgSrc('VanguardBadge_'+id+'_Glacier')||imgSrc(id)||A.img.bear;
  saved=new Promise((resolve,reject)=>{
   const im=new Image();
   im.onload=()=>{
    try{
     const cv=document.createElement('canvas'),frac=Math.min(1,(im.width>im.height?1050:288)/im.width);
     cv.width=Math.round(im.width*frac);cv.height=Math.round(im.height*frac);
     const c=cv.getContext('2d',{willReadFrequently:true});
     c.imageSmoothingQuality='high';c.drawImage(im,0,0,cv.width,cv.height);
     if(palette!=='Glacier'){
      const rgb=c.getImageData(0,0,cv.width,cv.height);
      Outpost.grade(rgb.data,palette);c.putImageData(rgb,0,0);
     }
     resolve(cv)
    }catch(e){reject(e)}
   };
   im.onerror=()=>reject(Error('The button artwork could not be opened.'));im.src=via;
  });
  painted.set(cacheKey,saved);
  if(painted.size>28)painted.delete(painted.keys().next().value);
  return saved
 }
 async function render(canvas,input={},scale=1){
  const ticket={};pending.set(canvas,ticket);
  const b={label:'OC GUIDE',style:'glacier',icon:'bear',palette:'Glacier',w:600,h:150,edge:100,size:100,font:'auto',arrow:true,color:'#ffffff',...input};
  const s=Object.hasOwn(styles,b.style)?b.style:'glacier',pal=Object.hasOwn(Outpost.colors,b.palette)?b.palette:'Glacier',ink=Outpost.colors[pal][0];
  const [icon,bg,trim]=await Promise.all([pic(Object.hasOwn(icons,b.icon)?b.icon:'none',pal),...available[s].map(key=>pic(key,pal))]);
  if(pending.get(canvas)!==ticket)return canvas;
  const wh=limit(Number(b.w)||600,300,1000),hh=limit(Number(b.h)||150,90,260),mag=limit(Number(scale)||1,.01,4);
  const w=150*wh/hh,W=w/2;
  canvas.width=Math.max(1,Math.round(wh*mag));canvas.height=Math.max(1,Math.round(hh*mag));
  let c=canvas.getContext('2d'),q=canvas.height/150;
  c.save();c.scale(canvas.width/w,q);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  let seed=0xc4a5,rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const edge=limit(Number(b.edge)/100,0,1);
  const white='#ffffff',night='#020713',dark=mix(night,ink,.105),deep=mix(night,ink,.23),base=mix(night,ink,.47),rich=mix(night,ink,.74),bright=mix(ink,white,.55),ice=mix(ink,white,.85);
  function stops(g,list){list.forEach((color,i)=>Array.isArray(color)?g.addColorStop(...color):g.addColorStop(i/(list.length-1),color));return g}
  const vert=(...colors)=>stops(c.createLinearGradient(0,0,0,150),colors),horiz=(...colors)=>stops(c.createLinearGradient(0,0,w,0),colors);
  const steel=vert(white,bright,rich,[.48,white],[.52,deep],ink,bright,base),gold=vert('#ddad4e','#ffefbd','#c79739','#fff3c0','#966128','#f8d880');
  function path(xy,closed=true){
   const p=new Path2D();p.moveTo(xy[0],xy[1]);
   for(let i=2;i<xy.length-1;i+=2)p.lineTo(xy[i],xy[i+1]);
   if(closed)p.closePath();return p
  }
  function round(x,y,b,h,r){let p=new Path2D();p.roundRect(x,y,b,h,r);return p}
  function box(g,cut=12,k=0){
   let l=g+k,r=w-g-k;
   return path([l+cut,g,r-cut,g,r,g+cut,r,150-g-cut,r-cut,150-g,l+cut,150-g,l,150-g-cut,l,g+cut])
  }
  function oval(x,y,r){let p=new Path2D();p.arc(x,y,r,0,Math.PI*2);return p}
  function fill(p,col){c.fillStyle=col;c.fill(p)}
  function stroke(p,col,sw=1,alpha=1){if(!sw||!alpha)return;c.save();c.globalAlpha*=alpha;c.strokeStyle=col;c.lineWidth=sw;c.stroke(p);c.restore()}
  function line(xy,col,sw=1,a=1){stroke(path(xy,false),col,sw,a)}
  function clip(p,fn){c.save();c.clip(p);fn();c.restore()}
  function withAlpha(a,fn){c.save();c.globalAlpha*=a;fn();c.restore()}
  function bitmap(im,x=0,y=0,b=w,h=150,a=1){if(im)withAlpha(a,()=>c.drawImage(im,x,y,b,h))}
  function both(fn){c.save();fn();c.translate(w,0);c.scale(-1,1);fn();c.restore()}
  function diamond(x,y,r,col){fill(path([x-r,y,x,y-r,x+r,y,x,y+r]),col)}
  function glow(x,y,rx,ry,col){
   c.save();c.translate(x,y);c.scale(rx,ry);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');fill(oval(0,0,1),g);c.restore()
  }
  function sparks(n,tint=ice,a=.7){for(let i=0;i<n;i++){const x=rand()*w,y=rand()*150,r=rand()**3*2.4+.5;withAlpha(a*rand(),()=>fill(oval(x,y,r),tint))}}
  function star(x,y,sz,col=ice){
   glow(x,y,sz*1.6,sz*.4,col+'aa');fill(path([x-sz,y,x-sz*.14,y-sz*.14,x,y-sz*.82,x+sz*.14,y-sz*.14,x+sz,y,x+sz*.14,y+sz*.14,x,y+sz*.82,x-sz*.14,y+sz*.14]),col)
  }
  function strut(p,outer=steel,sw=5){
   stroke(p,night,sw+4,edge);stroke(p,outer,sw,edge);stroke(p,white,1,.41*edge)
  }
  const compact=w<304,short=w<425,stack=w<285&&!!icon;
  let iconX=short?52:75,iconY=75,diam=short?88:129;
  let arrowX=w-(short?33:49),arrowY=75,arrow=!!b.arrow,arrowKind='single';
  let left=icon?iconX+diam/2+(short?12:7):34,right=w-(arrow?short?63:86:34),cy=75,maxHeight=63;
  let outline=night,outlineW=6,matte=false,metal=true,shade=deep,letterShadow=4;
  if(stack){
   const inset=s==='vault'||s==='ribbon'?30:s==='stealth'||s==='drift'?25:22;
   iconX=W;iconY=44;diam=68;left=inset;right=w-inset-(arrow?31:0);cy=s==='ribbon'?94:100;arrowX=w-inset-13;arrowY=cy;maxHeight=s==='ribbon'?29:35
  }
  else if(compact){if(!icon){left=21;right=w-(arrow?50:21)}}
  c.lineJoin='round';
  const raised=vert(base,deep,dark,night,deep);
  if(s==='glacier'){
   const outer=box(8,22);
   fill(outer,raised);clip(outer,()=>{
    bitmap(bg);fill(outer,horiz(deep+'55',dark+'22',dark+'99',dark+'55',deep+'70'));
    glow(W,6,w*.4,16,ink+'95');sparks(82);
    both(()=>{for(let j=0;j<4;j++)fill(path([9+12*j,10,16+12*j,10,6+12*j,20,12*j,20]),bright)});
   });
   strut(outer);stroke(box(14,19),ice,1.2,edge*.8);
   withAlpha(edge,()=>{
    for(let side of [1,-1]){
     c.save();if(side<0){c.translate(0,150);c.scale(1,-1)}
     const d=Math.min(87,w*.17);
     fill(path([W-d,6,W-d+9,1,W+d-9,1,W+d,6,W+d-9,14,W-d+9,14]),steel);
     fill(path([W-d+7,7,W-d+13,4,W+d-13,4,W+d-7,7,W+d-13,11,W-d+13,11]),dark);
     for(let i=-2;i<=2;i++)diamond(W+i*16,7,i?2.3:5.3,i?ink:white);c.restore()
    }
    star(w-49,11,18);star(37,137,11)
   });
   arrowKind='double';if(!short){iconX=77;diam=147;left=icon?147:41;maxHeight=62}
  }else if(s==='aurora'||s==='seal'){
   const seal=s==='seal',p=round(6,9,w-12,132,seal?41:21);
   fill(p,night);clip(p,()=>{
    bitmap(bg,0,0,w,150,.94);fill(p,vert(ink+'66',deep+'44',deep+'88',dark+'11'));
    if(!seal){
     for(let j=0;j<35;j++){
      const x=w*.35+j*w*.015;
      const y=11+Math.cos(j*.18)*23;
      const g=stops(c.createLinearGradient(x,4,x,72),[bright+'32',ink+'00']);
      line([x,y,x-45,78],g,9)
     }
    }
    glow(W,76,w*.38,55,night+'91');sparks(60)
   });
   strut(p,seal?gold:steel,3);
   withAlpha(edge,()=>{bitmap(trim,2,4,w-4,142);star(w-64,13,13);star(52,131,9)});
   arrowKind=seal?'diamond':'disc';if(!short){maxHeight=seal?70:66;arrowX=w-59;right=arrow?w-96:w-55}
   if(icon&&!stack&&seal){
    fill(oval(iconX,75,diam/2+2),raised);stroke(oval(iconX,75,diam/2+2),gold,5,edge);stroke(oval(iconX,75,diam/2-4),steel,1.5,edge);
    diam*=.88
   }
  }else if(s==='armored'){
   const p=box(6,20),face=box(15,15);
   fill(p,steel);fill(face,raised);
   clip(face,()=>{
    for(let y=14;y<140;y+=7)for(let x=8+(y%2)*4;x<w;x+=9)fill(oval(x,y,1.9),night+'a0');
    fill(face,horiz(deep+'7f',night+'55',dark+'88'));
    both(()=>{for(let i=0;i<7;i++){let x=i*18;fill(path([x,12,x+9,12,x-8,36,x-17,36]),ink+'9c');fill(path([x,138,x+9,138,x-8,114,x-17,114]),ink+'9c')}});
   });
   stroke(p,night,4,edge);stroke(face,night,4,edge);
   withAlpha(edge,()=>{
    both(()=>{for(let y of [28,122]){fill(oval(27,y,8),night);fill(oval(27,y,6),steel);line([24,y-3,30,y+3],night,2)}});
    for(let y of [9,141]){line([W-w*.22,y,W+w*.22,y],night,6);line([W-w*.21,y,W+w*.21,y],ink,2)}
   });
   arrowKind='double';if(!short){iconX=86;left=icon?158:49;arrowX=w-55;right=arrow?w-94:w-44;maxHeight=76}
  }else if(s==='crown'){
   const p=box(10,17);fill(p,night);
   clip(p,()=>{bitmap(bg,0,0,w,150,.6);fill(p,vert(base+'91',dark+'88',night+'90',deep+'cc'));sparks(74,'#fbe39b')});
   strut(p,gold,4);stroke(box(17,15),bright,1.5,edge*.9);
   withAlpha(edge,()=>{
    bitmap(trim,2,0,w-4,150);
    for(let y of [11,139]){line([W-48,y,W+48,y],gold,2);diamond(W,y,11,gold);diamond(W,y,7,dark);diamond(W,y,4,bright);for(let j of [-1,1])diamond(W+j*22,y,4.5,gold)}
    star(w-38,12,12,'#fff0bf')
   });
   arrowKind='diamond';if(!short){iconX=84;left=icon?156:56;arrowX=w-56;right=arrow?w-96:w-55}
  }else if(s==='stealth'){
   const z=short?22:47;
   let p=path([z,10,w-4,10,w-z,140,4,140]);
   fill(p,vert(deep,dark,night));
   clip(p,()=>{
    both(()=>{for(let x=0;x<105;x+=9)line([x,10,x-z,140],ink,2,.23)});
    if(icon&&!stack){
     fill(path([2,9,iconX+diam*.67,9,iconX+diam*.67-z,141,2,141]),vert(bright,ink,base));
     fill(path([110,9,iconX+diam*.8,9,iconX+diam*.8-z,141,110-z,141]),ink+'6f')
    }
    fill(path([W+32,11,W+128,11,W-36,140,W-132,140]),white+'07');
   });strut(p,ink,3);
   withAlpha(edge,()=>{line([w*.65,3,w-14,3],ice,4);line([12,147,w*.34,147],ink,4);for(let i=1;i<=3;i++){let x=w*.65-12*i;line([x,3,x+7,3],ice,4)}});
   if(!short){arrowX=w-70;right=arrow?w-103:w-56;left=icon?157:55;iconX=83;maxHeight=68}
   arrowKind='double';metal=false
  }else if(s==='prism'||s==='ruins'){
   const rune=s==='ruins',p=box(8,rune?13:27);
   fill(p,raised);clip(p,()=>{
    bitmap(bg,0,0,w,150,rune?.41:.14);fill(p,vert(deep+'15',dark+'a1',dark+'c0',base+'44'));
    both(()=>{
     for(let j=0;j<(rune?18:33);j++){
      const x=rand()*Math.min(110,w*.22),y=rand()*150;
      if(rune){
       let step=[x,y];for(let k=0;k<5;k++)step.push(step[step.length-2]+(rand()-.4)*28,step[step.length-1]+(rand()-.4)*28);
       line(step,night,2,.7);line(step,ice,.6,.41)
      }else{
       const pp=path([x,y,x+(rand()-.28)*62,y+(rand()-.5)*50,x+(rand()-.55)*50,y+(rand()-.5)*117]);
       fill(pp,[night,rich,base,ink,ice,bright][j%6]+'88');stroke(pp,white,.8,.48);
      }
     }
    });
    glow(W,78,w*.38,70,night+'a1')
   });strut(p,rune?vert(bright,base,deep,bright):steel,6);stroke(box(16,15),bright,1.4,edge*.7);
   withAlpha(edge,()=>{
    for(let y of [11,139]){
     for(let i=-2;i<=2;i++){let x=W+24*i;diamond(x,y,8,night);diamond(x,y,5,rune?ink:bright);diamond(x,y,2,night)}
    }
    star(w-78,16,14);star(49,133,17)
   });
   if(!short){maxHeight=rune?75:62}arrowKind=rune?'diamond':'single'
  }else if(s==='frost'){
   const p=round(5,13,w-10,120,16);
   fill(p,night);clip(p,()=>{bitmap(bg);fill(p,vert(ink+'45',deep+'44',night+'88',deep+'aa'));sparks(120)});
   strut(p,steel,4);
   withAlpha(edge,()=>{
    let top=[5,29,9,17,15,12];
    for(let x=20;x<w-15;x+=9)top.push(x,8+rand()*8);
    top.push(w-15,12,w-7,17,w-5,29);
    for(let x=w-10;x>15;x-=11)top.push(x,18+rand()*5,x-3,20+rand()**3*16,x-6,18+rand()*4);
    fill(path(top),vert(white,ink));stroke(path(top),ice,1.5);
    const g=stops(c.createLinearGradient(0,127,0,149),[white,ink,bright]);
    for(let x=19;x<w-13;x+=rand()*9+6)fill(path([x-4,133,x+5,132,x,134+rand()*15]),g);
    for(let j=0;j<18;j++){let x=rand()*(w-34)+17,y=rand()*29+99;fill(oval(x,y,rand()*2.6+.8),white)}
   });
   if(!stack)cy=78;arrowKind='single'
  }else if(s==='flare'||s==='neon'){
   const neon=s==='neon',p=round(9,12,w-18,126,neon?62:19);
   fill(p,night);clip(p,()=>{
    bitmap(bg);fill(p,vert(deep+'88',night+'99',deep+'88'));
    both(()=>{
     glow(21,75,95,72,ink+'69');
     if(!neon)for(let i=0;i<26;i++){
      const x=rand()*Math.min(w*.34,145)+20,y=rand()*150;
      line([x,y,x-25-rand()*75,y+20],ink,rand()*2+.8,rand()*.72)
     }
    });
    glow(W,19,w*.29,13,ink+'bb');sparks(72);
   });
   withAlpha(edge,()=>{
    c.shadowBlur=q*12;c.shadowColor=ink;stroke(p,ink,8,.62);c.shadowBlur=0;stroke(p,ice,2.4,.98);
    if(neon){stroke(round(17,20,w-34,110,55),ink,2.1,.68);star(w*.7,12,23);star(w*.29,138,17)}
    else{both(()=>{for(let t=0;t<3;t++){const x=26+t*12;line([x,138,x+85,7],ice,3,.44)}})}
   });
   if(!short){maxHeight=neon?60:70;iconX=80;left=icon?150:56;arrowX=w-62;right=arrow?w-100:w-56}
   arrowKind=neon?'disc':'dart';metal=!neon
  }else if(s==='vault'){
   const p=box(9,21);fill(p,vert(base,dark,night,deep));
   clip(p,()=>{
    both(()=>{for(let i=0;i<19;i++)stroke(oval(24,75,i*8+5),'#f7d38a',1.25,.28)});
    glow(W,65,w*.38,84,night+'dd');sparks(38,'#ebcb86')
   });
   strut(p,gold,7);stroke(box(18,16),gold,1.8,edge);stroke(box(24,12),gold,1,edge*.7);
   withAlpha(edge,()=>{both(()=>{for(let y of [22,128]){diamond(24,y,9,gold);diamond(24,y,4,dark)}});star(w*.73,9,15,'#fff4c4')});
   if(icon&&!stack){fill(oval(iconX,75,diam/2+1),night);stroke(oval(iconX,75,diam/2+1),gold,5,edge);diam*=.82}
   if(!short){left=icon?154:50;arrowX=w-59;right=arrow?w-96:w-52;maxHeight=57}
   arrowKind='diamond'
  }else if(s==='ribbon'){
   const off=short?18:43;
   both(()=>{const tail=path([2,41,off+28,41,off+28,145,2,145,off*.61+3,96]);fill(tail,vert(ink,base,dark,rich));stroke(tail,night,2,edge);fill(path([off,120,off+28,145,off+28,118]),night)});
   const p=path([off,20,W,9,w-off,20,w-off,128,W,117,off,128]);
   fill(p,horiz(deep,rich,base,dark,base,rich,deep));strut(p,gold,4);
   withAlpha(edge,()=>{for(let y of [29,120])line([off+2,y,W,y-11,w-off-2,y],ice,1.6,.87)});
   if(!stack){cy=66;arrowY=71;iconY=71;diam*=.92;iconX=short?55:89;arrowX=w-(short?43:77);left=icon?iconX+diam*.55:off+14;right=arrow?arrowX-(short?20:35):w-off-12;maxHeight=56}
   arrowKind='dart'
  }else if(s==='signal'){
   const p=path([7,9,w-47,9,w-31,25,w-7,25,w-7,141,47,141,31,125,7,125]);
   fill(p,dark);clip(p,()=>{
    for(let x=10;x<w;x+=11)for(let y=10;y<150;y+=11)fill(oval(x,y,1),ink+'43');
    both(()=>{for(let k=0;k<3;k++)line([0,58+k*9,29+k*6,58+k*9,65+k*6,22+k*9,98+k*6,22+k*9],ink,1.5,.53)});
    glow(W,75,w*.38,70,night+'cc')
   });strut(p,ink,3);
   withAlpha(edge,()=>{
    for(let i=0;i<7;i++){let x=16+i*11;line([x,14,x+5,14],bright,6);line([w-x,136,w-x-5,136],bright,6)}
    line([13,17,13,47],ice,3);line([w-13,133,w-13,105],ice,3);
    for(let y of [17,133])line([W-34,y,W+34,y],ink,1.2);
   });arrowKind='double';metal=false
  }else if(s==='ivory'){
   const p=box(8,24);fill(p,vert(ice,bright,white,ink));
   clip(p,()=>{
    bitmap(bg,0,0,w,150,.55);
    both(()=>{for(let i=1;i<=5;i++)line([i*11,0,i*11-38,150],rich,5,.45)});
    fill(p,vert(white+'88',base+'5d',bright+'65'))
   });strut(p,steel,6);stroke(box(17,19),dark,2.4,edge);
   if(!short){maxHeight=58}outline=night;outlineW=11;letterShadow=2;metal=false;arrowKind='disc'
  }else if(s==='patrol'){
   const p=box(6,13);fill(p,deep);
   clip(p,()=>{
    bitmap(bg,w-Math.min(600,w),0,Math.min(600,w),150);fill(p,horiz(dark+'65',night+'77',dark+'ac',night+'00',night+'44'));sparks(60)
   });strut(p,steel,3);stroke(box(13,10),ice,1,edge*.62);
   if(!short){diam=119;iconX=69;left=icon?130:30;right=w-Math.min(600,w)*.323;maxHeight=71;arrowX=w-37;arrowY=106;arrowKind='single'}
   else{fill(p,night+'55');arrowKind='single'}
   withAlpha(edge,()=>{both(()=>{for(let y of [6,144])line([25,y,80,y],ice,5)})})
  }else if(s==='drift'){
   const pts=[2,125];
   for(let x=14;x<w-32;x+=14)pts.push(x,22+rand()*15-(x/w)*17);
   pts.push(w-3,14,w-32,56,w-4,61,w-42,96,w-17,115);
   for(let x=w-26;x>30;x-=15)pts.push(x,131-rand()*10+(1-x/w)*10);
   const p=path(pts);fill(p,base);clip(p,()=>{bitmap(bg,w*.01,0,w*.98,150,.75);fill(p,vert(deep+'72',night+'77',night+'b4'));sparks(72)});
   withAlpha(edge,()=>{
    for(let i=0;i<48;i++){let x=rand()*(w-69)+4,y=rand()>.5?rand()*13+118:rand()*17+17;line([x,y+6,x+rand()*56,y],i%2?ink:ice,rand()*3+.8,.83)}
    line([w*.21,137,w*.73,123,w*.88,121],ink,4)
   });
   if(!short){maxHeight=68;arrowX=w-63;right=arrow?w-98:w-55}
   arrowKind='dart'
  }else{
   const p=round(4,9,w-8,132,22);fill(p,vert(deep,dark,night,deep));stroke(p,ink,3,edge);
   clip(p,()=>{fill(round(3,8,10,134,3),ink);glow(w*.18,86,w*.41,90,base+'88')});
   if(!short){maxHeight=73}metal=false;matte=true;arrowKind='disc'
  }

  const faceId=Object.hasOwn(faces,b.font)?b.font:defaultFace[s];
  const label=String(b.label??'').trim().replace(/\s+/g,' '),font=B.fonts[faces[faceId]];
  if(icon){
   c.save();c.shadowColor='#020715e6';c.shadowBlur=5*q;c.shadowOffsetY=3*q;
   bitmap(icon,iconX-diam/2,iconY-diam/2,diam,diam);c.restore()
  }
  if(label){
   c.save();c.textBaseline='alphabetic';c.font='100px "'+font+'"';c.textAlign='left';
   if('letterSpacing' in c)c.letterSpacing=({cinzel:2.7,pirata:1.5,anton:3.5,barlow:2,teko:3,oxanium:2}[faceId]||0)+'px';
   function measure(str){
    const m=c.measureText(str);
    return {str,mw:m.actualBoundingBoxLeft+m.actualBoundingBoxRight||m.width||1,mh:m.actualBoundingBoxAscent+m.actualBoundingBoxDescent||72,tx:m.actualBoundingBoxLeft||0,ty:m.actualBoundingBoxAscent||72};
   }
   const ref=limit((Number(b.size)||100)*.01,.6,1.25),span=Math.max(32,right-left);
   const single=measure(label),maxW=Math.min(span,span*ref),cap=Math.min(maxHeight*ref,stack?40:s==='ribbon'?72:84);
   let rows=[single],gap=0;
   // Break long titles at word boundaries only when it improves readability.
   if(maxW*single.mh/single.mw<cap*.37&&label.includes(' ')){
    let best=Infinity;
    for(let i=label.indexOf(' ');i>=0;i=label.indexOf(' ',i+1)){
     const a=measure(label.slice(0,i)),b=measure(label.slice(i+1));
     const widest=Math.max(a.mw,b.mw);
     if(widest<best&&widest<single.mw*.8){rows=[a,b];best=widest}
    }
    if(rows.length>1)gap=stack?3:6;
   }
   const total=rows.reduce((a,t)=>a+t.mh,0),widest=Math.max(...rows.map(r=>r.mw)),multi=rows.length>1;
   const boxH=multi?Math.min(cap*(stack?1.04:1.32),stack?44:s==='ribbon'?80:98)-gap:cap;
   const ratY=Math.min(boxH/total,maxW/widest*(stack?1.2:1.38)),ratX=Math.min(maxW/widest,ratY*1.06);
   const col=/^#[\da-f]{6}$/i.test(b.color)?b.color:white;
   const rgb=parseInt(col.slice(1),16),light=(rgb>>16)*.299+(rgb>>8&255)*.587+(rgb&255)*.114;
   if(light<125){outline=ice;outlineW=8;metal=false;matte=true}
   let y=cy-(ratY*total+gap)/2;
   for(const {str,mw,mh,tx,ty} of rows){
    const x=(left+right-mw*ratX)/2;
    const front=metal?stops(c.createLinearGradient(0,0,0,mh),[col,mix(col,ice,.15),[.43,col],[.51,mix(col,ink,.33)],mix(col,ice,.14),mix(col,rich,.45)]):col;
    c.save();c.translate(x,y);c.scale(ratX,ratY);
    if(outlineW){c.strokeStyle=outline;c.lineWidth=outlineW;c.shadowColor=night+'dd';c.shadowBlur=(multi?3:5)*q;c.shadowOffsetY=(multi?2:letterShadow)*q;c.strokeText(str,tx,ty);c.shadowColor='transparent'}
    if(!matte){c.fillStyle=shade;c.fillText(str,tx,ty+4)}
    c.fillStyle=front;c.fillText(str,tx,ty);c.restore();
    y+=mh*ratY+gap;
   }
   c.restore()
  }
  if(arrow){
   c.save();c.translate(arrowX,arrowY);const f=stack?.47:short?.72:1;c.scale(f,f);
   if(arrowKind==='diamond'){const d=path([-26,0,0,-26,26,0,0,26]);fill(d,dark);stroke(d,s==='crown'||s==='vault'?'#f5d68f':bright,2,.9)}
   if(arrowKind==='disc'){fill(oval(0,0,29),dark);stroke(oval(0,0,29),ink,2,.85)}
   if(arrowKind==='dart'){fill(path([-21,-16,23,0,-21,16,-12,0]),ice)}
   else{
    for(const dx of arrowKind==='double'?[-12,7]:[0]){
     const h=arrowKind==='diamond'?10:arrowKind==='disc'?12:19;
     const p=path([dx-h*.4,-h,dx+h*.54,0,dx-h*.4,h],false);
     c.lineCap=arrowKind==='disc'?'round':'square';stroke(p,night,10,.82);stroke(p,dx===-12?ink:ice,h<15?5:7)
    }
   }
   c.restore()
  }
  c.restore();return canvas
 }
 return {styles,icons,fonts,render}
})();

;
// Separate user input from the deliberately small HTML vocabulary used in Torn posts.
const ButtonLinks=(()=>{
 const encode=t=>String(t).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
 function valid(x){
  if(typeof x!=='string'||x.length>2048||!/^https:\/\/[^\/]/i.test(x.trim())||/[\s\x00-\x1F\x7F<>"`\\]/.test(x.trim()))return false;
  try{const u=new URL(x.trim());return u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password}catch{return false}
 }
 function issue(b,text=false){
  if(!b.label?.trim())return 'Add a label';
  if(!valid(b.dest))return b.dest?.trim()?'Check the destination URL':'Add a destination URL';
  if(!text&&!valid(b.src))return b.src?.trim()?'Check the image URL':'Add a hosted image URL';
  if(!text&&b.stale)return 'Update or confirm the image URL';
  return '';
 }
 function html(m,text=false){
  const {cols,width,align,gap,items}=m;
  if(!['center','left','right'].includes(align)||![1,2,3,4].includes(cols)||!Number.isInteger(width)||width<156||width>280||!Number.isInteger(gap)||gap<0||gap>12||!Array.isArray(items)||!items.length||items.length>24)throw Error('Check the menu layout.');
  const rows=[];
  for(let i=0;i<items.length;i+=cols){
   const cells=items.slice(i,i+cols).map((b,j)=>{
    const why=issue(b,text);if(why)throw Error('Button '+(i+j+1)+' · '+why.toLowerCase()+'.');
    const label=encode(b.label.trim()),img=text?label:'<img src="'+encode(b.src.trim())+'" alt="'+label+'" width="'+Math.min(width,210)+'" style="width:'+width+'px;max-width:100%;height:auto;vertical-align:middle;'+(gap?'margin:'+gap+'px 0;':'')+'" />';
    return '<a href="'+encode(b.dest.trim())+'">'+img+'</a>';
   });
   rows.push(cells.join(text?' &nbsp; | &nbsp; ':' '));
  }
  return '<p style="text-align:'+align+';overflow-wrap:anywhere;">'+rows.join('<br />\n')+'</p>';
 }
 function filename(b){
  // Stable output names survive sorting and edits to the destination.
  const slug=b.label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,34)||'button';
  const look=JSON.stringify([b.label,b.style,b.palette,b.icon,b.font,b.size,b.edge,b.color,b.arrow,b.w,b.h]);
  let n=0;for(let i=0;i<look.length;i++)n=(Math.imul(n,31)+look.charCodeAt(i))>>>0;
  return slug+'-'+n.toString(36)+'.png';
 }
 function folder(s){
  if(!valid(s))throw Error('Enter an HTTPS folder address.');
  const u=new URL(s.trim());
  if(u.search||u.hash)throw Error('Use a folder URL without a query or fragment.');
  if(u.hostname==='github.com'){
   const p=u.pathname.split('/').filter(Boolean);
   if(p[2]!=='tree'||!p[3])throw Error('Paste a GitHub folder link, including the branch.');
   p.splice(2,1);u.hostname='raw.githubusercontent.com';u.pathname='/'+p.join('/');
  }
  return u.href.replace(/\/+$/,'')+'/';
 }
 return {valid,html,issue,filename,folder};
})();

;
// PNG artwork is already compressed. Store each file as-is in a standard ZIP.
const ButtonZip=(()=>{
 const table=Uint32Array.from({length:256},(_,i)=>{let a=i;for(let j=0;j<8;j++)a=(a>>>1)^((a&1)?0xedb88320:0);return a>>>0});
 function crc(a){let c=0xffffffff;for(const b of a)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
 function pack(entries){
  const raw=[],dir=[],utf=new TextEncoder();let offset=0,ds=0;
  const pack=(...v)=>{let a=new Uint8Array(v.reduce((l,x)=>l+(Array.isArray(x)?4:2),0)),dv=new DataView(a.buffer),p=0;
   for(let n of v)if(Array.isArray(n)){dv.setUint32(p,n[0],true);p+=4}else{dv.setUint16(p,n,true);p+=2}return a};
  for(let [name,data] of entries){
    const file=utf.encode(name),buf=typeof data==='string'?utf.encode(data):data;
    const core=[20,2048,0,0,33,[crc(buf)],[buf.length],[buf.length],file.length,0];
    let local=pack([0x04034b50],...core),central=pack([0x02014b50],20,...core,0,0,0,[0],[offset]);
    raw.push(local,file,buf);dir.push(central,file);
    offset+=local.length+file.length+buf.length;ds+=central.length+file.length;
  }
  return new Blob([...raw,...dir,pack([0x06054b50],0,0,entries.size,entries.size,[ds],[offset],0)],{type:'application/zip'})
 }
 return {pack}
})();

;
const Forge=(()=>{
 'use strict';
 const host=$('forge'),art=ButtonArt,links=ButtonLinks,colors=Outpost.colors;
 const $f=q=>host.querySelector(q),all=q=>[...host.querySelectorAll(q)];
 const labels={bear:'THE FROSTBITE',paw:'WELCOME',oc:'OC GUIDE',war:'WAR REPORT',chain:'CHAIN CALL',calendar:'STEADFAST',mail:'NEWSLETTER',shield:'FACTION RULES',chat:'DISCORD',trophy:'HALL OF FAME',stats:'TORNSTATS',igloo:'FACTION HOME',enlist:'RECRUITMENT',gym:'TRAINING',honor:'PROMOTIONS',prize:'GIVEAWAY',bank:'FACTION BANK',armory:'ARMORY',medic:'REVIVES',flight:'TRAVEL'};
 const make=(icon='bear',label=labels[icon],style='glacier',palette='Glacier')=>({label,icon,style,palette,font:'auto',w:600,h:150,size:100,edge:100,color:'#ffffff',arrow:true,dest:'',src:'',stale:false});

 // An image's identity depends on the artwork. Its destination is stored separately.
 const stock=A.hosted||{base:'',paths:{},sets:{}};
 const starter=['oc','war','calendar','stats','chat','bank'].map(k=>make(k));
 const sets={...stock.sets,Starter:starter};
 const catalogTones=Object.keys(colors).filter(k=>sets[k]?.length);
 const designs=new Map(Object.values(sets).flat().map(b=>[links.filename(b),b]));
 const artFields=['label','style','icon','palette','font','size','edge','color','arrow','w','h'];
 const matches=(b,c)=>c&&artFields.every(k=>b[k]===c[k]);
 const stored=new Map();
 for(const [name,b] of designs){
  const path=stock.paths?.[name];
  if(!path||!stock.base)continue;
  const url=stock.base+path;
  if(links.valid(url))stored.set(name,url);
 }
 function stockURL(b){
  const name=links.filename(b);
  return matches(b,designs.get(name))?stored.get(name)||'':'';
 }
 // Allow the same premade artwork to move from the assets branch to a pinned
 // revision. A different owner, repository, path or query remains a custom URL.
 function stockKey(url){
  const m=/^(https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/)(?:frostbite-newsletter-assets|[a-f0-9]{40})\/buttons\/(.+)$/i.exec(url);
  return m?m[1]+m[2]:'';
 }
 function hosted(b){
  const url=stockURL(b),src=b.src.trim();
  if(!url||!src)return false;
  if(src===url)return true;
  const key=stockKey(url);
  return !!key&&stockKey(src)===key;
 }
 function fillStock(b){
  if(!b.src.trim()||hosted(b)){
   b.src=stockURL(b);
   if(b.src)b.stale=false;
  }
  return b;
 }
 const preset=(b,dest='')=>fillStock({...b,dest,src:'',stale:false});
 const seed=()=>({cols:2,width:200,align:'center',gap:3,folder:'',items:starter.map(b=>preset(b))});
 let collection='Glacier',picked=0,keyword='',quickSource='stock';
 const sample=()=>sets[collection][picked];
 function read(v){
  function test(p){if(!p)throw Error('Invalid button menu. Check the project file.')}
  function str(t,n){test(typeof t==='string'&&t.length<=n&&!/[\u0000-\u001f]/.test(t));return t}
  function choice(obj,k){test(typeof k==='string'&&Object.hasOwn(obj,k));return k}
  function num(i,min,max){test(Number.isInteger(i)&&i>=min&&i<=max);return i}
  function bool(b){test(typeof b==='boolean');return b}
  test(v&&['center','left','right'].includes(v.align)&&Array.isArray(v.items)&&v.items.length>0&&v.items.length<=24);
  return {cols:num(v.cols,1,4),width:num(v.width,156,280),align:v.align,gap:num(v.gap,0,12),folder:str(v.folder,2048),items:v.items.map(b=>{
   test(b&&typeof b.color==='string'&&/^#[a-f0-9]{6}$/i.test(b.color));
   return fillStock({label:str(b.label,60),icon:choice(art.icons,b.icon),style:choice(art.styles,b.style),palette:choice(colors,b.palette),font:choice(art.fonts,b.font),w:num(b.w,300,1000),h:num(b.h,90,260),size:num(b.size,60,125),edge:num(b.edge,0,100),color:b.color,arrow:bool(b.arrow),dest:str(b.dest,2048),src:str(b.src,2048),stale:bool(b.stale)});
  })}
 }
 let m,idx=0,mode='design',text=false,solo=false,look='dark',frame='phone',timer,queued,toastId,busy=false,advanced=false,folderOpen=false;
 let past=[],future=[],lastEdit='',lastMs=0;
 const selected=()=>m.items[idx];
 function message(msg,error=false){
  const n=$f('.fbToast');if(!n)return;
  clearTimeout(toastId);n.hidden=false;n.classList.toggle('errorMsg',error);n.textContent=msg;
  toastId=setTimeout(()=>n.hidden=true,error?6000:2800);
 }
 function mark(key=''){
  const now=Date.now();
  if(!key||key!==lastEdit||now-lastMs>950){
   past.push({value:deep(m),idx});if(past.length>60)past.shift()
  }
  future=[];lastEdit=key;lastMs=now;
  track(key?'forge:'+key:'');app.buttons=m;historyState()
 }
 function historyState(){for(const [act,q] of [['undo',past],['redo',future]]){let b=$f('[data-f="'+act+'"]');if(b)b.disabled=!q.length}}
 function step(redo){
  const pile=redo?future:past;if(!pile.length)return;
  (redo?past:future).push({value:deep(m),idx});
  const v=pile.pop();lastEdit='';track();app.buttons=m=v.value;idx=v.idx;dirty=JSON.stringify(app)!==savedState;status();layout(true)
 }
 function setArt(b,patch){
  const previous=links.filename(b),automatic=hosted(b);Object.assign(b,patch);
  if(previous===links.filename(b))return;
  if(automatic){b.src='';b.stale=false}
  if(b.src.trim())b.stale=true;
  else fillStock(b);
 }
 const opt=(list,value)=>Object.entries(list).map(([k,n])=>'<option value="'+esc(k)+'" '+(String(value)===k?'selected':'')+'>'+esc(n)+'</option>').join('');
 function bt(a,t,i='',c='',v='',off=false,title=''){
  return '<button type="button" class="'+c+'" data-f="'+a+'" data-val="'+esc(v)+'" '+(off?'disabled ':'')+(title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':'')+'>'+(i?ic(i,17):'')+(t?'<span>'+esc(t)+'</span>':'')+'</button>'
 }
 const ico=(a,i,title,c='',off=false)=>bt(a,'',i,'fbIcon '+c,'',off,title);
 const is=(v,k)=>v===k?'isOn':'';
 function options(a,vals,current){return '<div class="fbOptions">'+Object.entries(vals).map(([id,t])=>bt(a,t,'',is(id,''+current),id)).join('')+'</div>'}
 function field(t,html){return '<label class="fbField"><span>'+esc(t)+'</span>'+html+'</label>'}
 function input(t,k,v,pl='',url=false){return field(t,'<input data-bind="'+k+'" type="'+(url?'url':'text')+'" value="'+esc(v)+'" maxlength="'+(url?2048:60)+'" placeholder="'+esc(pl)+'" autocorrect="off" autocomplete="off" autocapitalize="off" spellcheck="false">')}
 function range(t,k,v,min,max,step=1,unit=''){
  return '<label class="fbField fbRange"><span>'+t+'<output>'+v+unit+'</output></span><input type="range" aria-label="'+t+'" data-bind="'+k+'" value="'+v+'" min="'+min+'" max="'+max+'" step="'+step+'" data-unit="'+unit+'"></label>'
 }
 const sub=(t,extra='')=>'<div class="fbRow"><h3>'+t+'</h3>'+extra+'</div>';
 const tip=s=>'<p class="fbTip">'+esc(s)+'</p>';
 function stamp(b,i){return '<canvas data-thumb="'+i+'" width="'+b.w+'" height="'+b.h+'" aria-label="'+esc(b.label)+'"></canvas>'}
 function list(){
  const b=selected(),end=m.items.length>=24;
  return '<div class="fbRow fbSideTitle"><h3>Menu buttons <small>'+m.items.length+'</small></h3>'+ico('add','Plus','Add button','soft',end)+'</div>'+
  '<div class="fbList">'+m.items.map((o,i)=>'<button class="fbItem '+is(i,idx)+'" data-f="choose" data-val="'+i+'" aria-pressed="'+(i===idx)+'"><span class="fbNum">'+String(i+1).padStart(2,'0')+'</span><span class="fbMini">'+stamp(o,i)+'</span><span class="fbItemTxt">'+esc(o.label||'Untitled')+'</span><span class="fbDot '+(!links.issue(o)?'ok':links.valid(o.dest)?'some':'')+'" title="'+esc(links.issue(o)||'Links set')+'"></span></button>').join('')+'</div>'+
  '<div class="fbSideEnd">'+moveButtons()+'<div class="fbKey"><span class="fbDot ok"></span>Both links set<span class="fbDot some"></span>Destination set</div>'+bt('add','Add button','Plus','soft block','',end)+'</div>';
 }
 function moveButtons(){
  return '<div class="fbTools">'+ico('up','ArrowUp','Move up','',idx===0)+ico('down','ArrowDown','Move down','',idx===m.items.length-1)+ico('duplicate','Copy','Duplicate button','',m.items.length>=24)+ico('remove','Trash2','Remove button','danger',m.items.length===1)+'</div>'
 }
 function switcher(){
  return '<div class="fbSwitcher"><select data-bind="item" aria-label="Selected button">'+opt(m.items.map((b,i)=>(i+1)+' · '+(b.label||'Untitled')),idx)+'</select>'+ico('add','Plus','Add button','soft',m.items.length===24)+(mode==='menu'?moveButtons():'')+'</div>'
 }
 function miniHead(){
  return '<div class="fbHead">'+bt('exit','Main menu','House','mainMenu')+
  '<div class="fbModes">'+[['design','Button maker','SquareMousePointer','Buttons'],['catalog','Catalog','Images','Catalog'],['menu','Menu builder','LayoutGrid','Menu'],['html','Torn HTML','Code2','Torn HTML']].map(([id,t,icn,short])=>'<button type="button" aria-label="'+t+'" data-f="mode" data-val="'+id+'" aria-pressed="'+(id===mode)+'" class="'+is(id,mode)+'">'+ic(icn,16)+'<span>'+t+'</span><span class="fbShort">'+short+'</span></button>').join('')+'</div>'+
  '<div class="fbHeadTools"><button type="button" data-publish="image" class="fpCloud" title="Save to GitHub" aria-label="Save to GitHub"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 17A4.5 4.5 0 0 1 5 8a7 7 0 0 1 13.4 1A4.2 4.2 0 0 1 19 17M12 21V10m-4 4 4-4 4 4"/></svg><span>Publish</span></button>'+ico('undo','Undo2','Undo menu edit')+ico('redo','Redo2','Redo menu edit')+bt('save','Save','Save','fbSaveBtn','','','Save editable project')+'</div></div>'
 }
 const lightSwitch=()=>ico('light',look==='dark'?'Sun':'Moon','Switch preview background','lightToggle');
 function hero(){
  const b=selected();
  return '<div class="fbHero"><div class="fbPreview '+look+'"><div class="fbRow"><span id="fbMetrics">'+b.w+' × '+b.h+' px</span>'+lightSwitch()+'</div><canvas id="fbBig" width="'+b.w+'" height="'+b.h+'" aria-label="Button preview"></canvas></div><div class="fbRow fbActions">'+bt('png','Save PNG','Download','primary')+bt('nextMenu','Build menu','LayoutGrid','light')+'</div></div>'
 }
 function styles(){
  const b=selected();
  return '<div class="fbStyleBox">'+sub('Button styles','<small>'+Object.keys(art.styles).length+' designs</small>'+bt('showStyles','Show all '+Object.keys(art.styles).length,'Grid2x2','fbShowStyles soft'))+'<div class="fbStyleGrid">'+Object.entries(art.styles).map(([k,title])=>'<button data-f="style" data-val="'+k+'" class="fbCard '+is(b.style,k)+'" aria-pressed="'+(b.style===k)+'"><span class="fbMock"><canvas width="240" height="60" data-look="'+k+'"></canvas></span><span>'+esc(title)+'</span></button>').join('')+'</div></div>'
 }
 function colorsUI(){
  const b=selected();return '<div class="fbField"><span>Color <strong id="fbTone">'+b.palette+'</strong></span><div class="fbPalette">'+Object.entries(colors).map(([k,[c]])=>'<button aria-label="'+k+'" title="'+k+'" data-f="tone" data-val="'+k+'" aria-pressed="'+(k===b.palette)+'" style="--tone:'+c+'">'+ic('Check',15)+'</button>').join('')+'</div></div>';
 }
 function stockInfo(b){
  if(hosted(b)&&!b.stale)return '<div class="fbAuto">'+ic('CheckCircle2',16)+'<span>GitHub image linked</span></div>';
  const ready=stockURL(b);
  if(ready)return '<div class="fbSrcNote">'+tip(b.src.trim()?'Uses your own image link.':'This button has a ready-to-use image link.')+bt('restoreStock','Use GitHub image','Link2','soft block')+'</div>';
  if(b.src.trim()&&!b.stale&&links.valid(b.src))return '<div class="fbAuto">'+ic('Link2',16)+'<span>Custom image link</span></div>';
  return '<div class="fbSrcNote">'+tip(b.stale?'The artwork changed. Update its custom image link in Torn HTML.':'Custom artwork needs a hosted PNG. Choose a premade button in Catalog for an automatic link.')+'</div>';
 }
 function gallery(){
  const available=sets[collection];
  return '<div class="fbGalleryTop"><div class="fbRow"><h3>Premade buttons</h3><small id="fbTotal" role="status"></small></div>'+
    '<div class="fbGalleryFilters"><div class="fbSwatches" role="group" aria-label="Catalog colors">'+catalogTones.map(k=>'<button type="button" data-f="collection" data-val="'+k+'" aria-label="'+k+'" title="'+k+'" aria-pressed="'+(collection===k)+'" style="--tint:'+colors[k][0]+'">'+ic('Check',15)+'</button>').join('')+bt('collection','Starter','','fbStarter '+is(collection,'Starter'),'Starter')+'</div>'+
    '<input type="search" data-bind="searchCatalog" aria-label="Find a button" placeholder="Search buttons" maxlength="60" autocomplete="off" spellcheck="false" value="'+esc(keyword)+'"></div></div>'+
    '<div class="fbStockGrid">'+available.map((p,i)=>'<button type="button" class="fbStockTile" data-f="sample" data-val="'+i+'" aria-label="'+esc(p.label)+'" aria-pressed="'+(i===picked)+'"><span><canvas width="360" height="90" data-sample="'+i+'"></canvas></span><span>'+esc(p.label)+ic('Check',15)+'</span></button>').join('')+'</div>'+
    '<div class="fbSearchBlank" hidden>'+tip('No matching button in this set.')+bt('clearSearch','Show all','X','soft')+'</div>';
 }
 function catalogActions(){
  const b=sample(),n=sets[collection].length;
  const label=collection==='Starter'?'Starter set':collection;
  return '<div class="fbControls fbStockPanel"><div class="fbRow"><h3>'+esc(label)+'</h3><small>'+n+' buttons</small></div>'+
   '<div id="fbSample"><div class="fbSingle"><canvas id="fbChosen" width="480" height="120"></canvas></div><div id="fbChosenName"></div></div>'+
   '<div class="fbStockActions">'+bt('replacePreset','Replace selected','RefreshCw','soft block','','','Replace the selected button and keep its destination')+bt('insertPreset','Add to menu','Plus','primary block','',m.items.length>=24)+'</div>'+
   '<div class="fbCatalogInfo">'+tip('Replacing keeps the destination of the current button. Adding puts a new button at the end of your menu.')+'</div>'+
   bt('useSet','Use all '+n+' buttons','LayoutGrid','light block')+bt('nextMenu','View menu','ArrowRight','light block')+'</div>';
 }
 function searchCatalog(){
  const terms=keyword.toLowerCase().trim().split(/\s+/);
  const visible=[];
  for(const tile of all('.fbStockTile')){
   const i=+tile.dataset.val,p=sets[collection][i];
   const haystack=[p.label,p.style,art.styles[p.style],p.icon,art.icons[p.icon]].join(' ').toLowerCase();
   tile.hidden=!terms.every(t=>haystack.includes(t));
   if(!tile.hidden)visible.push(i);
  }
  $f('.fbSearchBlank').hidden=!!visible.length;
  $f('#fbTotal').textContent=collection+' · '+visible.length+(visible.length===1?' design':' designs');
  $f('.fbStarter').setAttribute('aria-pressed',collection==='Starter');
  if(visible.length&&!visible.includes(picked))picked=visible[0];
  for(const a of ['insertPreset','replacePreset'])$f('[data-f="'+a+'"]').disabled=!visible.length||(a==='insertPreset'&&m.items.length>=24);
  $f('#fbSample').hidden=!visible.length;
  for(const el of all('.fbStockTile')){
   const i=+el.dataset.val;el.setAttribute('aria-pressed',i===picked);
   if(!el.hidden)preview(el.querySelector('canvas'),sets[collection][i],420);
  }
  preview($f('#fbChosen'),sample(),550);
  $f('#fbChosenName').innerHTML='<strong>'+esc(sample().label)+'</strong>'+(stockURL(sample())?'<span>'+ic('CheckCircle2',15)+'Linked</span>':'');
 }
 function initCatalog(){
  const b=selected();
  collection=catalogTones.includes(b.palette)?b.palette:catalogTones[0]||'Starter';
  picked=Math.max(0,sets[collection].findIndex(t=>t.icon===b.icon));keyword='';
 }
 function choosePreset(replace){
  if(!replace&&m.items.length>=24)return message('Each menu holds up to 24 buttons.',true);
  const b=selected(),t=sample();
  if(replace&&b.src.trim()&&!hosted(b)&&!confirm('Replace this button and its custom image URL? The destination link stays the same.'))return;
  mark();
  if(replace)m.items[idx]=preset(t,b.dest);
  else{idx=m.items.length;m.items.push(preset(t))}
  lastEdit='';layout(true);
  message((replace?'Replaced button ':'Added button ')+(idx+1)+' · '+t.label)
 }
 function useCollection(){
  const buttons=sets[collection];
  if(!confirm('Replace the current menu with all '+buttons.length+' '+collection+' buttons? Matching labels keep their destinations. Save your project first if you want a separate copy.'))return;
  const old=m.items.slice();
  mark();
  m.items=buttons.map(b=>{
   const i=old.findIndex(v=>v.label.trim().toLowerCase()===b.label.toLowerCase());
   return preset(b,i<0?'':old.splice(i,1)[0].dest)
  });
  idx=0;mode='menu';layout();message('Loaded '+buttons.length+' buttons. Undo restores the previous menu.')
 }
 function customize(){
  const b=selected();
  const icons=Object.entries(art.icons).map(([k,title])=>{
   const src=A.buttonIcons[k]||imgSrc('VanguardBadge_'+k+'_Glacier');
   return '<button class="fbEmblem" data-f="icon" data-val="'+k+'" title="'+esc(title)+'" aria-label="'+esc(title)+'" aria-pressed="'+(b.icon===k)+'">'+(src?'<img alt="" src="'+src+'">':k==='none'?ic('Slash'):ic('Image'))+'</button>'
  }).join('');
  return '<div class="fbControls">'+sub('Button details')+input('Label','label',b.label,'Button title')+colorsUI()+'<div data-hosting></div>'+
  '<div class="fbField"><span>Icon <strong id="fbIconName">'+art.icons[b.icon]+'</strong></span><div class="fbEmblems">'+icons+'</div></div>'+
  '<div class="fbPair">'+field('Font','<select data-bind="font">'+opt(art.fonts,b.font)+'</select>')+field('Text tint','<input type="color" data-bind="color" value="'+b.color+'">')+'</div>'+
  '<label class="fbTick"><input type="checkbox" data-bind="arrow" '+(b.arrow?'checked':'')+'> Show arrow</label>'+
  '<details class="fbAdvance" '+(advanced?'open':'')+'><summary>Size and border</summary><div>'+range('Width','w',b.w,300,1000,10,' px')+range('Height','h',b.h,90,260,5,' px')+range('Text size','size',b.size,60,125,1,'%')+range('Border','edge',b.edge,0,100,5,'%')+'</div></details>'+
  bt('allStyle','Apply look to menu','Palette','soft block')+tip('Keeps each label, icon and destination. Custom art needs its own image URL.')+bt('reset','Reset appearance','RotateCcw','block light')+'</div>'
 }
 function menuPreview(click=false){
  return '<div class="fbStage"><div class="fbRow">'+sub(click?'Test destinations':'Menu preview')+options('device',{phone:'Phone',full:'Full'},frame)+'</div><div class="fbTest '+look+'"><div class="fbRow"><span id="fbScreen">'+(frame==='phone'?'Phone · up to 320 px':'Full width')+'</span>'+lightSwitch()+'</div><div class="fbViewport '+frame+'"><div id="fbMenu" class="fbMenu"></div></div></div>'+tip(click?'Tap a linked button to open its destination. This preview uses local artwork.':'Tap a button to select it. Narrow screens wrap buttons onto a new line.')+'</div>'
 }
 function layoutPanel(){
  return '<div class="fbControls">'+sub('Menu layout')+
  '<div class="fbField"><span>Buttons per row</span>'+options('columns',{1:'1',2:'2',3:'3',4:'4'},m.cols)+'</div>'+
  field('Alignment',options('alignment',{left:'Left',center:'Center',right:'Right'},m.align))+
  range('Display width','width',m.width,156,280,1,' px')+range('Vertical spacing','gap',m.gap,0,12,1,' px')+
  '<div id="fbFit"></div><hr>'+sub('Selected button')+input('Button label','label',selected().label,'Button title')+input('Destination URL','dest',selected().dest,'https://www.torn.com/…',true)+
  '<div id="fbDest"></div><div data-hosting></div>'+bt('edit','Edit appearance','Pencil','block light')+bt('publish','Review Torn HTML','Code2','primary block')+'</div>'
 }
 function menuBottom(){
  const toggle=options('quickSource',{stock:'Premade · '+selected().palette,match:'Match style'},quickSource);
  return '<div class="fbQuick">'+sub('Quick add',quickSource==='stock'?'<small>GitHub images</small>':'<small>Uses current style</small>')+toggle+'<div>'+Object.entries(labels).map(([k,name])=>bt('quick',name,'Plus','',k,m.items.length>=24)).join('')+'</div></div>'
 }
 function publish(){
  const b=selected();
  return '<div class="fbControls">'+sub('Link this button','<small>'+(idx+1)+' / '+m.items.length+'</small>')+
  '<div class="fbSingle"><canvas id="fbSelected" width="400" height="100"></canvas></div>'+
  input('Destination URL','dest',b.dest,'Where members should go',true)+
  input('Direct image URL','src',b.src,'https://…/button.png',true)+
  '<div data-hosting></div><div id="fbLinkState"></div><div class="fbRow">'+bt('prev','Previous','ChevronLeft','light','',idx===0)+bt('next','Next button','ChevronRight','soft','',idx===m.items.length-1)+'</div><hr>'+
  sub('Custom images')+tip('Premade buttons link to GitHub automatically. Only upload artwork you have changed or made yourself.')+
  bt('zip','Download PNGs (.zip)','FolderDown','soft block')+
  '<details class="fbFolder" '+(folderOpen?'open':'')+'><summary>Fill from a public folder</summary><div>'+input('Folder URL','folder',m.folder,'https://github.com/…/tree/…',true)+tip('Use a public GitHub folder or an HTTPS directory. Keep the exported filenames. This replaces image URLs for the whole menu.')+bt('fill','Fill all image URLs','Link2','light block')+'</div></details>'+
  '<div class="fbCurrentFile"><span>PNG for this button</span><code>'+esc(links.filename(b))+'</code>'+bt('png','Save this PNG','Download','light block')+'</div></div>'
 }
 function codePanel(){
  return '<div class="fbCode">'+sub('Torn source','<span id="fbProgress"></span>')+'<div class="fbCodeOpts">'+options('scope',{menu:'Menu',single:'Button'},solo?'single':'menu')+options('type',{image:'Images',text:'Text links'},text?'text':'image')+'</div>'+
  '<div id="fbCodeMsg"></div><textarea aria-label="Torn HTML code" readonly spellcheck="false" id="fbOut"></textarea><div class="fbRow fbCodeActions">'+bt('copy','Copy Torn HTML','Copy','primary')+bt('source','Save .txt','FileDown','light')+'</div>'+
  tip('Paste into the { } source editor in Torn. Check the image links and tap each button in a test message before publishing.')+'</div>'
 }
 function preview(c,b,width=0){
  if(!c)return;
  const s=width?Math.min(1,width/b.w):1;
  const key=links.filename(b)+'/'+s;if(c.dataset.art===key)return;
  c.dataset.art=key;art.render(c,{...b},s).catch(err=>{console.error(err);message('Could not render the selected artwork.',true)})
 }
 function updateList(){
  all('.fbItem').forEach((el,i)=>{
   const b=m.items[i];el.classList.toggle('isOn',i===idx);el.setAttribute('aria-pressed',i===idx);
   el.querySelector('.fbItemTxt').textContent=b.label||'Untitled';
   let dot=el.querySelector('.fbDot');dot.title=links.issue(b)||'Links set';dot.className='fbDot '+(!links.issue(b)?'ok':links.valid(b.dest)?'some':'');
   if(el.offsetWidth)preview(el.querySelector('canvas'),b,212);
  });
  if($f('[data-bind=item]'))$f('[data-bind=item]').options[idx].textContent=(idx+1)+' · '+(selected().label||'Untitled');
 }
 function repaint(){
  updateList();
  const info=$f('[data-hosting]');
  if(info)info.innerHTML=stockInfo(selected());
  if(mode==='catalog'){searchCatalog();return}
  if(mode==='design'){
   const b=selected();
   preview($f('#fbBig'),b);$f('#fbMetrics').textContent=b.w+' × '+b.h+' px';
   $f('#fbTone').textContent=b.palette;$f('#fbIconName').textContent=art.icons[b.icon];
   for(const [key,k] of [['icon','icon'],['tone','palette'],['style','style']]){
    for(const el of all('[data-f="'+key+'"]')){let on=el.dataset.val===b[k];el.setAttribute('aria-pressed',on);el.classList.toggle('isOn',on)}
   }
   clearTimeout(timer);timer=setTimeout(()=>{
    const now=selected();
    for(const el of all('[data-look]'))preview(el,{...now,style:el.dataset.look,label:now.label||'FROSTBITE'},360)
   },100)
  }else updateMenu();
 }
 function destChip(b){
  if(!links.valid(b.dest))return tip(b.dest?'Use a valid HTTPS destination.':'Add the URL that should open on a tap.');
  return '<a class="fbTestLink" href="'+esc(b.dest.trim())+'" target="_blank" rel="noopener noreferrer">'+ic('ExternalLink',14)+'Test destination</a>'
 }
 const subset=()=>mode==='html'&&solo?{...m,items:[selected()]}:m;
 function updateMenu(){
  const b=selected(),o=subset(),box=$f('#fbMenu'),test=mode==='html';
  if(!box)return;
  box.style.textAlign=o.align;
  let out=[];const samples=[];
  for(let i=0;i<o.items.length;i++){
   const p=o.items[i],j=o===m?i:idx;
   if(i)out.push(i%o.cols===0?'<br>':test&&text?' &nbsp; | &nbsp; ':' ');
   const name=esc(p.label||'Untitled'),content=test&&text?name:'<canvas aria-label="'+name+'" style="width:'+o.width+'px;margin:'+o.gap+'px 0" width="'+p.w+'" height="'+p.h+'"></canvas>';
   if(!test||!text)samples.push(p);
   if(test&&links.valid(p.dest))out.push('<a aria-label="'+name+'" href="'+esc(p.dest.trim())+'" target="_blank" rel="noopener noreferrer">'+content+'</a>');
   else out.push('<span role="button" tabindex="0" data-f="'+(test?'needDest':'choose')+'" data-val="'+j+'" class="'+(!test&&idx===j?'active':'')+'">'+content+'</span>')
  }
  const body=out.join('');
  if(box._body!==body){box.innerHTML=body;box._body=body}
  [...box.querySelectorAll('canvas')].forEach((el,i)=>preview(el,samples[i]));
  if(test){
   const issue=links.issue(b,text);$f('#fbLinkState').innerHTML=destChip(b)+(issue?'<div class="fbWarn">'+esc(issue)+(b.stale&&!text?bt('confirmImage','I updated the image','Check','light block'):'')+'</div>':'<div class="fbOkay">'+(text?'Destination set':'Both URLs set')+'</div>');
   const ready=o.items.filter(v=>!links.issue(v,text)).length;
   $f('#fbProgress').textContent=ready+' of '+o.items.length+' ready';
   let output='',why='';try{output=links.html(o,text)}catch(e){why=e.message}
   $f('#fbOut').value=output;$f('#fbOut').placeholder='The HTML will appear here once the required links are set.';
   $f('#fbCodeMsg').innerHTML=why?'<div class="fbWarn">'+esc(why)+(!solo?bt('fix','Go to button','ArrowRight',''):'')+'</div>':tip(text?'Text links work without hosted images.':'The links are formatted. Check your public images before posting.');
   for(let a of ['copy','source'])$f('[data-f="'+a+'"]').disabled=!output;
   preview($f('#fbSelected'),b,500);
  }else{
   $f('#fbDest').innerHTML=destChip(b);
   const short=m.items.some(t=>t.h*m.width/t.w<42);
   const needed=m.cols*m.width+(m.cols-1)*5;
   $f('#fbFit').innerHTML=short?'<div class="fbWarn">Some buttons are under 42 px tall. Increase display width or artwork height for easier tapping.</div>':tip(m.cols===1?'One button per row.':'Rows use about '+needed+' px. Narrower posts wrap automatically.');
  }
 }
 function layout(keep=false){
  const scrolls=['.fbBody','.fbMain','.fbControls','.fbList','.fbViewport'].map(q=>$f(q)?.scrollTop||0);
  host.innerHTML=miniHead()+'<div class="fbBody fbMode-'+mode+'"><div class="fbSide">'+list()+'</div><div class="fbWorkspace">'+switcher()+(mode==='html'?'<div class="fbJumps">'+bt('jump','Links','Link2','light','links')+bt('jump','Folder','Folder','light','hosting')+bt('jump','HTML','Code2','soft','html')+'</div>':'')+'<div class="fbMain">'+(mode==='catalog'?gallery():mode==='design'?hero()+styles():menuPreview(mode==='html')+(mode==='html'?codePanel():menuBottom()))+'</div>'+(mode==='catalog'?catalogActions():mode==='design'?customize():mode==='menu'?layoutPanel():publish())+'</div></div><div class="fbToast" role="status" hidden></div>';
  
  host.dataset.mode=mode;historyState();repaint();
  if(keep)['.fbBody','.fbMain','.fbControls','.fbList','.fbViewport'].forEach((q,i)=>{const el=$f(q);if(el)el.scrollTop=scrolls[i]});
  const strip=$f('.fbStyleGrid'),card=$f('.fbCard.isOn');
  if(strip&&card&&strip.scrollWidth>strip.clientWidth)strip.scrollLeft=card.offsetLeft-strip.offsetLeft-4;
  const picked=$f('.fbItem.isOn');if(picked&&picked.offsetHeight) picked.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function open(view='design'){
  if(host.open)return;
  m=app.buttons||seed();m.items.forEach(fillStock);idx=0;mode=['catalog','menu','html'].includes(view)?view:'design';if(mode==='catalog')initCatalog();text=false;solo=false;frame='phone';advanced=false;folderOpen=false;
  past=[];future=[];lastEdit='';lastToken='';host.showModal();layout();$f('.fbBody').scrollTop=0;
 }
 function pick(i){
  idx=clamp(i,0,m.items.length-1);lastEdit='';lastToken='';layout(true);
 }
 function add(icon='',duplicate=false){
  if(m.items.length>=24)return message('Each menu can hold up to 24 buttons.',true);
  mark();let b={...selected()};
  const ready=icon&&quickSource==='stock'&&sets[b.palette]?.find(t=>t.icon===icon);
  if(ready)b=preset(ready);
  else if(!duplicate)Object.assign(b,{label:labels[icon]||'NEW BUTTON',icon:icon||'bear',dest:'',src:'',stale:false});
  fillStock(b);
  idx=duplicate?idx+1:m.items.length;m.items.splice(idx,0,b);layout(true);
  if(!duplicate&&!icon){if(mode==='html'||mode==='catalog'){mode='design';layout()}let e=$f('[data-bind=label]');e.focus();e.select()}
 }
 async function getPic(b){
  const c=document.createElement('canvas');await art.render(c,b);const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));
  if(!blob)throw Error('Could not create a PNG.');return blob
 }
 async function bundle(){
  if(busy)return;
  busy=true;const orig=deep(m),entries=new Map();
  try{
   const list=[];
   for(let [i,b] of orig.items.entries()){
    message('Preparing button '+(i+1)+' of '+orig.items.length);
    const name=links.filename(b);if(!entries.has(name))entries.set(name,new Uint8Array(await (await getPic(b)).arrayBuffer()));
    list.push((i+1)+'. '+b.label+'    '+name)
   }
   entries.set('Button-files.txt','THE FROSTBITE   /   BUTTONS\r\n\r\n'+list.join('\r\n')+'\r\n\r\nPremade images already have links. Upload custom images to a public folder. Identical buttons share one PNG. Keep the filenames if you fill the image URLs by folder. Open Torn HTML in the editor to finish linking each button.');
   download(ButtonZip.pack(entries),'Frostbite-Menu-PNGs.zip');message('PNG pack downloaded. Premade buttons are already linked.')
  }finally{busy=false}
 }
 async function copy(){
  const out=$f('#fbOut');if(!out.value)return;
  try{await navigator.clipboard.writeText(out.value);message('Copied. Paste into Torn’s { } source editor.')}
  catch{
   out.focus();out.select();out.setSelectionRange(0,out.value.length);
   let done=false;try{done=document.execCommand('copy')}catch{}
   message(done?'HTML copied.':'Code selected. Tap Copy or save the text file.',!done)
  }
 }
 function commit(){
  if(!app.buttons){mark();app.buttons=m}
  if(saveProject())message('Project saved with the editable menu.')
 }
 async function run(a,v){
  const b=selected(),i=Number(v);
  if(a==='exit')return Home.main();
  if(a==='jump'){const panel=$f(v==='html'?'.fbCode':v==='hosting'?'.fbFolder':'.fbControls');if(panel){if(v==='hosting')panel.open=true;panel.scrollIntoView({block:'start'})}return}
  if(a==='collection'){
   const icon=sample().icon;
   collection=v; picked=Math.max(0,sets[collection].findIndex(t=>t.icon===icon));
   layout(true);return
  }
  if(a==='clearSearch'){keyword='';$f('[data-bind=searchCatalog]').value='';searchCatalog();return}
  if(a==='sample'){picked=i;searchCatalog();return}
  if(a==='insertPreset'||a==='replacePreset')return choosePreset(a==='replacePreset');
  if(a==='useSet')return useCollection();
  if(a==='restoreStock'){
   if(!stockURL(b))return;
   mark();b.src=stockURL(b);b.stale=false;layout(true);message('GitHub image link restored.');return
  }
  if(a==='mode'||a==='edit'||a==='publish'||a==='nextMenu'){
   if(v==='catalog'&&mode!=='catalog')initCatalog();
   mode=a==='mode'?v:a==='edit'?'design':a==='publish'?'html':'menu';lastEdit='';layout();return;
  }
  if(a==='undo'||a==='redo')return step(a==='redo');
  if(a==='save')return commit();
  if(a==='choose')return pick(i);
  if(a==='needDest'){pick(i);$f('[data-bind=dest]').focus();message('Enter a destination URL to make this button clickable.');return}
  if(a==='fix'){
   const next=m.items.findIndex(b=>links.issue(b,text));pick(next);
   if(!selected().label.trim()){mode='design';layout();$f('[data-bind=label]').focus()}
   else $f('[data-bind='+(!links.valid(selected().dest)?'dest':'src')+']').focus();
   return
  }
  if(a==='prev'||a==='next')return pick(idx+(a==='prev'?-1:1));
  if(a==='quickSource'){quickSource=v;layout(true);return}
  if(['add','duplicate','quick'].includes(a))return add(v,a==='duplicate');
  if(a==='remove'&&m.items.length>1){mark();m.items.splice(idx,1);pick(idx);return message('Button removed. Undo restores it.')}
  if(a==='up'||a==='down'){
   const next=idx+(a==='up'?-1:1);if(!m.items[next])return;mark();m.items.splice(next,0,m.items.splice(idx,1)[0]);return pick(next)
  }
  if(a==='allStyle'){
   mark();for(const item of m.items)setArt(item,{style:b.style,palette:b.palette,font:b.font,color:b.color,w:b.w,h:b.h,arrow:b.arrow,edge:b.edge,size:b.size});
   repaint();message('Appearance applied to all '+m.items.length+' buttons.');return
  }
  if(a==='reset'){
   mark();const {src,dest,stale,...defaults}=make(b.icon,b.label);setArt(b,defaults);layout(true);return
  }
  if(['style','tone','icon'].includes(a)){mark();setArt(b,{[a==='tone'?'palette':a]:v});repaint();return}
  if(a==='showStyles'){
   const on=$f('.fbStyleGrid').classList.toggle('showAll');
   $f('[data-f=showStyles] span').textContent=on?'Collapse':'Show all '+Object.keys(art.styles).length;
   if(!on)$f('.fbCard.isOn')?.scrollIntoView({block:'nearest',inline:'nearest'});
   return;
  }
  if(a==='light'){look=look==='dark'?'light':'dark';layout(true);return}
  if(a==='device'){frame=v;layout(true);return}
  if(a==='columns'||a==='alignment'){mark();if(a==='columns')m.cols=i;else m.align=v;layout(true);return}
  if(a==='type'){text=v==='text';layout(true);return}
  if(a==='scope'){solo=v==='single';layout(true);return}
  if(a==='confirmImage'){mark();b.stale=false;repaint();return}
  if(a==='fill'){
   const base=links.folder(m.folder);
   const paths=m.items.map(t=>base+links.filename(t));if(!paths.every(links.valid))throw Error('Use a shorter folder URL.');
   mark();m.items.forEach((t,i)=>{t.src=paths[i];t.stale=false});layout(true);message('Filled '+paths.length+' image links. Check that the PNGs are uploaded.');return
  }
  if(a==='png'){
   const t={...b};download(await getPic(t),links.filename(t));message('Saved '+t.w+' × '+t.h+' PNG.');return
  }
  if(a==='zip')return bundle();
  if(a==='copy')return copy();
  if(a==='source')download(new Blob([$f('#fbOut').value],{type:'text/plain;charset=utf-8'}),'Frostbite-Torn-HTML.txt');
 }
 host.addEventListener('click',e=>{
  const x=e.target.closest('[data-f]');if(!x||x.disabled)return;
  run(x.dataset.f,x.dataset.val||'').catch(err=>message(err.message||'Try that again.',true));
 });
 host.addEventListener('input',e=>{
  const el=e.target,k=el.dataset.bind;if(!k)return;
  let value=el.type==='range'?+el.value:el.type==='checkbox'?el.checked:el.value;
  if(k==='item')return pick(+value);
  if(k==='searchCatalog'){keyword=value;searchCatalog();return}
  if(el.type==='range')el.closest('label').querySelector('output').textContent=value+el.dataset.unit;
  mark(k+idx);
  if(['folder','width','gap'].includes(k))m[k]=value;
  else if(['src','dest'].includes(k)){selected()[k]=value;if(k==='src')selected().stale=false}
  else setArt(selected(),{[k]:value});
  cancelAnimationFrame(queued);queued=requestAnimationFrame(repaint)
 });
 host.addEventListener('toggle',e=>{
  if(e.target.matches('.fbAdvance'))advanced=e.target.open;
  if(e.target.matches('.fbFolder'))folderOpen=e.target.open;
 },true);
 host.addEventListener('keydown',e=>{
  const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(mod&&k==='s'){e.preventDefault();try{commit()}catch(err){message(err.message,true)}}
  if(mod&&['z','y'].includes(k)&&!e.target.matches('input,textarea,select')){e.preventDefault();step(e.shiftKey||k==='y')}
  if(e.target.matches('[role=button]')&&[' ','Enter'].includes(e.key)){e.preventDefault();e.target.click()}
 });
 host.addEventListener('close',()=>{if(host.open)return;clearTimeout(timer);cancelAnimationFrame(queued);host.replaceChildren();lastToken='';status()});
 window.addEventListener('resize',()=>{if(host.open)updateList()});

 function assignImages(urls,artKey){
  if(!host.open)return 0;
  const matched=m.items.filter(b=>{
    const url=urls.get(artKey(b));
    return url&&(b.src!==url||b.stale);
  });
  if(!matched.length)return 0;
  mark();
  for(const b of matched){b.src=urls.get(artKey(b));b.stale=false}
  layout(true);
  return matched.length
 }
 function returnToView(v){
  if(!host.open||!v||!['menu','design','catalog','html'].includes(v.mode))return;
  if(!Number.isInteger(v.idx)||v.idx<0||v.idx>=m.items.length)return;
  idx=v.idx;mode=v.mode;
  if(mode==='catalog')initCatalog();
  layout()
 }
 return {open,read,seed,assignImages,png:getPic,
  viewDetails:()=>({mode,idx}),returnToView,
  selectedArt:()=>({...(mode==='catalog'?sample():selected())}),
  currentMenu:()=>deep(m)};
})();

;
// The newsletter uses the compact paragraph and span markup from the Frostbite Page Builder.
// The saved project holds text and settings. Output, previews and PNGs are rebuilt from those fields.
const News=(()=>{
 'use strict';
 const root=$('news'),q=selector=>root.querySelector(selector);
 const banner='https://raw.githubusercontent.com/iiSatomi/torn-scripts/frostbite-newsletter-assets/Frostbite_Newsletter_Banner.jpg';
 const tone={Glacier:'#9edcff',Aurora:'#80efce',Violet:'#d2afff',Gold:'#ffe08a',Crimson:'#ffadb7',Rose:'#ffb6e1',Silver:'#d2e0ed'};
 const max={faction:65,title:130,byline:90,intro:2500,sign:400,motto:160,heading:110,body:6000,link:120,url:2048};
 const chunk=(heading='',body='',color='Auto',link='',url='')=>({heading,body,color,link,url});
 function template(kind='bulletin'){
  const base={faction:'THE FROSTBITE',title:'FACTION NEWS',byline:'Satomi',intro:'Hey everyone!',sign:'Stay Frosty!\n- Satomi',motto:'COLD HEARTS | SHARP MINDS | DEADLY FORCE',palette:'Glacier',banner:true,menu:'off',sections:[]};
  if(kind==='empty')return {...base,title:'',byline:'',intro:'',sections:[chunk()]};
  if(kind==='war')return {...base,title:'WEEKLY WAR UPDATE',byline:'DECEMBER 2026 | SATOMI',intro:'Hey everyone! Thanks for taking the time to vote on weekly wars. Of the 23 members who voted, 17 supported weekly wars in some form.',
   sections:[
    chunk('POLL RESULTS','Yes, regardless  -  12 votes (52.17%)\nYes, loss only  -  5 votes (21.74%)\nNo  -  6 votes (26.09%)'),
    chunk('WHAT CHANGES','We aim to war weekly when a negotiator is available and we can agree on terms. Some weeks we may have to skip.\n\n**Participation is completely optional when terms are agreed.**','Aurora'),
    chunk('YOUR FEEDBACK','The poll was anonymous. If you voted no and feel comfortable sharing your concerns, please message me privately. I would like to hear how weekly wars might affect your training, schedule or time with the faction.','Gold')
   ]};
  return {...base,sections:[
   chunk('FACTION CHECK-IN','Which part of faction life would you like to hear more about? Send me a message with your ideas for our next issue.'),
   chunk('TRAINING & OCs','If you need help choosing a gym stat or finding an organized crime role, ask in faction chat. Tell us **what you want to achieve** so we can help.','Aurora'),
   chunk('MEMBER SPOTLIGHT','Know someone who deserves a shout-out? Tell me their name and what they did for the faction.','Gold')
  ]};
 }
 function read(v){
  const ok=x=>{if(!x)throw Error('Invalid newsletter data. Choose a Frostbite project.')};
  const str=(o,k)=>{const s=o[k];ok(typeof s==='string'&&s.length<=max[k]&&!/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(s));return s};
  const pick=(o,keys)=>Object.fromEntries(keys.map(k=>[k,str(o,k)]));
  ok(v&&typeof v.palette==='string'&&Object.hasOwn(tone,v.palette)&&typeof v.banner==='boolean'&&['off','image','text'].includes(v.menu)&&Array.isArray(v.sections)&&v.sections.length>=1&&v.sections.length<=24);
  return {...pick(v,['faction','title','byline','intro','sign','motto']),palette:v.palette,banner:v.banner,menu:v.menu,sections:v.sections.map(o=>{
   ok(o&&typeof o.color==='string'&&(o.color==='Auto'||Object.hasOwn(tone,o.color)));
   return {...pick(o,['heading','body','link','url']),color:o.color};
  })};
 }
 let data,index,view,viewport,history,future,prev,prevTime,delay,paintId=0,readyMenu=null;
 const current=()=>data.sections[index];
 const arr=(k)=>data[k].trim();
 const palettes=Object.keys(tone);
 function state(){return {v:deep(data),index}}
 function change(k=''){
  const now=Date.now();
  if(!k||prev!==k||now-prevTime>900){history.push(state());if(history.length>60)history.shift()}
  prev=k;prevTime=now;future=[];
  track(k?'newsletter-'+k:'');app.news=data;historyButtons();
 }
 function apply(redo){
  const from=redo?future:history;
  if(!from.length)return;
  (redo?history:future).push(state());const item=from.pop();track();app.news=data=item.v;index=item.index;prev='';
  dirty=JSON.stringify(app)!==savedState;status();render(true);
 }
 function toast(msg,fail=false){
  const t=q('.nwToast');if(!t)return;
  t.textContent=msg;t.classList.toggle('bad',fail);t.hidden=false;clearTimeout(delay);
  delay=setTimeout(()=>t.hidden=true,fail?6000:2800)
 }
 function issues(){
  if(!data.title.trim())return 'Add a newsletter title.';
  for(const [j,s] of data.sections.entries()){
   if((s.link.trim()||s.url.trim())&&!ButtonLinks.valid(s.url))return 'Section '+(j+1)+' needs a valid HTTPS link or empty link fields.';
  }
  if(data.menu!=='off'){
   if(!app.buttons?.items?.length)return 'Create a menu in Buttons first or choose No menu.';
   for(const [i,b] of app.buttons.items.entries()){
    const why=ButtonLinks.issue(b,data.menu==='text');
    if(why)return 'Button '+(i+1)+' needs attention in Menu builder. '+why+'.';
   }
  }
  return '';
 }
 function blocks(){
  const out=[],accent=tone[data.palette],put=(type,s,c)=>{s=s.trim();if(s)out.push({type,s,c})};
  const body=s=>s.trim().split(/\n\s*\n/g).forEach(part=>put('body',part));
  if(data.banner)out.push({type:'banner'});
  put('title',data.title,accent);
  put('byline',[arr('faction'),arr('byline')].filter(Boolean).join(' | '),'#cbdaeb');
  body(data.intro);
  for(const s of data.sections){
   const color=tone[s.color]||accent;
   put('section',s.heading,color);body(s.body);
   if(ButtonLinks.valid(s.url))out.push({type:'link',s:s.link.trim()||s.url.trim(),url:s.url.trim(),c:color});
  }
  if(data.sign.trim())data.sign.trim().split('\n').forEach((s,i)=>put(i?'name':'sign',s,i?'#cae8ff':accent));
  if(data.menu!=='off'&&app.buttons?.items?.length&&!app.buttons.items.some(b=>ButtonLinks.issue(b,data.menu==='text')))out.push({type:'menu'});
  put('motto',data.motto,'#cbdaeb');
  return out;
 }
 const text=s=>esc(s).replace(/\n/g,'<br />');
 const rich=s=>text(s).replace(/\*\*([^*<>]+)\*\*/g,'<strong>$1</strong>');
 const sizes={title:[23,9,4,1.2],byline:[12,0,16,1.35],body:[15,0,10,1.5],section:[19,16,7,1.2],link:[15,2,11,1.4],sign:[18,16,1,1.4],name:[15,0,6,1.35],motto:[11,14,0,1.35]};
 const centered=t=>['title','byline','motto'].includes(t);
 function source(preview=false){
  return blocks().map(({type:t,s,c,url})=>{
   if(t==='banner')return '<p style="margin:0 0 10px;text-align:center;"><img src="'+(preview?A.newsBanner:banner)+'" alt="Frostbite faction banner" style="max-width:100%;height:auto;" /></p>';
   if(t==='menu')return preview?'<div class="nwMenu"></div>':ButtonLinks.html(app.buttons,data.menu==='text');
   const [size,before,after,lh]=sizes[t];
   const st='margin:'+before+'px 0 '+after+'px;'+(centered(t)?'text-align:center;':'')+'line-height:'+lh+';overflow-wrap:anywhere;';
   const colored='<span style="color:'+c+';font-size:'+size+'px;"><strong>'+text(s)+'</strong></span>';
   const part=t==='body'?rich(s):t==='link'?'<a href="'+esc(url)+'"'+(preview?' target="_blank" rel="noreferrer noopener"':'')+'>'+colored+'</a>':colored;
   return '<p style="'+st+'">'+part+'</p>'
  }).join('\n')
 }
 function html(){const issue=issues();if(issue)throw Error(issue);return source()}
 function btn(a,t='',icon='',cl='',v='',label='',disabled=false){
  return '<button type="button" class="'+cl+'" data-nw="'+a+'" data-pick="'+esc(v)+'" '+(label?'aria-label="'+esc(label)+'" title="'+esc(label)+'"':'')+(disabled?' disabled':'')+'>'+(icon?ic(icon,17):'')+(t?'<span>'+esc(t)+'</span>':'')+'</button>'
 }
 function field(label,body){return '<label class="nwField"><span>'+label+'</span>'+body+'</label>'}
 const small=s=>'<p class="nwSmall">'+esc(s)+'</p>';
 function input(k,name,rows=0,ph='',sec=false){
  const val=(sec?current():data)[k],attrs='data-field="'+k+'" maxlength="'+max[k]+'" placeholder="'+esc(ph)+'" '+(sec?'data-sec="1"':'');
  return field(name,rows?'<textarea rows="'+rows+'" '+attrs+'>'+esc(val)+'</textarea>':'<input type="'+(k==='url'?'url':'text')+'" '+attrs+' value="'+esc(val)+'">');
 }
 function select(k,name,items,value,sec=false){
  return field(name,'<select data-field="'+k+'" '+(sec?'data-sec="1"':'')+'>'+Object.entries(items).map(([v,t])=>'<option value="'+esc(v)+'"'+(v===value?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select>');
 }
 function head(){
  return '<div class="nwTop">'+btn('exit','Main menu','House','nwHome mainMenu')+'<div class="nwBrand"><img alt="" src="'+A.logo+'"><strong>Newsletter</strong></div><div class="nwActions"><button type="button" data-publish="image" class="fpCloud" title="Save to GitHub" aria-label="Save to GitHub"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 17A4.5 4.5 0 0 1 5 8a7 7 0 0 1 13.4 1A4.2 4.2 0 0 1 19 17M12 21V10m-4 4 4-4 4 4"/></svg><span>Publish</span></button>'+btn('undo','','Undo2','','','Undo newsletter edit')+btn('redo','','Redo2','','','Redo newsletter edit')+btn('save','Save','Save','nwSave','','Save editable project')+btn('copy','Copy HTML','Copy','nwCopy','','Copy Torn HTML')+'</div></div>'+
   '<div class="nwTabs">'+[['edit','Write','Pencil'],['preview','Preview','Eye'],['code','Torn HTML','Code2']].map(([k,s,i])=>btn('view',s,i,'',k)).join('')+'</div>';
 }
 function templateSwitch(){
  return '<div class="nwFormHead"><h2>Newsletter</h2><select aria-label="Start from a template" data-template><option value="">Templates</option><option value="bulletin">Faction news</option><option value="war">Weekly war update</option><option value="empty">Blank issue</option></select></div>';
 }
 function appearance(){
  return '<div class="nwField"><span>Accent <b class="nwTone">'+data.palette+'</b></span><div class="nwTones">'+palettes.map(k=>'<button data-nw="tone" data-pick="'+k+'" aria-pressed="'+(k===data.palette)+'" aria-label="'+k+'" title="'+k+'" style="--swatch:'+Outpost.colors[k][0]+'">'+(k===data.palette?ic('Check',16):'')+'</button>').join('')+'</div></div>'+
   '<label class="nwCheck"><input type="checkbox" data-field="banner" '+(data.banner?'checked':'')+'> Include Frostbite banner</label>'
 }
 function sectionNav(){
  return '<div class="nwSplit"><h3>Sections <small>'+data.sections.length+'</small></h3>'+btn('add','Add section','Plus','soft','','',data.sections.length>=24)+'</div><div class="nwSections">'+data.sections.map((s,i)=>'<button data-nw="section" data-pick="'+i+'" aria-pressed="'+(index===i)+'"><b>'+(i+1)+'</b><span>'+esc(s.heading||'Untitled section')+'</span>'+ic(i===index?'Pencil':'ChevronRight',14)+'</button>').join('')+'</div>'
 }
 function sectionForm(){
  const item=current();
  return '<div class="nwSplit"><h3>Section '+(index+1)+'</h3><div class="nwMove">'+btn('up','','ArrowUp','','','Move section up',index===0)+btn('down','','ArrowDown','','','Move section down',index===data.sections.length-1)+btn('duplicate','','Copy','','','Duplicate section',data.sections.length>=24)+btn('remove','','Trash2','danger','','Remove section',data.sections.length===1)+'</div></div>'+
  input('heading','Heading',0,'Optional heading',true)+select('color','Heading color',Object.fromEntries(['Auto',...palettes].map(c=>[c,c==='Auto'?'Match accent':c])),item.color,true)+input('body','Paragraphs',5,'Enter the details for this section.',true)+
  small('Leave a blank line for a new paragraph. Wrap words in **double asterisks** for bold text.')+
  '<details class="nwLink" '+(item.link||item.url?'open':'')+'><summary>Section link</summary><div>'+input('link','Link label',0,'Read the guide',true)+input('url','Destination URL',0,'https://www.torn.com/…',true)+'</div></details>'
 }
 function form(){
  return '<div class="nwForm"><div class="nwGroup">'+templateSwitch()+input('title','Title',0,'What’s new this week?')+input('faction','Faction name')+input('byline','Date and byline',0,'Month | Author')+appearance()+input('intro','Introduction',2,'Hey everyone!')+'</div>'+
   '<div class="nwGroup nwNav">'+sectionNav()+'</div><div class="nwGroup nwSection">'+sectionForm()+'</div><div class="nwGroup"><h3>Sign-off</h3>'+input('sign','Closing',2)+input('motto','Footer')+select('menu','Include menu',{off:'No menu',image:'Image buttons',text:'Text links'},data.menu)+small('Uses the menu saved in Buttons. Add destinations there before sharing.')+'</div></div>';
 }
 function work(){
  return '<div class="nwWork"><div class="nwBar"><div class="nwModes">'+btn('view','Preview','Eye','','preview')+btn('view','Torn HTML','Code2','','code')+'</div><div class="nwResize">'+btn('width','Phone','Smartphone','','phone')+btn('width','Wide','Monitor','','wide')+'</div><small id="nwCount"></small></div>'+
   '<div class="nwPaperWrap"><article class="nwPaper"></article></div>'+
   '<div class="nwCodeBox"><h3>Torn HTML</h3>'+small('Paste the code into Torn’s { } source editor. Test the links in a message before sharing.')+'<textarea id="nwCode" aria-label="Generated Torn HTML" readonly spellcheck="false"></textarea></div>'+
   '<div class="nwBottom">'+btn('png','PNG','ImageDown','light','','Download newsletter PNG')+btn('download','HTML','Download','light','','Download Torn HTML')+btn('copy','Copy HTML','Copy','primary','','Copy Torn HTML')+'</div></div>';
 }
 function render(keep=false){
  const pos=keep?q('.nwForm')?.scrollTop||0:0;
  root.innerHTML=head()+'<div class="nwWarning" hidden role="status"></div><div class="nwBody">'+form()+work()+'</div><div class="nwToast" hidden role="status"></div>';
  q('.nwForm').scrollTop=pos;
  historyButtons();refresh();display()
 }
 function historyButtons(){
  if(!q('[data-nw=undo]'))return;
  q('[data-nw=undo]').disabled=!history.length;q('[data-nw=redo]').disabled=!future.length
 }
 function display(){
  root.dataset.view=view;root.dataset.width=viewport;
  root.querySelectorAll('[data-nw=view],[data-nw=width]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.pick===(el.dataset.nw==='view'?view:viewport)));
 }
 function renderMenu(mark){
  const el=q('.nwMenu');if(!el)return;
  if(data.menu==='text'){
   el.innerHTML=ButtonLinks.html(app.buttons,true);for(const a of el.querySelectorAll('a')){a.target='_blank';a.rel='noopener noreferrer'}return
  }
  const m=app.buttons;el.style.textAlign=m.align;
  const cacheKey=JSON.stringify(m);
  if(!readyMenu||readyMenu.key!==cacheKey)readyMenu={key:cacheKey,pics:m.items.map(async b=>{const cv=document.createElement('canvas');await ButtonArt.render(cv,b);return cv.toDataURL('image/png')})};
  m.items.forEach((b,j)=>{
   if(j)el.append(j%m.cols===0?document.createElement('br'):document.createTextNode(' '));
   const a=document.createElement('a');a.href=b.dest.trim();a.target='_blank';a.rel='noopener noreferrer';
   const i=new Image();i.alt=b.label;i.style.cssText='width:'+m.width+'px;max-width:100%;height:auto;vertical-align:middle;margin:'+m.gap+'px 0';
   a.append(i);el.append(a);
   readyMenu.pics[j].then(src=>{if(mark===paintId)i.src=src}).catch(()=>{if(mark===paintId)toast('An image preview could not load.',true)})
  })
 }
 function refresh(){
  const issue=issues(),st=q('.nwWarning'),output=issue?'':source();st.textContent=issue;st.hidden=!issue;
  const paper=q('.nwPaper');
  paper.innerHTML=source(true);renderMenu(++paintId);
  q('#nwCode').value=output;
  q('#nwCount').textContent=output.length?output.length.toLocaleString()+' characters':'Draft';
  root.querySelectorAll('[data-nw=copy],[data-nw=download],[data-nw=png]').forEach(b=>b.disabled=!!issue);
  const el=q('.nwSections button[aria-pressed=true] span');if(el)el.textContent=current().heading||'Untitled section'
 }
 // Keep copy and image exports in the same block order. Draw only embedded artwork.
 async function picture(asBlob=false){
  if(issues())throw Error(issues());
  const rows=blocks(),buttons=deep(app.buttons||null),imgMode=data.menu==='image',file=name();
  const w=600,pad=24,inner=w-2*pad,cv=document.createElement('canvas'),c=cv.getContext('2d');
  let y=0;
  const draws=[];
  function place(image,x,iw,ih){
   const v=y;draws.push(()=>c.drawImage(image,x,v,iw,ih))
  }
  function row(words,size,height,mid,color){
   let x=mid?(w-words.reduce((sum,it)=>sum+it.w,0))/2:pad;
   const v=y;draws.push(()=>{
    c.fillStyle=color||'#edf4ff';c.textBaseline='middle';
    for(const part of words){c.font=part.font;c.fillText(part.s,x,v+height*.5);x+=part.w}
   });y+=height
  }
  function line(s,size,ratio,mid,color,body){
   const height=Math.round(size*ratio);
   let words=[],used=0;
   const push=()=>{while(words.length&&words[words.length-1].s.trim()==='')words.pop();row(words,size,height,mid,color);words=[];used=0};
   for(const part of (body?s.split(/(\*\*[^*]+\*\*)/g):[s])){
    const bold=body&&/^\*\*[^*]+\*\*$/.test(part);
    const font=(bold||!body?'700 ':'400 ')+size+'px Arial, sans-serif';c.font=font;
    const add=str=>{
     const len=c.measureText(str).width;
     if(used+len>inner&&words.length)push();
     if(!words.length&&!str.trim())return;
     words.push({font,s:str,w:len});used+=len
    };
    for(const token of (bold?part.slice(2,-2):part).split(/(\s+)/)){
     if(c.measureText(token).width>inner)for(const ch of token)add(ch);else add(token)
    }
   }
   push()
  }
  if(rows[0]?.type!=='banner')y=22;
  for(const {type:t,s,c:color} of rows){
   if(t==='banner'){
    const image=new Image();image.src=A.newsBanner;await image.decode();
    const h=w*image.height/image.width;place(image,0,w,h);y+=h+9;continue
   }
   if(t==='menu'){
    if(!imgMode){
     line(buttons.items.map(b=>b.label).join('   /   '),15,1.45,true,'#a4e6ff');continue
    }
    const across=Math.max(1,Math.min(buttons.cols,Math.floor((inner+4)/(buttons.width+4))));
    for(let i=0;i<buttons.items.length;i+=buttons.cols){
     const group=buttons.items.slice(i,i+buttons.cols);
     for(let b=0;b<group.length;b+=across){
      const run=group.slice(b,b+across),total=run.length*(buttons.width+4)-4;
      let x=buttons.align==='left'?pad:buttons.align==='right'?w-pad-total:(w-total)/2;
      let h=0;y+=buttons.gap;
      for(const item of run){const tile=document.createElement('canvas');await ButtonArt.render(tile,item);const ih=buttons.width*tile.height/tile.width;place(tile,x,buttons.width,ih);x+=buttons.width+4;h=Math.max(h,ih)}
      y+=h+buttons.gap
     }
    }
    continue
   }
   const [size,before,after,lh]=sizes[t];y+=before;
   for(const lineText of s.split('\n'))line(lineText,size,lh,centered(t),color,t==='body');
   y+=after
  }
  y=Math.ceil(y+26);
  const zoom=Math.min(2,Math.sqrt(15000000/(w*y)),15000/y);
  if(zoom<1)throw Error('This issue is too long for one readable PNG. Shorten the newsletter or export the HTML.');
  cv.width=Math.ceil(w*zoom);cv.height=Math.ceil(y*zoom);c.scale(zoom,zoom);
  const bg=c.createLinearGradient(0,0,0,y);bg.addColorStop(0,'#0c2c48');bg.addColorStop(1,'#06182c');c.fillStyle=bg;c.fillRect(0,0,w+1,y+1);
  for(const fn of draws)fn();
  const png=await new Promise(resolve=>cv.toBlob(resolve,'image/png'));
  if(asBlob)return png;
  download(png,file+'.png');toast('PNG downloaded. Use HTML for clickable links.')
 }
 function name(){return 'Frostbite-'+(data.title.trim().replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,68)||'Newsletter')}
 async function copy(){
  const body=html();
  try{await navigator.clipboard.writeText(body);toast('HTML copied. Paste into Torn’s { } source editor.')}
  catch{
   view='code';display();const el=q('#nwCode');el.focus();el.select();el.setSelectionRange(0,body.length);
   let done=false;try{done=document.execCommand('copy')}catch{}
   toast(done?'HTML copied.':'Select Copy or download the HTML file.',!done)
  }
 }
 function focusSection(add=false){
  const panel=q('.nwSection');panel.scrollIntoView({block:'nearest'});
  if(add)panel.querySelector('input').focus({preventScroll:true})
 }
 function editSection(a,v){
  if(a==='section')index=Number(v);
  else{
   if(['duplicate','add'].includes(a)&&data.sections.length>=24)return;
   change();
   if(a==='up'||a==='down'){
    const next=index+(a==='up'?-1:1);if(!data.sections[next])return;
    data.sections.splice(next,0,data.sections.splice(index,1)[0]);index=next;
   }else if(a==='remove'&&data.sections.length>1){data.sections.splice(index,1);index=Math.min(index,data.sections.length-1)}
   else if(a==='duplicate'){data.sections.splice(index+1,0,deep(current()));index++}
   else if(a==='add'){data.sections.push(chunk());index=data.sections.length-1}
  }
  render(true);focusSection(a==='add');if(a==='remove')toast('Section removed. Undo restores it.')
 }
 async function run(a,v){
  if(a==='exit')return Home.main();
  if(a==='view'){view=v;return display()}
  if(a==='width'){viewport=v;return display()}
  if(a==='undo'||a==='redo')return apply(a==='redo');
  if(a==='save'){
   if(!app.news)change();
   if(saveProject())toast('Saved this newsletter in your editable project.');return
  }
  if(a==='tone'){change();data.palette=v;return render(true)}
  if(a==='copy')return copy();
  if(a==='png')return picture();
  if(a==='download'){download(new Blob([html()],{type:'text/html;charset=utf-8'}),name()+'.html');return toast('Torn HTML downloaded.')}
  return editSection(a,v)
 }
 function open(){
  if(root.open)return;
  data=app.news||template();index=0;view='edit';viewport='wide';prev='';prevTime=0;history=[];future=[];readyMenu=null;
  root.showModal();render()
 }
 root.addEventListener('click',ev=>{
  const btn=ev.target.closest('[data-nw]');if(!btn||btn.disabled)return;
  run(btn.dataset.nw,btn.dataset.pick).catch(e=>toast(e.message||'Could not complete this action.',true))
 });
 root.addEventListener('input',ev=>{
  const t=ev.target,k=t.dataset.field;if(!k)return;
  change((t.dataset.sec?index+'-':'')+k);
  const item=t.dataset.sec?current():data;item[k]=t.type==='checkbox'?t.checked:t.value;refresh()
 });
 root.addEventListener('change',ev=>{
  const el=ev.target;if(!el.hasAttribute('data-template')||!el.value)return;
  const choice=el.value;el.value='';
  if(app.news&&!confirm('Replace the newsletter with this template? Undo can restore your current issue.'))return;
  change();app.news=data=template(choice);index=0;render()
 });
 root.addEventListener('keydown',ev=>{
  if(!(ev.metaKey||ev.ctrlKey))return;
  const k=ev.key.toLowerCase();if(k==='s'){ev.preventDefault();run('save').catch(e=>toast(e.message,true))}
  else if(['z','y'].includes(k)&&!ev.target.matches('input,textarea,select')){ev.preventDefault();apply(ev.shiftKey||k==='y')}
 });
 root.addEventListener('close',()=>{if(root.open)return;root.replaceChildren();history=[];future=[];readyMenu=null;paintId++;clearTimeout(delay);lastToken='';status()});
 return {open,read,html,png:()=>picture(true),title:()=>data.title,issue:()=>deep(data)};
})();

;
const Grid=(()=>{
 'use strict';
 const root=document.getElementById('grid'),q=s=>root.querySelector(s),colors=Outpost.colors,keys=['roster','war','oc','blank'];
 const maxR=500,maxC=26,maxText=1000,maxTotal=900000;
 const templates={
  roster:['Faction roster','Roster','Glacier',['Member','Torn ID','Rank','Role','Time zone','Availability','Notes']],
  war:['War report','War report','Crimson',['Member','War hits','Chain hits','Total hits','Assists','Notes']],
  oc:['Organized crimes','OC signups','Aurora',['Member','Crime','Level','Role','CPR','Status','Notes']],
  blank:['Untitled spreadsheet','Blank','Violet',null]
 };
 const chr=n=>String.fromCharCode(65+n),cellId=(r,c)=>chr(c)+(r+1),numPattern=/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
 const number=v=>typeof v==='number'||(typeof v==='string'&&numPattern.test(v)&&v.replace(/[.\-]/g,'').length<16);
 let state,r=0,c=0,prev=[],next=[],tag='',last=0,timer,live,revision=0,artSeq=0;
 function fresh(id){
  const [title,,palette,head]=templates[id];
  const rows=Array.from({length:id==='war'?14:24},(_,i)=>{
   const row=Array(head?.length||8).fill('');
   if(i===0&&head)return [...head];
   if(id==='war'){
    if(i===13)return ['Total','=SUM(B2:B13)','=SUM(C2:C13)','=SUM(D2:D13)','=SUM(E2:E13)',''];
    row[3]='=B'+(i+1)+'+C'+(i+1)
   }
   return row
  });
  return {title,palette,header:!!head,rows}
 }
 function init(){return {active:'roster',sheets:Object.fromEntries(keys.map(id=>[id,fresh(id)]))}}
 function read(v){
  function test(x){if(!x)throw Error('The spreadsheet data is invalid. Check sheet sizes and cell values.')}
  test(v&&keys.includes(v.active)&&v.sheets);
  const out={active:v.active,sheets:{}};
  for(const k of keys){
   const s=v.sheets[k];test(s&&typeof s.title==='string'&&s.title.length<=90&&typeof s.palette==='string'&&Object.hasOwn(colors,s.palette)&&typeof s.header==='boolean');
   test(Array.isArray(s.rows)&&s.rows.length&&s.rows.length<=maxR);
   const w=s.rows[0]?.length;let length=0;test(w&&w<=maxC);
   const rows=s.rows.map(a=>{test(Array.isArray(a)&&a.length===w);return a.map(x=>{test(typeof x==='string'&&x.length<=maxText&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x));length+=x.length;return x})});
   test(length<=maxTotal);out.sheets[k]={title:s.title,palette:s.palette,header:s.header,rows}
  }
  return out
 }
 const sheet=()=>state.sheets[state.active],rows=()=>sheet().rows,nr=()=>rows().length,nc=()=>rows()[0].length;
 const clean=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'');
 const format=x=>typeof x==='number'?String(+x.toPrecision(13)):x;
 const countChars=matrix=>matrix.reduce((n,row)=>n+row.reduce((n,x)=>n+x.length,0),0);
 function evaluate(matrix){
  // Only arithmetic, A1 references and the aggregate names below enter this parser.
  const R=matrix.length,C=matrix[0].length,cache=new Map(),active=new Set(),values=[],errors=new Set();
  const fail=msg=>{throw Error(msg)},coord=s=>[+s.slice(1)-1,s.charCodeAt(0)-65];
  let work=0;
  function getValue(y,x){
   if(++work>500000)fail('#LIMIT!');
   if(y<0||x<0||y>=R||x>=C)fail('#REF!');
   const key=y*C+x;
   if(active.has(key))fail('#CYCLE!');
   if(active.size>80)fail('#LIMIT!');
   if(cache.has(key))return cache.get(key);
   const raw=matrix[y][x];
   if(raw[0]!=='=')return raw.startsWith("'")?raw.slice(1):number(raw)?Number(raw):raw;
   active.add(key);
   try{
    const value=parse(raw.slice(1));
    if(!Number.isFinite(value))fail('#NUM!');
    cache.set(key,value);return value
   }finally{active.delete(key)}
  }
  function parse(s){
   if(s.length>300)fail('#LIMIT!');
   if(s.includes('#REF!'))fail('#REF!');
   const expr=s.toUpperCase().trim(),tokens=expr.match(/[A-Z]+[0-9]*|(?:\d+\.?\d*|\.\d+)|[()+*/,:-]|\s+|./g)?.filter(k=>k.trim())||[];
   let at=0;
   const peek=()=>tokens[at],take=()=>tokens[at++],expect=x=>{if(take()!==x)fail('#ERROR!')};
   const ref=t=>/^[A-Z][1-9]\d{0,2}$/.test(t);
   function factor(){
    let t=take();
    if(!t)fail('#ERROR!');
    if(t==='-')return -factor();if(t==='+')return factor();
    if(t==='('){const v=sum();expect(')');return v}
    if(ref(t)){
     const v=getValue(...coord(t));
     if(v==='')return 0;
     if(typeof v!=='number')fail('#VALUE!');
     return v
    }
    if(/^\d|^\./.test(t)&&Number.isFinite(+t))return +t;
    if(!['SUM','AVERAGE','MIN','MAX','COUNT'].includes(t))fail('#ERROR!');
    expect('(');const nums=[];
    for(;;){
     if(ref(peek())&&tokens[at+1]===':'){
      const [a,b]=coord(take());take();if(!ref(peek()))fail('#REF!');
      const [d,e]=coord(take());
      if(Math.max(a,d)>=R||Math.max(b,e)>=C)fail('#REF!');
      for(let y=Math.min(a,d);y<=Math.max(a,d);y++)for(let x=Math.min(b,e);x<=Math.max(b,e);x++){
       const v=getValue(y,x);if(typeof v==='number')nums.push(v)
      }
     }else nums.push(sum());
     if(peek()!==',')break;take()
    }
    expect(')');
    const total=nums.reduce((a,b)=>a+b,0);
    if(t==='COUNT')return nums.length;if(t==='SUM')return total;
    if(t==='AVERAGE'){if(!nums.length)fail('#DIV/0!');return total/nums.length}
    return nums.length?nums.reduce(t==='MAX'?(a,b)=>Math.max(a,b):(a,b)=>Math.min(a,b)):0
   }
   function product(){let a=factor();while(['*','/'].includes(peek())){const op=take(),b=factor();if(op==='/'&&b===0)fail('#DIV/0!');a=op==='*'?a*b:a/b}return a}
   function sum(){let a=product();while(['+','-'].includes(peek())){const op=take(),b=product();a=op==='+'?a+b:a-b}return a}
   const result=sum();if(at!==tokens.length)fail('#ERROR!');return result
  }
  for(let y=0;y<R;y++)values.push(matrix[y].map((t,x)=>{
   try{return getValue(y,x)}catch(e){errors.add(cellId(y,x));return /^#[A-Z0-9/]+!$/.test(e.message)?e.message:'#ERROR!'}
  }));
  return {values,errors}
 }
 function parseDelimited(raw,separator){
  const data=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  if(!data.length)throw Error('Choose a file containing rows.');
  const source=data.endsWith('\n')?data.slice(0,-1):data;
  let result=[],line=[],value='',quote=false,cols=1;
  function endCell(){line.push(clean(value));value='';if(line.length>maxC)throw Error('Use up to 26 columns.')}
  function endRow(){endCell();result.push(line);cols=Math.max(cols,line.length);line=[];if(result.length>maxR)throw Error('Use up to 500 rows.')}
  for(let i=0;i<source.length;i++){
   const ch=source[i];
   if(quote){
    if(ch==='"'&&source[i+1]==='"'){value+='"';i++}
    else if(ch==='"')quote=false;
    else value+=ch
   }else if(ch==='"'&&!value)quote=true;
   else if(ch===separator)endCell();
   else if(ch==='\n')endRow();
   else value+=ch;
   if(value.length>maxText)throw Error('Each cell can contain up to 1,000 characters.')
  }
  if(quote)throw Error('Check the quotation marks in this file.');
  endRow();
  if(countChars(result)>maxTotal)throw Error('This sheet is too large. Use fewer than 900,000 characters.');
  return result.map(line=>line.concat(Array(cols-line.length).fill('')))
 }
 function bounds(s){
  let end=0;
  s.rows.forEach((row,i)=>{if(row.some(Boolean))end=i});
  return Math.max(end+1,s.header?Math.min(2,s.rows.length):1)
 }
 function csvFile(s,calc){
  const encode=v=>{
   let value=format(v);
   if(typeof v!=='number'&&/^(?:\s*[=+@\-＝＋＠－]|[\t\n\r])/.test(value))value="'"+value;
   return '"'+value.replaceAll('"','""')+'"'
  };
  return new Blob(['\ufeff',calc.values.slice(0,bounds(s)).map(line=>line.map(encode).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
 }
 function xlsxFile(s,calc){
  const files=new Map(),ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
  const xml=x=>'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+x;
  files.set('[Content_Types].xml',xml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+['sheet','styles','worksheet'].map((t,i)=>'<Override PartName="/xl/'+['workbook','styles','worksheets/sheet1'][i]+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+t+(i===0?'.main':'')+'+xml"/>').join('')+'</Types>'));
  const rels=items=>xml('<Relationships xmlns="'+pkg+'">'+items.map(([type,target],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>');
  files.set('_rels/.rels',rels([['officeDocument','xl/workbook.xml']]));
  files.set('xl/_rels/workbook.xml.rels',rels([['worksheet','worksheets/sheet1.xml'],['styles','styles.xml']]));
  files.set('xl/workbook.xml',xml('<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Frostbite" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="124519" fullCalcOnLoad="1"/></workbook>'));
  const accent=colors[s.palette][0].slice(1).toUpperCase();
  files.set('xl/styles.xml',xml('<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF0C2031"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF'+accent+'"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'));
  const matrix=calc.values.slice(0,bounds(s));
  const cols=matrix[0].map((_,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.min(55,Math.max(16,...matrix.map(row=>format(row[i]).length+3)))+'" customWidth="1"/>').join('');
  function cell(v,i,j){
   const raw=s.rows[i][j],attr=' r="'+cellId(i,j)+'" s="'+(i===0&&s.header?1:0)+'"';
   if(typeof v==='number'){
    const f=raw[0]==='='?'<f>'+esc(raw.slice(1).toUpperCase())+'</f>':'';
    return '<c'+attr+'>'+f+'<v>'+v+'</v></c>'
   }
   return '<c'+attr+' t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>'
  }
  const data=matrix.map((row,i)=>'<row r="'+(i+1)+'" ht="'+(i===0&&s.header?26:21)+'" customHeight="1">'+row.map((v,j)=>cell(v,i,j)).join('')+'</row>').join('');
  files.set('xl/worksheets/sheet1.xml',xml('<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0">'+(s.header?'<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>':'')+'</sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+data+'</sheetData></worksheet>'));
  return new Blob([ButtonZip.pack(files)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
 }
 function tiles(s){
  const n=bounds(s),head=Number(s.header),size=36;
  // Empty entry lines in the war template carry a row formula. Keep them in Excel,
  // but make a posted PNG compact enough to read on a phone.
  const indices=Array.from({length:n-head},(_,i)=>head+i).filter(i=>{
   const row=s.rows[i];
   return !(s.rows[0][3]==='Total hits'&&row[3]==='=B'+(i+1)+'+C'+(i+1)&&row.every((x,j)=>j===3||!x))
  });
  return Array.from({length:Math.max(1,Math.ceil(indices.length/size))},(_,i)=>[...(head?[0]:[]),...indices.slice(i*size,i*size+size)])
 }
 async function artwork(s,calc,part=0){
  const pages=tiles(s),indexes=pages[part],matrix=calc.values,cols=matrix[0].length;
  const cv=document.createElement('canvas'),ctx=cv.getContext('2d'),ink=colors[s.palette][0];
  const W=cv.width=Math.max(1500,cols*185+100);
  const cellW=(W-84)/cols;
  const linesOf=v=>{
   let words=format(v).replace(/\s+/g,' ').split(' '),lines=[],line='';
   for(const w of words){
    const next=(line?line+' ':'')+w;
    if(line&&ctx.measureText(next).width>cellW-34){lines.push(line);line=w}
    else line=next;
    if(lines.length>2)break
   }
   lines.push(line);
   if(lines.length>3)lines[2]+='…';
   return lines.slice(0,3).map(t=>{
    if(ctx.measureText(t).width<=cellW-30)return t;
    let v=t.slice(0,80);while(v&&ctx.measureText(v+'…').width>cellW-30)v=v.slice(0,-1);return v+'…'
   })
  };
  const size=cols>8?24:28,ht=size+6;
  const rows=indexes.map(y=>{
   const head=y===0&&s.header;ctx.font=(head?'700 ':'500 ')+size+'px Arial';
   const text=matrix[y].map(linesOf);return {head,y,text,h:24+ht*Math.max(...text.map(a=>a.length))}
  });
  const H=cv.height=244+rows.reduce((t,row)=>t+row.h,0);
  const bg=ctx.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,'#142a44');bg.addColorStop(1,'#061324');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  ctx.fillStyle=ink;ctx.fillRect(0,0,W,7);
  const logo=new Image();logo.src=A.logo;
  try{await logo.decode();ctx.drawImage(logo,38,29,114,114)}catch{}
  ctx.font='600 24px fbtech, Arial';ctx.fillStyle=ink;ctx.fillText('T H E   F R O S T B I T E',177,65);
  ctx.fillStyle='#fff';ctx.font='bold 54px Arial';ctx.fillText(s.title||'Spreadsheet',175,123,W-408);
  if(pages.length>1){ctx.font='bold 30px Arial';ctx.textAlign='right';ctx.fillText((part+1)+' / '+pages.length,W-50,106);ctx.textAlign='left'}
  let y=165;
  for(let row of rows){
   ctx.fillStyle=row.head?ink:row.y%2?'#10263e':'#1b354d';ctx.fillRect(42,y,W-84,row.h);
   ctx.strokeStyle='#92c3e033';ctx.lineWidth=1;
   row.text.forEach((lines,j)=>{
    const x=42+j*cellW;ctx.strokeRect(x,y,cellW,row.h);
    const num=typeof matrix[row.y][j]==='number';
    ctx.textAlign=num?'right':'left';ctx.fillStyle=row.head?'#071b30':calc.errors.has(cellId(row.y,j))?'#ffb4c0':'#f6fbff';
    ctx.font=(row.head?'700 ':'500 ')+size+'px Arial';ctx.textBaseline='middle';
    lines.forEach((line,k)=>ctx.fillText(line,num?x+cellW-15:x+15,y+row.h/2+ht*(k-(lines.length-1)/2)+1,cellW-26))
   });
   y+=row.h
  }
  ctx.fillStyle=ink;ctx.textAlign='center';ctx.font='bold 22px fbtech, Arial';ctx.fillText('COLD HEARTS.   SHARP MINDS.   DEADLY FORCE.',W/2,H-37);return cv
 }
 function toast(s,fail=false){
  const el=q('.grNotice');if(!el)return;clearTimeout(timer);el.textContent=s;el.hidden=false;el.classList.toggle('bad',fail);timer=setTimeout(()=>el.hidden=true,fail?5400:2600)
 }
 const button=(id,icon,title,cls='',only=false)=>'<button type="button" class="'+cls+'" data-gr="'+id+'" title="'+esc(title)+'" aria-label="'+esc(title)+'">'+(icon?ic(icon,17):'')+(only?'':'<span>'+esc(title)+'</span>')+'</button>';
 function historyUI(){
  q('[data-gr=undo]').disabled=!prev.length;q('[data-gr=redo]').disabled=!next.length
 }
 function edit(k=''){
  if(!k||tag!==k||Date.now()-last>1100){
   prev.push({state:deep(state),r,c});
   const max=Math.min(35,Math.floor(3000000/Math.max(1,countChars(rows()))));
   if(prev.length>max)prev.splice(0,prev.length-max)
  }
  next=[];tag=k;last=Date.now();track(k?'grid-'+k:'');app.grid=state;revision++;historyUI()
 }
 function undo(reverse){
  const from=reverse?next:prev;if(!from.length)return;
  (reverse?prev:next).push({state:deep(state),r,c});track();({state,r,c}=from.pop());app.grid=state;tag='';revision++;render();activate(r,c,false,true)
 }
 function render(){
  const s=sheet(),m=s.rows,accent=colors[s.palette][0];
  root.style.setProperty('--g-accent',accent);
  root.innerHTML='<div class="grHead">'+button('home','House','Main menu','grHome mainMenu')+
  '<div class="grBrand"><img alt="" src="'+A.logo+'"><div>Frostbite<span>Spreadsheet</span></div></div><div class="grHeadTools"><button type="button" data-publish="image" class="fpCloud" title="Save to GitHub" aria-label="Save to GitHub"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 17A4.5 4.5 0 0 1 5 8a7 7 0 0 1 13.4 1A4.2 4.2 0 0 1 19 17M12 21V10m-4 4 4-4 4 4"/></svg><span>Publish</span></button>'+button('undo','Undo2','Undo','',true)+button('redo','Redo2','Redo','',true)+button('save','Save','Save project','grSave')+button('share','Download','Export','grPrimary')+'</div></div>'+
  '<div class="grPanel"><div class="grTitle"><input id="grTitle" aria-label="Sheet title" placeholder="Sheet title" value="'+esc(s.title)+'" maxlength="90"><div class="grTheme">'+Object.keys(colors).map(k=>'<button type="button" title="'+k+'" aria-label="'+k+'" data-gr="theme" data-tone="'+k+'" style="--dot:'+colors[k][0]+'" aria-pressed="'+(k===s.palette)+'">'+ic('Check',14)+'</button>').join('')+'</div></div>'+
  '<div class="grTools">'+button('import','Upload','Import CSV')+button('paste','ClipboardPaste','Paste')+'<u></u>'+button('newrow','Plus','Row')+button('newcol','Plus','Column')+button('delete','Trash2','Delete','grDanger')+'<u></u>'+button('sum','','Σ  Sum')+button('formulas','CircleHelp','Formulas')+'<label><input type="checkbox" id="grHeader" '+(s.header?'checked':'')+'> Header row</label></div>'+
  '<div class="grEditor"><b id="grRef"></b><i>ƒx</i><input aria-label="Value or formula" id="grFx" placeholder="Enter a value or formula" maxlength="1000" autocomplete="off" autocapitalize="off" spellcheck="false">'+button('apply','Check','Apply value','',true)+'</div>'+
  '<div class="grScroll"><table aria-label="Editable spreadsheet" class="'+(s.header?'grHasHead':'')+'"><colgroup><col class="grCorner">'+m[0].map((_,j)=>'<col class="grCol">').join('')+'</colgroup><thead><tr><th></th>'+m[0].map((_,j)=>'<th scope="col">'+chr(j)+'</th>').join('')+'</tr></thead><tbody>'+m.map((row,y)=>'<tr><th scope="row">'+(y+1)+'</th>'+row.map((_,x)=>'<td tabindex="-1" data-gcell="'+cellId(y,x)+'"></td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
  '<div class="grFoot"><div class="grTabs">'+keys.map(k=>'<button type="button" data-gr="switch" data-tab="'+k+'" aria-pressed="'+(k===state.active)+'">'+ic(k==='blank'?'FilePlus2':'Table2',15)+'<span>'+templates[k][1]+'</span></button>').join('')+'</div><div id="grStats"></div></div></div>'+
  '<input id="grFile" type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" hidden><div class="grBackdrop" hidden></div><div class="grNotice" role="status" hidden></div>';
  historyUI();refresh(true);activate(r,c)
 }
 function refresh(all=false){
  live=evaluate(rows());
  const body=q('tbody').rows;
  for(let i=0;i<nr();i++)for(let j=0;j<nc();j++){
   if(!all&&rows()[i][j][0]!=='='&&!(i===r&&j===c))continue;
   const td=body[i].cells[j+1],v=live.values[i][j];
   if(!td.querySelector('input'))td.textContent=format(v);
   td.classList.toggle('value',typeof v==='number');td.classList.toggle('error',live.errors.has(cellId(i,j)));td.classList.toggle('formula',rows()[i][j][0]==='=');
   td.title=rows()[i][j][0]==='='?rows()[i][j]:format(v)
  }
  stats()
 }
 function stats(){
  const col=live.values.map((row,i)=>/^=\s*(SUM|AVERAGE|COUNT|MIN|MAX)\s*\(/i.test(rows()[i][c])?null:row[c]).filter(n=>typeof n==='number');
  q('#grStats').textContent=(live.errors.size?live.errors.size+' formula error'+(live.errors.size===1?'':'s')+'   ·   ':'')+(col.length?'Column '+chr(c)+' sum   '+format(col.reduce((a,b)=>a+b,0))+'   ·   ':'')+nr()+' rows   ×   '+nc()+' columns'
 }
 function activate(y,x,focus=false,reveal=false){
  const old=q('.grActive');if(old){old.classList.remove('grActive');old.tabIndex=-1;old.textContent=format(live.values[r]?.[c]??'')}
  root.querySelectorAll('.grAxis').forEach(e=>e.classList.remove('grAxis'));
  r=clamp(y,0,nr()-1);c=clamp(x,0,nc()-1);
  const tr=q('tbody').rows[r],td=tr.cells[c+1],raw=rows()[r][c];
  td.classList.add('grActive');td.tabIndex=0;tr.cells[0].classList.add('grAxis');q('thead').rows[0].cells[c+1].classList.add('grAxis');
  q('#grFx').value=raw;q('#grRef').textContent=cellId(r,c);stats();
  if(reveal)td.scrollIntoView({block:'nearest',inline:'nearest'});
  if(focus){
   const inp=document.createElement('input');inp.id='grInput';inp.setAttribute('aria-label',cellId(r,c));inp.value=raw;inp.maxLength=maxText;inp.spellcheck=false;inp.autocomplete='off';inp.autocapitalize='off';td.replaceChildren(inp);
   inp.focus({preventScroll:true});inp.select()
  }
 }
 function write(v,source){
  v=clean(v);if(v===rows()[r][c])return;
  if(v.length>maxText||countChars(rows())-rows()[r][c].length+v.length>maxTotal){source.value=rows()[r][c];return toast('This cell or sheet has reached its text limit.',true)}
  edit(cellId(r,c));rows()[r][c]=v;
  if(source.id!=='grFx')q('#grFx').value=v;
  else if(q('#grInput'))q('#grInput').value=v;
  refresh()
 }
 function resize(vertical,remove){
  const len=vertical?nr():nc(),max=vertical?maxR:maxC,sel=vertical?r:c;
  if(remove&&len===1)return toast('Keep at least one row and one column.',true);
  if(!remove&&len>=max)return toast('Each sheet supports 500 rows and 26 columns.',true);
  const index=remove?sel:sel+1;
  edit();
  const m=rows(),rx=/\b([A-Za-z])([1-9]\d{0,2})(?:\s*:\s*([A-Za-z])([1-9]\d{0,2}))?\b/g;
  function shift(t){
   if(!t.startsWith('='))return t;
   const axis=(letter,n)=>vertical?+n-1:letter.toUpperCase().charCodeAt(0)-65;
   function moved(letter,n,peer){
    const pos=axis(letter,n);
    if(pos<index)return letter+n;
    if(remove&&pos===sel&&(peer===undefined||peer===sel))return '#REF!';
    // A range contracts at an erased endpoint, whereas a direct reference breaks.
    const v=pos+(remove?(pos===sel&&peer>pos?0:-1):1);
    if(v<0||v>=max)return '#REF!';
    return vertical?letter+(v+1):chr(v)+n
   }
   return t.replace(rx,(ref,l,n,l2,n2)=>l2?moved(l,n,axis(l2,n2))+':'+moved(l2,n2,axis(l,n)):moved(l,n))
  }
  for(const line of m)for(let i=0;i<line.length;i++)line[i]=shift(line[i]);
  if(vertical){
   if(remove)m.splice(index,1);
   else{
    const line=Array(nc()).fill('');
    if(state.active==='war'&&nc()>=4&&m[0][3]==='Total hits')line[3]='=B'+(index+1)+'+C'+(index+1);
    m.splice(index,0,line);
    // Inserting immediately above a totals row extends its range through the new row.
    if(m[index+1])m[index+1]=m[index+1].map((v,j)=>v.replace(/^=(SUM|AVERAGE|COUNT|MIN|MAX)\(([A-Z])([0-9]+):([A-Z])([0-9]+)\)$/i,(f,op,l,n,l2,n2)=>+n2===index&&l===l2?'='+op+'('+l+n+':'+l2+(index+1)+')':f))
   }
   r=Math.min(index,m.length-1)
  }else{
   for(const line of m)if(remove)line.splice(index,1);else line.splice(index,0,'');
   c=Math.min(index,m[0].length-1)
  }
  if(countChars(m)>maxTotal||m.some(row=>row.some(t=>t.length>maxText))){undo(false);next=[];historyUI();return toast('This edit would exceed the size limit.',true)}
  render();activate(r,c,false,true)
 }
 function put(data){
  const width=Math.max(nc(),c+data[0].length),height=Math.max(nr(),r+data.length);
  if(width>maxC||height>maxR)throw Error('The pasted block would exceed 500 rows or 26 columns.');
  const matrix=rows().map(line=>line.concat(Array(width-line.length).fill('')));
  while(matrix.length<height)matrix.push(Array(width).fill(''));
  data.forEach((line,i)=>line.forEach((v,j)=>matrix[r+i][c+j]=v));
  if(countChars(matrix)>maxTotal)throw Error('Use fewer than 900,000 characters in one sheet.');
  edit();sheet().rows=matrix;render();activate(r,c,true,true);toast('Pasted '+data.length+' × '+data[0].length+' cells.')
 }
 function pop(title,body){
  const el=q('.grBackdrop');el.hidden=false;
  el.innerHTML='<div class="grBox" role="dialog" aria-label="'+esc(title)+'"><div class="grBoxTop">'+button('home','House','Main menu','mainMenu')+'<h2>'+esc(title)+'</h2>'+button('cancel','X','Close','',true)+'</div>'+body+'</div>';
  el.querySelector('textarea,button:not([data-gr=cancel],[data-gr=home])')?.focus({preventScroll:true});
 }
 function dismiss(){const el=q('.grBackdrop');artSeq++;el.hidden=true;el.replaceChildren()}
 function preview(){
  const s=deep(sheet()),calc=evaluate(s.rows),n=tiles(s).length;
  pop('Export sheet','<div class="grPreview">Rendering preview…</div><p>'+esc(s.title||'Spreadsheet')+' · '+bounds(s)+' rows × '+nc()+' columns'+(n>1?' · '+n+' images':'')+'</p>'+
  '<div class="grExports">'+button('png','ImageDown',n===1?'Save PNG':'Save PNGs (.zip)','grPrimary')+button('xlsx','Table2','Excel (.xlsx)')+button('csv','FileText','CSV')+'</div><p>Exports include this tab. Long text may be shortened in the image. Excel keeps valid formulas. CSV includes calculated values. Save project keeps all four tabs.</p>');
  const token=++artSeq;
  artwork(s,calc).then(cv=>{if(token===artSeq)q('.grPreview')?.replaceChildren(cv)}).catch(()=>toast('Could not render the preview.',true))
 }
 const filename=s=>'Frostbite-'+(s.title.replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,66)||'Sheet');
 async function sendImage(){
  const s=deep(sheet()),calc=evaluate(s.rows),pages=tiles(s),name=filename(s),token=artSeq;
  if(q('.grExports button')?.disabled)return;
  const entries=new Map();q('.grExports button').disabled=true;
  try{
   for(let i=0;i<pages.length;i++){
    if(token!==artSeq)return;
    const cv=!i&&q('.grPreview canvas')?q('.grPreview canvas'):await artwork(s,calc,i);
    const image=await new Promise(ok=>cv.toBlob(ok,'image/png'));
    if(token!==artSeq)return;
    if(!image)throw Error('This image is too large for your browser. Try a smaller table.');
    if(pages.length===1){download(image,name+'.png');return}
    entries.set(name+'-'+String(i+1).padStart(2,'0')+'.png',new Uint8Array(await image.arrayBuffer()));
    toast('Preparing image '+(i+1)+' of '+pages.length)
   }
   download(ButtonZip.pack(entries),name+'-images.zip')
  }finally{if(token===artSeq&&q('.grExports button'))q('.grExports button').disabled=false}
 }
 function autoSum(){
  const top=sheet().header?1:0;
  if(r<=top){toast('Select a cell below the numbers to total.',true);return}
  if(rows()[r][c]&&!confirm('Replace '+cellId(r,c)+' with a sum of the cells above?'))return;
  write('=SUM('+cellId(top,c)+':'+cellId(r-1,c)+')',q('#grFx'));activate(r,c);refresh();
 }
 function save(){
  if(!app.grid)edit();
  if(saveProject())toast('Project saved with all four sheets.')
 }
 async function run(k,el){
  switch(k){
   case 'undo':return undo(false);
   case 'redo':return undo(true);
   case 'home':return Home.main();
   case 'apply':activate(r,c,false,true);q('.grActive').focus();break;
   case 'switch':if(el.dataset.tab!==state.active){edit();state.active=el.dataset.tab;r=sheet().header&&nr()>1?1:0;c=0;render()}break;
   case 'theme':if(sheet().palette!==el.dataset.tone){edit();sheet().palette=el.dataset.tone;root.style.setProperty('--g-accent',colors[sheet().palette][0]);q('.grTheme [aria-pressed=true]')?.setAttribute('aria-pressed','false');el.setAttribute('aria-pressed','true')}break;
   case 'newrow':return resize(true,false);
   case 'newcol':return resize(false,false);
   case 'delete':return pop('Delete from sheet','<p>Choose what to remove. You can undo a deletion.</p><div class="grExports">'+button('clear','Eraser','Cell '+cellId(r,c))+button('delrow','Trash2','Row '+(r+1),'grDanger')+button('delcol','Trash2','Column '+chr(c),'grDanger')+'</div>');
   case 'clear':edit();rows()[r][c]='';dismiss();activate(r,c);refresh();break;
   case 'delrow':case 'delcol':dismiss();return resize(k==='delrow',true);
   case 'sum':return autoSum();
   case 'paste':return pop('Paste cells','<p>Paste a selection from a spreadsheet. Your first cell will be '+cellId(r,c)+'. This replaces cells under the pasted block.</p><textarea id="grPaste" aria-label="Paste cells" placeholder="Paste rows here" rows="6" maxlength="1050000"></textarea><label class="grSeparator">Separate columns with <select id="grSep"><option value="tsv">Tabs</option><option value="csv">Commas</option></select></label>'+button('put','ClipboardPaste','Paste into sheet','grPrimary'));
   case 'put':return put(parseDelimited(q('#grPaste').value,q('#grSep').value==='tsv'?'\t':','));
   case 'import':q('#grFile').click();break;
   case 'formulas':return pop('Formulas and editing','<p>Tap a cell to edit it, or use the formula bar. Insert rows below the selected row and columns to its right. Paste a block with tabs between cells.</p><p>Start a formula with = and refer to cells by column and row. Use parentheses and the +, −, * or / operators. Type a leading apostrophe to display a formula as text.</p><div class="grExamples"><code>=B2+C2</code> Add two cells<code>=SUM(B2:B12)</code> Total a range<code>=AVERAGE(C2:C12)</code> Average<code>=COUNT(B2:B12)</code> Count numbers<code>=MAX(C2:C12)</code> Highest value<code>=MIN(C2:C12)</code> Lowest value</div><p>Each tab holds up to 500 rows and 26 columns. Save project keeps all tabs editable.</p>');
   case 'share':return preview();
   case 'cancel':return dismiss();
   case 'save':return save();
   case 'png':return sendImage();
   case 'csv':case 'xlsx':return download(k==='csv'?csvFile(sheet(),live):xlsxFile(sheet(),live),filename(sheet())+'.'+k)
  }
 }
 root.addEventListener('click',e=>{
  const btn=e.target.closest('[data-gr]');
  if(btn){run(btn.dataset.gr,btn).catch(err=>toast(err.message,true));return}
  if(e.target===q('.grBackdrop'))return dismiss();
  if(e.target.id==='grInput')return;
  const td=e.target.closest('td');
  if(td)return activate(td.parentElement.rowIndex-1,td.cellIndex-1,true);
  const th=e.target.closest('th');
  if(th)return activate(th.parentElement.rowIndex?th.parentElement.rowIndex-1:r,th.cellIndex?th.cellIndex-1:c,false,true)
 });
 root.addEventListener('input',e=>{
  const v=e.target;
  if(v.id==='grTitle'){edit('name');sheet().title=clean(v.value)}
  if(v.id==='grFx'||v.id==='grInput')write(v.value,v)
 });
 root.addEventListener('change',async e=>{
  const el=e.target;
  if(el.id==='grHeader'){edit();sheet().header=el.checked;render();return}
  if(el.id!=='grFile'||!el.files[0])return;
  const f=el.files[0],stamp=revision;el.value='';
  try{
   if(f.size>3*1024*1024)throw Error('Select a CSV or TSV file under 3 MB.');
   const raw=await f.text();
   if(stamp!==revision||!root.open)return;
   const sep=/\.tsv$/i.test(f.name)||(!/\.csv$/i.test(f.name)&&raw.split('\n')[0].includes('\t'))?'\t':',';
   const data=parseDelimited(raw,sep);
   if(!confirm('Import '+data.length+' rows into '+templates[state.active][1]+'? This replaces this tab only.'))return;
   edit();sheet().rows=data;sheet().title=clean(f.name.replace(/\.[^.]+$/,'')).slice(0,90);sheet().header=true;r=0;c=0;render();toast('Imported '+data.length+' rows.')
  }catch(err){toast(err.message,true)}
 });
 root.addEventListener('paste',e=>{
  if(!e.target.matches('td,#grInput,#grFx'))return;
  const s=e.clipboardData?.getData('text/plain')||'';
  if(!/[\t\n\r]/.test(s))return;e.preventDefault();
  try{put(parseDelimited(s,'\t'))}catch(err){toast(err.message,true)}
 });
 root.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(!q('.grBackdrop').hidden){if(e.key==='Escape'){e.preventDefault();dismiss()}return}
  const mod=e.metaKey||e.ctrlKey,k=e.key.toLowerCase();
  if(mod&&['z','y','s'].includes(k)){e.preventDefault();if(k==='s'){try{save()}catch(err){toast(err.message,true)}}else undo(e.shiftKey||k==='y');return}
  if(!e.target.matches('td,#grInput,#grFx'))return;
  if(e.key==='Escape'&&e.target.matches('input')){e.preventDefault();activate(r,c);q('.grActive').focus();return}
  const dir=e.shiftKey?-1:1;
  if(k==='enter'||k==='tab'){
   const newY=r+(k==='enter'?dir:0),newX=c+(k==='tab'?dir:0);
   if(newY<0||newX<0||newY>=nr()||newX>=nc())return;
   e.preventDefault();activate(newY,newX,true,true);return
  }
  if(k.startsWith('arrow')&&(e.target.matches('td')||e.target.selectionStart===0&&e.target.selectionEnd===e.target.value.length)){
   e.preventDefault();activate(r+(k==='arrowup'?-1:k==='arrowdown'?1:0),c+(k==='arrowleft'?-1:k==='arrowright'?1:0),true,true)
  }
 });
 root.addEventListener('close',()=>{if(root.open)return;revision++;artSeq++;root.replaceChildren();prev=[];next=[];clearTimeout(timer)});
 function open(){
  if(root.open)return;
  state=app.grid||init();r=sheet().header&&nr()>1?1:0;c=0;prev=[];next=[];tag='';revision++;
  render();root.showModal()
 }

 function sheetRender(){
  const s=deep(sheet()),calc=evaluate(s.rows);
  return {title:s.title,id:state.active,pages:tiles(s).length,render:page=>artwork(s,calc,page)}
 }
 return {open,read,sheetRender,sheetInfo:()=>({title:sheet().title,id:state.active,pages:tiles(sheet()).length}),book:()=>deep(state)};
})();

;
// Hosted image shelf. The workspace stays open behind the gallery.
const LibraryView=(()=>{
 const dialog=document.createElement('dialog');
 dialog.id='shelf';dialog.setAttribute('aria-label','Image library');
 document.body.append(dialog);
 let frame,owner,seq=0;
 function open(){
  if(dialog.open)return;
  owner=$('start').hidden?D:null;
  frame=document.createElement('iframe');
  frame.title='Frostbite image library';
  frame.src='images/index.html'+(window.frostNextGallery==='mine'?'?view=mine':'');window.frostNextGallery='';
  frame.allow='clipboard-write';
  dialog.replaceChildren(frame);dialog.showModal();
  document.title='Image library · Frostbite Image Tool';
 }
 function close(){
  seq++;if(dialog.open)dialog.close();
  frame=null;dialog.replaceChildren();owner=null;
 }
 function home(){Home.main()}
 dialog.addEventListener('cancel',e=>{e.preventDefault();home()});
 window.addEventListener('message',async e=>{
  if(!dialog.open||!frame||e.origin!==location.origin||e.source!==frame.contentWindow)return;
  const data=e.data||{};
  if(data.type==='frostbite-home'){home();return}
  if(data.type!=='frostbite-art'||typeof data.path!=='string'||typeof data.title!=='string')return;
  const ticket=++seq,doc=owner;
  try{
   const root=new URL('./',location.href);
   const url=new URL(data.path,root);
   if(url.origin!==root.origin||!url.pathname.startsWith(root.pathname)||! /^(?:images|buttons)\/[^?#]+\.(?:jpe?g|webp|avif|gif|png)$/i.test(url.pathname.slice(root.pathname.length)))throw Error('Choose a Frostbite image.');
   const response=await fetch(url,{mode:'same-origin',redirect:'error'});
   if(!response.ok)throw Error('This image could not be loaded. Try Refresh in the library.');
   const item=await response.blob();
   const pic=await readPicture(new File([item],data.title+'.'+url.pathname.split('.').pop(),{type:item.type}));
   if(ticket!==seq||!dialog.open)return;
   const target=doc||app.docs.free;
   if(target?.layers.length>=80)throw Error('This canvas already has 80 layers.');
   if(Object.values(uploads).reduce((n,x)=>n+x.src.length,pic.src.length)>32*1024*1024)throw Error('Your project images exceed 32 MB. Save and reopen to release unused images.');
   close();
   if(!doc)Home.enter('free');
   if(!doc&&!D.layers.length&&D.bg.src===''){
    track();D.width=D.output=clamp(pic.w,200,4096);D.height=clamp(pic.h,Math.max(100,Math.ceil(D.width*.18)),Math.min(6000,Math.floor(D.width*3.8)));
    D.bg.mode='transparent';D.bg.snow=0;fitMode='fit'
   }
   const id='user-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
   uploads[id]=pic;
   const s=Math.min(1800/pic.w,geometry(D).h/pic.h)*(!doc&&!D.layers.length?1:.8);
   addLayer({...baseLayer('image'),src:id,w:Math.max(1,Math.round(pic.w*s)),h:Math.max(1,Math.round(pic.h*s)),shadow:0});
   notice('Added to '+D.name+'. Select the layer to move or resize it.');
  }catch(err){
   if(ticket!==seq)return;
   close();if(!doc)Home.main();notice(err.message||'The image could not be added.',true)
  }
 });
 return {open,close,isOpen:()=>dialog.open}
})();

const Home=(()=>{
 'use strict';
 const root=$('start'), media=A.home;
 const batch=[
  ['news','Newsletter','Mail','Write and format a Torn post'],
  ['oc','OC chart','ChartColumn','Set levels, roles and targets'],
  ['grid','Spreadsheet','Table2','Track rosters, hits and payouts'],
  ['buttons','Button maker','SquareMousePointer','Design a linked image'],
  ['wide','Banner','Image','Create a header or footer'],
  ['posters','Poster','LayoutGrid','Edit a ready-made announcement'],
  ['menu','Menu builder','PanelsTopLeft','Arrange a set of linked buttons'],
  ['free','Blank canvas','PencilRuler','Layer images, shapes and text']
 ];
 const extra=[
  ['calendar','Steadfast calendar','calendar','Monthly training plan'],
  ['table','Custom chart','chain','Make a table or roster'],
  ['recruit','Recruitment poster','shield','Welcome new members'],
  ['catalog','Button library','paw','146 hosted images']
 ];
 let resume='',started=false,backPending=false;
 const label=k=>k==='images'?'Image library':[...batch,...extra].find(o=>o[0]===k)?.[1]||(A.posters[k]?A.posters[k].name:presets[k])||'Editor';
 function pic(file,cls=''){return '<img alt="" class="'+cls+'" draggable="false" src="'+file+'">'}
 const thumb=k=>pic(A.buttonIcons[k],'hbadge');
 function art(k){
  const sky=(id,cls='')=>pic(media[id],'hsky '+cls);
  const mock=(images)=>'<span class="hPaper">'+images+'</span>';
  if(k==='news')return sky('news')+'<span class="hStamp">'+thumb('mail')+'</span>';
  if(k==='oc')return sky('oc')+mock(pic(A.previews.oc));
  if(k==='grid'){
   return sky('grid')+'<span class="hSheet"><span><i></i><i></i><i></i></span>'+[76,50,86,54,67].map((w,i)=>'<span><i style="--i:'+w+'%"></i><b>'+[38,26,44,28,34][i]+'</b><b>'+['7.6M','5.2M','8.8M','5.6M','6.8M'][i]+'</b></span>').join('')+'</span>';
  }
  if(k==='buttons')return sky('posts')+'<span class="hButton">'+pic(media['Glacier/the-frostbite-'])+ic('MousePointer2',26)+'</span>';
  if(k==='posters')return sky('buttons')+'<span class="hFan">'+['poster_gym','poster_prize','poster_honor'].map(j=>pic(A.posters[j].thumb)).join('')+'</span>';
  if(k==='menu')return sky('menu')+'<span class="hMenu">'+['Aurora/oc-guide-','Crimson/war-report-','Gold/faction-bank-','Violet/newsletter-'].map(t=>pic(media[t])).join('')+'</span>';
  if(k==='wide')return sky('banner');
  return sky('calendar')+'<span class="hBlank">'+ic('Plus',28)+'</span>'
 }
 function mount(){
  root.innerHTML='<div class="hHero">'+pic(media.hero,'hArt')+'<div class="hWrap hTop"><div class="hTitleBlock"><h1><span>Frostbite</span> <em>Image Tool</em></h1><div class="hTools">'+btn('load','Open project','FolderOpen','hLoad')+btn('save','Save project','Save','hSave')+btn('help','','CircleHelp','hHelp','','How to use the editor')+'</div></div></div></div>'+
   '<div class="hWrap hContent"><div class="hLabel"><h2>Main menu</h2><button class="hResume" id="resumeWork" hidden data-launch="resume"></button></div>'+
   '<button class="hLibrary" data-launch="images"><span class="sample">'+pic(media.banner)+pic(media.posts)+pic(media.news)+'</span><span><strong>Image library</strong><small class="long">Browse artwork, copy Torn links or add a picture to your canvas</small><small class="compact">Browse art and copy links</small></span>'+ic('ArrowUpRight',19)+'</button>'+
   "<div class=\"fpGroup\"><button type=\"button\" data-publish=\"drafts\"><svg viewBox=\"0 0 24 24\" stroke=\"currentColor\" fill=\"none\" stroke-width=\"1.7\"><rect x=\"5\" y=\"10\" width=\"14\" height=\"11\" rx=\"2\"/><path d=\"M8 10V7a4 4 0 1 1 8 0v3m-4 4v3\"/></svg>Private drafts</button><button type=\"button\" data-publish=\"mine\"><svg viewBox=\"0 0 24 24\" stroke=\"currentColor\" fill=\"none\" stroke-width=\"1.7\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"m4 17 6-6 4 4 3-3 4 4\"/><circle cx=\"16\" cy=\"9\" r=\"1.5\"/></svg>My Creations</button>"+(location.origin==="https://frostbite-publisher.twist610.chatgpt.site"?"<button type=\"button\" class=\"fpGate\" data-publish=\"settings\"><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5.5 17A4.5 4.5 0 0 1 5 8a7 7 0 0 1 13.4 1A4.2 4.2 0 0 1 19 17M12 21V10m-4 4 4-4 4 4\"/></svg>Publisher settings</button></div>":"<a href=\"https://frostbite-publisher.twist610.chatgpt.site/\" target=\"_blank\" rel=\"noopener\" class=\"fpGate\"><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5.5 17A4.5 4.5 0 0 1 5 8a7 7 0 0 1 13.4 1A4.2 4.2 0 0 1 19 17M12 21V10m-4 4 4-4 4 4\"/></svg>Private publisher</a></div>")+'<div class="hCards">'+batch.map(([id,name,ico,desc])=>'<button data-launch="'+id+'" class="hCard h-'+id+'"><span class="hScene" aria-hidden="true">'+art(id)+'</span><span class="hCardText"><strong>'+name+'</strong><small>'+desc+'</small>'+ic('ArrowUpRight',17)+'</span></button>').join('')+'</div>'+
   '<div class="hLabel"><h2>Faction templates</h2></div><div class="hCards hExtras">'+extra.map(([id,name,icon,desc])=>'<button class="hShortcut" data-launch="'+id+'">'+thumb(icon)+'<span><strong>'+name+'</strong><small>'+desc+'</small></span>'+ic('ChevronRight',16)+'</button>').join('')+'</div>'+
   '<div class="hBottom">'+ic('Save',15)+'<span>Save project downloads editable files. Use the cloud button to publish an image with an approved account.</span></div></div>';
 }
 function mode(){return LibraryView.isOpen()?'images':$('news').open?'news':$('grid').open?'grid':$('forge').open?'buttons':!root.hidden?'home':'chart'}
 // One history step for the whole editor. Tabs and panel changes stay inside it.
 const marker='frostbiteTool';
 function recordTool(){
  try{
   if(!window.history.state?.[marker])window.history.pushState({[marker]:true},'')
  }catch{/* Standalone viewers may disable history. Main menu always works locally. */}
 }
 function show(){
  document.body.classList.remove('focus');document.body.classList.add('atHome');
  document.querySelector('main').inert=true;document.querySelector('header').inert=true;
  root.hidden=false;root.scrollTop=0;
  const rb=$('resumeWork');rb.hidden=!resume;
  rb.innerHTML=ic('ArrowRight',15)+'<span>Resume '+esc(label(resume))+'</span>';
  status()
 }
 function main(fromHistory=false){
  const current=mode();
  if(current==='chart')resume=app.active;else if(current==='images'){LibraryView.close();resume='images'}
  else if(current==='buttons'){
   const sub=$('forge').dataset.mode;
   resume=sub==='catalog'||sub==='menu'?sub:'buttons'
  }else if(current!=='home')resume=current;
  document.activeElement?.blur();
  for(const id of ['popup','forge','news','grid'])if($(id).open)$(id).close();
  drag=null;lastToken='';navTouch=null;
  $('focus').innerHTML=ic('Maximize2');$('focus').title='Preview only';
  $('toast').hidden=true;
  show();
  root.querySelector('h2').focus({preventScroll:true});
  if(!fromHistory&&!backPending){
   try{if(window.history.state?.[marker]){backPending=true;window.history.back()}}
   catch{backPending=false}
  }
 }
 function closeHome(){
  document.body.classList.remove('atHome','focus');root.hidden=true;
  document.querySelector('main').inert=false;document.querySelector('header').inert=false;
  status()
 }
 function enter(id){
  const continuing=id==='resume';
  if(continuing)id=resume;
  if(!id)return;
  resume=id;recordTool();$('toast').hidden=true;
  if(id==='images')return LibraryView.open();if(['menu','buttons','catalog','grid','news'].includes(id)){
   if(id==='grid')Grid.open();else if(id==='news')News.open();else Forge.open(id==='buttons'?'design':id);
   document.title=label(id)+' · Frostbite Image Tool';
   return
  }
  closeHome();
  if(id==='posters'){
   if(!A.posters[app.active])switchDoc(Object.keys(app.docs).find(id=>A.posters[id])||'poster_enlist');designGroup='posters';openTab('templates')
  }else if(!continuing||id!==app.active)switchDoc(id);
  $('brand').focus({preventScroll:true});
  requestAnimationFrame(()=>fit())
 }
 function restore(where){
  resume='';
  if(where==='home'){main();return}
  if(where==='news'||where==='grid'||where==='buttons'||(!where&&app.buttons&&!app.news&&!app.grid&&Object.keys(app.docs).length===1)){
   show();enter(where||'buttons');return
  }
  recordTool();closeHome();requestAnimationFrame(()=>fit())
 }
 function start(){
  if(started)return;started=true;mount();show();$('loading').hidden=true;
  root.querySelector('h2').tabIndex=-1;
  root.addEventListener('click',e=>{
   const el=e.target.closest('[data-launch]');if(el)enter(el.dataset.launch);
  });
  for(let id of ['news','grid','forge']){
   $(id).addEventListener('cancel',e=>{if(!e.defaultPrevented){e.preventDefault();main()}});
   $(id).addEventListener('close',()=>{
    if($(id).open)return;
    lastToken='';status()
   });
  }
  window.addEventListener('popstate',e=>{
   // A very fast second tap may have opened another tool while back was pending.
   if(backPending){backPending=false;if(mode()!=='home')recordTool();return}
   if(e.state?.[marker]){
    if(mode()==='home'){if($('popup').open)$('popup').close();enter(resume?'resume':app.active)}
   }else if(mode()!=='home'||$('popup').open)main(true)
  })
 }
 return {start,mode,show,main,restore,enter}
})();

;
function setSlot(which){
 slot=which;
 libraryView.banner={restart:true,reveal:gradedKey(D[which].id)};
}
function findGrade(){
 const o=D.top,b=B.list.find(x=>x.id===o.id);
 if(gradedKey(b?.id))return b.palette;
 const groups={Aurora:'Aurora Jade Emerald Mint Alpine Lime',Violet:'Lilac Violet Amethyst',Rose:'Cherry Rosé Punch',Gold:'Champagne Solar Sunset Copper Gold',Crimson:'Garnet Crimson Ruby',Silver:'Platinum Silver',Glacier:'Arctic Glacier Ice Moonglow Cyan Frost Signal Royal'};
 for(const [key,list] of Object.entries(groups))if(list.split(' ').includes(b?.palette))return key;
 const saved=themes.findIndex(t=>t[3].toLowerCase()===D.accent.toLowerCase());
 if(!b&&saved>=0)return ['Glacier','Crimson','Gold','Aurora','Violet','Silver'][saved];
 const c=b?.lines[0]?.color||D.accent;
 const [rr,gg,bb]=c.slice(1).match(/../g).map(x=>parseInt(x,16));
 const hi=Math.max(rr,gg,bb),delta=hi-Math.min(rr,gg,bb);
 if(delta<38)return 'Silver';
 if(hi===rr)return gg>=bb+28?'Gold':bb>gg+22?'Rose':'Crimson';
 if(hi===gg)return 'Aurora';
 return rr>gg?'Violet':'Glacier'
}
function applyFoot(palette){
 const b=B.list.find(x=>x.id===D[slot].id);if(!gradedKey(b?.id))return;
 const id=b.variants.find(v=>v.endsWith('_'+palette));
 if(!id)throw Error('Missing footer color');
 const s=libraryView.banner;
 if(s.query&&s.query!==palette)s.query='';
 if(s.group&&s.group!==b.group&&!(b.series==='Vanguard'&&s.group==='New '+b.group.toLowerCase()))s.group='';
 s.reveal=true;switchBanner(id);
}
async function saveFoot(width=1800){
 const saved=deep(D[slot]),{id}=saved,lines=edgeLines(saved);if(!gradedKey(id))return;
 const cv=document.createElement('canvas');cv.width=width;cv.height=width/4;
 await B.prepare(id);
 if(!B.draw(cv.getContext('2d'),id,lines,0,0,width,width/4))throw Error('Could not render this banner.');
 const blob=await new Promise(ok=>cv.toBlob(ok,'image/png'));
 download(blob,'Frostbite-'+id.replaceAll('_','-')+(width===400?'-400x100':'')+'.png');notice((headerKey(id)?'Header':'Footer')+' exported at '+width+' × '+(width/4)+'.');
}
function pane(which='right',reset='top'){sheetMode=which;special=reset;refreshPanels();outline()}
function openTab(next,which){
 if(next==='buttons')return Forge.open();
 lastToken='';selection=false;selectedKey='';tab=next;special='start';sheetMode=which||(tab==='settings'?'right':'left');if(tab==='chart'&&editMode!=='row')editMode='row';update()
}
function editRow(index,key=''){row=clamp(index,0,D.rows.length-1);editMode='row';selectedKey=key;selection=true;tab='chart';special='top';sheetMode='right';lastToken='';update()}
function editLayer(i,change=true){layer=clamp(i,-1,D.layers.length-1);selectedKey='';selection=true;tab='layers';special='top';if(change)sheetMode='right';lastToken='';update()}
function addLayer(l){if(D.layers.length>=80)return notice('This design already has 80 layers.',true);track();D.layers.push(l);editLayer(D.layers.length-1)}
function insertRow(copy=false){
 if(D.rows.length>=36)return notice('Use up to 36 rows per design.',true);track();let index=copy?row+1:D.rows.length;
 let r=copy?deep(D.rows[row]):blankRow(D.kind==='oc'?1:D.headers.length-1);if(!copy){r.title=D.kind==='oc'?'NEW LEVEL':D.kind==='calendar'?'MONTH':'NEW ROW';if(D.kind==='oc')r.cells[0].label='ALL ROLES';}
 let s=copy?deep(rowStyle(r,row)):{};updateRows(a=>a.splice(index,0,{r,s}));editRow(index);
}
function moveRow(from,to){if(from===to||to<0||to>=D.rows.length)return;track();updateRows(a=>a.splice(to,0,a.splice(from,1)[0]));row=to;selection=true;update()}
function shiftLayers(from,to){if(!D.layers[to])return;track();D.layers.splice(to,0,D.layers.splice(from,1)[0]);layer=to;update()}
function cellStyleChange(idx){
 let key='rows.'+row+'.cells.',before=Object.entries(D.styles);
 for(let [name] of before)if(name.startsWith(key))delete D.styles[name];
 for(let [name,s] of before)if(name.startsWith(key)){let [n,f]=name.slice(key.length).split('.');if(+n!==idx)D.styles[key+(+n>idx?+n-1:+n)+'.'+f]=s}
}
function doMerge(i,method){
 let m=mergeInfo(i);if(!m)return;
 let a=D.rows[i],b=D.rows[i+1],showCells=r=>r.cells.map(c=>[c.label,c.value].join(' ')).join(' / ');
 if(!m.same&&!method){
 modal('Review different requirements',hint('These rows have different roles or minimums. Choose which requirements to keep in '+m.title+'.')+
 [a,b].map((r,j)=>`<div><h3>${esc([r.title,r.sub].filter(Boolean).join(' · '))}</h3><p>${esc(showCells(r))}</p></div>`).join('')+
 btn('commitMerge','Keep both sets of roles','Merge','primary block',i+'-both','',m.cells.length>6)+(m.cells.length>6?hint('Both sets exceed six roles. Keep one set or cancel and leave the rows separate.'):'')+btn('commitMerge','Use first row only','','light block',i+'-first')+btn('commitMerge','Use second row only','','light block',i+'-second'),btn('dismiss','Cancel','','light'));return
 }
 if(method==='both'&&m.cells.length>6)return;
 track();let merged={...deep(a),title:m.title,sub:m.sub,marker:'',cells:method==='first'?deep(a.cells):method==='second'?deep(b.cells):m.cells};
 updateRows(items=>{let fmt={...items[i].s};for(let k in fmt)if(k.startsWith('cells.')||k==='marker')delete fmt[k];for(let j of [0,1]){if(method!=='both'&&j!==(method==='second'?1:0))continue;
 for(let [k,v] of Object.entries(items[i+j].s))if(k.startsWith('cells.')){let [,pos,field]=k.split('.');fmt['cells.'+(+pos+(j&&method==='both'?a.cells.length:0))+'.'+field]=v}}
 items.splice(i,2,{r:merged,s:fmt})});
 editRow(i);notice('Combined into '+m.title+'. Undo to separate the rows.')
}
function applyData(){
 try{
 let raw=$('bulk').value.split(/\r?\n/).filter(x=>x.trim());
 let parse=s=>{if(s.includes('\t'))return s.split('\t').map(x=>x.trim());let fields=[],a='',q=false;for(let i=0;i<s.length;i++){let x=s[i];if(x==='"'){if(q&&s[i+1]==='"'){a+='"';i++}else q=!q}else if(x===','&&!q){fields.push(a.trim());a=''}else a+=x}if(q)throw Error('Close all quoted fields.');return [...fields,a.trim()]};
 let lines=raw.map(parse);if(lines.some(r=>r.some(v=>v.length>300)))throw Error('Keep each field under 300 characters.');
 let headers=D.kind==='table'?lines.shift():D.headers;
 if(!lines.length||lines.length>36)throw Error('Include 1 to 36 data rows.');
 if(headers.length<2||headers.length>6)throw Error('Use between 2 and 6 columns.');
 let rows=lines.map((parts,i)=>{
 let r=blankRow(),bad=()=>{throw Error('Check the fields in data row '+(i+1)+'.')};r.title=parts.shift();if(!r.title)bad();
 if(D.kind==='oc'){r.sub=parts.shift()||'';if(parts.length%2||parts.length<2||parts.length>12)bad();r.cells=[];while(parts.length)r.cells.push(cell(parts.shift(),parts.shift()))}
 else{if(parts.length!==headers.length-1)bad();r.cells=parts.map(t=>{let [label,...value]=t.split(/\s*\|\s*/);return cell(label,value.join(' | '))});if(D.kind==='table'){let [title,...sub]=r.title.split(/\s*\|\s*/);r.title=title;r.sub=sub.join(' | ')}}return r});
 track();D.rows=rows;D.headers=headers;for(let k in D.styles)if(/^(rows|headers)\./.test(k))delete D.styles[k];$('popup').close();editRow(0);notice(rows.length+' rows applied.')
 }catch(err){$('bulkErr').textContent=err.message}
}
function quickMenu(){modal('Project tools',btn('save','Save project','Save','block light')+btn('load','Open project','FolderOpen','block light')+btn('export','Export image','Download','block light')+btn('help','How to use','CircleHelp','block light'))}
function background(src){track();D.bg.src=src;Object.assign(D.bg,{zoom:100,x:50,y:50,alpha:100,shade:D.kind==='free'?0:38,blur:0,saturation:100,brightness:100});sheetMode='right';special='top';update()}
function filterCatalog(pane,clear=false){
 const kind=pane.dataset.catalog,search=pane.querySelector('[data-search]'),select=pane.querySelector('[data-filter]');
 if(clear)search.value=select.value='';
 const query=search.value,group=select.value,terms=catalogKey(query).split(' '),filtered=!!(query.trim()||group);
 for(let dot of pane.querySelectorAll('[data-act=filterFeet],[data-act=filterHeads]'))dot.setAttribute('aria-pressed',String((dot.dataset.act==='filterHeads'?['Headers','New headers']:['Footers','New footers']).includes(group)&&query===dot.dataset.v));
 const tiles=pane.querySelectorAll('[data-words]'),summary=pane.querySelector('.mediaSummary');
 if(kind==='art'||!pane.closest('dialog'))Object.assign(libraryView[kind],{query,group,scroll:0});
 let n=0;
 for(let el of tiles){
  el.hidden=!catalogMatches(el.dataset.words,el.dataset.group,terms,group,el.dataset.palette);
  if(!el.hidden)n++;
 }
 pane.querySelector('.mediaDefaults').hidden=filtered;
 pane.querySelector('.mediaEmpty').hidden=!!n;
 summary.hidden=!filtered;
 summary.querySelector('small').textContent=n+' of '+tiles.length;
 pane.querySelector('.scroll').scrollTop=0;
 loadCatalog(pane);
}
function chooseFromGallery(kind){
 const pane=$('popup').querySelector('[data-catalog="'+kind+'"]');
 if(!pane||!$('popup').open)return;
 const query=pane.querySelector('[data-search]').value,group=pane.querySelector('[data-filter]').value;
 Object.assign(libraryView[kind],{query,group,scroll:pane.querySelector('.scroll').scrollTop,reveal:true});
 $('popup').close();
}
function switchBanner(id){
 const prev=D[slot];
 if(id!==prev.id){
  const active=B.list.find(b=>b.id===prev.id),dest=B.list.find(b=>b.id===id);
  const related=active&&dest&&(active.variants?.includes(id)||dest.variants?.includes(prev.id));
  const next=chooseBanner(id);
  if(active?.group==='Headers'&&dest?.family===active.family&&dest.group==='Headers'){
   next.opacity=prev.opacity;
   if(prev.hideText!==undefined)next.hideText=prev.hideText;
   next.lines=prev.lines.map((l,i)=>({...l,color:l.color===active.lines[i].color?dest.lines[i].color:l.color}));
  }else if(active?.group==='Footers'&&dest?.group==='Footers'){
   next.opacity=prev.opacity;
   const old=prev.lines[0];if(old)Object.assign(next.lines[0],{text:old.text,color:old.color,scale:old.scale});
  }else if(related){
   // Only custom lettering follows a colorway switch. Reuse the destination's native tint and scale.
   next.opacity=prev.opacity;
   next.lines=dest.lines.map((line,i)=>{
    const original=active.lines[i],edited=prev.lines[i];
    const text=edited&&original&&edited.text!==original.text?edited.text:line.text;
    return {...line,text,scale:line.scale??100};
   });
  }
  track();D[slot]=next;
 }
 selection=true;special='top';
}
$('popup').addEventListener('close',()=>{
 if($('popup').open||!$('popup').classList.contains('gallery'))return;
 const scroll=$('popup').querySelector('[data-catalog="art"] .scroll');
 if(scroll?.scrollTop)libraryView.art.scroll=scroll.scrollTop;
 $('popup').classList.remove('gallery');$('modal').replaceChildren();
});
function canvasSize(v){
 const [w,h]=v?v.split('x').map(Number):[Math.round(+$('cw').value),Math.round(+$('ch').value)];
 if(!w||!h||w<200||w>4096||h<100||h>6000||h/w<.18||h/w>3.8)return notice('Use a width of 200–4096, height of 100–6000 and a ratio between 1:3.8 and 5.5:1.',true);
 track();D.width=D.output=w;D.height=h;fitMode='fit';update()
}
async function act(a,v,e){if(a==='shelf')return LibraryView.open();
 const i=+v,r=D.rows[row],l=currentLayer();
 switch(a){
 case 'home':return Home.main();
 case 'undo':return historyStep(false);case 'redo':return historyStep(true);
 case 'dismiss':return $('popup').close();
 case 'more':return quickMenu();
 case 'help':return helpUI();
 case 'save':$('popup').close();return saveProject();
 case 'load':$('popup').close();return openProject();
 case 'export':{const current=D;await flush();if(current===D&&paintedId===current.id&&Home.mode()==='chart')exportUI();return}
 case 'getImage':return downloadImage();
 case 'upload':return uploadPicture(v);
 case 'tab':return openTab(v);
 case 'designGroup':designGroup=v;special='start';return pane('left','start');
 case 'buttonMaker':return Forge.open();
 case 'templates':return openTab('templates');
 case 'size':return openTab('settings');
 case 'back':return pane('left','');
 case 'closePane':return pane('closed','');
 case 'inspect':return pane('right');
 case 'mode':editMode=v;selectedKey='';selection=false;return pane(v==='row'?'left':'right');
 case 'use':return switchDoc(v);
 case 'reset':if(confirm('Reset '+D.name+' to its original design? Other designs will stay unchanged.'))switchDoc(app.active,true);return;
 case 'resize':return canvasSize(v);
 case 'row':return editRow(i);
 case 'next':return editRow(row+1);case 'prev':return editRow(row-1);
 case 'upRow':return moveRow(row,row-1);case 'downRow':return moveRow(row,row+1);
 case 'addRow':return insertRow();case 'duplicateRow':return insertRow(true);
 case 'deleteRow':if(D.rows.length<=1)return;track();updateRows(a=>a.splice(row,1));editRow(row);notice('Row removed. Undo to bring it back.');return;
 case 'merge':return doMerge(row);case 'mergePrev':return doMerge(row-1);
 case 'commitMerge':$('popup').close();return doMerge(+v.split('-')[0],v.split('-')[1]);
 case 'addCell':if(r.cells.length>=6)return;track();r.cells.push(cell('',''));break;
 case 'delCell':if(r.cells.length<2)return;track();cellStyleChange(i);r.cells.splice(i,1);break;
 case 'stat':{let [j,str]=v.split('-');track();r.cells[j].label=str.toUpperCase();delete D.styles['rows.'+row+'.cells.'+j+'.label'];break}
 case 'addCol':if(D.headers.length>=6)return;track();D.headers.push('COLUMN '+(D.headers.length+1));D.rows.forEach(x=>x.cells.push(cell()));break;
 case 'delCol':if(D.headers.length<=2)return;if(D.rows.some(r=>r.cells.at(-1).label||r.cells.at(-1).value)&&!confirm('Remove the last column and all of its values?'))return;
 track();D.headers.pop();D.rows.forEach(x=>x.cells.pop());for(let key in D.styles)if(key==='headers.'+D.headers.length||key.includes('.cells.'+(D.headers.length-1)+'.'))delete D.styles[key];break;
 case 'clearStyle':track();delete D.styles[v];break;
 case 'data':return showData();case 'applyData':return applyData();
 case 'tsv':return download(new Blob([$('bulk').value],{type:'text/tab-separated-values'}),'Frostbite-table.tsv');
 case 'theme':{track();let [,a,b,c,p,t]=themes[i];Object.assign(D,{accent:c,panel:p,ink:t});Object.assign(D.bg,{base:a,end:b});if(D.bg.mode==='transparent')D.bg.mode='radial';break}
 case 'gallery':return galleryUI(v);
 case 'clearFilter':return filterCatalog(e.target.closest('.mediaPane'),true);
 case 'bgPic':chooseFromGallery('bg');return background(v);
 case 'resetBg':track();D.bg=makeDoc(D.id).bg;break;
 case 'slot':setSlot(v);selection=true;special='top';break;
 case 'filterHeads':case 'filterFeet':{
  const box=e.target.closest('.mediaPane'),off=e.target.closest('button').getAttribute('aria-pressed')==='true';
  box.querySelector('[data-search]').value=off?'':v;
  const f=box.querySelector('[data-filter]'),kind=a==='filterHeads'?'Headers':'Footers';
  if(f.value!=='New '+kind.toLowerCase())f.value=off?'':kind;
  return filterCatalog(box)
 }
 case 'pairBottom':{
  const next=recommendedFooter(D.top.id);if(!next||next.id!==v)return;
  if(D.bottom.id!==v){
    track();let old=D.bottom,chosen=chooseBanner(v);
    if(footerKey(old.id)){
     const l=old.lines[0];Object.assign(chosen.lines[0],{text:l.text,color:l.color,scale:l.scale});chosen.opacity=old.opacity;
    }
    D.bottom=chosen;
  }
  setSlot('bottom');sheetMode='right';selection=true;special='top';break;
 }
 case 'altHeader':{
  const b=B.list.find(b=>b.id===D[slot].id);if(!b?.alt)return;
  const state=libraryView.banner;
  if(state.query&&!Object.keys(Outpost.colors).includes(state.query))state.query='';
  state.reveal=true;switchBanner(b.alt);break;
 }
 case 'matchHeader':{
  const source=slot==='top'?D.bottom:D.top;
  const target=B.list.find(b=>b.id===source.id);if(target?.palette)applyFoot(target.palette);break;
 }
 case 'pickHeader':case 'pickFoot':applyFoot(v);break;
 case 'matchFoot':{let p=findGrade();applyFoot(p);notice(p+' selected for the footer.');break}
 case 'matchDesign':{
  const p=B.list.find(x=>x.id===D[slot].id)?.palette;
  let a={Glacier:0,Crimson:1,Gold:2,Aurora:3,Violet:4,Silver:5};
  const [,base,end,accent,panel,ink]=p==='Rose'?['Rose','#1b0c1e','#632346','#ff9bcf','#35172c','#fff9fc']:themes[a[p]||0];
  track();Object.assign(D,{accent,panel,ink});Object.assign(D.bg,{base,end});notice('Chart colors updated.');break;
 }
 case 'compactPNG':return saveFoot(400);
 case 'headerPNG':case 'footerPNG':return saveFoot();
 case 'banner':chooseFromGallery('banner');switchBanner(v);break;
 case 'revertBanner':track();D[slot].lines=deep(B.list.find(s=>s.id===D[slot].id).lines).map(l=>({...l,scale:100}));break;
 case 'swapEdges':track();[D.top,D.bottom]=[D.bottom,D.top];setSlot(slot==='top'?'bottom':'top');break;
 case 'addText':addLayer({...baseLayer('text'),text:'YOUR TEXT',w:1380,size:Math.min(180,H*.18),shadow:20});if(!narrow.matches){let el=document.querySelector('#right textarea');if(el){el.focus();el.select()}}return;
 case 'addShape':return addLayer({...baseLayer('shape'),color:D.accent,w:650,h:Math.min(280,H*.26),ratio:false});
 case 'artwork':return galleryUI('art');
 case 'addArt':{chooseFromGallery('art');await need(v);let im=picture(v);
  if(badgeKey(v)&&(D.kind!=='free'||H<=600)){
   const footer=D.bottom.id!=='none'&&D.bottom.opacity>0;
   const size=H<=600?Math.min(148,H*.35):166;
   const side=footer||B.list.find(b=>b.id===D.top.id)?.half===1;
   const count=D.layers.filter(l=>badgeKey(l.src)&&!l.hidden).length;
   const offset=(size*.5+36+(count%8)*(size+10))/18;
   const y=footer&&H>600?100-(450-size*.5-35)*100/H:100-(size*.5+26)*100/H;
   return addLayer({...baseLayer('image'),x:side?offset:100-offset,y,w:size,h:size,src:v,shadow:8});
  }
  let w=/^trim(Aurora|Deco)/.test(v)&&Math.abs(H-450)<1?1800:Math.min(im.width,1500,Math.round(H*.73*im.width/im.height));return addLayer({...baseLayer('image'),w,h:w*im.height/im.width,src:v})}
 case 'layer':return editLayer(i);
 case 'visible':case 'lock':{track();let k=a==='visible'?'hidden':'locked';D.layers[i][k]=!D.layers[i][k];break}
 case 'dupLayer':if(!l)return;return addLayer({...deep(l),x:clamp(l.x+3,0,100),y:clamp(l.y+3,0,100),locked:false});
 case 'front':return shiftLayers(layer,layer+1);
 case 'backward':return shiftLayers(layer,layer-1);
 case 'delLayer':if(!l)return;track();D.layers.splice(layer,1);layer=Math.min(layer,D.layers.length-1);if(layer<0)sheetMode='left';special='top';break;
 case 'centerX':case 'centerY':track();l[a==='centerX'?'x':'y']=50;break;
 case 'align':track();l.align=v;break;
 case 'fit':fitMode='fit';fit();return;case 'fitWidth':fitMode='width';fit();return;
 case 'zoomout':return zoomTo(zoom/1.3);case 'zoomin':return zoomTo(zoom*1.3);
 case 'focus':{let on=document.body.classList.toggle('focus');$('focus').innerHTML=ic(on?'Minimize2':'Maximize2');$('focus').title=on?'Return to editor':'Preview only';fitMode='fit';fit();return}
 default:return;
 }
 update()
}
function onError(err){console.error(err);notice(err.message||'The action could not be completed.',true)}
let navTouch=null;
$('nav').addEventListener('pointerdown',e=>{let t=e.target.closest('[data-act=tab]');navTouch=t&&e.pointerType==='touch'?{t,id:e.pointerId,x:e.clientX,y:e.clientY}:null});
$('nav').addEventListener('pointercancel',()=>navTouch=null);
$('nav').addEventListener('pointerup',e=>{
 let n=navTouch;navTouch=null;if(!n||e.pointerId!==n.id||Math.hypot(n.x-e.clientX,n.y-e.clientY)>10)return;
 n.t.dataset.touchedAt=performance.now();openTab(n.t.dataset.v)
});
document.addEventListener('click',e=>{let t=e.target.closest('[data-act]');if(!t||t.disabled)return;
 if(t.dataset.touchedAt&&e.detail&&performance.now()-Number(t.dataset.touchedAt)<450)return;act(t.dataset.act,t.dataset.v||'',e).catch(onError)});
function refreshList(){
 if(tab==='chart'&&D.kind!=='free'){let el=$('rowlist');if(el){let n=el.scrollTop;let tmp=document.createElement('div');tmp.innerHTML=chartLeft();$('rowitems').replaceWith(tmp.querySelector('#rowitems'));el.scrollTop=n}}
 if(tab==='layers'&&$('layerlist'))$('layerlist').innerHTML=listLayers();
}
document.addEventListener('input',e=>{
 if(e.target.dataset.search){filterCatalog(e.target.closest('.mediaPane'));return}
 const f=e.target,k=f.dataset.key,sk=f.dataset.stylekey;if(!k&&!sk)return;
 let val=f.type==='range'?+f.value:f.type==='checkbox'?f.checked:f.value;
 if(f.type==='range'){let o=f.closest('.slider').querySelector('output');o.textContent=Math.round(val*(Number(f.dataset.factor)||1)*100)/100+(f.dataset.suf||'%'.repeat(sk?1:0))}
 track((sk||k)+':'+f.type);
 if(sk){let st=D.styles[sk]||(D.styles[sk]={});st[f.type==='range'?'scale':'color']=val;if(sk==='title'&&st.color)D.glacier=false}
 else{
  if(/^layers\.\d+\.[wh]$/.test(k)&&currentLayer().type!=='text'&&currentLayer().ratio){
    let p=currentLayer(),dim=k.split('.').pop(),other=dim==='w'?'h':'w';p[other]=clamp(p[other]*val/Math.max(p[dim],.001),1,15000);
    let input=document.querySelector('[data-key="layers.'+layer+'.'+other+'"]');if(input){input.value=p[other];input.closest('.slider').querySelector('output').textContent=Math.round(p[other])+' px'}
  }
  set(D,k,val);
  if(k==='glacier'&&val&&D.styles.title)delete D.styles.title.color;
  if(k==='bg.mode'&&val==='transparent')D.bg.snow=0;
  if(k==='name')status();
 }
 if(['text','textarea'].includes(f.type))refreshList();
 if(f.type==='checkbox'||f.tagName==='SELECT')refreshPanels();
 draw()
});
document.addEventListener('change',e=>{
 if(e.target.dataset.filter){filterCatalog(e.target.closest('.mediaPane'));return}
 if(e.target.dataset.headpreset){
  const v=e.target.value;if(!v||!headerKey(D[slot].id))return;
  track();D[slot].lines[1].text=v;update();return;
 }
 if(e.target.dataset.colorway===slot){
  const tile=Array.from($('left').querySelectorAll('.bannerTiles .tile')).find(t=>t.dataset.v===e.target.value);
  if(tile?.hidden)Object.assign(libraryView.banner,{query:'',group:''});
  libraryView.banner.reveal=true;
  switchBanner(e.target.value);
  update();
  $('right').querySelector('[data-colorway]')?.focus({preventScroll:true});
  return;
 }
 let el=e.target;if(el.id==='styleKey'){selectedKey=el.value;refreshPanels();return}
 if(!el.dataset.key||!['text','textarea'].includes(el.type))return;
 let cur=document.querySelector('#right [data-act=merge]');if(cur&&D.rows[row+1]){let info=mergeInfo(row);cur.nextElementSibling.textContent=info.same?'Same requirements. New row will be '+info.title+'.':'Requirements differ. Review both rows before merging.'}
 let opts=$('styleKey')?.options;if(opts)for(let opt of opts)opt.textContent=get(D,opt.value)||opt.value.split('.').pop();
});
let moving=-1;
document.addEventListener('dragstart',e=>{let p=e.target.closest('.rowitem');if(!p)return;moving=+p.dataset.v;e.dataTransfer.setData('text/plain','Frostbite row '+moving);e.dataTransfer.effectAllowed='move'});
document.addEventListener('dragover',e=>{let p=e.target.closest('.rowitem');if(p&&moving>=0){e.preventDefault();p.classList.add('drop')}});
document.addEventListener('dragleave',e=>e.target.closest('.rowitem')?.classList.remove('drop'));
document.addEventListener('drop',e=>{let p=e.target.closest('.rowitem');if(p&&moving>=0){e.preventDefault();p.classList.remove('drop');moveRow(moving,+p.dataset.v)}moving=-1});
document.addEventListener('dragend',()=>{moving=-1;document.querySelectorAll('.drop').forEach(p=>p.classList.remove('drop'))});


function canvasSelect(b,q){
 if(!b){selection=false;layer=-1;if(tab==='layers')sheetMode='left';refreshPanels();outline();return}
 if(b.type==='layer'){editLayer(b.i);return}
 if(b.type==='edge'){setSlot(b.key);openTab('banners',narrow.matches?'left':'right');selection=true;outline();return}
 let key=b.key||b.parts?.find(v=>inside(q,v))?.key;
 if(b.row>=0)editRow(b.row,key||'');
 else{tab='chart';selectedKey=key||'';editMode='head';selection=true;sheetMode='right';special='top';update()}
 if(key){let el=document.querySelector('#right [data-key="'+key+'"]');if(el){el.scrollIntoView({block:'nearest'});if(!narrow.matches){el.focus({preventScroll:true});el.select()}}}
}
function dragStart(e,resize){
 if(drag||e.button!==0||document.body.classList.contains('focus'))return;
 let q=xy(e),b=resize?hits.find(x=>x.type==='layer'&&x.i===layer):hitAt(q),l=b?.type==='layer'?D.layers[b.i]:null;
 drag={q,b,id:e.pointerId,resize,l:!l?.locked?l:null,orig:l?deep(l):null,x:e.clientX,y:e.clientY,started:false,sl:stage.scrollLeft,st:stage.scrollTop};e.currentTarget.setPointerCapture(e.pointerId);
}
board.onpointerdown=e=>dragStart(e,false);$('resize').onpointerdown=e=>dragStart(e,true);
document.addEventListener('pointermove',e=>{
 let t=drag;if(!t||t.id!==e.pointerId)return;let dx=e.clientX-t.x,dy=e.clientY-t.y;
 if(!t.started&&Math.hypot(dx,dy)<4)return;
 if(!t.started){t.started=true;if(t.l){layer=t.b.i;tab='layers';track();selection=true}}
 if(!t.l){if(e.pointerType!=='touch'||tab==='layers'){stage.scrollLeft=t.sl-dx;stage.scrollTop=t.st-dy}return}
 let p=t.l,o=t.orig;if(t.resize){let sx=clamp(1+(dx*Math.cos(o.angle*Math.PI/180)+dy*Math.sin(o.angle*Math.PI/180))*2/(zoom*t.b.w),.06,12);p.w=clamp(o.w*sx,20,3000);if(p.type==='text')p.size=clamp(o.size*sx,10,450);else p.h=clamp(o.h*sx,12,14000)}
 else{let snap=v=>Math.abs(v-50)<.75?50:clamp(Math.round(v*100)/100,0,100);p.x=snap(o.x+dx/zoom/18);p.y=snap(o.y+100*dy/zoom/H)}
 draw()
});

let layerDropAt=-Infinity, pendingExport=null;
(()=>{
 const button=$('export');
 const cancel=()=>{pendingExport=null;layerDropAt=-Infinity};
 const moved=(e,t)=>Math.hypot(t.x-e.clientX,t.y-e.clientY)>8;
 document.addEventListener('pointerdown',e=>{
  const recent=performance.now()-layerDropAt<900;
  cancel();
  if(recent&&e.isPrimary&&e.pointerType==='touch'&&button.contains(e.target)&&!button.disabled)
   pendingExport={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),doc:D};
 },true);
 document.addEventListener('pointermove',e=>{
  if(pendingExport&&moved(e,pendingExport))cancel()
 },true);
 document.addEventListener('pointercancel',cancel,true);
 document.addEventListener('scroll',()=>{if(pendingExport&&!pendingExport.sent)cancel()},true);
 document.addEventListener('pointerup',e=>{
  const t=pendingExport;
  if(!t)return;
  if(e.pointerId!==t.id||moved(e,t)||performance.now()-t.at>500||!button.contains(document.elementFromPoint(e.clientX,e.clientY)))return cancel();
  setTimeout(()=>{
   if(pendingExport!==t||button.disabled||t.doc!==D||Home.mode()!=='chart'||document.querySelector('dialog[open]'))return;
   t.sent=true;
   act('export').catch(onError)
  },90)
 },true);
 button.addEventListener('click',e=>{
  if(pendingExport?.sent&&e.detail)e.stopImmediatePropagation();
  cancel()
 },true)
})();
function stopPointer(e){
 if(!drag||drag.id!==e.pointerId)return;let t=drag;drag=null;if(!t.started&&e.type==='pointerup'&&!t.resize)canvasSelect(t.b,t.q);
 if(t.started&&t.l&&e.type==='pointerup'&&e.pointerType==='touch')layerDropAt=performance.now();
 if(t.started&&t.l){if(document.body.dataset.tab!==tab)viewNav();refreshPanels();draw()}
}
document.addEventListener('pointerup',stopPointer);document.addEventListener('pointercancel',stopPointer);
stage.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();let r=stage.getBoundingClientRect();zoomTo(zoom*Math.exp(-e.deltaY*.002),e.clientX-r.left,e.clientY-r.top)}},{passive:false});
window.addEventListener('keydown',e=>{
 if(e.target?.dataset?.search&&e.key==='Enter'){e.preventDefault();e.target.blur();return}
 if(e.target?.dataset?.search&&e.key==='Escape'&&e.target.value){e.preventDefault();filterCatalog(e.target.closest('.mediaPane'),true);return}
 if(LibraryView.isOpen()||$('popup').open||$('forge').open||$('news').open||$('grid').open)return;
 if(!$('start').hidden){if((e.ctrlKey||e.metaKey)&&['s','o'].includes(e.key.toLowerCase())){e.preventDefault();return e.key.toLowerCase()==='s'?saveProject():openProject()}return}
 let k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey,editing=e.target.matches('input,textarea,select');
 if(mod&&['s','o'].includes(k)){e.preventDefault();return k==='s'?saveProject():openProject()}
 if(editing)return;
 if(mod&&['z','y'].includes(k)){e.preventDefault();return historyStep(e.shiftKey||k==='y')}
 if(k==='escape'){if(document.body.classList.contains('focus'))act('focus');else{selection=false;outline();if(narrow.matches)pane('closed')}}
 let l=currentLayer();if(tab==='layers'&&l&&!l.locked){
 if(k==='delete'||k==='backspace'){e.preventDefault();act('delLayer');return}
 if(k.startsWith('arrow')){let step=e.shiftKey?10:1;e.preventDefault();track('nudge');l.x=clamp(l.x+(k==='arrowleft'?-1:k==='arrowright'?1:0)*step/18,0,100);l.y=clamp(l.y+(k==='arrowup'?-1:k==='arrowdown'?1:0)*step*100/H,0,100);refreshPanels();draw()}}
});
new ResizeObserver(()=>fit()).observe(stage);narrow.addEventListener('change',()=>{sheetMode=tab==='settings'?'right':'left';refreshPanels();fit()});
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}};
async function launch(){
 await Promise.all([B.init(),...Object.entries(A.fonts).map(async([key,url])=>{let f=new FontFace(key,'url('+url+')');await f.load();document.fonts.add(f)})]);
 $('bannerData').remove();
 for(const entry of [...B.extras,...B.scenes])builtins[entry.id]=entry.title;
 update();await flush();Home.start();
}
launch().catch(e=>{console.error(e);$('loading').querySelector('span').textContent='Could not load the editor. Check your connection and refresh the page.'});



;
// No networking or storage. PNG renders and private project files have separate APIs.
window.FrostRender=(()=>{
 'use strict';
 const fail=message=>{throw Error(message)};
 const expected=new Map(),localEdits=new WeakMap();
 const safe=id=>String(id).replace(/[^a-z0-9_-]/gi,'-').slice(0,96);
 function artKey(b){
  return JSON.stringify([b.label,b.style,b.palette,b.icon,b.font,b.size,b.edge,b.color,b.arrow,b.w,b.h])
 }
 // A short, non-secret drawing ID. Check the full signature again when assigning a link.
 function buttonId(key){
  let a=0x811c9dc5,b=0x138a4bff;
  for(let i=0;i<key.length;i++){
   a=Math.imul(a^key.charCodeAt(i),16777619)>>>0;
   b=Math.imul(b^key.charCodeAt(key.length-i-1),0x5bd1e995)>>>0
  }
  return 'btn-'+a.toString(16).padStart(8,'0')+b.toString(16).padStart(8,'0')
 }
 function buttonInfo(b){
  return {category:'buttons',title:b.label.trim()||'Button',id:buttonId(artKey(b)),pages:1}
 }
 function sheetInfo(s){
  return {category:'spreadsheets',title:s.title.trim()||'Spreadsheet',id:'sheet-'+safe(s.id),pages:s.pages}
 }
 function current(){
  switch(Home.mode()){
   case 'buttons':return buttonInfo(Forge.selectedArt());
   case 'news':return {category:'newsletters',title:News.title().trim()||'Newsletter',id:'newsletter',pages:1};
   case 'grid':return sheetInfo(Grid.sheetInfo());
   case 'chart':{
    const category=D.id==='wide'?'banners':D.id==='free'?'canvas':D.kind==='free'?'posters':'charts';
    const title=D.kind==='free'?D.name:(D.title||D.name);
    return {category,title:title.trim()||'Artwork',id:safe(D.id),pages:1}
   }
   default:return null
  }
 }
 function choose(info,i){
  if(!info)fail('Open a design first.');
  if(i===undefined&&info.pages===1)i=0;
  if(!Number.isInteger(i)||i<0||i>=info.pages)fail('Choose a page from this sheet first.');
  return info.pages===1?info:{...info,id:info.id+'-p'+(i+1),title:info.title+' · '+(i+1)+' of '+info.pages}
 }
 function checkPNG(blob){
  if(!(blob instanceof Blob)||blob.type!=='image/png'||!blob.size)fail('Could not render the PNG. Try a smaller design.');
  return blob
 }
 async function toPNG(cv){
  try{return checkPNG(await new Promise(ok=>cv.toBlob(ok,'image/png')))}
  finally{cv.width=cv.height=1}
 }
 async function drawButton(b){
  const key=artKey(b),id=buttonId(key),blob=checkPNG(await Forge.png(b));
  if(expected.has(id)&&expected.get(id)!==key)fail('Two buttons have conflicting names. Edit the artwork before trying again.');
  if(expected.size>=128)expected.delete(expected.keys().next().value);
  expected.set(id,key);
  return blob
 }
 async function canvasPNG(){
  const doc=D;
  if(drag)fail('Finish moving the layer before exporting.');
  const width=$('popup').open&&$('outW')?Number($('outW').value):doc.output;
  await flush();
  if(Home.mode()!=='chart'||doc!==D||paintedId!==doc.id||drag)fail('The artwork changed or is still loading. Try again.');
  const [w,h]=outDims(width);
  if(!(w>0&&h>0))fail('Check the artwork dimensions.');
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const c=cv.getContext('2d');c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(board,0,0,w,h);
  return toPNG(cv)
 }
 async function png(i){
  choose(current(),i);
  switch(Home.mode()){
   case 'buttons':return drawButton(Forge.selectedArt());
   case 'news':return checkPNG(await News.png());
   case 'grid':return toPNG(await Grid.sheetRender().render(i??0));
   case 'chart':return canvasPNG();
   default:fail('Open a design first.')
  }
 }
 async function batch(){
  const output=[];let bytes=0;
  function add(info,blob){
   bytes+=blob.size;
   if(bytes>40*1024*1024)fail('This set exceeds 40 MB. Save one image at a time.');
   output.push({...info,blob})
  }
  if(Home.mode()==='buttons'){
   const seen=new Set();
   for(const b of Forge.currentMenu().items){
    const key=artKey(b);
    if(seen.has(key))continue;
    seen.add(key);
    add(buttonInfo(b),await drawButton(b))
   }
  }else if(Home.mode()==='grid'){
   const s=Grid.sheetRender();
   for(let i=0;i<s.pages;i++)add(choose(sheetInfo(s),i),await toPNG(await s.render(i)))
  }else add(current(),await png());
  return output
 }
 // Only the live button editor may receive a matching published image URL.
 function assign(entries){
  if(Home.mode()!=='buttons')return 0;
  const links=new Map();
  for(const {id,url} of entries){
   if(!ButtonLinks.valid(url))fail('Use a valid HTTPS image link.');
   if(expected.has(id))links.set(expected.get(id),url.trim())
  }
  return Forge.assignImages(links,artKey)
 }
 function project(){
  const editing=Home.mode(),snapshot={...app};
  if(editing==='buttons')snapshot.buttons=Forge.currentMenu();
  if(editing==='news')snapshot.news=News.issue();
  if(editing==='grid')snapshot.grid=Grid.book();
  const record={format:'Frostbite Image Tool',version:2,editing:editing==='images'?'home':editing,app:snapshot,uploads:usedPictures()};
  if(editing==='buttons')record.buttonView=Forge.viewDetails();
  const clean=readWorkspace(record);
  const blob=new Blob([JSON.stringify({...record,...clean})],{type:'application/json'});
  if(blob.size>40*1024*1024)fail('This project exceeds 40 MB. Remove a few large images first.');
  localEdits.set(blob,{state:app,raw:JSON.stringify(app)});
  return blob
 }
 // Mark only an explicit, completed local project save. An exported PNG does
 // not preserve other tabs or editable layers. Don't dismiss later edits.
 function saved(blob){
  const entry=localEdits.get(blob);
  localEdits.delete(blob);
  if(!entry||entry.state!==app||entry.raw!==JSON.stringify(app))return false;
  savedState=entry.raw;dirty=false;lastToken='';status();
  return true
 }
 return Object.freeze({current,saved,page:i=>choose(current(),i),png,batch,assign,project,restore:async file=>!!(await restoreFrostbiteLocal(file))})
})();

;
// Only confirmed snapshots go to this browser's IndexedDB. The publisher never reads this store.
window.FrostDrafts=(()=>{
 'use strict';
 const dbName='frostbite-local-drafts-v1';
 let dialog,rows=[],busy=false,confirmId=0,ready=false;
 const el=selector=>dialog.querySelector(selector);
 const folded=s=>s.trim().normalize('NFC').toLowerCase();
 const size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.ceil(n/1024))+' KB';
 const time=new Intl.DateTimeFormat(undefined,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
 function connect(){
  return new Promise((resolve,reject)=>{
   const req=indexedDB.open(dbName,1);
   req.onupgradeneeded=()=>{
    const db=req.result;
    db.createObjectStore('drafts',{keyPath:'id',autoIncrement:true}).createIndex('series','series');
    db.createObjectStore('versions');
    db.createObjectStore('files')
   };
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>resolve(req.result)
  })
 }
 // Keep metadata separate so browsing the list never loads other projects' artwork.
 async function transaction(write,work){
  const db=await connect();
  try{
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction(['drafts','files','versions'],write?'readwrite':'readonly');
    let result;
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(tx.error||new Error('Storage transaction cancelled.'));
    try{
     work(tx.objectStore('drafts'),tx.objectStore('files'),tx.objectStore('versions'),value=>{result=value})
    }catch(err){tx.abort();reject(err)}
   })
  }finally{db.close()}
 }
 function snapshot(name,blob){
  return transaction(true,(drafts,files,versions,done)=>{
   const series=folded(name);
   const read=versions.get(series);
   read.onsuccess=()=>{
    const version=(read.result||0)+1;
    const entry={name,series,version,ts:Date.now(),size:blob.size};
    versions.put(version,series);
    const record=drafts.add(entry);
    record.onsuccess=()=>{files.add(blob,record.result);done({...entry,id:record.result})}
   }
  })
 }
 function remove(item){
  return transaction(true,(drafts,files,versions)=>{
   drafts.delete(item.id);files.delete(item.id);
   const count=drafts.index('series').count(item.series);
   count.onsuccess=()=>{if(!count.result)versions.delete(item.series)}
  })
 }
 function list(){
  return transaction(false,(drafts,files,versions,done)=>{
   const request=drafts.getAll();request.onsuccess=()=>done(request.result.reverse())
  })
 }
 function get(id){
  return transaction(false,(drafts,files,versions,done)=>{
   const request=files.get(id);request.onsuccess=()=>done(request.result)
  })
 }
 function download(item,blob){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='Frostbite-'+item.name.replace(/[^a-z0-9_-]+/gi,'-').slice(0,80)+'-v'+item.version+'.json';
  dialog.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 function report(text,problem=false){
  const node=el('[role=status]');
  node.textContent=text;node.classList.toggle('fdError',problem)
 }
 function controls(){
  dialog.setAttribute('aria-busy',String(busy));
  const input=el('#fdName'),name=folded(input.value),save=el('#fdSave');
  for(const b of dialog.querySelectorAll('button:not(#fdClose),input'))b.disabled=busy||!ready;
  save.textContent=rows.some(x=>x.series===name)?'Save version':'Save draft';
  save.disabled=busy||!ready||!name
 }
 function button(label,action,description){
  const b=document.createElement('button');
  b.type='button';b.textContent=label;b.dataset.draft=action;
  if(description)b.setAttribute('aria-label',label+' '+description);
  return b
 }
 function draw(){
  const list=el('#fdList'),q=folded(el('#fdSearch').value);
  list.replaceChildren();
  const visible=rows.filter(r=>r.series.includes(q));
  el('#fdSearch').hidden=rows.length<5&&!q;
  el('#fdTotal').textContent=rows.length?(rows.length===1?'1 draft':rows.length+' drafts')+' · '+size(rows.reduce((n,r)=>n+r.size,0)):'';
  if(!visible.length){
   const p=document.createElement('p');p.className='fdEmpty';
   p.textContent=rows.length?'No drafts match this search.':'Your first saved draft will appear here.';
   list.append(p)
  }
  for(const r of visible){
   const li=document.createElement('div'),text=document.createElement('div'),meta=document.createElement('div'),actions=document.createElement('div');
   const desc=r.name+' version '+r.version;
   li.className='fdItem';li.dataset.entry=r.id;
   text.className='fdInfo';actions.className='fdActions';
   const title=document.createElement('strong'),version=document.createElement('span');
   title.textContent=r.name;version.textContent='v'+r.version;title.append(version);
   text.append(title,meta);li.append(text,actions);
   if(confirmId===r.id){
    li.classList.add('fdDelete');
    meta.textContent='Delete this version from this browser?';
    actions.append(button('Cancel','cancel'),button('Delete version','confirm',desc))
   }else{
    meta.textContent=time.format(r.ts)+' · '+size(r.size);
    actions.append(button('Open','open',desc),button('Download','download',desc),button('Delete','delete',desc))
   }
   list.append(li)
  }
  controls()
 }
 async function run(fn){
  if(busy)return;
  busy=true;controls();
  try{await fn()}
  catch(e){
   const msg=e?.name==='QuotaExceededError'?'Browser storage is full. Download your project with Save project or free up space.':
    !ready||e instanceof DOMException?'Local storage is unavailable. Use Save project to download a copy.':
    e?.message||'Could not complete that action. Try again.';
   report(msg,true)
  }finally{busy=false;controls()}
 }
 function mount(){
  dialog=document.createElement('dialog');
  dialog.id='frostDrafts';dialog.setAttribute('aria-labelledby','fdTitle');
  dialog.innerHTML=`
   <div class="fdTop">
    <div><div class="fdKicker"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/></svg>This browser only</div><h2 id="fdTitle">Private drafts</h2></div>
    <button type="button" id="fdClose" aria-label="Close private drafts" autofocus><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg></button>
   </div>
   <div class="fdScroll">
    <form>
     <label for="fdName">Draft name</label>
     <div class="fdSaveRow"><input id="fdName" required maxlength="90" autocomplete="off" placeholder="Name your project"><button type="submit" id="fdSave">Save draft</button></div>
     <p>Save the entire editable workspace. Use the same name to keep a new version alongside the previous one.</p>
    </form>
    <div class="fdHistory"><h3>Saved drafts</h3><span id="fdTotal"></span></div>
    <input type="search" id="fdSearch" placeholder="Find a draft" aria-label="Find a draft" autocomplete="off" hidden>
    <div id="fdList"></div>
    <p class="fdFoot">Drafts stay in this browser profile. Clearing site data removes them. Download a JSON backup to keep a copy elsewhere.</p>
   </div>
   <div role="status" aria-live="polite"></div>`;
  document.body.append(dialog);
  dialog.addEventListener('keydown',e=>{e.stopPropagation();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!el('#fdSave').disabled)el('form').requestSubmit()}});
  el('#fdClose').onclick=()=>dialog.close();
  el('#fdName').oninput=controls;
  el('#fdSearch').oninput=()=>{confirmId=0;draw()};
  el('form').onsubmit=e=>{
   e.preventDefault();
   const name=el('#fdName').value.trim();
   if(!name||!ready)return;
   run(async()=>{
    report('Saving draft…');
    const blob=await window.FrostRender.project();
    if(!(blob instanceof Blob)||!blob.size)throw Error('Could not create a project file.');
    const saved=await snapshot(name,blob);
    // The app's dirty flag can only clear after IndexedDB commits the complete file.
    try{await window.FrostRender.saved?.(blob)}catch{}
    confirmId=0;el('#fdSearch').value='';rows=await list();draw();
    el('.fdScroll').scrollTop=0;
    report('Saved “'+name+'” · version '+saved.version+'.')
   })
  };
  el('#fdList').onclick=e=>{
   const b=e.target.closest('button[data-draft]');if(!b||busy)return;
   const item=rows.find(r=>r.id===Number(b.closest('[data-entry]').dataset.entry));if(!item)return;
   const action=b.dataset.draft;
   if(action==='delete'||action==='cancel'){
    confirmId=action==='delete'?item.id:0;draw();
    el('[data-entry="'+item.id+'"] [data-draft="'+(confirmId?'cancel':'delete')+'"]').focus();return
   }
   run(async()=>{
    report('');
    if(action==='confirm'&&confirmId===item.id){
     await remove(item);confirmId=0;rows=await list();draw();
     report('Deleted version '+item.version+' of “'+item.name+'”.');return
    }
    const blob=await get(item.id);
    if(!(blob instanceof Blob)){rows=await list();draw();throw Error('That version is no longer available.')}
    if(action==='open'){
     const opened=await window.FrostRender.restore(blob);
     if(opened)dialog.close();
     else report('The current workspace is unchanged.')
    }else if(action==='download'){
     download(item,blob);report('JSON download started.')
    }
   })
  }
 }
 async function open(){
  if(!dialog)mount();
  if(dialog.open||busy)return;
  ready=false;rows=[];confirmId=0;
  el('#fdSearch').value='';el('#fdSearch').hidden=true;
  el('#fdTotal').textContent='';el('#fdList').replaceChildren();
  let name='Frostbite workspace';
  try{name=window.FrostRender.current()?.title?.trim()||name}catch{}
  el('#fdName').value=name.slice(0,90);
  report('Loading drafts…');dialog.showModal();el('.fdScroll').scrollTop=0;
  await run(async()=>{rows=await list();ready=true;draw();report('')})
 }
 return Object.freeze({open})
})();

;
(()=>{
 'use strict';
 const service='https://frostbite-publisher.twist610.chatgpt.site',publicSite='https://iisatomi.github.io',root='/torn-scripts/';
 const privateMode=location.origin===service;
 const renderer=window.FrostRender,marks='frostbite:published:v1',quick='frostbite:quick-publish:v1';
 const read=(k,def)=>{try{return JSON.parse(localStorage.getItem(k))??def}catch{return def}};
 const persist=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
 const allowed=/^images\/creations\/(charts|banners|posters|canvas|newsletters|spreadsheets|buttons)\/[a-z0-9][a-z0-9-]{0,86}\.png$/;
 const imageLink=path=>publicSite+root+path;
 const pathName=path=>path.split('/').pop().slice(0,-4);
 const clean=t=>String(t).normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').slice(0,55).replace(/^-+|-+$/g,'')||'frostbite';
 const tag=()=>crypto.randomUUID().slice(0,8);
 const cache=paths=>persist(marks,[...new Set(paths.filter(p=>allowed.test(p)))].slice(0,1000));
 const mark=p=>cache([p,...(Array.isArray(read(marks,[]))?read(marks,[]):[])]);
 const dialog=document.createElement('dialog');
 dialog.id='fbPub';dialog.setAttribute('aria-labelledby','fpTitle');
 document.body.append(dialog);
 const q=k=>dialog.querySelector('#fp'+k);
 const icon='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 17A4.5 4.5 0 0 1 5 8a7 7 0 0 1 13.4 1A4.2 4.2 0 0 1 19 17M12 21V10m-4 4 4-4 4 4"/></svg>';
 let generation=0,busy=false,urls=[],fromPublic=null,child,session=null,history=[],connected=false;
 function revoke(){for(const u of urls)URL.revokeObjectURL(u);urls=[]}
 function shell(title){
  revoke();
  dialog.innerHTML='<div class="fpHead"><span>'+icon+'</span><h2 id="fpTitle"></h2><button id="fpClose" type="button" aria-label="Close publisher">×</button></div><div id="fpBody"></div><div id="fpStatus" role="status" aria-live="polite" hidden></div>';
  q('Title').textContent=title;
  q('Close').onclick=()=>{if(!busy)dialog.close()};
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
 }
 function message(s,bad=false){const t=q('Status');t.hidden=!s;t.classList.toggle('fpError',bad);t.textContent=s}
 function error(e){message(e?.message||'Could not finish. Save a local copy and try again.',true)}
 function lock(v){busy=v;q('Close').disabled=v;dialog.setAttribute('aria-busy',String(v));for(const b of dialog.querySelectorAll('button,input,select'))b.disabled=v}
 function remember(){if(privateMode)persist(quick,false);return false}
 async function request(path,opts={}){
  if(!privateMode)throw Error('Open the private publisher first.');
  const r=await fetch('/api/'+path,{credentials:'same-origin',cache:'no-store',redirect:'error',...opts}).catch(()=>{throw Error('Connection interrupted. Check your private sign-in and My Creations before retrying.')});
  const v=await r.json().catch(()=>null);
  if(!r.ok||!v)throw Error(v?.error||'Sign in again at the private publisher.');
  return v
 }
 async function mine(){
  const v=await request('mine');
  connected=v.configured;
  history=v.items.filter(x=>allowed.test(x.path)&&/^[a-f0-9]{40}$/.test(x.sha));
  if(connected)cache(history.map(x=>x.path));
  return connected
 }
 const localBtn='<button type="button" id="fpDraft">Private drafts</button>';
 function drafts(){dialog.close();window.FrostDrafts.open()}
 function shareBtn(){
  let a=document.createElement('a');a.href=service+'/setup';a.textContent='GitHub connection';a.target='_blank';a.rel='noopener';return a
 }
 function reviewSetup(){
  q('Body').innerHTML='<p>Connect your private GitHub App to enable image uploads. Editing, private drafts and downloads work without it.</p><div class="fpActions"><a class="fpMain" href="'+service+'/setup" target="_blank" rel="noopener">Connect GitHub</a>'+localBtn+'</div>';
  q('Draft').onclick=drafts;
 }
 const safePreview=(i)=>{const img=document.createElement('img');img.src=URL.createObjectURL(i.blob);urls.push(img.src);img.alt=i.title;return img};
 function getResults(sent,err){
  shell(sent.length===1?'Image saved to GitHub':sent.length+' images saved to GitHub');
  const assigned=renderer.assign(sent);
  q('Body').innerHTML='<p>GitHub Pages may need a few minutes to update the public links.'+(assigned?' Updated '+assigned+' matching button link'+(assigned===1?'':'s')+' in this project.':'')+'</p><div id="fpLinks"></div><div class="fpActions"><button id="fpMine">My Creations</button><button class="fpMain" id="fpFinish">Done</button></div>';
  for(const r of sent){
   const row=document.createElement('div');row.className='fpLink';
   row.innerHTML='<strong></strong><input readonly aria-label="Public image URL"><div class="fpActions"><button>Copy link</button><button>Copy Torn HTML</button></div>';
   row.firstChild.textContent=r.title;const box=row.querySelector('input');box.value=r.url;
   const img=document.createElement('img');img.src=r.url;img.alt=r.title;img.setAttribute('style','max-width:100%;height:auto;');
   row.querySelectorAll('button').forEach((b,n)=>b.onclick=async()=>{
    box.value=n?img.outerHTML:r.url;
    try{await navigator.clipboard.writeText(box.value);message(n?'Torn HTML copied.':'Image link copied.')}
    catch{box.focus();box.select();message('Text selected. Choose Copy on your device.')}
   });
   q('Links').append(row)
  }
  q('Finish').onclick=()=>dialog.close();q('Mine').onclick=openMine;
  if(err)message(err,true);
 }
 async function save(records){
  if(!privateMode||busy||!records.length)return;
  if(records.some(r=>r.blob.type!=='image/png'||r.blob.size>12582912)){message('Each PNG must be 12 MB or smaller. Try reducing your output size.',true);return}
  lock(true);
  const saved=[];let problem='';
  try{
   for(const i of records){
    message('Saving image '+(saved.length+1)+' of '+records.length+' to GitHub…');
    const resp=await request('publish',{method:'POST',headers:{'Content-Type':'image/png','X-Frostbite':'publish','X-Frost-Path':i.path,...(i.sha?{'X-Frost-Replace':i.sha}:{})},body:i.blob});
    if(resp.path!==i.path||!allowed.test(resp.path))throw Error('Check your library before retrying.');
    const url=imageLink(resp.path);mark(resp.path);saved.push({url,title:i.title,id:i.id,path:resp.path});
    if(fromPublic)fromPublic.postMessage({type:'frostbite-published',path:resp.path},publicSite)
   }
  }catch(e){problem=e.message}
  finally{lock(false)}
  if(saved.length)getResults(saved,problem?'Stopped after '+saved.length+' of '+records.length+' images. '+problem:'');
  else{remember();message(problem,true);q('Body').append(shareBtn())}
 }
 function plan(item){return {...item,path:'images/creations/'+item.category+'/'+clean(item.title)+'-'+tag()+'.png'}}
 function transfer(i){
  const token=tag()+tag();session={token,record:i};child=window.open(service+root+'#receive-'+token,'_blank');
  message(child?'Confirm the preview in the private tab. If your browser separates tabs, open the private editor and load a saved project there.':'Allow the private tab to open, or open the private editor from the main menu.',!child)
 }
 window.addEventListener('message',e=>{
  const msg=e.data;
  if(!privateMode&&session&&child&&e.origin===service&&e.source===child){
   const i=session.record;
   if(msg?.type==='frostbite-ready'&&msg.token===session.token){
    child.postMessage({type:'frostbite-preview',blob:i.blob,path:i.path,token:msg.token},service);
    message('Review the rendered PNG in the private tab before publishing.')
   }
   if(msg?.type==='frostbite-published'&&msg.path===i.path){
    mark(i.path);getResults([{...i,url:imageLink(i.path)}]);session=null
   }
  }
 });
 function openMine(){
  dialog.close();
  if(Home.mode()!=='home')Home.main();
  const launchMine=()=>{
   if(Home.mode()!=='home')return;
   document.querySelector('#start [data-launch=images]').click();
  };
  window.frostNextGallery='mine';launchMine();
 }
 async function render(info,seq,opts,received){
  message('Preparing PNG…');q('Confirm').disabled=true;
  q('Preview').replaceChildren();revoke();
  const key=++opts.attempt;
  const choose=q('Page')?.value||'0';
  let out=received?[received]:choose==='all'?(await renderer.batch()).map(plan):[plan({...renderer.page(Number(choose)),blob:await renderer.png(Number(choose))})];
  if(seq!==generation||key!==opts.attempt)return;
  opts.records=out;
  for(const item of out)q('Preview').append(safePreview(item));
  q('Preview').classList.toggle('fpSet',out.length>1);
  const many=out.length!==1;
  q('Single').hidden=many||!!received;
  q('Name').value=out[0]?.title||'Frostbite';
  if(q('Replace'))q('Replace').value='';
  q('Name').disabled=false;
  q('Confirm').textContent=privateMode?(many?'Save '+out.length+' PNGs to GitHub':'Save to GitHub'):'Review in private publisher';
  q('Confirm').disabled=!out.length;
  message('');
 }
 async function preview(info,received=null,forceReview=false){
  const seq=++generation;
  if(!info)return;
  busy=false;
  const opts={attempt:0,records:[]},canQuick=privateMode&&!received&&info.pages===1&&!['newsletters','spreadsheets'].includes(info.category);
  shell(privateMode?'Save to GitHub':'Publish an image');
  q('Body').innerHTML='<p>Only the finished PNG will be public. All visible text goes with it. Project files stay on your device.</p><div id="fpChoices"></div><div id="fpPreview"></div><div id="fpSingle"><div id="fpVersions"></div><label>Image name<input id="fpName" type="text" maxlength="64" autocomplete="off"></label><small id="fpPath"></small></div><div id="fpPrefs"></div><div class="fpActions"><button class="fpMain" id="fpConfirm" disabled>Preparing…</button>'+localBtn+'</div><div id="fpFoot"></div>';
  q('Draft').onclick=drafts;
  if(received)q('Draft').hidden=true;
  try{
   if(privateMode){
    q('Foot').append(shareBtn());
    message('Checking GitHub connection…');
    const ready=await mine();if(seq!==generation)return;
    if(!ready){message('');reviewSetup();return}
   }else{
    q('Foot').innerHTML='<p>Publishing is for approved accounts. You can use Save and Export without signing in.</p><a target="_blank" rel="noopener" href="'+service+'/">Open private editor</a>';
   }
   if(!received&&(info.pages>1||(privateMode&&info.category==='buttons'))){
    q('Choices').innerHTML='<label>Include<select id="fpPage"></select></label>';
    const pages=q('Page');
    for(let n=0;n<info.pages;n++)pages.add(new Option(info.category==='buttons'?'Selected button':'Page '+(n+1)+' of '+info.pages,n));
    if(privateMode)pages.add(new Option(info.category==='buttons'?'Every design in this menu':'All pages','all'));
    pages.onchange=()=>{q('Confirm').disabled=true;render(info,seq,opts,received).then(()=>{if(seq===generation)showPath()}).catch(error)}
   }
   if(privateMode&&!received){
    const matches=history.filter(x=>x.path.split('/')[2]===info.category);
    if(matches.length){
     q('Versions').innerHTML='<label>Destination<select id="fpReplace"><option value="">Save a new image</option></select></label>';
     matches.forEach(x=>q('Replace').add(new Option('Replace '+pathName(x.path),x.path)));
     q('Replace').onchange=()=>{q('Name').disabled=!!q('Replace').value;showPath()}
    }
   }
   if(canQuick){
    q('Prefs').innerHTML='<label class="fpCheck"><input id="fpQuick" type="checkbox">One tap on the cloud saves a new public PNG next time. Hold Shift while clicking or use Publisher settings to review first.</label>';
    q('Quick').checked=!!read(quick,false)
   }
   await render(info,seq,opts,received);
   if(seq!==generation||!opts.records.length)return;
   function chooseFile(){
    const r=opts.records[0],path=q('Replace')?.value;
    if(received)return r;
    if(path)return {...r,path,sha:history.find(a=>a.path===path).sha};
    return {...r,path:'images/creations/'+r.category+'/'+clean(q('Name').value)+'-'+r.path.slice(-12)}
   }
   function showPath(){
    const r=chooseFile();q('Path').textContent=(r.sha?'Replace in place. Existing links will show the new image. ':'')+r.path;
    if(q('Replace')?.value)q('Confirm').textContent='Replace public image';
    else if(privateMode&&opts.records.length===1)q('Confirm').textContent='Save to GitHub'
   }
   showPath();q('Name').oninput=showPath;
   q('Confirm').onclick=()=>{
    if(!privateMode){transfer(chooseFile());return}
    if(canQuick)persist(quick,q('Quick').checked);
    save(opts.records.length===1?[chooseFile()]:opts.records)
   };
   if(canQuick&&!forceReview&&read(quick,false)===true)q('Confirm').click()
  }catch(e){if(seq===generation)error(e)}
 }
 function settings(){
  shell('Publisher settings');
  q('Body').innerHTML='<p>This editor publishes finished PNGs to the public Frostbite library. The regular Save button always keeps a local project.</p><label class="fpCheck"><input id="fpQuick" type="checkbox">One-tap publishing from the cloud button for artwork and buttons. Newsletters and spreadsheets always show a preview.</label><div class="fpActions"><button id="fpMine">My Creations</button><button id="fpDraft">Private drafts</button></div><div id="fpFoot"><a href="/setup" target="_blank" rel="noopener">GitHub connection</a> &nbsp; <a href="/signout-with-chatgpt?return_to=%2F" target="_blank" rel="noopener">Sign out</a></div>';
  q('Quick').checked=!!read(quick,false);q('Quick').onchange=()=>message(persist(quick,q('Quick').checked)?'Preference saved on this device.':'Storage unavailable.',!read(quick,false)&&q('Quick').checked);
  q('Mine').onclick=openMine;q('Draft').onclick=drafts
 }
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 dialog.addEventListener('close',()=>{generation++;fromPublic=null;session=null;revoke()});
 document.addEventListener('keydown',e=>{if(dialog.open)e.stopImmediatePropagation()},true);
 document.addEventListener('click',e=>{
  const t=e.target.closest('[data-publish]');
  if(!t)return;
  e.stopPropagation();
  if(t.dataset.publish==='drafts')return window.FrostDrafts.open();
  if(t.dataset.publish==='mine')return openMine();
  if(t.dataset.publish==='settings')return settings();
  const info=renderer.current();if(info)preview(info,null,e.shiftKey)
 },true);
 if(privateMode){
  mine().catch(()=>{});
  const token=location.hash.match(/^#receive-([a-f0-9]{16})$/)?.[1];
  if(token&&window.opener){
   const recipient=e=>{
    if(e.origin!==publicSite||e.source!==window.opener||e.data?.type!=='frostbite-preview'||e.data.token!==token)return;
    const {path,blob}=e.data;
    if(!allowed.test(path)||!(blob instanceof Blob)||blob.type!=='image/png'||blob.size>12582912)return;
    window.removeEventListener('message',recipient);
    fromPublic=e.source;
    const i={id:'incoming',title:pathName(path),category:path.split('/')[2],pages:1,path,blob};
    preview(i,i,true)
   };
   window.addEventListener('message',recipient);
   window.opener.postMessage({type:'frostbite-ready',token},publicSite)
  }
 }
})();

