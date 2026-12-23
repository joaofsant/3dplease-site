
// An original lathed, twisted profile. Geometry, lights and filament shading
// are calculated here so the product also works with hardware acceleration off.
const printObject=(()=>{
  const {sin,cos,sqrt,PI,min,max,pow}=Math, tau=2*PI;
  function loop(detail=true,setting={}){
    const {flutes=56,rise=7,thickness=.465,bend=.158,scallop=.099,fold=.057,bulge=.062}=setting;
    const nu=flutes*(detail===0?6:detail?16:9), nv=detail===0?44:detail?128:72, count=nu*nv;
    const v=new Float32Array(count*3),n=new Float32Array(count*3),t=new Uint32Array(6*count);
    const ao=new Float32Array(count);
    // Sample along spiral lines to preserve a smooth rolled edge at the crest.
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
      const id=i*nv+j,k=3*id,phase=i*tau/nu,u=phase-rise/flutes*tau*j/nv,b=tau*j/nv;
      const rip=.5+.5*cos(flutes*phase), elevation=.5+.5*cos(3*u-.38);
      const R=1+bulge*(2*elevation-1);
      const r=thickness+fold*cos(3*b+2*u-.94)+scallop*(pow(rip,.8)-.46)+.026*sin(3*u-1.6);
      const rb=R+r*cos(b);
      v[k]=cos(u)*rb;v[k+1]=sin(u)*rb;v[k+2]=r*sin(b)+bend*cos(2*u-.4);
      ao[id]=(.51+.49*pow(rip,.52))*(1-.46*max(0,-cos(b))**2);
    }
    const idx=(i,j)=>((i+(j<0?rise*nu/flutes:j>=nv?-rise*nu/flutes:0)+nu)%nu)*nv+(j+nv)%nv;
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
      const a=i*nv+j,k=a*3,b=idx(i+1,j),c=idx(i,j+1),d=idx(i+1,j+1);
      const at=a*6;t[at]=a;t[at+1]=b;t[at+2]=c;t[at+3]=c;t[at+4]=b;t[at+5]=d;
      const l=idx(i-1,j)*3,m=idx(i,j-1)*3;
      const ax=v[b*3]-v[l],ay=v[b*3+1]-v[l+1],az=v[b*3+2]-v[l+2];
      const bx=v[c*3]-v[m],by=v[c*3+1]-v[m+1],bz=v[c*3+2]-v[m+2];
      const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,w=1/sqrt(x*x+y*y+z*z);
      n[k]=x*w;n[k+1]=y*w;n[k+2]=z*w;
    }
    return {v,n,t,ao,custom:false};
  }
  const colours={
    Black:[15,15.4,16.3,1.05],Grey:[115,116,117,.81],Natural:[224,209,183,.76],White:[242,242,241,.76],Purple:[115,77,162,.84]
  };
  function render(shape,width,height,angle,colour='Black',fast=false,target){
    const {v,n,t,ao,custom}=shape,[pitch,yaw,roll]=angle;
    const out=target||new Uint8ClampedArray(width*height*4);
    const [red,green,blue,spec]=colours[colour];
    const c=cos(roll),s=sin(roll),cp=cos(pitch),sp=sin(pitch),cy=cos(yaw),sy=sin(yaw);
    const ax=c*cy-s*sp*sy,ay=-s*cp,az=c*sy+s*sp*cy;
    const bx=s*cy+c*sp*sy,by=c*cp,bz=s*sy-c*sp*cy;
    const cx=-cp*sy,cyy=sp,cz=cp*cy;
    const len=v.length;
    const p=shape.p??=new Float32Array(len),light=shape.light??=new Float32Array(len/3),gloss=shape.gloss??=new Float32Array(len/3);
    const zBuf=new Float32Array(width*height);zBuf.fill(-Infinity);
    let x0=1e10,x1=-1e10,y0=1e10,y1=-1e10;
    for(let k=0;k<len;k+=3){
      const vx=v[k],vy=v[k+1],vz=v[k+2];
      const x=vx*ax+vy*ay+vz*az,y=vx*bx+vy*by+vz*bz,z=vx*cx+vy*cyy+vz*cz;
      p[k]=x;p[k+1]=y;p[k+2]=z;x0=min(x0,x);y0=min(y0,y);x1=max(x1,x);y1=max(y1,y);
      const a=n[k],b=n[k+1],d=n[k+2],sign=custom&&a*cx+b*cyy+d*cz<0?-1:1;
      const nx=(a*ax+b*ay+d*az)*sign,ny=(a*bx+b*by+d*bz)*sign,nz=(a*cx+b*cyy+d*cz)*sign;
      const occ=(ao?ao[k/3]:1)*min(1.055,max(.35,.76+.12*z+.132*y-.042*x));
      const key=max(0,-.55*nx+.796*ny+.255*nz);
      const right=max(0,.921*nx+.23*ny-.312*nz);
      const ref=max(0,-.386*nx+.584*ny+.714*nz);
      const back=max(0,.08*nx+.961*ny+.261*nz);
      const kicker=max(0,.934*nx+.168*ny+.32*nz);
      const r2=ref*ref, r4=r2*r2,r8=r4*r4, k2=kicker*kicker,k4=k2*k2,k8=k4*k4, q=back*back,q4=q*q;
      const edge=max(0,1-Math.abs(nz));
      const strip=max(0,-.97*nx-.094*ny+.223*nz);
      const st2=strip*strip,st4=st2*st2;
      light[k/3]=(.78+.46*key+.13*right+.11*ny+.036*nz)*(.42+.58*occ)*(red>150?.83:1);
      gloss[k/3]=occ*spec*(red>150?.52:1)*(10+key*19+5*right+55*r8*r4+14*r8*r8*r8+67*q4*q4*q4+59*k8*k8+39*st4*st4+8*edge*edge);
    }
    const maxScale=min(width*.957/(x1-x0),height*.936/(y1-y0));
    const scale=custom?maxScale:min(width/3.46,maxScale);
    const mx=width*.5-(x1+x0)*.5*scale,my=height*.5+(y1+y0)*.5*scale;
    for(let k=0;k<len;k+=3){p[k]=mx+scale*p[k];p[k+1]=my-scale*p[k+1];}
    for(let i=0;i<t.length;i+=3){
      const a=t[i],b=t[i+1],d=t[i+2],A=a*3,B=b*3,C=d*3;
      const x=p[A],y=p[A+1],xb=p[B],yb=p[B+1],xc=p[C],yc=p[C+1];
      const ux=xb-x,uy=yb-y,vx=xc-x,vy=yc-y;
      const area=ux*vy-uy*vx;
      if(custom?Math.abs(area)<1e-8:area>=-1e-8)continue;
      const left=max(0,Math.ceil(min(x,xb,xc))),right=min(width-1,Math.floor(max(x,xb,xc)));
      const top=max(0,Math.ceil(min(y,yb,yc))),bottom=min(height-1,Math.floor(max(y,yb,yc)));
      const sx=vy/area,sy=-vx/area,tx=-uy/area,ty=ux/area;
      for(let py=top;py<=bottom;py++){
        let u=(left-x)*sx+(py-y)*sy,w=(left-x)*tx+(py-y)*ty;
        for(let px=left;px<=right;px++,u+=sx,w+=tx){
          if(u<-.00001||w<-.00001||u+w>1.00001)continue;
          const q=1-u-w,dep=q*p[A+2]+u*p[B+2]+w*p[C+2];
          const loc=py*width+px;
          if(dep<=zBuf[loc])continue;
          zBuf[loc]=dep;
          const shade=q*light[a]+u*light[b]+w*light[d];
          let glint=q*gloss[a]+u*gloss[b]+w*gloss[d],grain=1;
          if(!fast){
            let h=Math.imul(loc^0xb659,0x45d9f3b);h=Math.imul(h^(h>>>16),0x45d9f3b);
            const noise=(h>>>0)/4294967296-.5;
            const layer=q*v[A+2]+u*v[B+2]+w*v[C+2];
            const wave=sin(layer*703+noise*.42);
            glint+=noise*5+wave*1.1;
            grain+=.033*noise+.018*wave;
          }
          const idx=loc<<2;
          out[idx]=(red*shade+glint)*grain;out[idx+1]=(green*shade+glint*1.01)*grain;
          out[idx+2]=(blue*shade+glint*1.039)*grain;out[idx+3]=255;
        }
      }
    }
    return out;
  }
  return {loop,render};
})();
/* The black ring at the top of the home page. A picture of it is in the page already; this brings it to life.
   Drag to turn it, tap to spin it, pick a colour. Drawn on a plain canvas, no library. */
(function () {
  var cv = document.getElementById('ring'); if (!cv) return;
  var still = document.getElementById('ringStill'), g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  var HOME = [.748, .12, .32], pos = HOME.slice(), tone = 'Black', fine = null, rough = null, frame = 0, settle = 0, spin = 0, hold = null, moved = false;
  var quickW = 480;
  function ready() { if (!rough) rough = printObject.loop(false); }
  function paint(quick) {
    ready(); if (!cv.clientWidth) return;
    if (!quick && !fine) fine = printObject.loop();
    var began = performance.now(), w = quick ? quickW : Math.max(720, Math.min(1400, Math.round(cv.clientWidth * Math.min(devicePixelRatio || 1, 2.35)))), h = Math.round(w / 1.2), px = g.createImageData(w, h);
    printObject.render(quick ? rough : fine, w, h, pos, tone, quick, px.data);
    if (cv.width !== w) { cv.width = w; cv.height = h; }
    g.putImageData(px, 0, 0); cv.classList.add('on'); still.style.opacity = 0;
    if (quick && quickW > 400 && performance.now() - began > 34) { quickW = 380; rough = printObject.loop(0); }   // slower phone: lighter while it moves
  }
  function draw(quick) {
    cancelAnimationFrame(frame); clearTimeout(settle);
    frame = requestAnimationFrame(function () { paint(quick); if (quick && !hold) settle = setTimeout(function () { paint(false); }, 140); });
  }
  function stop() { spin++; clearTimeout(settle); }
  function turn() {
    stop(); var id = spin;
    if (calm.matches) { pos[1] += 1.25; draw(); return; }
    var t0 = 0, from = pos[1];
    requestAnimationFrame(function tick(now) {
      if (id !== spin) return;
      t0 = t0 || now; var k = Math.min(1, (now - t0) / 1100);
      pos[1] = from + (1 - Math.cos(k * Math.PI)) * .62; paint(k < 1);
      if (k < 1) requestAnimationFrame(tick);
    });
  }
  document.getElementById('ringTurn').onclick = turn;
  cv.onpointerdown = function (e) { if (hold || e.button) return; stop(); hold = { x: e.clientX, y: e.clientY, id: e.pointerId }; moved = false; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = function (e) {
    if (!hold || hold.id !== e.pointerId) return;
    var k = 5 / cv.clientWidth, dx = e.clientX - hold.x, dy = e.clientY - hold.y; if (!dx && !dy) return;
    if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
    pos[1] += dx * k; pos[0] += dy * k; hold.x = e.clientX; hold.y = e.clientY; draw(true);
  };
  cv.onpointerup = cv.onpointercancel = cv.onlostpointercapture = function (e) {
    if (!hold || hold.id !== e.pointerId) return; hold = null;
    if (e.type === 'pointerup' && !moved) turn(); else draw();
  };
  cv.onkeydown = function (e) {
    var k = e.key; if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'Enter', ' '].indexOf(k) < 0) return;
    e.preventDefault(); stop();
    if (k === 'Enter' || k === ' ') return turn();
    if (k === 'Home') pos = HOME.slice(); else if (k === 'ArrowLeft') pos[1] -= .2; else if (k === 'ArrowRight') pos[1] += .2; else pos[0] += k === 'ArrowDown' ? .2 : -.2;
    draw(true);
  };
  // the colour picked here is the one the quote opens with
  var tones = [].slice.call(document.querySelectorAll('[data-tone]'));
  tones.forEach(function (b) { b.onclick = function () {
    stop(); tone = b.dataset.tone; tones.forEach(function (o) { o.setAttribute('aria-pressed', o === b); });
    var c = document.querySelector('input[name=colour][value=' + tone + ']'); if (c) c.checked = true;
    draw();
  }; });
  var w0 = cv.clientWidth; addEventListener('resize', function () { if (cv.clientWidth !== w0 && cv.classList.contains('on')) { w0 = cv.clientWidth; draw(); } });
})();
