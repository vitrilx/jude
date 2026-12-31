/* loads Road to Glory over the game when the address has ?rtg */
window.JudeRTGBoot=function(){
  if(!new URLSearchParams(location.search).has('rtg'))return;
  var l=document.createElement('link');l.rel='stylesheet';l.href='rtg/rtg-style.css';document.head.appendChild(l);
  var d=document.createElement('div');d.id='rtg';d.style.display='flex';d.innerHTML='<div id="app"></div>';document.body.appendChild(d);
  ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','keydown','keyup','wheel'].forEach(function(n){d.addEventListener(n,function(e){e.stopPropagation();});});
  var files=['rtg/rtg-data.js','rtg/rtg-stats.js','rtg/rtg-events.js','rtg/rtg-core.js','rtg/rtg-match.js','rtg/rtg-ui.js'];
  (function next(){var f=files.shift();if(!f)return;var s=document.createElement('script');s.src=f;s.onload=function(){
    if(f==='rtg/rtg-events.js')window.RTG_EVENTS=window.RBC27CareerEvents.EVENTS;next();};document.body.appendChild(s);})();
};
