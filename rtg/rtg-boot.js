/* loads Road to Glory over the game when the address has ?rtg */
/* one loading screen for the whole mode: the same field, panels and pixel type as the menus */
window.JudeScreen=function(id,title,body){
  if(!document.getElementById('jude-screen-css')){
    var css=document.createElement('style');css.id='jude-screen-css';
    css.textContent='@font-face{font-family:RTGP;src:url(beta/PixelOperator8-Bold.woff2)}'+
      '.jl{position:fixed;inset:0;z-index:2147483647;overflow:hidden;font-family:RTGP,monospace;text-transform:uppercase;user-select:none;background:repeating-linear-gradient(90deg,#3f8a3a 0 80px,#468f40 80px 160px)}'+
      '.jl:before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 80px,rgba(255,255,255,.35) 80px 84px,transparent 84px 160px)}'+
      '.jl-box{position:absolute;left:50%;top:50%;width:620px;transform:translate(-50%,-50%) scale(var(--jl,1));background:#e9e9e4;box-shadow:0 -4px 0 #111,0 4px 0 #111,-4px 0 0 #111,4px 0 0 #111,0 12px 0 rgba(0,0,0,.35)}'+
      '.jl-head{background:#17223f;color:#fff;font-size:28px;line-height:1.4;padding:18px 20px;text-align:center;border-bottom:6px solid #ffd23f}'+
      '.jl-body{color:#1b2430;font-size:14px;line-height:1.9;padding:18px 28px 4px;text-align:center}'+
      '.jl-row{display:flex;justify-content:space-between;font-size:22px;padding:8px 6px;border-bottom:3px solid #c9c9c2}'+
      '.jl-run{position:relative;height:66px;margin:6px 28px 22px}'+
      '.jl-ball{position:absolute;left:0;top:0;width:48px;height:28px;animation:jl-go 2s steps(24) infinite alternate}'+
      '.jl-bar{position:absolute;left:0;right:0;bottom:0;display:flex;gap:4px;padding:4px;background:#17223f}'+
      '.jl-bar i{flex:1;height:18px;background:#3a4664;animation:jl-lit 1.6s steps(1) infinite}'+
      '@keyframes jl-go{from{left:0}to{left:calc(100% - 48px)}}@keyframes jl-lit{0%{background:#ffd23f}35%{background:#3a4664}}';
    document.head.appendChild(css);
  }
  /* a football, drawn one pixel block at a time */
  var art=['....oooo....','..oobbbboo..','.obbwwwwbbo.','obbbbwwbbbbo','.obbbbbbbbo.','..oobbbboo..','....oooo....'],hue={o:'#111',b:'#8a4b24',w:'#fff'},px='';
  art.forEach(function(row,y){row.split('').forEach(function(k,x){if(hue[k])px+='<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="'+hue[k]+'"/>';});});
  var bar='';for(var i=0;i<16;i++)bar+='<i style="animation-delay:'+(i/10)+'s"></i>';
  var el=document.createElement('div');el.id=id;el.className='jl';
  el.innerHTML='<div class="jl-box"><div class="jl-head">'+title+'</div>'+(body?'<div class="jl-body">'+body+'</div>':'')+
    '<div class="jl-run"><svg class="jl-ball" viewBox="0 0 12 7" shape-rendering="crispEdges">'+px+'</svg><div class="jl-bar">'+bar+'</div></div></div>';
  var fit=function(){el.style.setProperty('--jl',Math.min(innerWidth/960,innerHeight/540));};fit();window.addEventListener('resize',fit);
  return el;
};
if(new URLSearchParams(location.search).has('rtg')){ /* keep the game's own title screen out of sight while it loads */
  document.documentElement.appendChild(window.JudeScreen('rtgboot','ROAD TO GLORY','LOADING'));
}
window.JudeRTGBoot=function(){
  if(!new URLSearchParams(location.search).has('rtg'))return;
  var l=document.createElement('link');l.rel='stylesheet';l.href='rtg/rtg-style.css';document.head.appendChild(l);
  var d=document.createElement('div');d.id='rtg';d.style.display='flex';d.innerHTML='<div id="app"></div>';document.body.appendChild(d);
  ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','keydown','keyup','wheel'].forEach(function(n){d.addEventListener(n,function(e){e.stopPropagation();});});
  var files=['rtg/rtg-data.js','rtg/rtg-nfl-players.js','rtg/rtg-stats.js','rtg/rtg-events.js','rtg/rtg-core.js','rtg/rtg-match.js','rtg/rtg-ui.js'];
  (function next(){var f=files.shift();if(!f){var c=document.getElementById('rtgboot');if(c)c.remove();return;}var s=document.createElement('script');s.src=f;s.onload=function(){
    if(f==='rtg/rtg-events.js')window.RTG_EVENTS=window.RBC27CareerEvents.EVENTS;next();};document.body.appendChild(s);})();
};

/* REPLAYS: OFF now really skips them. The game saved the choice but never read it.
 * This file loads before the game's code, so the hook goes in once the page has every script. */
document.addEventListener('DOMContentLoaded',function(){
  var start=window.gml_Script_s_start_replay;
  if(!start)return;
  window.gml_Script_s_start_replay=function(inst,other,how){
    var m=GetWithArray(YYASSET_REF(0x62))[0],c=GetWithArray(YYASSET_REF(0x69))[0];
    if(!m||!c||Number(ds_map_find_value(m.gmlmap_options,'op_replays'))!==0)return start.apply(this,arguments);
    /* the same way out the game takes when there is nothing recorded */
    global.gmlreplay_end=how;c.gmlstate=3;gml_Script_s_end_replay(inst,other);
  };
});
