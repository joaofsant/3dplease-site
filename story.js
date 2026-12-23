/* City pages: her drawing turns into the print as you scroll. Same code as the home page. */
(function(){
 var $=function(q){return document.querySelector(q)},all=function(q){return [].slice.call(document.querySelectorAll(q))};
 // drawing to print: follows the scroll until someone takes the handle
 var mem=$('#story'),rail=$('#along'),cv=$('#turned'),g=cv.getContext('2d'),strip=null,hand=false,last=-1,run=0,calm=matchMedia('(prefers-reduced-motion: reduce)');
 var clamp=function(x){return Math.max(0,Math.min(1,x))},ease=function(x){x=clamp(x);return x*x*(3-2*x)};
 function show(x){x=Math.round(clamp(x)*100);if(x===last)return;last=x;rail.value=x;rail.setAttribute('aria-valuetext',x<2?'Drawing':x>98?'Print':x+'% towards the print');
  var v=x/100,p=strip?ease((v-.14)/.46):0,st=mem.style;st.setProperty('--along',x+'%');st.setProperty('--crayon',1-p);st.setProperty('--plastic',p);st.setProperty('--paper',1-ease((v-.43)/.47));
  if(strip){var f=Math.round(ease((v-.23)/.77)*19);g.clearRect(0,0,600,600);g.drawImage(strip,f%5*600,Math.floor(f/5)*600,600,600,0,0,600,600)}
  all('[data-to]').forEach(function(b){b.setAttribute('aria-pressed',(x>=50)===(b.dataset.to==='100'))})}
 function follow(){if(hand||calm.matches)return;var b=mem.getBoundingClientRect();if(b.top>innerHeight||b.bottom<0)return;var h=Math.min(innerHeight,b.height);show((h*.69-b.top)/(h*.58))}
 var waiting=false;function onScroll(){if(!waiting){waiting=true;requestAnimationFrame(function(){waiting=false;follow()})}}
 addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);
 function loadStrip(){var im=new Image();im.onload=function(){strip=im;var x=Math.max(0,last)/100;last=-1;show(x);follow()};im.src='/dad-turn.webp'}
 if('IntersectionObserver' in window){var io=new IntersectionObserver(function(e){if(e[0].isIntersecting){io.disconnect();loadStrip()}},{rootMargin:'300px'});io.observe(mem)}else loadStrip();
 rail.oninput=function(){hand=true;run++;show(rail.value/100)};
 all('[data-to]').forEach(function(b){b.onclick=function(){hand=true;var a=last/100,to=b.dataset.to/100,id=++run,t0=0;if(calm.matches)return show(to);requestAnimationFrame(function go(t){if(id!==run)return;t0=t0||t;var k=clamp((t-t0)/860);show(a+(to-a)*ease(k));if(k<1)requestAnimationFrame(go)})}});
 show(0);follow();
})();
