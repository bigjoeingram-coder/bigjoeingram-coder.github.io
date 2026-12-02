/* Conference room (v1). Stationary boardroom plate + CSS-animated seated cut-outs + sliding wall panels.
   No video, no canvas morphing: every moving part is a plain DOM layer moved with CSS transforms.
   Coordinates below are in PLATE pixels (the 1520x1296 reference image). */
(function(){
'use strict';
var PW=1520, PH=1296;
var CFG={
  // wall screen (inner dark glass) as a quad in plate px: TL,TR,BR,BL
  screen:[[374,145],[1164,145],[1159,505],[378,499]],
  screenRadius:30,
  // people: top-left of the (display-scaled) cut-out, width in plate px, key colour for the speaking glow
  people:{
    donna:{x:112, y:398,w:266, col:[255,42,200], name:'DONNA', tag:[256,334], idle:{d:7.3,del:0}},
    nigel:{x:312,y:440,w:176, col:[255,122,26], name:'NIGEL', tag:[438,368], idle:{d:9.1,del:-3}},
    louis:{x:1104,y:446,w:300, col:[0,110,255], name:'LOUIS', tag:[1262,380], idle:{d:11.3,del:-6}}
  },
  order:['nigel','donna','louis'],           // back to front
  seatIndex:{donna:0,louis:1,nigel:2},       // index into P / SPKS.i in the live page
  // table outline (occludes the people's cut-off bottoms): left edge bottom->top, far edge, right edge top->bottom
  table:[[255,968],[273,933],[330,884],[380,832],[440,770],[500,707],[560,650],[620,597],[690,552],
         [850,548],[920,600],[980,650],[1043,699],[1093,756],[1136,813],[1171,863],[1200,906],[1253,941],[1264,963],[1262,992]],
  armrestL:[[198,790],[250,778],[332,774],[338,791],[312,806],[225,808]],
  armrestR:[[1196,795],[1250,788],[1335,790],[1340,806],[1300,830],[1210,826]]
};
function poly(a){return 'polygon('+a.map(function(p){return p[0]+'px '+p[1]+'px'}).join(',')+')';}
function rel(a,ox,oy){return a.map(function(p){return [p[0]-ox,p[1]-oy]});}
// projective map of a w x h rect onto a quad (returns CSS matrix3d)
function quadMatrix(w,h,q){
  var x0=q[0][0],y0=q[0][1],x1=q[1][0],y1=q[1][1],x2=q[2][0],y2=q[2][1],x3=q[3][0],y3=q[3][1];
  var dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3;
  var den=dx1*dy2-dx2*dy1,g=(dx3*dy2-dx2*dy3)/den,hh=(dx1*dy3-dx3*dy1)/den;
  var a=x1-x0+g*x1,b=x3-x0+hh*x3,c=x0,d=y1-y0+g*y1,e=y3-y0+hh*y3,f=y0;
  // unit square -> quad = [a b c; d e f; g hh 1]; scale by 1/w,1/h
  var m=[a/w,d/w,0,g/w, b/h,e/h,0,hh/h, 0,0,1,0, c,f,0,1];
  return 'matrix3d('+m.join(',')+')';
}
var CSS='\
.ccroom{position:absolute;overflow:hidden;background:#02040b;pointer-events:none;display:none;z-index:6;border:1px solid rgba(0,110,255,.45);box-shadow:0 0 22px rgba(0,110,255,.18)}\
.ccroom .rp{position:absolute;left:0;top:0;width:1520px;height:1296px;transform-origin:0 0}\
.ccroom .plate{position:absolute;left:0;top:0;width:1520px;height:1296px;display:block;user-select:none}\
.ccroom .occ{position:absolute;left:0;top:0;width:1520px;height:1296px;background-repeat:no-repeat;background-size:1520px 1296px}\
.ccroom .scr{position:absolute;overflow:hidden;background:#02040a;isolation:isolate;z-index:0}\
.ccroom .bd{position:absolute;left:0;top:0;transform-origin:0 0;background:#02050d;overflow:hidden}\
.ccroom .bd iframe{border:0;width:100%;height:100%;background:#02050d;display:block}\
.ccroom .door{position:absolute;top:0;bottom:0;background-repeat:no-repeat;background-size:1520px 1296px;transition:transform .8s cubic-bezier(.65,0,.3,1);will-change:transform}\
.ccroom .door.l{left:0}\
.ccroom .door.r{right:0}\
.ccroom .door.l::after,.ccroom .door.r::after{content:"";position:absolute;top:0;bottom:0;width:7px;background:linear-gradient(90deg,rgba(150,200,255,0),rgba(190,225,255,.85),rgba(150,200,255,0));opacity:0;transition:opacity .15s}\
.ccroom.moving .door.l::after,.ccroom.moving .door.r::after{opacity:.8}\
.ccroom .door.l::after{right:-3px}.ccroom .door.r::after{left:-3px}\
.ccroom.open .door.l{transform:translateX(-101%)}\
.ccroom.open .door.r{transform:translateX(101%)}\
.ccroom .glare{position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,rgba(255,255,255,.07) 0%,rgba(255,255,255,0) 32%,rgba(120,170,255,.05) 70%,rgba(255,255,255,.04) 100%);mix-blend-mode:screen}\
.ccroom .glare::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.14) 0 2px,rgba(0,0,0,0) 2px 5px);opacity:.55}\
.ccroom .ppl{position:absolute;left:0;top:0;transform-origin:50% 100%;--sp:0;--px:0px;--py:0px;--pr:0deg}\
.ccroom .ppl .pi{position:absolute;inset:0;transform-origin:50% 96%;animation:rmBreath var(--d,8s) ease-in-out infinite;animation-delay:var(--del,0s)}\
.ccroom .ppl.party .pi{animation:none}\
.ccroom .ppl .mv{position:absolute;inset:0;transform:translate(var(--px),var(--py)) rotate(var(--pr));transform-origin:50% 96%}\
.ccroom .ppl{transition:opacity .5s}\
.ccroom.empty .ppl,.ccroom.empty .tagp,.ccroom.empty .tagp.sp{opacity:0 !important}\
.ccroom .ppl img{position:absolute;left:0;top:0;width:100%;height:auto;display:block;filter:brightness(calc(.88 + var(--sp)*.26)) saturate(.95) contrast(1.04) drop-shadow(0 0 calc(var(--sp)*9px) rgba(var(--c),calc(var(--sp)*1))) drop-shadow(0 0 calc(var(--sp)*34px) rgba(var(--c),calc(var(--sp)*.85)))}\
.ccroom .ppl .rim{position:absolute;left:0;top:0;width:100%;height:100%;-webkit-mask-size:100% auto;mask-size:100% auto;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;background:linear-gradient(100deg,rgba(80,150,255,.55) 0%,rgba(80,150,255,0) 26%,rgba(0,0,0,0) 62%,rgba(120,190,255,.38) 100%);mix-blend-mode:screen;opacity:.8}\
.ccroom .ppl .tint{background:#2f66d0;mix-blend-mode:soft-light;opacity:.38}\
.ccroom .ppl .ring{position:absolute;left:-8%;right:-8%;top:-4%;bottom:10%;border-radius:46% 46% 40% 40%;box-shadow:0 0 calc(var(--sp)*80px) calc(var(--sp)*22px) rgba(var(--c),calc(var(--sp)*.6));opacity:calc(var(--sp));pointer-events:none}\
@keyframes rmBreath{0%,100%{transform:translate(0,0) scale(1,1) rotate(0deg)}18%{transform:translate(1px,-1.4px) scale(1.0025,1.007) rotate(0deg)}46%{transform:translate(0,-2.6px) scale(1.004,1.012) rotate(0deg)}52%{transform:translate(0,-2.6px) scale(1.004,1.012) rotate(.55deg)}60%{transform:translate(0,-2.2px) scale(1.004,1.01) rotate(.65deg)}68%{transform:translate(0,-1px) scale(1.002,1.005) rotate(0deg)}82%{transform:translate(-1px,-.4px) scale(1,1.002) rotate(-.35deg)}}\
.ccroom .shadowfloor{position:absolute;pointer-events:none;background:radial-gradient(closest-side,rgba(0,0,0,.55),rgba(0,0,0,0))}\
.ccroom .tagp{position:absolute;transform:translate(-50%,0);font:700 9px/1 "IBM Plex Mono",monospace;letter-spacing:.8px;color:rgba(var(--c),.85);background:rgba(2,8,24,.78);border:1px solid rgba(var(--c),.5);padding:3px 6px;white-space:nowrap;opacity:.78;transition:opacity .2s,background .2s}\
.ccroom .tagp.sp{opacity:1;background:rgba(var(--c),.30);color:#fff;border-color:rgba(var(--c),1);box-shadow:0 0 12px rgba(var(--c),.7)}\
.ccroom .hud{position:absolute;left:6px;top:5px;font:600 8px/1 "IBM Plex Mono",monospace;letter-spacing:1px;color:rgba(150,190,255,.85);text-shadow:0 0 6px #000}\
.ccroom .bbtn{position:absolute;left:50%;bottom:7px;transform:translateX(-50%);pointer-events:auto;cursor:pointer;font:700 10px/1 "IBM Plex Mono",monospace;letter-spacing:.8px;color:#dfe8ff;background:rgba(2,10,30,.9);border:1px solid rgba(0,110,255,.9);padding:6px 10px;white-space:nowrap}\
.ccroom .bbtn:hover{background:rgba(0,70,222,.45)}\
.ccroom .bbtn.on{background:rgba(255,31,206,.28);border-color:rgb(255,31,206);color:#fff}\
.ccroom .wallhit{position:absolute;pointer-events:none;cursor:zoom-in}\
.ccroom.open .wallhit{pointer-events:auto}\
#ccroom-zoom{position:absolute;left:24px;top:22px;width:1232px;height:296px;z-index:30;display:none;background:#02050d;border:1px solid rgba(0,110,255,.9);box-shadow:0 18px 80px rgba(0,0,0,.75);pointer-events:auto}\
#ccroom-zoom.on{display:block}\
#ccroom-zoom iframe{position:absolute;left:0;top:0;width:100%;height:100%;border:0;background:#02050d}\
#ccroom-zoom .zx{position:absolute;right:6px;top:6px;z-index:2;cursor:pointer;font:700 12px "IBM Plex Mono",monospace;color:#fff;background:#c41028;border:1px solid #ff5a6a;padding:5px 9px}';

function el(tag,cls,parent,css){var e=document.createElement(tag);if(cls)e.className=cls;if(css)e.style.cssText=css;if(parent)parent.appendChild(e);return e;}

function mount(ui,opt){
  opt=opt||{};
  var M=window.CC_ROOM_MEDIA||{};
  var box=opt.box||{x:416,y:205,w:448,h:440};
  if(!document.getElementById('ccroom-css')){var st=document.createElement('style');st.id='ccroom-css';st.textContent=CSS;document.head.appendChild(st);}
  var root=el('div','ccroom',ui);root.id='ccroom';
  root.style.cssText='left:'+box.x+'px;top:'+box.y+'px;width:'+box.w+'px;height:'+box.h+'px';
  var k=box.h/PH, ox=(PW*k-box.w)/2;            // 'cover' fit: full height, centred crop
  var rp=el('div','rp',root);rp.style.transform='translate('+(-ox)+'px,0) scale('+k+')';
  var plate=el('img','plate',rp);plate.src=M.room_plate||'';plate.alt='';plate.draggable=false;
  var bgUrl='url('+(M.room_plate||'')+')';

  // ---- wall screen: live board underneath, two sliding panels (the baked logo + KPI wall) on top
  var q=CFG.screen,minx=Math.min(q[0][0],q[3][0]),miny=Math.min(q[0][1],q[1][1]),maxx=Math.max(q[1][0],q[2][0]),maxy=Math.max(q[2][1],q[3][1]);
  var sw=maxx-minx,sh=maxy-miny;
  var scr=el('div','scr',rp,'left:'+minx+'px;top:'+miny+'px;width:'+sw+'px;height:'+sh+'px;border-radius:'+CFG.screenRadius+'px');
  var BW=1280,BH=Math.round(1280*sh/sw*1.0);       // virtual board viewport, same aspect as the wall
  var bd=el('div','bd',scr,'width:'+BW+'px;height:'+BH+'px');
  bd.style.transform=quadMatrix(BW,BH,rel(q,minx,miny));
  var ifr=null;
  el('div','glare',scr);
  var half=Math.round(sw/2);
  var dl=el('div','door l',scr,'z-index:2;width:'+(half+2)+'px;background-image:'+bgUrl+';background-position:'+(-minx)+'px '+(-miny)+'px');
  var dr=el('div','door r',scr,'width:'+(sw-half)+'px;background-image:'+bgUrl+';background-position:'+(-(minx+half))+'px '+(-miny)+'px');
  var hit=el('div','wallhit',rp,'left:'+minx+'px;top:'+miny+'px;width:'+sw+'px;height:'+sh+'px');

  // ---- people (back to front)
  var pp={};
  CFG.order.forEach(function(n){
    var c=CFG.people[n],imgSrc=M['room_'+n]||'';
    var w=c.w,h=w*(n==='louis'?730/331:n==='donna'?624/345:510/234);
    var p=el('div','ppl',rp,'left:'+c.x+'px;top:'+c.y+'px;width:'+w+'px;height:'+h+'px;--c:'+c.col.join(',')+';--d:'+c.idle.d+'s;--del:'+c.idle.del+'s');
    var mv=el('div','mv',p),pi=el('div','pi',mv);
    el('div','ring',pi);
    var im=el('img','',pi);im.src=imgSrc;im.alt=n;im.draggable=false;
    pp[n]={el:p,cfg:c,mv:mv,w:w,h:h,sp:0};
  });
  // occluders: the table and chair arms redrawn from the plate on top of the people
  function occ(poly_pts){var o=el('div','occ',rp);o.style.backgroundImage=bgUrl;o.style.clipPath=poly(poly_pts);o.style.webkitClipPath=poly(poly_pts);return o;}
  occ(CFG.table.concat([[1262,1000],[255,1000]]));
  occ(CFG.armrestL);occ(CFG.armrestR);

  // ---- design-pixel overlays (not scaled with the plate): name tags, hud, button
  function P2D(x,y){return [x*k-ox,y*k];}
  var tags={};
  CFG.order.forEach(function(n){
    var c=CFG.people[n],d=P2D(c.tag[0],c.tag[1]);
    var t=el('div','tagp',root,'left:'+d[0]+'px;top:'+d[1]+'px;--c:'+c.col.join(','));t.textContent=c.name;tags[n]=t;
  });
  var hud=el('div','hud',root);hud.textContent='BOARDROOM \u00b7 STAFF MEETING';
  var btn=el('div','bbtn',root);btn.textContent='SHOW BOARD [B]';
  var wd=P2D(minx,miny),wd2=P2D(maxx,maxy);
  hit.title='Click to enlarge the board';

  var api={root:root,box:box,open:false,pp:pp,tags:tags,loaded:false};
  function boardUrl(){return '../tv/'+(location.hash||'');}
  api.preload=function(){
    if(ifr)return;
    ifr=document.createElement('iframe');ifr.title='Command Center TV board';ifr.setAttribute('loading','eager');ifr.setAttribute('tabindex','-1');
    ifr.src=boardUrl();bd.appendChild(ifr);api.loaded=true;
  };
  api.unload=function(){if(ifr){try{ifr.src='about:blank'}catch(e){}ifr.remove();ifr=null;api.loaded=false;}};
  api.setBoard=function(on){
    on=!!on;if(on===api.open)return api.open;
    api.open=on;if(on)api.preload();
    root.classList.add('moving');clearTimeout(api._mt);api._mt=setTimeout(function(){root.classList.remove('moving')},950);
    root.classList.toggle('open',on);btn.classList.toggle('on',on);
    btn.textContent=on?'HIDE BOARD [B]':'SHOW BOARD [B]';
    if(!on)api.zoom(false);
    return api.open;
  };
  api.toggleBoard=function(){return api.setBoard(!api.open);};
  api.setEmpty=function(on){root.classList.toggle('empty',!!on);};
  btn.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();api.toggleBoard();});
  // enlarge: a second, flat copy of the same TV page in a lightbox (reads easily at 1080p)
  var zoom=null,zifr=null;
  api.zoom=function(on){
    if(on){
      if(!zoom){zoom=el('div','',ui);zoom.id='ccroom-zoom';var zx=el('div','zx',zoom);zx.textContent='CLOSE \u00d7 [Esc]';zx.addEventListener('click',function(){api.zoom(false)});}
      if(!zifr){zifr=document.createElement('iframe');zifr.src=boardUrl();zifr.title='TV board (enlarged)';zoom.appendChild(zifr);}
      zoom.classList.add('on');
    }else if(zoom){zoom.classList.remove('on');if(zifr){zifr.remove();zifr=null;}}
  };
  api.zoomed=function(){return !!(zoom&&zoom.classList.contains('on'));};
  hit.addEventListener('click',function(){if(api.open)api.zoom(true);});
  addEventListener('keydown',function(e){if(e.key==='Escape'&&api.zoomed()){e.preventDefault();e.stopImmediatePropagation();api.zoom(false);}},true);

  // ---- per-frame: fade with the meeting, speaking glow, party sway
  var spk=[0,0,0],t0=performance.now();
  var lastVis=false;
  api.frame=function(){
    var mp=(window.meetP?window.meetP():0);
    var vis=mp>0.01;
    if(vis!==lastVis){root.style.display=vis?'block':'none';lastVis=vis;if(vis){setTimeout(function(){if(window.meetP&&window.meetP()>.5)api.preload();},1200);}else{api.setBoard(false);api.unload();}}
    if(!vis)return;
    root.style.opacity=mp;
    var now=performance.now()/1000,S=window.SPKS,T=window.TABS||now;
    var P_=window.PARTY,party=!!(P_&&P_.on);
    CFG.order.forEach(function(n){
      var o=pp[n],idx=CFG.seatIndex[n],target=0;
      if(S&&S.i===idx&&now<S.t1){target=Math.max(.55,Math.min(1,window.VAMP?window.VAMP(T):.7));}
      o.sp+=(target-o.sp)*.18;
      o.el.style.setProperty('--sp',o.sp.toFixed(3));
      tags[n].classList.toggle('sp',target>0);
      o.el.classList.toggle('party',party);
      if(party){
        var beat=(P_.t||0)*Math.PI*((P_.bpm||126)/60),ph=n.length*1.7;
        o.mv.style.setProperty('--pr',(Math.sin(beat+ph)*1.7).toFixed(2)+'deg');
        o.mv.style.setProperty('--py',(Math.sin(beat+ph)*-6).toFixed(2)+'px');
        o.mv.style.setProperty('--px',(Math.sin(beat*.5+ph)*3).toFixed(2)+'px');
      }else{o.mv.style.setProperty('--pr','0deg');o.mv.style.setProperty('--py','0px');o.mv.style.setProperty('--px','0px');}
    });
  };
  return api;
}
window.CCRoom={mount:mount,CFG:CFG,quadMatrix:quadMatrix};
})();
