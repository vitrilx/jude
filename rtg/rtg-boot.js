/* loads Road to Glory over the game when the address has ?rtg */
if(new URLSearchParams(location.search).has('rtg')){ /* keep the game's own title screen out of sight while it loads */
  var c=document.createElement('div');c.id='rtgboot';c.textContent='LOADING';
  c.style.cssText='position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:#17223f;color:#ffd23f;font:32px monospace';
  document.documentElement.appendChild(c);
}
window.JudeRTGBoot=function(){
  if(!new URLSearchParams(location.search).has('rtg'))return;
  var l=document.createElement('link');l.rel='stylesheet';l.href='rtg/rtg-style.css';document.head.appendChild(l);
  var d=document.createElement('div');d.id='rtg';d.style.display='flex';d.innerHTML='<div id="app"></div>';document.body.appendChild(d);
  ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','keydown','keyup','wheel'].forEach(function(n){d.addEventListener(n,function(e){e.stopPropagation();});});
  var files=['rtg/rtg-data.js','rtg/rtg-stats.js','rtg/rtg-events.js','rtg/rtg-core.js','rtg/rtg-match.js','rtg/rtg-ui.js'];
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
