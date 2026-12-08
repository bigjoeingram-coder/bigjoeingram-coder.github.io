// Command Center: LIVE PARTNERS (staging). Real brains + real ElevenLabs voices through the private relay (no keys in this page).
// Loaded after the main page script. Keeps every existing line, rock rule and command; only replaces the robot voice and the empty PARTNER_SEND.
(function(){
'use strict';
var RELAY=window.CC_PARTNER_RELAY||'https://cc-partners-staging.bigjoe-ingram.workers.dev';
var LIVE={donna:true,louis:true,nigel:true};           // nigel: STAND-IN (an LLM playing Nigel; his Grok Bot has no instant-reply API). Labelled internally via LIVEP.standin + X-Standin
var NAMES={donna:'DONNA',louis:'LOUIS',nigel:'NIGEL'};
var S=window.SPKS, origSpeak=window.speakAs, hist={}, gen=0, chain=Promise.resolve(), ac=null, curSrc=null, steady=false;
var now=function(){return performance.now()/1000};
var keyOf=function(i){var p=window.BOARD_CONFIG&&BOARD_CONFIG.partners[i];return p?p.key:''};
var boardKey=function(){try{return (window.CC&&CC.key&&CC.key())||localStorage.getItem('cc_k')||''}catch(e){return ''}};
var muted=function(){try{return localStorage.getItem('cc_mute')==='1'}catch(e){return false}};
window.LIVEP={log:[],relay:RELAY,live:LIVE,standin:{nigel:true}};
function A(){if(!ac){var C=window.AudioContext||window.webkitAudioContext;if(C)ac=new C();}if(ac&&ac.state==='suspended')ac.resume();return ac;}
['pointerdown','keydown'].forEach(function(ev){addEventListener(ev,function(){A()},true)});

// ---- caption under the room (thinking / reply subtitle) ----
var cap=document.createElement('div');cap.id='livecap';
cap.style.cssText='position:absolute;left:330px;top:657px;width:620px;height:26px;line-height:26px;text-align:center;font:600 11px "IBM Plex Mono",monospace;letter-spacing:.3px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;opacity:0;transition:opacity .2s;z-index:7';
(document.getElementById('ui')||document.body).appendChild(cap);
var capT=null;
function caption(txt,col,ms){if(txt&&txt.length>96)txt=txt.slice(0,txt.lastIndexOf(' ',94))+'\u2026';cap.style.top=((window.meetP&&window.meetP()>.5)?657:566)+'px';cap.textContent=txt;cap.style.color=col?'rgb('+col+')':'#fff';cap.style.opacity=txt?1:0;clearTimeout(capT);if(ms)capT=setTimeout(function(){cap.style.opacity=0},ms);}

// ---- steady speaking cue (no pulsing): while live audio plays, the glow is held constant ----
var origVAMP=window.VAMP;window.VAMP=function(T){return steady?0.85:origVAMP(T)};

function stopAudio(){try{if(curSrc){curSrc.onended=null;curSrc.stop();}}catch(e){}curSrc=null;steady=false;try{speechSynthesis.cancel()}catch(e){}}
function micMute(on,dur){var M=window.SPEECH;if(!M)return;M.muteUntil=now()+(on?(dur||30):0.8);if(on&&M.pause)M.pause();if(!on&&M.resume)M.resume(0.8);}

// fetch one voiced line: {line} = fixed text, {text,history} = ask the partner's brain. Resolves {buf, reply, ms}
function fetchSay(i,payload){
  var t0=performance.now(),body=Object.assign({k:boardKey(),partner:keyOf(i)},payload);
  return fetch(RELAY+'/say',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(function(r){
    var th=performance.now()-t0;
    if(!r.ok)return r.json().catch(function(){return{}}).then(function(d){var e=new Error(d.error||('HTTP '+r.status));e.code=d.error;throw e;});
    var reply=decodeURIComponent(r.headers.get('X-Reply')||''),timing=r.headers.get('X-Timing')||'',standin=r.headers.get('X-Standin')==='1';
    return r.arrayBuffer().then(function(buf){return{buf:buf,reply:reply,standin:standin,ms_headers:Math.round(th),ms_body:Math.round(performance.now()-t0),timing:timing};});
  });
}
function play(i,res,g){return new Promise(function(done){
  if(g!==gen&&g!==-1){done(false);return;}
  var c=A();if(!c||muted()){done(false);return;}
  c.decodeAudioData(res.buf.slice(0),function(ab){
    if(g!==gen&&g!==-1){done(false);return;}
    stopAudio();var src=c.createBufferSource();src.buffer=ab;src.connect(c.destination);curSrc=src;
    S.i=i;S.tts=true;S.bt=now();S.t1=now()+ab.duration+0.25;steady=true;micMute(true,ab.duration+1);
    res.ms_audio_start=Math.round(performance.now()-(res._t0||performance.now()));
    src.onended=function(){if(curSrc===src){curSrc=null;steady=false;if(S.i===i){S.tts=false;S.t1=now()+0.15;}micMute(false);}done(true);};
    src.start();
  },function(){done(false);});
});}

// ---- voiced lines (greetings, hang-ups, meeting arrivals): same signature + queue semantics as the old speakAs ----
window.speakAs=function(i,text,delay,opts){opts=opts||{};var Q=!!opts.queue,d=Math.max(0,delay||0);
  if(!Q){gen++;stopAudio();S.i=i;S.tts=false;S.t1=now()+d+2.6;}
  var g=gen,t0=performance.now(),p=fetchSay(i,{line:String(text)}).then(function(r){r._t0=t0;return r;});
  var go=function(){return new Promise(function(res){setTimeout(res,Math.max(0,d*1000-(performance.now()-t0)))}).then(function(){return p}).then(function(r){
      if(g!==gen)return;if(Q&&!curSrc){S.i=i;S.tts=false;S.t1=now()+2.6;}return play(i,r,g);
    }).catch(function(e){window.LIVEP.log.push({i:i,line:text,err:String(e.message)});if(g===gen)origSpeak(i,text,0,{queue:true});});};
  if(Q){chain=chain.then(go);return;} go();
};

// ---- ask a partner (typed or spoken question) ----
window.askPartner=function(i,text){
  var k=keyOf(i),nm=NAMES[k]||k.toUpperCase();
  if(!LIVE[k]){caption(nm+' IS NOT LIVE YET · VOICE ONLY','255,200,120',4000);return window.speakAs(i,"I'm not wired in live yet, Joe. Put it on the Relay for now.",0);}
  gen++;stopAudio();var g=gen,h=hist[k]||(hist[k]=[]),t0=performance.now();
  S.i=i;S.tts=false;S.t1=now()+30;               // highlight the partner who is about to answer (steady while thinking)
  caption(nm+' · THINKING…','150,190,255');
  var rec={partner:k,q:text,t0:Date.now()};window.LIVEP.log.push(rec);
  return fetchSay(i,{text:text,history:h.slice(-8)}).then(function(r){
    r._t0=t0;rec.reply=r.reply;rec.standin=r.standin;rec.ms_headers=r.ms_headers;rec.ms_body=r.ms_body;rec.timing=r.timing;
    h.push({role:'user',content:text},{role:'assistant',content:r.reply});
    caption(nm+': '+r.reply,null);
    return play(i,r,g).then(function(ok){rec.ms_audio_start=r.ms_audio_start;rec.played=ok;if(g===gen)caption(nm+': '+r.reply,null,2500);return r.reply;});
  }).catch(function(e){rec.err=String(e.message);if(g!==gen)return;S.t1=0;caption(nm+" COULDN'T ANSWER ("+e.message+')','255,120,120',5000);});
};

// ---- routing: what Joe says or types on a call (or "Name, question" in a meeting) goes to that partner ----
var CMDRE=/^(help|\?|refresh|reload|update|mute|unmute|tv|ideaq|projects)$|^(open|show)\s+\w+$|\b(show|hide)( me)? the board\b|^(dismiss|close)( it| the)?( doc| document| file)?$|^capture( the)? decision$|^capture it$|^put it away$/i;
function words(t){return t.trim().split(/\s+/).filter(Boolean).length}
function lead(t){var w=(t.trim().split(/[\s,:]+/)[0]||'').toLowerCase().replace(/[^a-z]/g,'');var P=(window.BOARD_CONFIG&&BOARD_CONFIG.partners)||[];
  for(var i=0;i<P.length;i++){var ws=[P[i].name.toLowerCase(),P[i].key].concat(P[i].aliases||[]);if(ws.indexOf(w)>=0)return i;}return -1;}
function route(t){t=String(t||'').trim();if(!t||CMDRE.test(t))return null;
  var c=window.parseCmd?window.parseCmd(t):{k:'team'},n=words(t);
  // short command phrases keep working everywhere ("hang up", "staff meeting", "end meeting", "dance party")
  if(['party','endparty','hangup','meeting','endmeeting'].indexOf(c.k)>=0&&n<=5)return null;
  if(c.k==='none')return null;
  var mp=window.meetP?window.meetP():0,o=window.CALLOVR,onCall=o&&o.end===null&&mp<.5,L=lead(t);
  if(onCall){if(L>=0&&L!==o.i&&n<=2)return null;return{i:o.i,text:t};}
  if(mp>.5&&L>=0&&n>=3)return{i:L,text:t};
  if(mp>.5&&c.k==='partner'&&n>=3)return{i:c.i,text:t};
  return null;}
var origRun=window.runCommand;
window.runCommand=function(raw){var r=route(raw);if(r){window.askPartner(r.i,r.text);return{k:'asked',i:r.i};}
  var c=window.parseCmd?window.parseCmd(String(raw||'')):{};
  var res=origRun(raw);
  // "Louis, what's ...?" from the office: the call opens (greeting), then the question goes to him
  if(c.k==='partner'&&words(raw)>=3&&!(window.meetP&&window.meetP()>.5)){var i=c.i;chain=chain.then(function(){return new Promise(function(z){setTimeout(z,300)})}).then(function(){window.askPartner(i,String(raw).trim())});}
  return res;};
var origHear=window.hear;
var pend=null,pendT=null;  // join speech fragments: send when Joe pauses (~0.7 s after the last final phrase)
window.hear=function(text,fromSpeech){var r=route(text);
  if(r&&fromSpeech){if(pend&&pend.i===r.i)pend.text+=' '+r.text;else pend={i:r.i,text:r.text};clearTimeout(pendT);pendT=setTimeout(function(){var p=pend;pend=null;window.askPartner(p.i,p.text);},700);return{k:'asked',i:r.i};}
  if(r){window.askPartner(r.i,r.text);return{k:'asked',i:r.i};}
  return origHear(text,fromSpeech);};
window.PARTNER_SEND=function(){};            // handled above

// ---- keep warm: open the relay's upstream connections when a call or meeting starts ----
function warm(){try{fetch(RELAY+'/warm?k='+encodeURIComponent(boardKey())).catch(function(){})}catch(e){}}
var oc=window.callPartner;window.callPartner=function(i){warm();return oc.apply(this,arguments)};
var om=window.startMeeting;window.startMeeting=function(){warm();return om.apply(this,arguments)};
var orl=window.releasePartner;window.releasePartner=function(){var o=window.CALLOVR;if(o&&o.end===null)hist[keyOf(o.i)]=[];return orl.apply(this,arguments)};
var oe=window.endMeeting;window.endMeeting=function(){hist={};return oe.apply(this,arguments)};
setTimeout(warm,1500);
})();
