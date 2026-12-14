'use strict';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const TILE = 32;
const SAVE_INDEX_KEY = 'pixelterra:index:v1';
const SAVE_PREFIX = 'pixelterra:save:';
const T = { AIR:0, GRASS:1, DIRT:2, STONE:3, LOG:4, LEAVES:5, PLANK:6, SAND:7, BRICK:8, GLASS:9, TORCH:10, COAL:11, IRON:12, GOLD:13, DIAMOND:14, BEDROCK:15, FLOWER:16, LAVA:17, ALTAR:18, CACTUS:19, SNOW:20 };
const DEFS = {
  [T.GRASS]:{name:'Erde mit Gras', solid:true, hard:.38, tool:'shovel', drop:'dirt', color:'#7b5330'},
  [T.DIRT]:{name:'Erde', solid:true, hard:.3, tool:'shovel', drop:'dirt', color:'#7b5330'},
  [T.SAND]:{name:'Sand', solid:true, hard:.25, tool:'shovel', drop:'sand', color:'#e3c878'},
  [T.SNOW]:{name:'Schnee', solid:true, hard:.3, tool:'shovel', drop:'dirt', color:'#f4f8ff'},
  [T.STONE]:{name:'Stein', solid:true, hard:1.05, tool:'pick', drop:'stone', color:'#8d8d8d'},
  [T.COAL]:{name:'Kohle-Erz', solid:true, hard:1.15, tool:'pick', drop:'coal', color:'#777'},
  [T.IRON]:{name:'Eisen-Erz', solid:true, hard:1.5, tool:'pick', minTier:1, drop:'iron', color:'#c9a386'},
  [T.GOLD]:{name:'Gold-Erz', solid:true, hard:1.9, tool:'pick', minTier:2, drop:'gold', color:'#e8c33c'},
  [T.DIAMOND]:{name:'Diamant-Erz', solid:true, hard:2.6, tool:'pick', minTier:3, drop:'diamond', color:'#7deeff'},
  [T.BEDROCK]:{name:'Grundgestein', solid:true, hard:999, unmineable:true, color:'#333'},
  [T.LOG]:{name:'Holzstamm', solid:true, hard:.8, tool:'axe', drop:'wood', color:'#8a5a2e'},
  [T.PLANK]:{name:'Bretter', solid:true, hard:.6, tool:'axe', drop:'planks', color:'#b08346'},
  [T.LEAVES]:{name:'Blätter', solid:false, hard:.12, tool:'axe', drop:null, color:'#3f7d2e'},
  [T.BRICK]:{name:'Steinziegel', solid:true, hard:1.25, tool:'pick', drop:'brick', color:'#9a8f84'},
  [T.GLASS]:{name:'Glas', solid:true, hard:.3, tool:'none', drop:'glass', color:'#bfe9ff'},
  [T.TORCH]:{name:'Fackel', solid:false, hard:.05, tool:'none', drop:'torch', color:'#ffb648'},
  [T.FLOWER]:{name:'Blume', solid:false, hard:.05, tool:'none', drop:null, color:'#ff7d9b'},
  [T.LAVA]:{name:'Lava', solid:false, hard:999, unmineable:true, color:'#ff6a22'},
  [T.ALTAR]:{name:'Boss-Altar', solid:true, hard:999, unmineable:true, color:'#6e5a9e'},
  [T.CACTUS]:{name:'Kaktus', solid:false, hard:.25, tool:'axe', drop:'sand', color:'#3e8e4f'}
};
const ITEM_NAMES = { wood:'Holz', dirt:'Erde', stone:'Stein', sand:'Sand', planks:'Bretter', coal:'Kohle', iron:'Eisen', gold:'Gold', diamond:'Diamant', gel:'Glibber', torch:'Fackel', glass:'Glas', brick:'Steinziegel', bosseye:'Nacht-Auge', berry:'Honigbeere' };
const ITEM_TILE = { dirt:T.DIRT, stone:T.STONE, wood:T.LOG, planks:T.PLANK, sand:T.SAND, glass:T.GLASS, brick:T.BRICK, torch:T.TORCH };
const PLACE_BLOCKS = ['dirt','stone','wood','planks','sand','glass','brick','torch'];
const TOOL_TIERS = ['Holz','Stein','Eisen','Gold','Diamant'];
const TOOL_POWER = [1,1.75,2.7,4,6];
const SWORD_DMG = [9,16,27,42,68];
const TOOL_NAMES = { pick:'Spitzhacke', axe:'Axt', shovel:'Schaufel', sword:'Schwert' };
const RECIPES = [
  {id:'planks', label:'Bretter ×4', desc:'Aus einem Holzstamm.', cost:{wood:1}, give:{planks:4}},
  {id:'torch', label:'Fackeln ×2', desc:'Erhellen Höhlen und das Dorf.', cost:{wood:1,gel:1}, give:{torch:2}},
  {id:'glass', label:'Glas ×2', desc:'Fenster für dein Haus.', cost:{sand:2}, give:{glass:2}},
  {id:'brick', label:'Steinziegel ×4', desc:'Stabile Wände aus Stein.', cost:{stone:4}, give:{brick:4}},
  {id:'berry', label:'Honigbeere', desc:'Auswählen und klicken: heilt 25 Herzen-Punkte.', cost:{gel:2,wood:1}, give:{berry:1}},
  {id:'stonepick', label:'Stein-Spitzhacke', desc:'Macht Eisen sichtbar und abbaubar.', cost:{stone:3,wood:2}, tool:'pick', tier:1},
  {id:'stoneaxe', label:'Stein-Axt', desc:'Fällt Holz schneller.', cost:{stone:3,wood:2}, tool:'axe', tier:1},
  {id:'stoneshovel', label:'Stein-Schaufel', desc:'Gräbt Erde und Sand schneller.', cost:{stone:2,wood:2}, tool:'shovel', tier:1},
  {id:'stonesword', label:'Stein-Schwert', desc:'Mehr Schaden gegen Monster.', cost:{stone:3,wood:2}, tool:'sword', tier:1},
  {id:'ironpick', label:'Eisen-Spitzhacke', desc:'Nötig für Gold tief unter der Erde.', cost:{iron:3,wood:2}, tool:'pick', tier:2},
  {id:'ironaxe', label:'Eisen-Axt', desc:'Holzarbeiten im Flugtempo.', cost:{iron:3,wood:2}, tool:'axe', tier:2},
  {id:'ironshovel', label:'Eisen-Schaufel', desc:'Gräbt sich wie durch Butter.', cost:{iron:2,wood:2}, tool:'shovel', tier:2},
  {id:'ironsword', label:'Eisen-Schwert', desc:'Für Skelette und den Boss.', cost:{iron:3,wood:2}, tool:'sword', tier:2},
  {id:'goldpick', label:'Gold-Spitzhacke', desc:'Schaltet Diamanten ganz tief unten frei.', cost:{gold:3,wood:2}, tool:'pick', tier:3},
  {id:'goldsword', label:'Gold-Schwert', desc:'Glänzend und brutal.', cost:{gold:3,wood:2}, tool:'sword', tier:3},
  {id:'diamondsword', label:'Diamant-Schwert', desc:'Die beste Klinge der Welt. Viel Erfolg gegen Wiederholungs-Bosse.', cost:{diamond:3,wood:2}, tool:'sword', tier:4},
  {id:'bosseye', label:'Nacht-Auge (Boss-Item)', desc:'Mit G oder über die Hotbar rufen: Das Auge der Nacht erscheint.', cost:{gel:8,wood:4,iron:2}, give:{bosseye:1}}
];

let DPR = 1, W = 0, H = 0;
let S = null;
let P = null, P2 = null, BOSS = null;
let mobs = [], npcs = [], projectiles = [], particles = [], floaters = [];
let cam = {x:0,y:0};
let uiState = 'menu';
let dialogOpen = false, craftOpen = false, helpOpen = false;
let dialogNpc = null, dialogLines = [], dialogIdx = 0;
let keys = new Set();
let mouse = {x: innerWidth/2, y: innerHeight/2, down:false, rdown:false, inside:false};
let selIdx = 0, buildIdx = 3;
let mine = null, swingCd = 0, placeCd = 0, spawnTimer = 1, autosaveTimer = 20, animTime = 0, lavaCd = 0, mineMsgCd = 0;
let surfaceCache = new Map();
let muted = false, audioCtx = null;
let questCache = '', clockCache = '';
let torchesVisible = [];
let sunlight = 1;

const $ = id => document.getElementById(id);
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const lerp = (a,b,t)=>a+(b-a)*t;
const dist = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function hashInt(x,y){
  let h = Math.imul(x|0,374761393) ^ Math.imul(y|0,668265263) ^ Math.imul((S?S.seed:1)|0, 974711);
  h = Math.imul(h ^ (h>>>13), 1274126177);
  return (h ^ (h>>>16))>>>0;
}
function rand2(x,y,salt=0){ return hashInt((x|0)+salt*101, (y|0)-salt*57)/4294967295; }
function noise1(x){
  const xi=Math.floor(x), xf=x-xi, u=xf*xf*(3-2*xf);
  const a=hashInt(xi,101)/4294967295, b=hashInt(xi+1,101)/4294967295;
  return a+(b-a)*u;
}
function noise2(x,y){
  const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi;
  const u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf);
  const a=hashInt(xi,yi)/4294967295, b=hashInt(xi+1,yi)/4294967295;
  const c=hashInt(xi,yi+1)/4294967295, d=hashInt(xi+1,yi+1)/4294967295;
  return lerp(lerp(a,b,u), lerp(c,d,u), v);
}
function surfaceTY(tx){
  if (surfaceCache.has(tx)) return surfaceCache.get(tx);
  let y;
  if (Math.abs(tx) <= 16) y = 20;
  else {
    const hill = noise1(tx*0.04), mountain = Math.pow(noise1(tx*0.006+50),2)*8;
    y = Math.round(22 - hill*4 - mountain);
    y = clamp(y,12,23);
    const blendDist = 30;
    if (Math.abs(tx) < blendDist){
      const w = clamp((Math.abs(tx)-16)/(blendDist-16),0,1);
      y = Math.round(lerp(20,y,w));
    }
  }
  surfaceCache.set(tx,y);
  return y;
}
const isDesert = tx => noise1(tx*0.008+140) > 0.72 && Math.abs(tx)>18;
const isSnow = tx => noise1(tx*0.008+300) > 0.79 && Math.abs(tx)>18;
function treeTile(tx,ty){
  for (let cx=tx-2; cx<=tx+2; cx++){
    if (Math.abs(cx)<=17 || isDesert(cx) || isSnow(cx)) continue;
    if (hashInt(cx,777)%29 !== 0) continue;
    const surf=surfaceTY(cx), h=3+(hashInt(cx,778)%2), top=surf-h;
    if (tx===cx && ty>=top && ty<surf) return T.LOG;
    const dx=Math.abs(tx-cx);
    if (ty>=top-2 && ty<=top && dx<=2){
      if (dx===2 && ty===top-2 && rand2(tx,ty,31)<0.6) continue;
      if (rand2(tx,ty,32)>0.16) return T.LEAVES;
    }
  }
  return 0;
}
function villageTile(tx,ty){
  if (Math.abs(tx)>16) return 0;
  const house=(x1,x2)=>{
    if (ty===20 && tx>=x1 && tx<=x2) return T.PLANK;
    if (ty===15 && tx>=x1+1 && tx<=x2-1) return T.LOG;
    if (ty===16 && tx>=x1-1 && tx<=x2+1) return T.LOG;
    if ((tx===x1||tx===x2) && ty>=17 && ty<=19){
      if (ty>=18) return -1; // Türlücke auf beiden Seiten: Spieler passt durchs Haus
      return T.PLANK;
    }
    if (tx>x1 && tx<x2 && ty>=17 && ty<=19) return -1;
    return 0;
  };
  let v=house(-10,-6); if (v) return v;
  v=house(5,9); if (v) return v;
  if ((tx===-1||tx===1) && ty===19) return T.STONE;
  if (tx>=-1 && tx<=1 && ty===20) return T.BRICK;
  if (tx===13 && ty===19) return T.BRICK;
  if (tx===13 && ty===18) return T.ALTAR;
  if ((tx===-3||tx===3) && ty===19) return T.TORCH;
  if ((tx===-14||tx===14) && ty===19) return T.LOG;
  return 0;
}
function tileAt(tx,ty){
  if (!S) return 0;
  const key=tx+','+ty;
  if (S.overrides.has(key)) return S.overrides.get(key);
  if (ty>=78) return T.BEDROCK;
  if (ty===77 && rand2(tx,ty,7)<0.45) return T.BEDROCK;
  const v=villageTile(tx,ty);
  if (v===-1) return T.AIR;
  if (v) return v;
  const surf=surfaceTY(tx), depth=ty-surf;
  if (depth<0){
    if (isDesert(tx) && hashInt(tx,778)%37===0 && (ty===surf-1||ty===surf-2)) return T.CACTUS;
    const tt=treeTile(tx,ty); if (tt) return tt;
    if (ty===surf-1 && !isDesert(tx) && !isSnow(tx) && rand2(tx,ty,9)<0.035) return T.FLOWER;
    return T.AIR;
  }
  if (depth===0){
    if (Math.abs(tx)<=16) return T.SAND;
    if (isSnow(tx)) return T.SNOW;
    return isDesert(tx) ? T.SAND : T.GRASS;
  }
  if (depth<=3) return isDesert(tx) ? T.SAND : T.DIRT;
  if (ty<76){
    const c1=noise2(tx*0.11,ty*0.11), c2=noise2(tx*0.045+100,ty*0.2);
    if (c1>0.68 || (c2>0.74 && depth>4)) return T.AIR;
    if (ty>=64 && noise2(tx*0.08+9,ty*0.08)>0.76) return T.LAVA;
  }
  const r1=rand2(tx,ty,1), r2=rand2(tx,ty,2), r3=rand2(tx,ty,3), r4=rand2(tx,ty,4);
  if (depth>=48 && r4<0.008) return T.DIAMOND;
  if (depth>=30 && r3<0.012) return T.GOLD;
  if (depth>=14 && r2<0.018) return T.IRON;
  if (depth>=4 && r1<0.026) return T.COAL;
  return T.STONE;
}
function tileDef(tx,ty){ return DEFS[tileAt(tx,ty)] || DEFS[T.AIR] || {name:'Luft',solid:false,hard:1}; }
function isSolid(tx,ty){ const d=DEFS[tileAt(tx,ty)]; return !!(d&&d.solid); }
function setTile(tx,ty,id){ S.overrides.set(tx+','+ty,id); }
function bestTool(type){ return Math.max(0,...(S.owned[type]||[0])); }
function hasTool(type,tier){ return (S.owned[type]||[]).includes(tier); }
function invAdd(item,n){ S.inv[item]=(S.inv[item]||0)+n; if (n>0 && item!=='bosseye') {} }
function invCount(item){ return S.inv[item]||0; }

function createState(name,seed,isPreview=false,id=null){
  const inv={}; Object.keys(ITEM_NAMES).forEach(k=>inv[k]=0); inv.berry=2;
  return { id:id||('w'+Date.now().toString(36)+Math.floor(Math.random()*9999)), name:name||'Meine Welt', seed:seed|0, isPreview,
    overrides:new Map(), inv, owned:{pick:[0],axe:[0],shovel:[0],sword:[0]}, mode:'survival',
    day:1, dayTime:0.32, flags:{talked:{},rewarded:{},bossDefeated:0,pvpKills:0,pvpDeaths:0,pvpOn:false}, playerPos:null, hp:100 };
}
function makeEntity(x,y,w,h,pal={}){
  return {x,y,w,h,vx:0,vy:0,face:1,onGround:false,hitWall:false,landVy:0,walkPhase:0,anim:Math.random()*10,swingCd:0,swingT:1,armAngle:0.6,invuln:0,hp:100,maxHp:100,name:'',pal,attackCd:0};
}
function spawnPos(tx=0){ const feet=surfaceTY(tx)*TILE; return {x:tx*TILE+2,y:feet-52}; }
function resetRuntime(){
  surfaceCache.clear(); mobs=[]; projectiles=[]; particles=[]; floaters=[]; BOSS=null; mine=null; swingCd=0; placeCd=0;
  const pp=S.playerPos || spawnPos(3);
  P=makeEntity(pp.x,pp.y,28,52,{skin:'#f0bd84',hair:'#5a3a1c',shirt:'#3d7ac8',pants:'#5b4632',shoes:'#33241a'});
  P.hp=clamp(S.hp||100,1,100); P.name=S.name||'Spieler';
  P2=makeEntity(pp.x+90,pp.y,28,52,{skin:'#d99a63',hair:'#222',shirt:'#b83a2e',pants:'#2f3550',shoes:'#191919'});
  P2.name='Rex (PvP)'; P2.hp=100; P2.manualUntil=0; P2.strafeDir=1; P2.aiTimer=0;
  npcs=[
    {...makeEntity(0,0,28,52,{skin:'#f2c094',hair:'#8a5a24',shirt:'#b03a5b',pants:'#4a3428',shoes:'#2b1d12'}), id:'mara', name:'Mara · Bürgermeisterin', homeX:-4},
    {...makeEntity(0,0,28,52,{skin:'#c98a5a',hair:'#26221f',shirt:'#c47b24',pants:'#51443a',shoes:'#241a12'}), id:'bram', name:'Bram · Bergmann', homeX:2},
    {...makeEntity(0,0,28,52,{skin:'#f6cfa5',hair:'#7a4aa0',shirt:'#3f8a72',pants:'#39435f',shoes:'#241d33'}), id:'lina', name:'Lina · Heilerin', homeX:7},
    {...makeEntity(0,0,28,52,{skin:'#a8d08a',hair:'#d8b93a',shirt:'#4a7d3a',pants:'#6b4a28',shoes:'#33241a'}), id:'finn', name:'Finn · Kundschafter', homeX:-12}
  ];
  npcs.forEach(n=>{ const p=spawnPos(n.homeX); n.x=p.x; n.y=p.y; });
  cam.x=P.x-W/2; cam.y=P.y-H/2;
}
function moveEntity(e,dt){
  e.hitWall=false; e.landVy=0;
  e.x += e.vx*dt;
  const ty1=Math.floor((e.y+3)/TILE), ty2=Math.floor((e.y+e.h-3)/TILE);
  if (e.vx>0){
    const tx=Math.floor((e.x+e.w)/TILE);
    for(let ty=ty1;ty<=ty2;ty++) if(isSolid(tx,ty)){ e.x=tx*TILE-e.w-0.01; e.vx=0; e.hitWall=true; break; }
  } else if (e.vx<0){
    const tx=Math.floor(e.x/TILE);
    for(let ty=ty1;ty<=ty2;ty++) if(isSolid(tx,ty)){ e.x=(tx+1)*TILE+0.01; e.vx=0; e.hitWall=true; break; }
  }
  const wasGround=e.onGround;
  e.onGround=false;
  e.y += e.vy*dt;
  const tx1=Math.floor((e.x+3)/TILE), tx2=Math.floor((e.x+e.w-3)/TILE);
  if (e.vy>0){
    const ty=Math.floor((e.y+e.h)/TILE);
    for(let tx=tx1;tx<=tx2;tx++) if(isSolid(tx,ty)){ e.landVy=e.vy; e.y=ty*TILE-e.h; e.vy=0; e.onGround=true; break; }
  } else if (e.vy<0){
    const ty=Math.floor(e.y/TILE);
    for(let tx=tx1;tx<=tx2;tx++) if(isSolid(tx,ty)){ e.y=(ty+1)*TILE+0.01; e.vy=0; break; }
  }
  if (!e.onGround && e.vy===0){
    const ty=Math.floor((e.y+e.h+2)/TILE);
    for(let tx=tx1;tx<=tx2;tx++) if(isSolid(tx,ty)){ e.onGround=true; break; }
  }
}
function center(e){ return {x:e.x+e.w/2,y:e.y+e.h/2}; }
function overlaps(a,b){ return a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y; }
function tileAtPx(x,y){ return {tx:Math.floor(x/TILE),ty:Math.floor(y/TILE)}; }
function mouseWorld(){ return {x:mouse.x+cam.x,y:mouse.y+cam.y}; }
function mouseTile(){ const m=mouseWorld(); return tileAtPx(m.x,m.y); }

function calcSunlight(){
  const t=S?S.dayTime:0.35;
  let alt;
  if (t>=0.25 && t<=0.75) alt=Math.sin(((t-0.25)/0.5)*Math.PI);
  else alt=-0.7;
  sunlight=clamp(0.20+alt*0.85,0.14,1);
  return sunlight;
}
function isNight(){ return calcSunlight()<0.38; }
function phaseName(){
  const t=S.dayTime;
  if (t<0.25||t>=0.78) return 'Nacht';
  if (t<0.38) return 'Morgen';
  if (t<0.62) return 'Mittag';
  return 'Abend';
}
function shadeAt(tx,ty){
  const depth=ty-surfaceTY(tx);
  let a=0;
  if (depth>0) a=clamp(depth*0.05,0,0.84);
  const night=(1-sunlight)*0.55;
  if (depth<=1) a=Math.max(a,night);
  else a=Math.max(a,night*0.35);
  return a;
}

function getHotbar(){
  const arr=[];
  for(const type of ['pick','axe','shovel','sword']){
    const tier=bestTool(type);
    arr.push({kind:'tool',id:type+tier,tool:type,tier,label:`${TOOL_TIERS[tier]}-${TOOL_NAMES[type]}`});
  }
  for(const item of PLACE_BLOCKS){
    if (S.mode==='creative' || invCount(item)>0) arr.push({kind:'block',id:'block-'+item,item,label:ITEM_NAMES[item]});
  }
  if (invCount('bosseye')>0) arr.push({kind:'special',id:'bosseye',item:'bosseye',label:'Nacht-Auge'});
  if (invCount('berry')>0) arr.push({kind:'special',id:'berry',item:'berry',label:'Honigbeere'});
  return arr;
}
function selectedItem(hotbar){ const hb=hotbar||getHotbar(); if(!hb.length) return null; selIdx=clamp(selIdx,0,hb.length-1); return hb[selIdx]; }

function toast(msg){
  const box=$('toasts'); if(!box) return;
  while(box.children.length>=4) box.firstChild.remove();
  const d=document.createElement('div'); d.className='toast'; d.textContent=msg; box.appendChild(d);
  setTimeout(()=>{ d.style.opacity='0'; d.style.transition='opacity .3s'; setTimeout(()=>d.remove(),320); },3400);
}
function tone(freq,dur=0.08,type='square',vol=0.045,slideTo=null){
  if(muted) return;
  try{
    if(!audioCtx) audioCtx=new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==='suspended') audioCtx.resume();
    const o=audioCtx.createOscillator(), g=audioCtx.createGain();
    o.type=type; o.frequency.setValueAtTime(freq,audioCtx.currentTime);
    if(slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20,slideTo),audioCtx.currentTime+dur);
    g.gain.setValueAtTime(vol,audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.001,audioCtx.currentTime+dur);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime+dur);
  }catch{}
}
function addParticles(x,y,color,n=8,speed=140,life=0.5,size=5){
  for(let i=0;i<n;i++) particles.push({x,y,vx:(Math.random()-0.5)*speed*2,vy:-Math.random()*speed,life:life*(0.5+Math.random()*0.7),maxLife:life,color,size:size*(0.5+Math.random())});
}
function addFloater(x,y,text,color='#fff2b0'){ floaters.push({x,y,text,color,life:1.1}); }
function tileParticles(tx,ty,id,n=10){ const d=DEFS[id]; addParticles(tx*TILE+16,ty*TILE+16,d?d.color:'#fff',n,120,0.45,5); }

function damagePlayer(amount,srcX=null,src='monster'){
  if(!P || uiState!=='playing') return;
  if(S.mode==='creative' && src!=='pvp') return;
  if(P.invuln>0 && src!=='pvp') return;
  P.hp-=amount;
  if(src!=='pvp') P.invuln=0.55;
  if(srcX!==null){ const dir=center(P).x<srcX?-1:1; P.vx=dir*260; if(src==='pvp') P.vy=-220; }
  addParticles(center(P).x,center(P).y,'#ff5a4d',10,150,0.4,5);
  addFloater(center(P).x,center(P).y-35,'-'+Math.round(amount),'#ff9a8a');
  tone(130,0.14,'sawtooth',0.06,70);
  if(P.hp<=0){
    if(src==='pvp'){
      S.flags.pvpDeaths++; P.hp=100; P.x=P2?P2.x+80:P.x; P.y=P.y-40; P.vx=0; P.vy=0;
      toast('Punkt für Rex! Duell-HP zurückgesetzt.'); tone(220,0.2,'square',0.06,440);
    } else if(S.mode==='survival'){
      uiState='dead'; $('deathPanel').hidden=false; tone(90,0.5,'sawtooth',0.08,40);
    } else P.hp=100;
  }
}
function healPlayer(n,show=true){
  P.hp=clamp(P.hp+n,0,100); if(show){ addFloater(center(P).x,center(P).y-35,'+'+Math.round(n),'#8dff7a'); tone(660,0.12,'sine',0.05,990); }
}
function damageMob(m,dmg,dir=1,src='player'){
  if(m.hp<=0) return;
  m.hp-=dmg; m.vx+=dir*180; if(m.type!=='bat'){ m.vy=Math.min(m.vy,-160); }
  addParticles(center(m).x,center(m).y,m.color||'#ff7a5a',8,150,0.4,5);
  addFloater(center(m).x,center(m).y-m.h/2-10,''+Math.round(dmg),'#ffd75e');
  tone(190,0.07,'square',0.045,110);
  if(m.hp<=0) killMob(m);
}
function killMob(m){
  m.dead=true; addParticles(center(m).x,center(m).y,m.color||'#fff',22,190,0.65,6);
  const drops=m.drops||{};
  for(const [item,n] of Object.entries(drops)){ const c=typeof n==='function'?n():n; if(c>0){ invAdd(item,c); addFloater(center(m).x,center(m).y-20,`+${c} ${ITEM_NAMES[item]}`,'#b7ffb0'); } }
  if(Math.random()<0.22){
    if(S.mode==='survival' && P.hp<100) healPlayer(12,false);
    else { invAdd('berry',1); addFloater(center(m).x,center(m).y-34,'+1 Honigbeere','#ffb0d8'); }
  }
  tone(320,0.16,'square',0.05,700);
}
function damageBoss(dmg,dir){
  if(!BOSS||BOSS.hp<=0) return;
  BOSS.hp-=dmg; BOSS.flash=0.12;
  addParticles(center(BOSS).x,center(BOSS).y,'#c99aff',12,180,0.45,6);
  addFloater(center(BOSS).x,center(BOSS).y-60,''+Math.round(dmg),'#e3b3ff');
  tone(150,0.08,'sawtooth',0.05,90);
  if(!BOSS.warned50 && BOSS.hp<BOSS.maxHp*0.5){ BOSS.warned50=true; BOSS.enraged=true; toast('Das Auge der Nacht rast! Seine Angriffe werden schneller.'); tone(80,0.4,'sawtooth',0.08,240); }
  if(BOSS.hp<=0) killBoss();
}
function killBoss(){
  if(!BOSS) return;
  const c=center(BOSS);
  addParticles(c.x,c.y,'#c99aff',70,330,1.1,8); addParticles(c.x,c.y,'#ffffff',40,240,0.9,6); addParticles(c.x,c.y,'#ffcf4d',35,280,1,6);
  invAdd('diamond',5); invAdd('gold',4); invAdd('gel',20); invAdd('berry',3);
  S.flags.bossDefeated++;
  addFloater(c.x,c.y-70,'BOSS BESIEGT!','#ffe27a');
  toast('Boss besiegt! +5 Diamanten, +4 Gold, +20 Glibber. Jetzt Diamant-Werkzeuge schmieden.');
  tone(180,0.5,'sawtooth',0.08,35); setTimeout(()=>tone(523,0.25,'square',0.05),120); setTimeout(()=>tone(784,0.35,'square',0.05),260);
  BOSS=null;
}
function damageP2(dmg,dir){
  if(!P2||P2.hp<=0||!S.flags.pvpOn) return;
  P2.hp-=dmg; P2.invuln=0.25; P2.vx=dir*280; P2.vy=-240;
  addParticles(center(P2).x,center(P2).y,'#ff8a5a',10,170,0.4,5);
  addFloater(center(P2).x,center(P2).y-35,''+Math.round(dmg),'#ffb35e');
  tone(210,0.08,'square',0.05,120);
  if(P2.hp<=0){
    S.flags.pvpKills++; P2.hp=100; P2.respawnT=2.2; P2.dead=true;
    toast(`Punkt für dich! PvP ${S.flags.pvpKills}:${S.flags.pvpDeaths} — Rex kommt in 2 Sekunden zurück.`);
    tone(520,0.2,'square',0.06,880);
  }
}

function makeMob(type,x,y){
  const base={type,x,y,vx:0,vy:0,face:1,onGround:false,hitWall:false,hopT:0,shootT:1,attackCd:0,dead:false,anim:Math.random()*10,walkPhase:0,landVy:0};
  const stats={
    slime:{w:38,h:28,hp:34,maxHp:34,dmg:6,color:'#69d95f',name:'Schleim',drops:()=>({gel:1+Math.floor(Math.random()*2)})},
    zombie:{w:28,h:52,hp:60,maxHp:60,dmg:10,color:'#7fae5a',name:'Zombie',drops:()=>({gel:1,berry:Math.random()<0.4?1:0})},
    skeleton:{w:28,h:52,hp:44,maxHp:44,dmg:8,color:'#e8e8dd',name:'Skelett',drops:()=>({coal:1,gel:1})},
    spider:{w:44,h:28,hp:38,maxHp:38,dmg:9,color:'#4a3555',name:'Spinne',drops:()=>({gel:2})},
    bat:{w:38,h:24,hp:20,maxHp:20,dmg:6,color:'#6a4a8a',name:'Fledermaus',drops:()=>({coal:Math.random()<0.6?1:0,gel:1})}
  }[type];
  return {...base,...stats,hp:stats.hp,maxHp:stats.maxHp};
}
function findGroundTile(tx,preferredTy=null){
  const surf=surfaceTY(tx);
  let start=preferredTy!==null?preferredTy:surf;
  for(let ty=start;ty<Math.min(76,start+30);ty++){
    if(!isSolid(tx,ty) && isSolid(tx,ty+1)) return ty;
  }
  for(let ty=surf;ty<surf+8;ty++) if(!isSolid(tx,ty)&&isSolid(tx,ty+1)) return ty;
  return surf-1;
}
function trySpawnMob(){
  const cap=S.mode==='creative'?7:9;
  if(mobs.filter(m=>!m.dead).length>=cap) return;
  const pc=center(P), ptx=Math.floor(pc.x/TILE), pty=Math.floor(pc.y/TILE);
  const side=Math.random()<0.5?-1:1;
  const tx=ptx+side*(Math.floor(W/TILE/2)+3+Math.floor(Math.random()*6));
  const depth=pty-surfaceTY(ptx);
  let type='slime';
  if(depth>6 && Math.random()<0.5) type=Math.random()<0.55?'bat':(Math.random()<0.5?'zombie':'skeleton');
  else if(isNight()) type=['zombie','skeleton','spider','zombie'][Math.floor(Math.random()*4)];
  else type=Math.random()<0.7?'slime':'spider';
  let ty;
  if(type==='bat'){
    ty=pty+Math.floor(Math.random()*7)-3;
    if(isSolid(tx,ty)) return;
  } else {
    ty=findGroundTile(tx, depth>6?pty:surfaceTY(tx));
  }
  const m=makeMob(type,tx*TILE,ty*TILE+(type==='bat'?0:32-(type==='slime'||type==='spider'?28:52)));
  if(Math.abs(center(m).x-pc.x)<W*0.55 && depth<=6) return;
  mobs.push(m);
}

function updatePlayer(dt){
  const left=keys.has('KeyA')||(!S.flags.pvpOn&&keys.has('ArrowLeft'));
  const right=keys.has('KeyD')||(!S.flags.pvpOn&&keys.has('ArrowRight'));
  const up=keys.has('KeyW')||keys.has('Space')||(!S.flags.pvpOn&&keys.has('ArrowUp'));
  const down=keys.has('KeyS')||(!S.flags.pvpOn&&keys.has('ArrowDown'));
  const sprint=keys.has('ShiftLeft')||keys.has('ShiftRight');
  let move=0; if(left)move-=1; if(right)move+=1;
  const creative=S.mode==='creative';
  const speed=(sprint?350:235)*(creative?1.35:1);
  if(move!==0) P.face=move;
  if(creative){
    const targetVx=move*speed*1.15;
    P.vx=lerp(P.vx,targetVx,1-Math.pow(0.0001,dt));
    let vyT=0; if(up)vyT=-300; if(down)vyT=290; if(up&&sprint)vyT=-420; if(down&&sprint)vyT=420;
    P.vy=lerp(P.vy,vyT,1-Math.pow(0.0005,dt));
    P.flying=up||down;
  } else {
    P.vx=lerp(P.vx,move*speed,1-Math.pow(0.0001,dt));
    P.vy+=1120*dt; P.vy=clamp(P.vy,-900,980);
    if(up&&P.onGround){ P.vy=-565; P.onGround=false; addParticles(center(P).x,P.y+P.h,'#cbb98d',5,70,0.25,3); tone(240,0.05,'sine',0.02,340); }
    else if(!up&&P.vy<-280) P.vy=-280;
    P.flying=false;
  }
  const mw=mouseWorld(), pc=center(P);
  if(Math.abs(mw.x-pc.x)>8) P.face=mw.x>=pc.x?1:-1;
  P.armAngle=Math.atan2(mw.y-pc.y,mw.x-pc.x);
  const prevVy=P.vy, wasAir=!P.onGround;
  moveEntity(P,dt);
  if(S.mode==='survival'&&wasAir&&P.onGround&&P.landVy>780) damagePlayer(Math.round((P.landVy-780)/38),null,'fall');
  if(Math.abs(P.vx)>20&&P.onGround) P.walkPhase+=Math.abs(P.vx)*dt*0.055;
  if(P.invuln>0)P.invuln-=dt;
  if(P.swingT<1)P.swingT=Math.min(1,P.swingT+dt/0.26);
  lavaCd-=dt;
  const feetTile=tileAtPx(pc.x,P.y+P.h-4);
  if(tileAt(feetTile.tx,feetTile.ty)===T.LAVA&&lavaCd<=0){ lavaCd=0.7; P.vy=-430; damagePlayer(18,null,'lava'); }
  if(P.hp<100&&S.mode==='survival'&&Math.random()<dt*0.03) healPlayer(1,false);
}
function updateP2(dt){
  if(!S.flags.pvpOn||!P2) return;
  if(P2.dead){ P2.respawnT-=dt; if(P2.respawnT<=0){ const p=spawnPos(Math.floor(center(P).x/TILE)+2); P2.x=p.x; P2.y=p.y-20; P2.vx=0;P2.vy=0;P2.hp=100;P2.dead=false; } return; }
  const now=animTime;
  const manual=keys.has('ArrowLeft')||keys.has('ArrowRight')||keys.has('ArrowUp')||keys.has('ArrowDown');
  if(manual)P2.manualUntil=now+3;
  const useManual=now<P2.manualUntil;
  const pc=center(P), rc=center(P2);
  let move=0, jump=false, attack=false;
  if(useManual){
    if(keys.has('ArrowLeft'))move-=1; if(keys.has('ArrowRight'))move+=1;
    jump=keys.has('ArrowUp'); attack=keys.has('ArrowDown')||keys.has('Period');
    if(S.mode==='creative'&&jump){ P2.vy=lerp(P2.vy,-260,dt*8); }
  } else {
    const dx=pc.x-rc.x, adx=Math.abs(dx);
    P2.aiTimer-=dt;
    if(P2.aiTimer<=0){ P2.aiTimer=0.8+Math.random()*1.4; P2.strafeDir=Math.random()<0.72?Math.sign(dx)||1:(Math.random()<0.5?-1:1); }
    if(adx>78) move=Math.sign(dx);
    else if(adx<42) move=-Math.sign(dx)*0.7;
    else move=P2.strafeDir*0.5*(Math.random()<0.5?1:0);
    if(P2.hitWall&&P2.onGround)jump=true;
    if(Math.random()<dt*0.4&&(pc.y<rc.y-40))jump=true;
    attack=adx<84&&Math.abs(pc.y-rc.y)<60;
    if(S.mode==='creative'){ const dy=pc.y-rc.y; P2.vy=clamp(P2.vy+dy*dt*3,-260,260); }
  }
  const creative=S.mode==='creative';
  if(move!==0)P2.face=Math.sign(move);
  else if(Math.abs(pc.x-rc.x)>5)P2.face=pc.x>=rc.x?1:-1;
  P2.vx=lerp(P2.vx,move*(creative?300:240),1-Math.pow(0.0001,dt));
  if(!creative){ P2.vy+=1100*dt; P2.vy=clamp(P2.vy,-900,950); if(jump&&P2.onGround)P2.vy=-540; }
  else { if(!useManual&&!jump)P2.vy*=Math.pow(0.05,dt); if(useManual&&!jump)P2.vy=lerp(P2.vy,0,dt*6); }
  P2.armAngle=P2.face>0?0.2:Math.PI-0.2;
  P2.attackCd-=dt;
  if(attack&&P2.attackCd<=0){
    P2.attackCd=0.55; P2.swingT=0; P2.armAngle=Math.atan2(pc.y-rc.y,pc.x-rc.x);
    if(Math.hypot(pc.x-rc.x,pc.y-rc.y)<92){ damagePlayer(9+Math.floor(Math.random()*5),rc.x,'pvp'); toastThrottled('pvpHit','Rex trifft dich! PvP-Schaden zählt im Duell.'); }
    tone(300,0.05,'square',0.03,170);
  }
  if(P2.swingT<1)P2.swingT=Math.min(1,P2.swingT+dt/0.26);
  if(P2.invuln>0)P2.invuln-=dt;
  moveEntity(P2,dt);
  if(Math.abs(P2.vx)>20&&P2.onGround)P2.walkPhase+=Math.abs(P2.vx)*dt*0.055;
}
let toastThrottle={};
function toastThrottled(key,msg,ms=3500){ const n=Date.now(); if(!toastThrottle[key]||n-toastThrottle[key]>ms){ toastThrottle[key]=n; toast(msg);} }

function updateMob(m,dt){
  if(m.dead)return;
  const pc=center(P), mc=center(m);
  const dx=pc.x-mc.x, dir=dx>=0?1:-1;
  m.face=dir; m.attackCd-=dt;
  if(m.type==='bat'){
    m.vx=lerp(m.vx,dir*150,dt*3); m.vy=lerp(m.vy,Math.sin(animTime*6+m.anim)*70+clamp(pc.y-mc.y,-1,1)*80,dt*4);
    m.x+=m.vx*dt; m.y+=m.vy*dt; m.walkPhase+=dt*14;
  } else {
    m.vy+=1080*dt; m.vy=clamp(m.vy,-850,950);
    if(m.type==='slime'){
      m.hopT-=dt;
      if(m.onGround&&m.hopT<=0){ m.hopT=0.55+Math.random()*0.7; m.vy=-455; m.vx=dir*(120+Math.random()*80); }
      else if(m.onGround)m.vx*=Math.pow(0.001,dt);
    } else if(m.type==='spider'){
      m.vx=lerp(m.vx,dir*165,dt*6);
      if(m.hitWall&&m.onGround)m.vy=-560;
      if(m.onGround&&Math.random()<dt*0.7)m.vy=-470;
    } else if(m.type==='skeleton'){
      const adx=Math.abs(dx);
      if(adx>250)m.vx=lerp(m.vx,dir*95,dt*5);
      else if(adx<160)m.vx=lerp(m.vx,-dir*75,dt*5);
      else m.vx*=Math.pow(0.01,dt);
      if(m.hitWall&&m.onGround)m.vy=-520;
      m.shootT-=dt;
      if(m.shootT<=0&&adx<430&&Math.abs(pc.y-mc.y)<170){
        m.shootT=1.5+Math.random()*0.8;
        const ang=Math.atan2(pc.y-mc.y,pc.x-mc.x);
        projectiles.push({x:mc.x,y:mc.y-4,vx:Math.cos(ang)*330,vy:Math.sin(ang)*330,dmg:9,from:'mob',kind:'bone',life:2.2,r:5});
        tone(520,0.06,'square',0.03,760);
      }
    } else { // zombie
      m.vx=lerp(m.vx,dir*82,dt*5);
      if(m.hitWall&&m.onGround)m.vy=-525;
    }
    moveEntity(m,dt);
    if(m.onGround&&Math.abs(m.vx)>15)m.walkPhase+=Math.abs(m.vx)*dt*0.06;
  }
  if(overlaps(m,{x:P.x,y:P.y,w:P.w,h:P.h})&&m.attackCd<=0){
    m.attackCd=0.85;
    if(S.mode==='survival')damagePlayer(m.dmg,mc.x,'monster');
    else { P.vx=dir*180; addParticles(mc.x,mc.y,'#ffd75e',4,90,0.3,4); }
  }
  if(Math.hypot(mc.x-pc.x,mc.y-pc.y)>1500)m.dead=true;
}
function updateNPCs(dt){
  for(const n of npcs){
    n.vy+=1080*dt; n.vy=clamp(n.vy,-800,950);
    const home=n.homeX*TILE;
    const target=home+Math.sin(animTime*0.28+n.homeX)*26;
    const dx=target-(n.x+n.w/2);
    n.vx=clamp(dx*1.5,-32,32);
    if(Math.abs(n.vx)>3)n.face=n.vx>0?1:-1;
    const pc=center(P);
    if(Math.hypot(pc.x-(n.x+n.w/2),pc.y-(n.y+n.h/2))<100)n.face=pc.x>n.x?1:-1;
    moveEntity(n,dt);
    if(n.onGround&&Math.abs(n.vx)>4)n.walkPhase+=dt*3;
    n.armAngle=n.face>0?0.55:Math.PI-0.55;
  }
}
function summonBoss(fromItem=false){
  if(uiState!=='playing')return;
  if(BOSS){ toast('Das Auge der Nacht ist schon da!'); return; }
  if(fromItem){
    if(invCount('bosseye')<=0){ toast('Du hast kein Nacht-Auge. Handwerk [C] zeigt das Rezept.'); return; }
    invAdd('bosseye',-1);
  }
  const pc=center(P);
  BOSS={x:pc.x-60,y:pc.y-260,w:124,h:94,vx:0,vy:0,hp:720,maxHp:720,enraged:false,warned50:false,atkT:2,shotT:1.2,hitCd:0,flash:0,t:0,face:1,armAngle:0,swingT:1};
  toast('Das Auge der Nacht erwacht! Besiege den Boss für Diamanten und Gold.');
  tone(65,0.7,'sawtooth',0.09,180); setTimeout(()=>tone(110,0.5,'sawtooth',0.07,55),180);
}
function updateBoss(dt){
  if(!BOSS)return;
  const b=BOSS, pc=center(P), bc=center(b);
  b.t+=dt; b.face=pc.x>=bc.x?1:-1; b.hitCd-=dt; if(b.flash>0)b.flash-=dt;
  const tx=pc.x+Math.sin(b.t*0.9)*130, ty=pc.y-190+Math.sin(b.t*1.7)*34;
  const dx=tx-bc.x, dy=ty-bc.y, d=Math.hypot(dx,dy)||1;
  const speed=b.enraged?205:135;
  b.vx=lerp(b.vx,dx/d*speed,dt*2.2); b.vy=lerp(b.vy,dy/d*speed,dt*2.2);
  b.x+=b.vx*dt; b.y+=b.vy*dt;
  if(Math.random()<dt*8)particles.push({x:bc.x+(Math.random()-0.5)*90,y:bc.y+(Math.random()-0.5)*60,vx:-b.vx*0.15,vy:40,life:0.5,maxLife:0.5,color:'#b78cff',size:5});
  b.shotT-=dt; b.atkT-=dt;
  if(b.shotT<=0&&d<650){
    b.shotT=b.enraged?1.05:1.7;
    const base=Math.atan2(pc.y-bc.y,pc.x-bc.x);
    const angles=b.enraged?[-0.35,0,0.35]:[0];
    for(const off of angles) projectiles.push({x:bc.x,y:bc.y,vx:Math.cos(base+off)*300,vy:Math.sin(base+off)*300,dmg:b.enraged?16:12,from:'boss',kind:'eye',life:3,r:8});
    tone(420,0.09,'sine',0.05,180);
  }
  if(b.atkT<=0&&b.enraged){
    b.atkT=3.2;
    for(let i=0;i<10;i++){ const a=(i/10)*Math.PI*2+b.t; projectiles.push({x:bc.x,y:bc.y,vx:Math.cos(a)*215,vy:Math.sin(a)*215,dmg:13,from:'boss',kind:'eye',life:2.6,r:8}); }
    toast('Das Auge feuert einen Ring aus Energie!');
  }
  if(overlaps(b,P)&&b.hitCd<=0){ b.hitCd=0.8; damagePlayer(b.enraged?24:18,bc.x,'boss'); }
}
function updateProjectiles(dt){
  for(const pr of projectiles){
    pr.x+=pr.vx*dt; pr.y+=pr.vy*dt; pr.life-=dt;
    const tp=tileAtPx(pr.x,pr.y);
    if(isSolid(tp.tx,tp.ty)){ pr.life=0; addParticles(pr.x,pr.y,pr.kind==='eye'?'#c99aff':'#ddddcc',5,100,0.3,4); continue; }
    if(pr.from==='mob'||pr.from==='boss'){
      if(pr.x>P.x&&pr.x<P.x+P.w&&pr.y>P.y&&pr.y<P.y+P.h){ pr.life=0; if(S.mode==='survival')damagePlayer(pr.dmg,pr.x-pr.vx*0.1,'projectile'); }
    }
  }
  projectiles=projectiles.filter(p=>p.life>0);
}
function updateParticles(dt){
  for(const p of particles){ p.life-=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=320*dt; }
  particles=particles.filter(p=>p.life>0);
  for(const f of floaters){ f.life-=dt; f.y-=34*dt; }
  floaters=floaters.filter(f=>f.life>0);
}

function reachDist(){
  return S.mode==='creative'?275:185;
}
function canReachWorld(x,y){ const pc=center(P); return Math.hypot(x-pc.x,y-pc.y)<=reachDist(); }
function tryPlace(item,tx,ty,silent=false){
  const id=ITEM_TILE[item]; if(!id)return false;
  const existing=tileAt(tx,ty);
  if(existing!==T.AIR&&existing!==T.FLOWER&&existing!==T.LEAVES) return false;
  const def=DEFS[id];
  const rect={x:tx*TILE,y:ty*TILE,w:TILE,h:TILE};
  if(def.solid){
    const entities=[P,...mobs.filter(m=>!m.dead),...npcs];
    if(P2&&S.flags.pvpOn&&!P2.dead)entities.push(P2);
    if(BOSS)entities.push(BOSS);
    for(const e of entities) if(overlaps(rect,e)) return false;
  }
  if(item==='torch'){
    const support=isSolid(tx,ty+1)||isSolid(tx-1,ty)||isSolid(tx+1,ty)||isSolid(tx,ty-1);
    if(!support){ if(!silent)toastThrottled('torch','Fackeln brauchen einen Block an einer Seite.'); return false; }
  }
  if(S.mode!=='creative'&&invCount(item)<=0){ if(!silent)toastThrottled('noitem','Davon hast du nichts. Baue oder mine zuerst Material ab.'); return false; }
  if(!canReachWorld(tx*TILE+16,ty*TILE+16))return false;
  if(S.mode!=='creative')invAdd(item,-1);
  setTile(tx,ty,id); tileParticles(tx,ty,id,5); tone(230,0.06,'square',0.045,150);
  return true;
}
function breakTile(tx,ty,instant=false){
  const id=tileAt(tx,ty), def=DEFS[id]; if(!def||def.unmineable)return false;
  setTile(tx,ty,T.AIR); tileParticles(tx,ty,id,instant?14:18);
  let drops=[];
  if(id===T.LEAVES){ if(Math.random()<0.14)invAdd('berry',1); }
  else if(id===T.FLOWER){ if(Math.random()<0.25)invAdd('berry',1); }
  else if(def.drop) invAdd(def.drop,1), drops.push(def.drop);
  if(drops.length)addFloater(tx*TILE+16,ty*TILE-6,'+1 '+ITEM_NAMES[drops[0]],'#d9ffb0');
  if(id===T.LOG)addFloater(tx*TILE+16,ty*TILE-22,'+1 Holz','#ffd9a0');
  tone(95,0.08,'sawtooth',0.05,60);
  return true;
}
function doSwingAttack(){
  const pc=center(P), mw=mouseWorld();
  const aim=Math.atan2(mw.y-pc.y,mw.x-pc.x);
  P.swingT=0;
  const sel=selectedItem();
  const swordDmg=sel&&sel.kind==='tool'&&sel.tool==='sword'?SWORD_DMG[sel.tier]:7;
  const range=sel&&sel.kind==='tool'&&sel.tool==='sword'?102:86;
  let best=null,bestD=1e9,bestKind=null;
  const consider=(obj,kind)=>{
    const c=center(obj), d=Math.hypot(c.x-pc.x,c.y-pc.y);
    if(d<range+Math.max(obj.w,obj.h)/2){
      const ang=Math.atan2(c.y-pc.y,c.x-pc.x); let diff=Math.abs(((ang-aim+Math.PI*3)%(Math.PI*2))-Math.PI);
      if(diff<1.25||d<58){ if(d<bestD){best=obj;bestD=d;bestKind=kind;} }
    }
  };
  mobs.filter(m=>!m.dead).forEach(m=>consider(m,'mob'));
  if(BOSS)consider(BOSS,'boss');
  if(S.flags.pvpOn&&P2&&!P2.dead)consider(P2,'p2');
  if(best){
    const dir=center(best).x>=pc.x?1:-1;
    if(bestKind==='mob')damageMob(best,swordDmg,dir);
    else if(bestKind==='boss')damageBoss(swordDmg,dir);
    else damageP2(swordDmg,dir);
    tone(340,0.06,'square',0.045,180);
  }
}
function updateActions(dt){
  swingCd-=dt; placeCd-=dt; mineMsgCd-=dt;
  const sel=selectedItem(); if(!sel)return;
  const panelsBlocked=craftOpen||helpOpen||dialogOpen;
  if(panelsBlocked){ mine=null; return; }
  if(sel.kind==='tool'){
    const isSword=sel.tool==='sword';
    if(swingCd<=0&&mouse.down){ swingCd=isSword?0.30:0.24; P.swingT=0; doSwingAttack(); tone(520,0.04,'sine',0.018,300); }
    if(mouse.down){
      const mt=mouseTile(), id=tileAt(mt.tx,mt.ty), def=DEFS[id];
      const inReach=canReachWorld(mt.tx*TILE+16,mt.ty*TILE+16);
      if(!inReach||!def||id===T.AIR||def.unmineable){
        mine=null;
        if(def&&def.unmineable&&inReach)toastThrottled('unmine','Das kannst du nicht abbauen.',2500);
      } else if(isSword&&id!==T.LEAVES&&id!==T.FLOWER){
        mine=null;
      } else {
        const needTier=def.minTier||0;
        const relevant=def.tool&&def.tool!=='none'?def.tool:sel.tool;
        const tier=bestTool(relevant);
        if(needTier>tier){
          mine=null;
          if(Math.random()<dt*2)tileParticles(mt.tx,mt.ty,id,2);
          const reqName=TOOL_TIERS[needTier]+'-'+TOOL_NAMES[relevant];
          toastThrottled('tier','Du brauchst: '+reqName+'. Rezept mit C öffnen.',3000);
        } else {
          if(S.mode==='creative'){
            if(swingCd<=0.12){ breakTile(mt.tx,mt.ty,true); mine=null; }
          } else {
            if(!mine||mine.key!==mt.tx+','+mt.ty||mine.id!==id) mine={key:mt.tx+','+mt.ty,tx:mt.tx,ty:mt.ty,id,prog:0,stage:-1};
            let power=0.38;
            if(def.tool===sel.tool)power=TOOL_POWER[sel.tier];
            else if(def.tool==='none')power=1.1;
            else if(sel.tool==='sword')power=0.55;
            const need=Math.max(0.08,(def.hard||0.5)/power);
            mine.prog+=dt/need;
            const stage=Math.floor(mine.prog*4);
            if(stage!==mine.stage){ mine.stage=stage; tone(150+stage*50,0.04,'sawtooth',0.03,90); tileParticles(mt.tx,mt.ty,id,2); }
            if(mine.prog>=1){ breakTile(mt.tx,mt.ty); mine=null; }
          }
        }
      }
    } else mine=null;
  } else {
    mine=null;
    if(mouse.down&&sel.kind==='block'&&placeCd<=0){
      const mt=mouseTile();
      if(tryPlace(sel.item,mt.tx,mt.ty))placeCd=0.18;
    }
  }
  if(mouse.rdown&&placeCd<=0){
    const mt=mouseTile(), item=PLACE_BLOCKS[buildIdx];
    if(tryPlace(item,mt.tx,mt.ty))placeCd=0.16;
  }
}
function interact(){
  if(craftOpen||helpOpen)return;
  if(dialogOpen){ advanceDialog(); return; }
  const pc=center(P);
  let best=null,bd=1e9;
  for(const n of npcs){ const nc=center(n),d=Math.hypot(nc.x-pc.x,nc.y-pc.y); if(d<95&&d<bd){bd=d;best=n;} }
  if(best){ openDialog(best); return; }
  const altar={x:13.5*TILE,y:19*TILE};
  if(Math.hypot(altar.x-pc.x,altar.y-pc.y)<105){
    if(BOSS)toast('Das Auge ist schon unterwegs.'); else { toast('Der Altar summt … das Auge der Nacht erwacht!'); summonBoss(false); }
  }
}
function npcLines(n){
  const t=S.flags.talked||{};
  if(n.id==='mara') return [
    t.mara?'Willkommen zurück, Wanderer. Das Dorf braucht deine Spitzhacke — und dein Herz.':'Willkommen im Startdorf von Pixelterra, Wanderer! Ich bin Mara, die Bürgermeisterin.',
    'So spielst du: A/D laufen, W oder Leertaste springen. Halte die Linke Maustaste gedrückt, um Blöcke abzubauen und zu kämpfen.',
    'Rechtsklick setzt Blöcke. Mit Q wechselst du den Bau-Block, mit dem Mausrad oder 1–0 dein Werkzeug.',
    'Drücke C für Handwerk. Unser Weg führt von Holz über Stein und Eisen bis zu Diamanten tief unter der Erde.',
    S.flags.bossDefeated>0?'Das Auge der Nacht wurde besiegt. Die Mine ist jetzt unser Schatz!':'Nachts wird es gefährlich: Zombies und Skelette kommen. Tagsüber übe an Schleimen — und rufe später den Boss.'
  ];
  if(n.id==='bram') return [
    'Bram hier. Ohne gute Spitzhacke kein Bergwerk, keine Diamanten.',
    'Schlage dich mit der Axt zu Holz durch, baue Bretter und Fackeln mit C. Mit Stein baust du dir bessere Werkzeuge.',
    'Eisen findest du ab mittlerer Tiefe, Gold viel tiefer, Diamanten fast am Grundgestein. Fackeln sind dein bestes Licht.',
    S.flags.rewarded.bram?'Deine Stein-Spitzhacke arbeitet schon fleißig. Weiter so!':'Nimm diese Stein-Spitzhacke und Kohle von mir — jetzt kannst du Eisen abbauen.'
  ];
  if(n.id==='lina') return [
    'Lina, Heilerin des Dorfes. Setz dich kurz nicht — ich schaue nach deinen Wunden.',
    'Im Überleben zählen deine Herzen. Honigbeeren heilen dich — wähle sie in der Hotbar und klicke.',
    'Falls du fällst, wachen wir im Dorf über dich und du startest hier neu. Deine Sachen bleiben bei dir.',
    'Creative-Modus [F] ist zum Bauen und Fliegen da: keine Herzen, kein Schaden, sofortiger Blockbruch.'
  ];
  return [
    'Finn, Kundschafter. Ich habe die Welt vermessen: Sie ist endlos nach links und rechts.',
    'Höhlen findest du als dunkle Gänge unter der Erde. Dort wohnen Fledermäuse — und die guten Erze.',
    'Für PvP drücke V: Rex fordert dich zum Duell. Lokal kann eine zweite Person mit Pfeiltasten spielen — Pfeil runter schlägt zu.',
    S.flags.bossDefeated>0?'Der Boss ist Geschichte. Ein zweiter Kampf wartet, wenn du willst — das Nacht-Auge lässt sich erneut herstellen.':'Das Auge der Nacht: Stelle es aus Glibber, Holz und Eisen her [C], rufe es mit G — oder nutze den Altar östlich im Dorf.'
  ];
}
function openDialog(n){
  dialogNpc=n; dialogLines=npcLines(n); dialogIdx=0; dialogOpen=true;
  $('dialogBox').hidden=false; $('dialogName').textContent=n.name; $('dialogText').textContent=dialogLines[0];
  tone(440,0.08,'sine',0.04,660);
  if(n.id==='lina'&&S.mode==='survival'&&P.hp<100){ healPlayer(40); toast('Lina hat dich geheilt.'); }
}
function advanceDialog(){
  if(dialogIdx<dialogLines.length-1){ dialogIdx++; $('dialogText').textContent=dialogLines[dialogIdx]; tone(500,0.05,'sine',0.035,720); return; }
  closeDialog();
}
function closeDialog(){
  if(!dialogOpen)return;
  const n=dialogNpc;
  dialogOpen=false; $('dialogBox').hidden=true;
  if(n){
    S.flags.talked[n.id]=true;
    if(!S.flags.rewarded[n.id]){
      S.flags.rewarded[n.id]=true;
      if(n.id==='mara'){ invAdd('torch',4); invAdd('berry',1); toast('Mara gibt dir 4 Fackeln und eine Honigbeere.'); }
      if(n.id==='bram'){ if(!hasTool('pick',1))S.owned.pick.push(1); invAdd('coal',3); toast('Bram gibt dir die Stein-Spitzhacke und 3 Kohle.'); }
      if(n.id==='finn'){ if(!hasTool('sword',1))S.owned.sword.push(1); invAdd('wood',4); toast('Finn gibt dir ein Stein-Schwert und 4 Holz.'); }
      if(n.id==='lina'){ invAdd('berry',2); toast('Lina gibt dir 2 Honigbeeren.'); }
      tone(660,0.18,'sine',0.05,990);
    }
  }
  dialogNpc=null; updateQuest(true);
}
function objective(){
  const t=S.flags.talked||{};
  if(!t.mara||!t.bram) return {text:'Sprich im Dorf mit Mara und Bram.', sub:'Sie stehen in der Nähe der Häuser. E = Reden.'};
  if(invCount('wood')<5) return {text:'Sammle 5 Holz mit der Axt.', sub:`Holz: ${invCount('wood')} / 5 — Bäume rund ums Dorf.`};
  if(!hasTool('pick',1)) return {text:'Baue eine Stein-Spitzhacke [C].', sub:'Braucht 3 Stein und 2 Holz.'};
  if(invCount('iron')<3) return {text:'Mine 3 Eisen-Erz tief unter der Erde.', sub:`Eisen: ${invCount('iron')} / 3 — grabe dich nach unten, Fackeln helfen.`};
  if(S.flags.bossDefeated<=0 && !BOSS) return {text:'Rufe das Auge der Nacht [G].', sub:'Rezept in C — oder Altar östlich im Dorf mit E.'};
  if(BOSS) return {text:'Besiege das Auge der Nacht!', sub:`Boss-HP: ${Math.max(0,Math.ceil(BOSS.hp))}`};
  if(!hasTool('pick',3)) return {text:'Baue eine Gold-Spitzhacke und suche Diamanten.', sub:'Diamanten liegen sehr tief, über dem Grundgestein.'};
  return {text:'Freies Spiel: Baue, baue weiter ab — die Welt ist endlos.', sub:Object.entries(S.inv).filter(([,v])=>v>0).map(([k,v])=>ITEM_NAMES[k]+': '+v).join(' · ')};
}
let lastQuestKey='';
function updateQuest(force=false){
  if(!S)return;
  const o=objective(), key=o.text+'|'+o.sub;
  if(force||key!==lastQuestKey){ lastQuestKey=key; $('questText').textContent=o.text; $('questSub').textContent=o.sub; }
}
function renderRecipes(){
  const list=$('recipeList'); if(!list)return;
  list.innerHTML=RECIPES.map((r,i)=>{
    const owned=r.tool?hasTool(r.tool,r.tier):false;
    const can=!owned&&Object.entries(r.cost).every(([k,v])=>invCount(k)>=v);
    const cost=Object.entries(r.cost).map(([k,v])=>`${ITEM_NAMES[k]} ${invCount(k)}/${v}`).join(' · ');
    return `<div class="recipe"><div><b>${r.label}</b><p>${r.desc}</p><p class="cost">Kosten: ${cost}${owned?' · schon gebaut':''}</p></div><button type="button" data-recipe="${i}" ${can?'':'disabled'}>Herstellen</button></div>`;
  }).join('');
}
function craftRecipe(r){
  if(r.tool&&hasTool(r.tool,r.tier))return;
  for(const [k,v] of Object.entries(r.cost)){ if(invCount(k)<v){toast('Nicht genug Material.');return;} }
  for(const [k,v] of Object.entries(r.cost))invAdd(k,-v);
  let msg=r.label+' hergestellt.';
  if(r.tool){ if(!S.owned[r.tool].includes(r.tier))S.owned[r.tool].push(r.tier); msg=`${TOOL_TIERS[r.tier]}-${TOOL_NAMES[r.tool]} gebaut!`; }
  else if(r.give){ for(const [k,v] of Object.entries(r.give))invAdd(k,v); }
  toast(msg); tone(523,0.12,'square',0.05); setTimeout(()=>tone(784,0.16,'square',0.05),90);
  renderRecipes(); updateQuest(true);
}
function setMode(m){
  if(!S)return;
  S.mode=m;
  if(m==='creative'){ P.hp=100; P.vy=0; toast('Creative-Modus: Fliegen mit W/S, keine Herzen, kein Schaden, Sofort-Abbau.'); }
  else { P.hp=Math.max(P.hp,60); toast('Überlebens-Modus: Herzen an, Schaden an, Werkzeuge zählen.'); }
  $('modeBtn').textContent=m==='creative'?'Creative':'Überleben';
  $('modeBtn').classList.toggle('on',m==='creative');
  $('modeBadge').textContent=m==='creative'?'Creative · Fliegen':'Überleben';
  $('modeBadge').style.background=m==='creative'?'#27536e':'#6e3e13';
  tone(m==='creative'?740:330,0.12,'sine',0.05,m==='creative'?1100:210);
}
function setPvp(on){
  S.flags.pvpOn=on;
  if(on){
    if(!P2)P2=makeEntity(center(P).x+80,center(P).y,28,52,{skin:'#d99a63',hair:'#222',shirt:'#b83a2e',pants:'#2f3550',shoes:'#191919'});
    P2.dead=false;P2.hp=100; const s=spawnPos(Math.floor(center(P).x/TILE)+3); P2.x=s.x;P2.y=s.y-10;P2.vx=0;P2.vy=0;
    toast('PvP an! Rex fordert dich zum Duell. Lokal: Pfeiltasten steuern Rex, Pfeil runter schlägt zu.');
  } else toast('PvP aus. Rex geht nach Hause.');
  $('pvpBtn').textContent=on?'PvP an':'PvP aus'; $('pvpBtn').classList.toggle('on',on);
  tone(on?880:440,0.12,'square',0.05,on?660:220);
}
function localStorageGet(k){ try{return localStorage.getItem(k);}catch{return null;} }
function loadIndex(){ try{return JSON.parse(localStorageGet(SAVE_INDEX_KEY)||'[]');}catch{return [];} }
function saveWorld(silent=false){
  if(!S||S.isPreview){ if(!silent)toast('Erst eine neue Welt starten.'); return false; }
  try{
    S.playerPos={x:P.x,y:P.y}; S.hp=Math.round(P.hp);
    const data={v:1,id:S.id,name:S.name,seed:S.seed,overrides:[...S.overrides.entries()],inv:S.inv,owned:S.owned,mode:S.mode,day:S.day,dayTime:S.dayTime,flags:S.flags,playerPos:S.playerPos,hp:S.hp,savedAt:Date.now()};
    localStorage.setItem(SAVE_PREFIX+S.id,JSON.stringify(data));
    let idx=loadIndex().filter(w=>w.id!==S.id);
    idx.push({id:S.id,name:S.name,seed:S.seed,updatedAt:Date.now(),day:S.day,mode:S.mode});
    localStorage.setItem(SAVE_INDEX_KEY,JSON.stringify(idx));
    renderSaveList();
    if(!silent)toast('Welt „'+S.name+'“ in localStorage gespeichert.');
    return true;
  }catch(e){ if(!silent)toast('Speichern fehlgeschlagen: localStorage ist voll oder blockiert.'); return false; }
}
function applyLoadedWorld(data){
  S=createState(data.name,data.seed,false,data.id);
  S.overrides=new Map(data.overrides||[]);
  S.inv={...S.inv,...(data.inv||{})}; S.owned=data.owned||S.owned; S.mode=data.mode||'survival';
  S.day=data.day||1; S.dayTime=data.dayTime??0.32; S.flags={talked:{},rewarded:{},bossDefeated:0,pvpKills:0,pvpDeaths:0,pvpOn:false,...(data.flags||{})};
  S.playerPos=data.playerPos||null; S.hp=data.hp||100;
  resetRuntime(); uiState='playing'; $('menu').style.display='none'; $('deathPanel').hidden=true;
  $('worldLabel').textContent=`${S.name} · Seed ${S.seed}`;
  $('modeBtn').textContent=S.mode==='creative'?'Creative':'Überleben';
  $('modeBadge').textContent=S.mode==='creative'?'Creative · Fliegen':'Überleben';
  $('pvpBtn').textContent=S.flags.pvpOn?'PvP an':'PvP aus'; $('pvpBtn').classList.toggle('on',!!S.flags.pvpOn);
  selIdx=0; lastQuestKey=''; updateQuest(true);
}
function startNewWorld(){
  const name=($('worldName').value||'Meine Welt').trim()||'Meine Welt';
  const seedText=$('worldSeed').value.trim();
  const seed=seedText===''?Math.floor(Math.random()*1000000000):(parseInt(seedText,10)||0);
  S=createState(name,seed,false);
  resetRuntime(); uiState='playing'; $('menu').style.display='none'; $('deathPanel').hidden=true;
  $('worldLabel').textContent=`${S.name} · Seed ${S.seed}`;
  setMode('survival'); if(S.flags.pvpOn)setPvp(false); updateQuest(true); saveWorld(true);
  toast('Willkommen in Pixelterra! Sprich mit Mara [E] — das Dorf erklärt dir alles.');
  tone(523,0.15,'square',0.05); setTimeout(()=>tone(784,0.2,'square',0.05),120);
}
function renderSaveList(){
  const box=$('saveList'); if(!box)return;
  const idx=loadIndex().sort((a,b)=>b.updatedAt-a.updatedAt);
  const cont=$('continueBtn'); if(cont)cont.disabled=idx.length===0;
  if(!idx.length){ box.innerHTML='<p class="empty">Noch keine gespeicherte Welt.</p>'; return; }
  box.innerHTML=idx.map(w=>{
    const d=new Date(w.updatedAt);
    return `<div class="save-row"><div><b>${escapeHtml(w.name)}</b><small>Seed ${w.seed} · Tag ${w.day||1} · ${d.toLocaleString('de-DE')}</small></div><button type="button" data-load="${w.id}">Laden</button><button type="button" data-del="${w.id}">Löschen</button></div>`;
  }).join('');
}
function escapeHtml(s){ return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function loadWorldById(id){
  const raw=localStorageGet(SAVE_PREFIX+id); if(!raw){toast('Welt nicht gefunden.');return;}
  try{ applyLoadedWorld(JSON.parse(raw)); toast('Welt „'+S.name+'“ geladen.'); saveWorld(true); }
  catch{ toast('Diese Speicherdatei ist beschädigt.'); }
}

function resize(){
  DPR=Math.min(window.devicePixelRatio||1,1.5);
  W=window.innerWidth; H=window.innerHeight;
  canvas.width=Math.floor(W*DPR); canvas.height=Math.floor(H*DPR);
  canvas.style.width=W+'px'; canvas.style.height=H+'px';
}
window.addEventListener('resize',resize);

const mix=(a,b,t)=>[Math.round(lerp(a[0],b[0],t)),Math.round(lerp(a[1],b[1],t)),Math.round(lerp(a[2],b[2],t))];
const css=c=>`rgb(${c[0]},${c[1]},${c[2]})`;
function drawSky(){
  calcSunlight();
  const dayTop=[86,168,224], dayHor=[186,229,245], nightTop=[7,13,36], nightHor=[27,39,70], duskHor=[245,150,84];
  const dayF=clamp((sunlight-0.15)/0.7,0,1);
  let top=mix(nightTop,dayTop,dayF), hor=mix(nightHor,dayHor,dayF);
  const t=S?S.dayTime:0.35;
  const nearEdge=(Math.abs(t-0.25)<0.07||Math.abs(t-0.75)<0.07)?1:0;
  if(nearEdge)hor=mix(hor,duskHor,0.55);
  const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,css(top)); g.addColorStop(1,css(hor));
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  if(sunlight<0.55){
    ctx.fillStyle=`rgba(255,255,255,${(0.55-sunlight)*1.4})`;
    for(let i=0;i<70;i++){
      const x=(rand2(i,3,5)*(W+200)-cam.x*0.08%(W+200)+(W+200))%(W+200)-100;
      const y=rand2(i,8,6)*H*0.55;
      const s=rand2(i,9,7)>0.85?2.4:1.3;
      ctx.fillRect(x,y,s,s);
    }
  }
  const sunProg=clamp((t-0.25)/0.5,0,1);
  if(t>=0.22&&t<=0.78){
    const sx=lerp(60,W-60,sunProg), sy=95+Math.sin(sunProg*Math.PI)*-38+(1-sunProg)*110;
    ctx.fillStyle='#ffe27a'; ctx.beginPath(); ctx.arc(sx,sy,26,0,7); ctx.fill();
    ctx.fillStyle='rgba(255,226,122,0.25)'; ctx.beginPath(); ctx.arc(sx,sy,42,0,7); ctx.fill();
  } else {
    const mp=t<0.25?(t+0.75):(t-0.25);
    const prog=clamp(mp/0.5,0,1), sx=lerp(70,W-70,prog), sy=90+Math.sin(prog*Math.PI)*-25;
    ctx.fillStyle='#e8ecf2'; ctx.beginPath(); ctx.arc(sx,sy,21,0,7); ctx.fill();
    ctx.fillStyle='rgba(232,236,242,0.18)'; ctx.beginPath(); ctx.arc(sx,sy,34,0,7); ctx.fill();
    ctx.fillStyle='#c8ced8'; ctx.beginPath(); ctx.arc(sx-6,sy-3,4,0,7); ctx.arc(sx+7,sy+5,3,0,7); ctx.fill();
  }
  ctx.fillStyle=sunlight>0.5?'rgba(255,255,255,0.88)':'rgba(150,165,190,0.55)';
  for(let i=0;i<9;i++){
    const span=W+320;
    let x=((i*337 - cam.x*0.25 - animTime*7)%span+span)%span-160;
    const y=36+rand2(i,4,2)*150;
    ctx.beginPath(); ctx.ellipse(x,y,42,13,0,0,7); ctx.ellipse(x+32,y+3,34,10,0,0,7); ctx.ellipse(x-35,y+4,30,9,0,0,7); ctx.fill();
  }
  const centerSurfY=(surfaceTY(Math.floor((cam.x+W/2)/TILE))-cam.y/TILE)*TILE;
  const layers=[{amp:46,off:0.35,col:dayF>0.4?'rgba(74,116,72,0.55)':'rgba(28,42,54,0.75)'},{amp:28,off:0.55,col:dayF>0.4?'rgba(54,96,55,0.7)':'rgba(20,33,42,0.85)'}];
  for(const L of layers){
    ctx.fillStyle=L.col; ctx.beginPath(); ctx.moveTo(0,H);
    for(let x=0;x<=W;x+=24){
      const wx=(cam.x+x)*L.off;
      const y=centerSurfY-24-Math.sin(wx*0.01)*L.amp-Math.sin(wx*0.003+2)*18;
      ctx.lineTo(x,y);
    }
    ctx.lineTo(W,H); ctx.closePath(); ctx.fill();
  }
}
function speckles(tx,ty,n,colors,size=4,salt=0){
  for(let i=0;i<n;i++){
    const r=rand2(tx*31+i*7,ty*17-i*3,salt);
    const r2=rand2(tx*13-i*5,ty*29+i,salt+3);
    ctx.fillStyle=colors[Math.floor(r*colors.length)%colors.length];
    ctx.fillRect(r2*(TILE-size),r*(TILE-size),size,size);
  }
}
function drawTileGraphic(id,sx,sy,tx,ty){
  ctx.save(); ctx.translate(sx,sy);
  const s=TILE;
  switch(id){
    case T.GRASS: case T.DIRT:
      ctx.fillStyle='#7b5330'; ctx.fillRect(0,0,s,s); speckles(tx,ty,14,['#684423','#8d6339','#5d3d20','#966f42'],4,1);
      if(id===T.GRASS){ ctx.fillStyle='#5ea843'; ctx.fillRect(0,0,s,11); ctx.fillStyle='#77c653'; ctx.fillRect(0,0,s,5);
        ctx.fillStyle='#5ea843'; for(let i=0;i<5;i++){ const gx=rand2(tx,ty,i)*s; ctx.fillRect(gx,8+rand2(tx,ty,i+9)*6,4,6); }
      } break;
    case T.SNOW:
      ctx.fillStyle='#8a6540'; ctx.fillRect(0,8,s,s-8); speckles(tx,ty,8,['#75522f','#9a744a'],4,2);
      ctx.fillStyle='#f7fbff'; ctx.fillRect(0,0,s,12); ctx.fillStyle='#dfeaf5'; ctx.fillRect(0,9,s,4); break;
    case T.SAND:
      ctx.fillStyle='#e5ca7d'; ctx.fillRect(0,0,s,s); speckles(tx,ty,16,['#d3b365','#f2dd9b','#c6a558'],3,3); break;
    case T.STONE: case T.COAL: case T.IRON: case T.GOLD: case T.DIAMOND: {
      ctx.fillStyle= id===T.STONE?'#8b8d8f':'#7f8285'; ctx.fillRect(0,0,s,s);
      speckles(tx,ty,12,['#6f7173','#9fa1a0','#666','#a9abab'],4,4);
      ctx.strokeStyle='rgba(60,60,62,0.55)'; ctx.lineWidth=2; ctx.beginPath();
      ctx.moveTo(rand2(tx,ty,5)*s,4); ctx.lineTo(rand2(tx,ty,6)*s,16); ctx.lineTo(rand2(tx,ty,7)*s,28); ctx.stroke();
      const oreCols={};
      oreCols[T.COAL]=['#2e2e2e','#454545']; oreCols[T.IRON]=['#d8a37c','#b97f5c']; oreCols[T.GOLD]=['#ffd94d','#e0aa23']; oreCols[T.DIAMOND]=['#8df4ff','#3fc6dd'];
      if(oreCols[id]){
        for(let i=0;i<4;i++){
          const ox=6+rand2(tx,ty,i+20)*18, oy=6+rand2(tx,ty,i+30)*18;
          ctx.fillStyle=oreCols[id][i%2]; ctx.beginPath(); ctx.moveTo(ox,oy-5); ctx.lineTo(ox+5,oy); ctx.lineTo(ox,oy+5); ctx.lineTo(ox-5,oy); ctx.closePath(); ctx.fill();
          ctx.fillStyle='rgba(255,255,255,0.65)'; ctx.fillRect(ox-1,oy-2,2,2);
        }
      }
      break; }
    case T.BEDROCK:
      ctx.fillStyle='#3a3a3e'; ctx.fillRect(0,0,s,s); speckles(tx,ty,10,['#222226','#55555a','#19191c'],7,6); break;
    case T.LOG:
      ctx.fillStyle='#8a5a2e'; ctx.fillRect(0,0,s,s);
      ctx.fillStyle='#6d4520'; [4,12,21,28].forEach(x=>ctx.fillRect(x,0,3,s));
      ctx.fillStyle='#a97843'; ctx.fillRect(9,0,2,s); ctx.fillRect(24,0,2,s);
      if(rand2(tx,ty,8)>0.75){ ctx.fillStyle='#5d3a1c'; ctx.beginPath(); ctx.ellipse(16,16,4,6,0,0,7); ctx.fill(); } break;
    case T.PLANK:
      ctx.fillStyle='#b08346'; ctx.fillRect(0,0,s,s);
      [10,21].forEach(y=>{ ctx.fillStyle='#7c5627'; ctx.fillRect(0,y,s,2); });
      ctx.fillStyle='#8a6534'; const jx=(rand2(tx,ty,9)>0.5?10:22); ctx.fillRect(jx,0,2,10); ctx.fillRect(30-jx,11,2,10); ctx.fillRect(jx,22,2,10);
      speckles(tx,ty,7,['#96703b','#c79a58'],5,10); break;
    case T.LEAVES:
      ctx.fillStyle='#2f6126'; ctx.beginPath(); ctx.arc(8,10,9,0,7); ctx.arc(23,8,10,0,7); ctx.arc(14,21,11,0,7); ctx.arc(27,24,8,0,7); ctx.fill();
      speckles(tx,ty,10,['#3f7d2e','#57963e','#27551f'],6,11); break;
    case T.BRICK:
      ctx.fillStyle='#9a8f84'; ctx.fillRect(0,0,s,s); ctx.strokeStyle='#6e6459'; ctx.lineWidth=2;
      [9,20].forEach(y=>{ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(s,y);ctx.stroke();});
      ctx.beginPath(); ctx.moveTo(16,0);ctx.lineTo(16,9);ctx.moveTo(8,9);ctx.lineTo(8,20);ctx.moveTo(24,20);ctx.lineTo(24,32);ctx.stroke();
      speckles(tx,ty,6,['#877b6d','#aaa096'],4,12); break;
    case T.GLASS:
      ctx.fillStyle='rgba(180,225,245,0.28)'; ctx.fillRect(1,1,s-2,s-2);
      ctx.strokeStyle='#dff4ff'; ctx.lineWidth=3; ctx.strokeRect(1,1,s-2,s-2);
      ctx.strokeStyle='rgba(255,255,255,0.8)'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(7,24); ctx.lineTo(18,8); ctx.stroke(); break;
    case T.TORCH: {
      ctx.fillStyle='#6d4520'; ctx.fillRect(14,16,4,14); ctx.fillStyle='#8a5a2e'; ctx.fillRect(13,12,6,7);
      const fl=1+Math.sin(animTime*11+tx*1.7+ty)*0.16;
      ctx.fillStyle='#ff9d2e'; ctx.beginPath(); ctx.ellipse(16,9*fl+2,5,7*fl,0,0,7); ctx.fill();
      ctx.fillStyle='#ffd94d'; ctx.beginPath(); ctx.ellipse(16,10,2.6,4*fl,0,0,7); ctx.fill();
      break; }
    case T.FLOWER: {
      ctx.strokeStyle='#3f7d2e'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(16,31); ctx.quadraticCurveTo(14,20,16,12); ctx.stroke();
      ctx.fillStyle='#448832'; ctx.beginPath(); ctx.ellipse(11,22,6,3,-0.6,0,7); ctx.fill();
      const cols=['#ff7d9b','#ffd94d','#ffffff','#c99aff']; const col=cols[Math.floor(rand2(tx,ty,13)*cols.length)];
      ctx.fillStyle=col; for(let i=0;i<5;i++){ const a=i/5*Math.PI*2; ctx.beginPath(); ctx.arc(16+Math.cos(a)*6,10+Math.sin(a)*6,4,0,7); ctx.fill(); }
      ctx.fillStyle='#ffdf4d'; ctx.beginPath(); ctx.arc(16,10,3.4,0,7); ctx.fill(); break; }
    case T.LAVA:
      ctx.fillStyle='#e64d12'; ctx.fillRect(0,0,s,s);
      ctx.fillStyle='#ff7a26'; ctx.fillRect(0,0,s,10);
      ctx.fillStyle='#ffb648'; for(let i=0;i<4;i++){ const lx=(rand2(tx,ty,i+40)+Math.sin(animTime*2+tx+i)*0.03)*s; ctx.beginPath(); ctx.ellipse(lx,18+rand2(tx,ty,i+50)*10,5,2.4,0,0,7); ctx.fill(); } break;
    case T.ALTAR:
      ctx.fillStyle='#6e5a9e'; ctx.fillRect(0,0,s,s); speckles(tx,ty,8,['#5d4b88','#826cb8'],4,14);
      ctx.strokeStyle='#d7c6ff'; ctx.lineWidth=2; ctx.strokeRect(4,4,s-8,s-8);
      ctx.fillStyle='#e8ddff'; ctx.beginPath(); ctx.ellipse(16,16,7,5,0,0,7); ctx.fill();
      ctx.fillStyle='#3b245e'; ctx.beginPath(); ctx.arc(16,16,3.4,0,7); ctx.fill(); break;
    case T.CACTUS:
      ctx.fillStyle='#3e8e4f'; ctx.fillRect(11,0,10,s); ctx.fillStyle='#357a44'; ctx.fillRect(14,0,2,s); ctx.fillRect(19,0,2,s);
      ctx.fillStyle='#d9f2d9'; for(let i=0;i<5;i++)ctx.fillRect(12+rand2(tx,ty,i+60)*8,4+i*6,2,2); break;
  }
  ctx.restore();
}
function groundShadowY(e){
  const tx=Math.floor(center(e).x/TILE); let top=e.y+e.h;
  for(let ty=Math.floor((e.y+e.h)/TILE); ty<Math.floor((e.y+e.h)/TILE)+14; ty++){
    if(isSolid(tx,ty)){ top=ty*TILE; break; }
    top=(ty+1)*TILE;
  }
  return top;
}
function drawShadow(e,scale=1){
  const gy=groundShadowY(e), c=center(e);
  const hgt=clamp((gy-(e.y+e.h))/250,0,1);
  ctx.fillStyle=`rgba(0,0,0,${0.30-hgt*0.16})`;
  ctx.beginPath(); ctx.ellipse(c.x-cam.x,gy-cam.y+3,(e.w*0.52)*scale,(e.w*0.18)*scale,0,0,7); ctx.fill();
}
function drawTool(type,tier,len=34){
  const cols=['#9a9a9a','#b5a642','#c8c8c8','#ffd94d','#8df4ff'];
  const col=cols[tier]||cols[0];
  ctx.lineCap='round';
  if(type==='sword'){
    ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(-4,0); ctx.lineTo(0,-len); ctx.lineTo(4,0); ctx.closePath(); ctx.fill();
    ctx.fillStyle='rgba(255,255,255,0.75)'; ctx.fillRect(-1,-len+5,2,len-9);
    ctx.fillStyle=tier>=3?'#5a3a12':'#7c5627'; ctx.fillRect(-8,-3,16,5);
    ctx.fillStyle='#33241a'; ctx.fillRect(-3,2,6,11);
  } else if(type==='pick'){
    ctx.strokeStyle='#7c5627'; ctx.lineWidth=6; ctx.beginPath(); ctx.moveTo(0,10); ctx.lineTo(0,-len*0.55); ctx.stroke();
    ctx.strokeStyle=col; ctx.lineWidth=7; ctx.beginPath(); ctx.moveTo(-len*0.45,-len*0.42); ctx.quadraticCurveTo(0,-len*0.78,len*0.45,-len*0.42); ctx.stroke();
  } else if(type==='axe'){
    ctx.strokeStyle='#7c5627'; ctx.lineWidth=6; ctx.beginPath(); ctx.moveTo(0,10); ctx.lineTo(0,-len*0.6); ctx.stroke();
    ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(0,-len*0.72); ctx.lineTo(len*0.42,-len*0.5); ctx.lineTo(len*0.34,-len*0.18); ctx.lineTo(0,-len*0.34); ctx.closePath(); ctx.fill();
  } else { // shovel
    ctx.strokeStyle='#7c5627'; ctx.lineWidth=6; ctx.beginPath(); ctx.moveTo(0,11); ctx.lineTo(0,-len*0.35); ctx.stroke();
    ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(-8,-len*0.35); ctx.lineTo(8,-len*0.35); ctx.lineTo(6,-len*0.75); ctx.quadraticCurveTo(0,-len*0.86,-6,-len*0.75); ctx.closePath(); ctx.fill();
  }
}
function drawCharacter(e,pal,label=null,isPlayer1=false){
  const x=e.x-cam.x, y=e.y-cam.y, f=e.face||1;
  ctx.save();
  if(e.invuln>0&&Math.floor(animTime*16)%2===0)ctx.globalAlpha=0.55;
  let handAngle=e.armAngle||(f>0?0.6:Math.PI-0.6);
  if(e.swingT<1){ const pr=e.swingT; handAngle += f*(-1.5+pr*2.2); }
  const shoulder={x:x+e.w/2+f*9,y:y+25};
  const hand={x:shoulder.x+Math.cos(handAngle)*21,y:shoulder.y+Math.sin(handAngle)*21};
  const walking=e.onGround&&Math.abs(e.vx)>12;
  const legSwing=walking?Math.sin(e.walkPhase)*8:0;
  const airPose=!e.onGround;
  ctx.fillStyle=pal.pants;
  ctx.fillRect(x+6+legSwing*0.4,y+36,7,13); ctx.fillRect(x+16-legSwing*0.4,y+36,7,13);
  ctx.fillStyle=pal.shoes;
  if(airPose){ ctx.fillRect(x+4,y+48,9,4); ctx.fillRect(x+17,y+50,9,4); }
  else { ctx.fillRect(x+4+legSwing*0.7,y+49,10,4); ctx.fillRect(x+15-legSwing*0.7,y+49,10,4); }
  if(S.mode==='creative'&&isPlayer1&&e.flying){
    ctx.fillStyle='#7db8ff'; const flap=Math.sin(animTime*16)*8;
    ctx.beginPath(); ctx.moveTo(x+10,y+27); ctx.lineTo(x-10,y+20+flap); ctx.lineTo(x+6,y+38); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle=pal.shirt; ctx.fillRect(x+5,y+22,18,17);
  ctx.fillStyle='rgba(0,0,0,0.22)'; ctx.fillRect(x+5,y+36,18,3);
  ctx.fillStyle='rgba(255,255,255,0.16)'; ctx.fillRect(x+5,y+22,18,3);
  // back arm
  const backSwing=walking?-legSwing*0.5:0;
  ctx.strokeStyle=pal.skin; ctx.lineWidth=7; ctx.beginPath(); ctx.moveTo(x+e.w/2-f*9,y+25); ctx.lineTo(x+e.w/2-f*13,y+38+backSwing); ctx.stroke();
  // head
  ctx.fillStyle=pal.skin; ctx.fillRect(x+4,y+2,20,20);
  ctx.fillStyle=pal.hair; ctx.fillRect(x+3,y+1,22,8); ctx.fillRect(x+(f>0?3:20),y+2,5,12);
  ctx.fillStyle='#16202c'; ctx.fillRect(x+(f>0?17:7),y+11,3,4);
  ctx.fillStyle='rgba(90,45,20,0.7)'; ctx.fillRect(x+(f>0?17:8),y+18,6,2);
  if(isPlayer1&&(e.swingT<1||mouse.down)){
    ctx.strokeStyle=pal.skin; ctx.lineWidth=7; ctx.beginPath(); ctx.moveTo(shoulder.x,shoulder.y); ctx.lineTo(hand.x,hand.y); ctx.stroke();
    ctx.save(); ctx.translate(hand.x,hand.y); ctx.rotate(handAngle+Math.PI/2);
    const sel=selectedItem();
    if(sel&&sel.kind==='tool')drawTool(sel.tool,sel.tier,36);
    else drawTool('sword',bestTool('sword'),30);
    ctx.restore();
  } else {
    ctx.strokeStyle=pal.skin; ctx.lineWidth=7; ctx.beginPath(); ctx.moveTo(shoulder.x,shoulder.y); ctx.lineTo(hand.x,hand.y); ctx.stroke();
  }
  ctx.restore();
  if(label){
    ctx.font='700 11px Verdana'; ctx.textAlign='center';
    const wdt=ctx.measureText(label).width+12;
    ctx.fillStyle='rgba(15,12,8,0.72)'; ctx.beginPath(); ctx.roundRect(x+e.w/2-wdt/2,y-17,wdt,17,6); ctx.fill();
    ctx.fillStyle='#ffe9ad'; ctx.fillText(label,x+e.w/2,y-5);
  }
}
function drawHpBar(e,yOffset=-10,w=42){
  if(e.hp>=e.maxHp&&e.type!=='boss')return;
  const x=e.x-cam.x+e.w/2-w/2, y=e.y-cam.y+yOffset;
  ctx.fillStyle='rgba(0,0,0,0.55)'; ctx.fillRect(x-1,y-1,w+2,7);
  ctx.fillStyle='#3a1512'; ctx.fillRect(x,y,w,5);
  ctx.fillStyle='#e74c3c'; ctx.fillRect(x,y,w*clamp(e.hp/e.maxHp,0,1),5);
}
function drawMob(m){
  const x=m.x-cam.x,y=m.y-cam.y,cx=x+m.w/2,cy=y+m.h/2;
  ctx.save();
  if(m.type==='slime'){
    const squash=m.onGround?1+Math.sin(animTime*7+m.anim)*0.08:0.86;
    ctx.globalAlpha=0.88; ctx.fillStyle='#69d95f';
    ctx.beginPath(); ctx.ellipse(cx,y+m.h-10*squash,m.w*0.52,12*squash+6,0,0,7); ctx.fill();
    ctx.fillStyle='rgba(190,255,170,0.75)'; ctx.beginPath(); ctx.ellipse(cx-7,y+13,9,5,-0.3,0,7); ctx.fill();
    ctx.fillStyle='#12350f'; ctx.beginPath(); ctx.arc(cx+m.face*6-6,y+15,2.6,0,7); ctx.arc(cx+m.face*6+7,y+15,2.6,0,7); ctx.fill();
    ctx.strokeStyle='#12350f'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(cx+m.face*5,y+19,5,0.15*Math.PI,0.85*Math.PI); ctx.stroke();
  } else if(m.type==='zombie'||m.type==='skeleton'){
    const pal=m.type==='zombie'?{skin:'#8fbf6a',hair:'#39512c',shirt:'#5d6a4a',pants:'#4c4238',shoes:'#2b2118'}:{skin:'#e9e9dc',hair:'#cfcfc0',shirt:'#d8d8cc',pants:'#b9b9aa',shoes:'#8a8a7c'};
    ctx.restore(); drawCharacter({...m,armAngle:m.face>0?1.25:Math.PI-1.25},pal,null,false); ctx.save();
    if(m.type==='skeleton'){
      ctx.strokeStyle='#77644a'; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(cx+m.face*18,y+25); ctx.lineTo(cx+m.face*30,y+18); ctx.stroke();
      ctx.strokeStyle='#e8e8dd'; ctx.beginPath(); ctx.moveTo(cx+m.face*30,y+18); ctx.lineTo(cx+m.face*36,y+10); ctx.moveTo(cx+m.face*30,y+18); ctx.lineTo(cx+m.face*38,y+24); ctx.stroke();
    }
  } else if(m.type==='spider'){
    ctx.strokeStyle='#2d2135'; ctx.lineWidth=3;
    for(let i=0;i<4;i++){
      const ph=Math.sin(animTime*12+m.anim+i*1.7)*3;
      ctx.beginPath(); ctx.moveTo(cx-12,y+12+i*4); ctx.lineTo(cx-26,y+8+i*5+ph); ctx.lineTo(cx-27,y+24+i*3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx+12,y+12+i*4); ctx.lineTo(cx+26,y+8+i*5-ph); ctx.lineTo(cx+27,y+24+i*3); ctx.stroke();
    }
    ctx.fillStyle='#4a3555'; ctx.beginPath(); ctx.ellipse(cx,y+16,20,12,0,0,7); ctx.fill();
    ctx.fillStyle='#24172d'; ctx.beginPath(); ctx.arc(cx+m.face*14,y+14,9,0,7); ctx.fill();
    ctx.fillStyle='#ff4655'; ctx.beginPath(); ctx.arc(cx+m.face*18,y+12,2.2,0,7); ctx.arc(cx+m.face*11,y+11,1.7,0,7); ctx.fill();
    ctx.fillStyle='#fff'; ctx.fillRect(cx+m.face*17-1,y+19,3,5); ctx.fillRect(cx+m.face*12-1,y+19,3,4);
  } else if(m.type==='bat'){
    const flap=Math.sin(animTime*18+m.anim)*11;
    ctx.fillStyle='#6a4a8a';
    ctx.beginPath(); ctx.moveTo(cx-4,cy); ctx.lineTo(cx-24,cy-9-flap); ctx.lineTo(cx-17,cy+5); ctx.lineTo(cx-6,cy+3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx+4,cy); ctx.lineTo(cx+24,cy-9-flap); ctx.lineTo(cx+17,cy+5); ctx.lineTo(cx+6,cy+3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx,cy,11,9,0,0,7); ctx.fill();
    ctx.fillStyle='#ff5a6e'; ctx.beginPath(); ctx.arc(cx-4,cy-2,1.8,0,7); ctx.arc(cx+4,cy-2,1.8,0,7); ctx.fill();
    ctx.fillStyle='#fff'; ctx.fillRect(cx-3,cy+3,2,4); ctx.fillRect(cx+2,cy+3,2,4);
  }
  ctx.restore();
  drawHpBar(m,-8);
}
function drawBoss(){
  if(!BOSS)return;
  const b=BOSS,x=b.x-cam.x,y=b.y-cam.y,cx=x+b.w/2,cy=y+b.h/2;
  ctx.save();
  const flap=Math.sin(animTime*(b.enraged?15:10))*18;
  ctx.fillStyle=b.enraged?'#7a2a44':'#5b3a86';
  ctx.beginPath(); ctx.moveTo(cx-35,cy-12); ctx.lineTo(cx-105,cy-28-flap); ctx.lineTo(cx-88,cy+8); ctx.lineTo(cx-92,cy+16); ctx.lineTo(cx-52,cy+18); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx+35,cy-12); ctx.lineTo(cx+105,cy-28-flap); ctx.lineTo(cx+88,cy+8); ctx.lineTo(cx+92,cy+16); ctx.lineTo(cx+52,cy+18); ctx.closePath(); ctx.fill();
  ctx.fillStyle=b.flash>0?'#ff8a8a':'#f2eee4';
  ctx.beginPath(); ctx.ellipse(cx,cy,58,44,0,0,7); ctx.fill();
  ctx.strokeStyle='rgba(170,40,55,0.75)'; ctx.lineWidth=2;
  for(let i=0;i<6;i++){ const a=i*1.13+b.t*0.15; ctx.beginPath(); ctx.moveTo(cx+Math.cos(a)*18,cy+Math.sin(a)*14); ctx.lineTo(cx+Math.cos(a)*42,cy+Math.sin(a)*32); ctx.stroke(); }
  const pc=center(P); const ia=Math.atan2(pc.y-cy,pc.x-cx);
  const ix=cx+Math.cos(ia)*13, iy=cy+Math.sin(ia)*9;
  ctx.fillStyle=b.enraged?'#c22a3a':'#7c4dff'; ctx.beginPath(); ctx.arc(ix,iy,24,0,7); ctx.fill();
  ctx.fillStyle='#160a26'; ctx.beginPath(); ctx.arc(ix,iy,11,0,7); ctx.fill();
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(ix-4,iy-5,3.4,0,7); ctx.fill();
  ctx.fillStyle='#2b1c16'; ctx.beginPath(); ctx.moveTo(cx-38,cy-40); ctx.lineTo(cx-10,cy-25); ctx.lineTo(cx+12,cy-27); ctx.lineTo(cx+40,cy-40); ctx.lineTo(cx+32,cy-50); ctx.lineTo(cx,cy-38); ctx.lineTo(cx-32,cy-50); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='#6d1f2a'; ctx.lineWidth=5; ctx.beginPath(); ctx.arc(cx,cy+25,20,0.15*Math.PI,0.85*Math.PI); ctx.stroke();
  ctx.fillStyle='#ffd94d'; for(let i=-1;i<=1;i++){ ctx.beginPath(); ctx.moveTo(cx+i*22-8,cy-47); ctx.lineTo(cx+i*22,cy-64); ctx.lineTo(cx+i*22+8,cy-47); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
function drawHeart(x,y,size,fillAmt){
  ctx.save(); ctx.translate(x,y);
  ctx.beginPath(); ctx.moveTo(0,size*0.85);
  ctx.bezierCurveTo(-size*1.25,size*0.15,-size*0.65,-size*0.9,0,-size*0.25);
  ctx.bezierCurveTo(size*0.65,-size*0.9,size*1.25,size*0.15,0,size*0.85); ctx.closePath();
  ctx.fillStyle='#2c1214'; ctx.fill();
  if(fillAmt>0){
    ctx.save(); ctx.clip(); ctx.fillStyle='#e83a4d'; ctx.fillRect(-size*1.3,-size, size*2.6*fillAmt,size*2); ctx.restore();
  }
  ctx.strokeStyle='#ffb3ba'; ctx.lineWidth=1.4; ctx.stroke();
  ctx.restore();
}
function drawHUD(){
  if(uiState==='menu')return;
  const showHearts=S.mode==='survival'||S.flags.pvpOn;
  if(showHearts){
    ctx.fillStyle='rgba(15,12,8,0.68)'; ctx.beginPath(); ctx.roundRect(8,92,252,36,9); ctx.fill();
    for(let i=0;i<10;i++){
      const hpLeft=P.hp-i*10;
      drawHeart(28+i*24,110,9,clamp(hpLeft/10,0,1));
    }
    ctx.fillStyle='#ffe0a8'; ctx.font='700 11px Verdana'; ctx.textAlign='left';
    ctx.fillText(S.flags.pvpOn?`Duell-HP ${Math.ceil(P.hp)} · ${S.flags.pvpKills}:${S.flags.pvpDeaths}`:`${Math.ceil(P.hp)} / 100`,150,106);
    if(S.flags.pvpOn&&P2&&!P2.dead){ ctx.fillText(`Rex ${Math.ceil(P2.hp)}`,150,120); }
  }
  const pc=center(P), ptx=Math.floor(pc.x/TILE);
  const depth=Math.max(0,Math.floor(pc.y/TILE)-surfaceTY(ptx));
  ctx.fillStyle='rgba(15,12,8,0.66)'; ctx.beginPath(); ctx.roundRect(10,H-124,205,30,9); ctx.fill();
  ctx.fillStyle='#f2dfae'; ctx.font='700 12px Verdana'; ctx.textAlign='left';
  ctx.fillText(`Tiefe ${depth} · ${S.mode==='creative'?'Creative':'Überleben'}`,20,H-104);
  const build=PLACE_BLOCKS[buildIdx];
  ctx.fillStyle='rgba(15,12,8,0.66)'; ctx.beginPath(); ctx.roundRect(10,H-88,235,30,9); ctx.fill();
  ctx.fillStyle='#d9ffb0'; ctx.fillText(`Bau-Block [Q]: ${ITEM_NAMES[build]} × ${S.mode==='creative'?'∞':invCount(build)}`,20,H-68);
  // minimap
  const mw=176,mh=104,mx=W-mw-10,my=64;
  ctx.fillStyle='rgba(12,16,22,0.82)'; ctx.beginPath(); ctx.roundRect(mx,my,mw,mh,9); ctx.fill();
  ctx.strokeStyle='#7d8aa0'; ctx.stroke();
  const ptx2=Math.floor(pc.x/TILE), pty2=Math.floor(pc.y/TILE);
  for(let dx=-30;dx<=30;dx+=2)for(let dy=-13;dy<=13;dy+=2){
    const id=tileAt(ptx2+dx,pty2+dy); if(!id)continue;
    const colors={1:'#5ea843',2:'#7b5330',3:'#8b8d8f',4:'#8a5a2e',5:'#3f7d2e',6:'#b08346',7:'#e5ca7d',8:'#9a8f84',9:'#bfe9ff',10:'#ffb648',11:'#444',12:'#d8a37c',13:'#ffd94d',14:'#8df4ff',15:'#222',17:'#ff6a22',18:'#8a6fd0',20:'#f7fbff'};
    ctx.fillStyle=colors[id]||'#888'; ctx.fillRect(mx+mw/2+dx*2.8-2,my+mh/2+dy*3.6-2,5,6);
  }
  ctx.fillStyle='#fff'; ctx.fillRect(mx+mw/2-2,my+mh/2-2,4,4);
  for(const n of npcs){ const nx=mx+mw/2+((n.x+n.w/2)-pc.x)/TILE*2.8, ny=my+mh/2+((n.y+n.h/2)-pc.y)/TILE*3.6; if(nx>mx&&nx<mx+mw&&ny>my&&ny<my+mh){ctx.fillStyle='#ffd94d';ctx.fillRect(nx-2,ny-2,4,4);} }
  if(S.flags.pvpOn&&P2&&!P2.dead){ const nx=mx+mw/2+(center(P2).x-pc.x)/TILE*2.8, ny=my+mh/2+(center(P2).y-pc.y)/TILE*3.6; ctx.fillStyle='#ff5147'; ctx.fillRect(nx-2,ny-2,4,4); }
  if(BOSS){ const bc=center(BOSS), nx=mx+mw/2+(bc.x-pc.x)/TILE*2.8, ny=my+mh/2+(bc.y-pc.y)/TILE*3.6; ctx.fillStyle='#c99aff'; ctx.beginPath(); ctx.arc(nx,ny,4,0,7); ctx.fill(); }
  ctx.fillStyle='#cfe0ff'; ctx.font='700 10px Verdana'; ctx.textAlign='center'; ctx.fillText('KARTE',mx+mw/2,my+13);
  if(BOSS){
    const bw=Math.min(520,W*0.55), bx=W/2-bw/2, by=64;
    ctx.fillStyle='rgba(20,8,18,0.82)'; ctx.beginPath(); ctx.roundRect(bx-8,by-6,bw+16,42,10); ctx.fill();
    ctx.fillStyle='#ffb3ff'; ctx.font='800 13px Verdana'; ctx.textAlign='center'; ctx.fillText('AUGE DER NACHT',W/2,by+8);
    ctx.fillStyle='#33131c'; ctx.fillRect(bx,by+15,bw,13);
    ctx.fillStyle=BOSS.enraged?'#ff3355':'#b45eff'; ctx.fillRect(bx,by+15,bw*clamp(BOSS.hp/BOSS.maxHp,0,1),13);
    ctx.strokeStyle='#e6b3ff'; ctx.strokeRect(bx,by+15,bw,13);
    ctx.fillStyle='#fff'; ctx.font='700 11px Verdana'; ctx.fillText(`${Math.max(0,Math.ceil(BOSS.hp))} / ${BOSS.maxHp}`,W/2,by+25);
  }
  drawHotbar();
}
function drawHotbar(){
  const hb=getHotbar(); if(!hb.length)return;
  selIdx=clamp(selIdx,0,hb.length-1);
  const slot=54,gap=5,w=hb.length*(slot+gap)-gap,x0=W/2-w/2,y0=H-72;
  ctx.fillStyle='rgba(14,11,8,0.82)'; ctx.beginPath(); ctx.roundRect(x0-8,y0-25,w+16,88,12); ctx.fill();
  ctx.strokeStyle='rgba(200,160,80,0.7)'; ctx.stroke();
  const sel=hb[selIdx];
  ctx.fillStyle='#ffe9ad'; ctx.font='700 12px Verdana'; ctx.textAlign='center';
  ctx.fillText(sel.label+(sel.kind==='block'?` × ${S.mode==='creative'?'∞':invCount(sel.item)}`:''),W/2,y0-9);
  hb.forEach((it,i)=>{
    const x=x0+i*(slot+gap),y=y0;
    ctx.fillStyle=i===selIdx?'#6d4c1c':'#241a10'; ctx.beginPath(); ctx.roundRect(x,y,slot,slot,8); ctx.fill();
    ctx.strokeStyle=i===selIdx?'#ffd94d':'#77603a'; ctx.lineWidth=i===selIdx?3:1.5; ctx.stroke();
    if(it.kind==='block'){
      const tid=ITEM_TILE[it.item];
      ctx.save(); ctx.beginPath(); ctx.rect(x+7,y+7,slot-14,slot-14); ctx.clip();
      drawTileGraphic(tid,x+7,y+7,{tx:0,ty:0}.tx||it.item.length*7, it.item.length*13);
      ctx.restore();
      if(S.mode!=='creative'){ ctx.fillStyle='#fff2cf'; ctx.font='800 12px Verdana'; ctx.textAlign='right'; ctx.fillText(''+invCount(it.item),x+slot-5,y+slot-5); }
      else { ctx.fillStyle='#8df4ff'; ctx.font='800 11px Verdana'; ctx.textAlign='right'; ctx.fillText('∞',x+slot-5,y+slot-5); }
    } else if(it.kind==='tool'){
      ctx.save(); ctx.translate(x+slot/2,y+slot/2+8); ctx.rotate(-0.5); drawTool(it.tool,it.tier,34); ctx.restore();
    } else if(it.kind==='special'&&it.item==='bosseye'){
      ctx.fillStyle='#f2eee4'; ctx.beginPath(); ctx.ellipse(x+slot/2,y+slot/2,17,13,0,0,7); ctx.fill();
      ctx.fillStyle='#7c4dff'; ctx.beginPath(); ctx.arc(x+slot/2,y+slot/2,8,0,7); ctx.fill();
      ctx.fillStyle='#111'; ctx.beginPath(); ctx.arc(x+slot/2,y+slot/2,4,0,7); ctx.fill();
    } else {
      ctx.fillStyle='#e83a6e'; ctx.beginPath(); ctx.arc(x+slot/2-6,y+slot/2+3,8,0,7); ctx.arc(x+slot/2+6,y+slot/2+3,8,0,7); ctx.fill();
      ctx.fillStyle='#5ea843'; ctx.beginPath(); ctx.ellipse(x+slot/2,y+slot/2-8,10,4,-0.4,0,7); ctx.fill();
      ctx.fillStyle='#fff'; ctx.font='800 11px Verdana'; ctx.textAlign='right'; ctx.fillText(''+invCount('berry'),x+slot-5,y+slot-5);
    }
    ctx.fillStyle='rgba(0,0,0,0.55)'; ctx.fillRect(x+4,y+4,15,13);
    ctx.fillStyle='#ffe9ad'; ctx.font='800 10px Verdana'; ctx.textAlign='center'; ctx.fillText(''+((i+1)%10),x+11,y+14);
  });
}
function drawWorld(){
  ctx.setTransform(DPR,0,0,DPR,0,0);
  drawSky();
  torchesVisible=[];
  const x1=Math.floor(cam.x/TILE)-1, x2=Math.floor((cam.x+W)/TILE)+1;
  const y1=Math.floor(cam.y/TILE)-1, y2=Math.floor((cam.y+H)/TILE)+1;
  for(let ty=y1;ty<=y2;ty++)for(let tx=x1;tx<=x2;tx++){
    const sx=tx*TILE-cam.x, sy=ty*TILE-cam.y;
    const id=tileAt(tx,ty);
    if(id===T.AIR){
      if(ty>surfaceTY(tx)){ ctx.fillStyle=((tx+ty)%2===0)?'#241812':'#20140e'; ctx.fillRect(sx,sy,TILE,TILE); }
      continue;
    }
    drawTileGraphic(id,sx,sy,tx,ty);
    if(id===T.TORCH)torchesVisible.push({x:sx+16,y:sy+12});
    const a=shadeAt(tx,ty);
    if(a>0.02){ ctx.fillStyle=`rgba(4,4,18,${a})`; ctx.fillRect(sx,sy,TILE,TILE); }
  }
  for(const n of npcs)drawShadow(n);
  for(const m of mobs)if(!m.dead)drawShadow(m,m.type==='slime'?0.9:1);
  if(P2&&S.flags.pvpOn&&!P2.dead)drawShadow(P2);
  if(P)drawShadow(P);
  if(BOSS)drawShadow(BOSS,1.4);
  for(const n of npcs){
    drawCharacter(n,n.pal,n.name);
    const pc=center(P),nc=center(n);
    if(Math.hypot(pc.x-nc.x,pc.y-nc.y)<100&&uiState==='playing'){
      ctx.fillStyle='rgba(15,12,8,0.85)'; ctx.beginPath(); ctx.roundRect(n.x-cam.x-24,n.y-cam.y-42,112,22,7); ctx.fill();
      ctx.fillStyle='#ffe9ad'; ctx.font='700 11px Verdana'; ctx.textAlign='center'; ctx.fillText('[E] Reden',n.x-cam.x+n.w/2,n.y-cam.y-27);
    }
  }
  for(const m of mobs)if(!m.dead)drawMob(m);
  if(P2&&S.flags.pvpOn&&!P2.dead){ drawCharacter(P2,P2.pal,'Rex · PvP',false); drawHpBar(P2,-24,52); }
  drawBoss();
  if(P)drawCharacter(P,P.pal,null,true);
  for(const pr of projectiles){
    const x=pr.x-cam.x,y=pr.y-cam.y;
    if(pr.kind==='eye'){
      ctx.fillStyle='#c99aff'; ctx.beginPath(); ctx.arc(x,y,pr.r+3,0,7); ctx.fill();
      ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(x,y,pr.r-1,0,7); ctx.fill();
      ctx.fillStyle='#7c4dff'; ctx.beginPath(); ctx.arc(x,y,pr.r-4,0,7); ctx.fill();
    } else {
      ctx.save(); ctx.translate(x,y); ctx.rotate(Math.atan2(pr.vy,pr.vx));
      ctx.strokeStyle='#e8e8dd'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(-8,0); ctx.lineTo(8,0); ctx.moveTo(-5,-4); ctx.lineTo(5,4); ctx.stroke(); ctx.restore();
    }
  }
  for(const p of particles){
    ctx.globalAlpha=clamp(p.life/p.maxLife,0,1); ctx.fillStyle=p.color;
    ctx.fillRect(p.x-cam.x-p.size/2,p.y-cam.y-p.size/2,p.size,p.size);
  }
  ctx.globalAlpha=1;
  for(const f of floaters){
    ctx.globalAlpha=clamp(f.life,0,1); ctx.font='800 13px Verdana'; ctx.textAlign='center';
    ctx.strokeStyle='rgba(0,0,0,0.7)'; ctx.lineWidth=3; ctx.strokeText(f.text,f.x-cam.x,f.y-cam.y);
    ctx.fillStyle=f.color; ctx.fillText(f.text,f.x-cam.x,f.y-cam.y);
  }
  ctx.globalAlpha=1;
  if(mine&&uiState==='playing'){
    const sx=mine.tx*TILE-cam.x,sy=mine.ty*TILE-cam.y;
    ctx.strokeStyle='rgba(255,255,255,0.9)'; ctx.lineWidth=2; ctx.strokeRect(sx+1,sy+1,TILE-2,TILE-2);
    ctx.strokeStyle='rgba(25,15,8,0.85)'; ctx.lineWidth=2.4; ctx.beginPath();
    const st=Math.min(4,Math.floor(mine.prog*4)+1);
    for(let i=0;i<st;i++){
      const ox=5+rand2(mine.tx,mine.ty,i+70)*20, oy=5+rand2(mine.tx,mine.ty,i+80)*20;
      ctx.moveTo(ox,oy); ctx.lineTo(ox+8,oy+5); ctx.lineTo(ox+3,oy+11);
    }
    ctx.stroke();
  }
  if(uiState==='playing'){
    const mt=mouseTile(), mc={x:mt.tx*TILE+16,y:mt.ty*TILE+16};
    if(canReachWorld(mc.x,mc.y)&&tileAt(mt.tx,mt.ty)!==T.AIR){
      ctx.strokeStyle='rgba(255,255,255,0.55)'; ctx.lineWidth=2; ctx.strokeRect(mt.tx*TILE-cam.x+1,mt.ty*TILE-cam.y+1,TILE-2,TILE-2);
    }
    const altar={x:13.5*TILE-cam.x,y:18*TILE-cam.y};
    if(Math.hypot(center(P).x-13.5*TILE,center(P).y-19*TILE)<120&&!BOSS){
      ctx.fillStyle='rgba(15,12,8,0.85)'; ctx.beginPath(); ctx.roundRect(altar.x-68,altar.y-34,136,22,7); ctx.fill();
      ctx.fillStyle='#e3ccff'; ctx.font='700 11px Verdana'; ctx.textAlign='center'; ctx.fillText('[E] Boss rufen',altar.x,altar.y-19);
    }
  }
  ctx.save(); ctx.globalCompositeOperation='lighter';
  for(const t of torchesVisible){
    const g=ctx.createRadialGradient(t.x,t.y,2,t.x,t.y,105);
    g.addColorStop(0,'rgba(255,190,80,0.34)'); g.addColorStop(1,'rgba(255,190,80,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(t.x,t.y,105,0,7); ctx.fill();
  }
  if(P){
    const pc=center(P), px=pc.x-cam.x, py=pc.y-cam.y;
    const a=shadeAt(Math.floor(pc.x/TILE),Math.floor(pc.y/TILE));
    if(a>0.25){
      const g=ctx.createRadialGradient(px,py,4,px,py,95);
      g.addColorStop(0,'rgba(255,230,160,0.28)'); g.addColorStop(1,'rgba(255,230,160,0)');
      ctx.fillStyle=g; ctx.beginPath(); ctx.arc(px,py,95,0,7); ctx.fill();
    }
  }
  ctx.restore();
  const vg=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*0.42,W/2,H/2,Math.max(W,H)*0.75);
  vg.addColorStop(0,'rgba(0,0,10,0)'); vg.addColorStop(1,'rgba(0,0,10,0.24)');
  ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
  drawHUD();
}
function update(dt){
  S.dayTime+=dt/260;
  if(S.dayTime>=1){ S.dayTime-=1; S.day++; toast('Tag '+S.day+' beginnt.'); }
  spawnTimer-=dt;
  if(spawnTimer<=0){ spawnTimer=1.4; trySpawnMob(); }
  updatePlayer(dt);
  updateNPCs(dt);
  if(S.flags.pvpOn)updateP2(dt);
  for(const m of mobs)updateMob(m,dt);
  mobs=mobs.filter(m=>!m.dead);
  updateBoss(dt);
  updateProjectiles(dt);
  updateActions(dt);
  updateParticles(dt);
  const pc=center(P);
  const tx=pc.x-W/2,ty=pc.y-H/2;
  cam.x=lerp(cam.x,tx,1-Math.pow(0.001,dt)); cam.y=lerp(cam.y,ty,1-Math.pow(0.001,dt));
  autosaveTimer-=dt;
  if(autosaveTimer<=0){ autosaveTimer=25; if(!S.isPreview)saveWorld(true); }
  updateQuest();
  const clk=`Tag ${S.day} · ${phaseName()} · ${S.mode==='creative'?'Creative':'Überleben'}`;
  if(clk!==clockCache){ clockCache=clk; $('clockLabel').textContent=clk; $('worldLabel').textContent=`${S.name} · Seed ${S.seed}`; }
  if(craftOpen&&Math.random()<dt*2)renderRecipes();
}
let last=performance.now();
function frame(now){
  const dt=clamp((now-last)/1000,0,0.033); last=now; animTime+=dt;
  if(S&&uiState==='playing'&&!dialogOpen&&!craftOpen&&!helpOpen)update(dt);
  else if(S){ updateParticles(dt); if(P&&P.swingT<1)P.swingT=Math.min(1,P.swingT+dt/0.26); }
  if(S)drawWorld();
  requestAnimationFrame(frame);
}

window.addEventListener('keydown',e=>{
  const tag=(e.target&&e.target.tagName)||'';
  if(tag==='INPUT'||tag==='TEXTAREA')return;
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();
  keys.add(e.code);
  if(audioCtx===null)tone(440,0.03,'sine',0.01);
  if(uiState!=='playing')return;
  if(dialogOpen){
    if(e.code==='KeyE'||e.code==='Enter')advanceDialog();
    if(e.code==='Escape')closeDialog();
    return;
  }
  if(e.code==='Escape'){
    if(craftOpen){craftOpen=false;$('craftPanel').hidden=true;}
    if(helpOpen){helpOpen=false;$('helpPanel').hidden=true;}
    return;
  }
  if(e.repeat)return;
  if(e.code==='KeyE')interact();
  else if(e.code==='KeyC'){ craftOpen=!craftOpen; $('craftPanel').hidden=!craftOpen; if(craftOpen)renderRecipes(); tone(600,0.07,'sine',0.04,800); }
  else if(e.code==='KeyH'){ helpOpen=!helpOpen; $('helpPanel').hidden=!helpOpen; }
  else if(e.code==='KeyF')setMode(S.mode==='creative'?'survival':'creative');
  else if(e.code==='KeyV')setPvp(!S.flags.pvpOn);
  else if(e.code==='KeyG')summonBoss(true);
  else if(e.code==='KeyM'){ muted=!muted; $('soundBtn').textContent=muted?'Ton aus':'Ton an'; if(!muted)tone(660,0.1,'sine',0.05); }
  else if(e.code==='KeyQ'){ buildIdx=(buildIdx+1)%PLACE_BLOCKS.length; toast('Bau-Block: '+ITEM_NAMES[PLACE_BLOCKS[buildIdx]]); tone(500,0.06,'sine',0.04); }
  else if(e.code==='Enter'){ saveWorld(false); }
  else if(/^Digit[1-9]$/.test(e.code)||e.code==='Digit0'){
    selIdx=e.code==='Digit0'?9:Number(e.code.slice(5))-1; tone(700,0.04,'sine',0.03);
  }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
canvas.addEventListener('mousemove',e=>{ mouse.x=e.clientX; mouse.y=e.clientY; mouse.inside=true; });
canvas.addEventListener('mouseleave',()=>mouse.inside=false);
canvas.addEventListener('mousedown',e=>{
  tone(440,0.03,'sine',0.01);
  mouse.x=e.clientX; mouse.y=e.clientY;
  if(uiState!=='playing'||dialogOpen||craftOpen||helpOpen)return;
  if(e.button===0){
    mouse.down=true;
    const sel=selectedItem();
    if(sel&&sel.kind==='special'){
      if(sel.item==='berry'&&invCount('berry')>0){ invAdd('berry',-1); healPlayer(25); }
      else if(sel.item==='bosseye')summonBoss(true);
    }
  }
  if(e.button===2)mouse.rdown=true;
});
window.addEventListener('mouseup',e=>{
  if(e.button===0){ mouse.down=false; mine=null; }
  if(e.button===2)mouse.rdown=false;
});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{
  if(uiState!=='playing')return;
  const hb=getHotbar(); if(!hb.length)return;
  selIdx=(selIdx+(e.deltaY>0?1:-1)+hb.length)%hb.length;
},{passive:true});
$('dialogBox').addEventListener('click',()=>advanceDialog());
$('dialogNext').addEventListener('click',e=>{e.stopPropagation();advanceDialog();});
$('recipeList').addEventListener('click',e=>{
  const btn=e.target.closest('[data-recipe]'); if(!btn)return;
  craftRecipe(RECIPES[Number(btn.dataset.recipe)]);
});
$('saveList').addEventListener('click',e=>{
  const load=e.target.closest('[data-load]'), del=e.target.closest('[data-del]');
  if(load)loadWorldById(load.dataset.load);
  if(del){
    const id=del.dataset.del;
    try{localStorage.removeItem(SAVE_PREFIX+id); localStorage.setItem(SAVE_INDEX_KEY,JSON.stringify(loadIndex().filter(w=>w.id!==id)));}catch{}
    renderSaveList(); toast('Welt gelöscht.');
  }
});
$('newWorldBtn').addEventListener('click',startNewWorld);
$('continueBtn').addEventListener('click',()=>{
  const idx=loadIndex().sort((a,b)=>b.updatedAt-a.updatedAt); if(idx[0])loadWorldById(idx[0].id);
});
$('randomSeedBtn').addEventListener('click',()=>{ $('worldSeed').value=String(Math.floor(Math.random()*1000000000)); });
$('modeBtn').addEventListener('click',()=>{ if(uiState==='playing')setMode(S.mode==='creative'?'survival':'creative'); });
$('pvpBtn').addEventListener('click',()=>{ if(uiState==='playing')setPvp(!S.flags.pvpOn); });
$('bossBtn').addEventListener('click',()=>{ if(uiState==='playing')summonBoss(true); });
$('craftBtn').addEventListener('click',()=>{ craftOpen=!craftOpen; $('craftPanel').hidden=!craftOpen; if(craftOpen)renderRecipes(); });
$('saveBtn').addEventListener('click',()=>saveWorld(false));
$('helpBtn').addEventListener('click',()=>{ helpOpen=!helpOpen; $('helpPanel').hidden=!helpOpen; });
$('craftClose').addEventListener('click',()=>{ craftOpen=false; $('craftPanel').hidden=true; });
$('helpClose').addEventListener('click',()=>{ helpOpen=false; $('helpPanel').hidden=true; });
$('soundBtn').addEventListener('click',()=>{ muted=!muted; $('soundBtn').textContent=muted?'Ton aus':'Ton an'; if(!muted)tone(660,0.1,'sine',0.05); });
$('respawnBtn').addEventListener('click',()=>{
  const sp=spawnPos(3); P.x=sp.x;P.y=sp.y;P.vx=0;P.vy=0;P.hp=100;P.invuln=0;
  mobs=mobs.filter(m=>Math.hypot(center(m).x-center(P).x,center(m).y-center(P).y)>520);
  uiState='playing'; $('deathPanel').hidden=true; toast('Du wachst im Dorf auf. Deine Sachen sind noch da.');
});
window.addEventListener('beforeunload',()=>{ if(uiState==='playing'&&S&&!S.isPreview)saveWorld(true); });

resize();
S=createState('Vorschau',1337,true,'preview');
resetRuntime();
renderSaveList();
updateQuest(true);
requestAnimationFrame(frame);
