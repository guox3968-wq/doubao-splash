// The three typing dots are winding balls. Cache one high-resolution yarn surface.
// Each band is a family of parallel turns on a sphere, lit in screen space.
(() => {
  'use strict';
  const {PI,abs,min,max,sin,cos,sqrt,exp,floor,pow,hypot}=Math;
  const smooth=(a,b,t)=>{const k=max(0,min(1,(t-a)/(b-a)));return k*k*(3-2*k);};
  function wool(){
    const D=392,m=document.createElement('canvas');m.width=m.height=D;
    const g=m.getContext('2d'),im=g.createImageData(D,D);
    const bands=[[.64,.13,.45],[-.66,-.21,.36],[.23,-.55,.39],[.84,.61,.26],
      [-.92,.48,.27],[-.50,-.81,.32],[.69,-.07,.225],[-.89,-.19,.198]];
    let seed=6942;
    const noise=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
    const winding=bands.map(([theta,phi,b])=>[sin(theta)*cos(phi),cos(theta)*cos(phi),sin(phi),b,cos(theta),-sin(theta)]);
    for(let j=0;j<D;j++)for(let i=0;i<D;i++){
      const x=(i+.5-D/2)/(D*.488),y=(j+.5-D/2)/(D*.488);
      const rr=1-x*x-y*y;
      if(rr<-.016)continue;
      const z=sqrt(max(0,rr));
      let k=winding.length-1,r=0;
      for(;k>=0;k--){
        const a=winding[k];r=a[0]*x+a[1]*y+a[2]*z;
        if(abs(r)<a[3]||!k)break;
      }
      const a=winding[k],side=a[4]*x+a[5]*y;
      const turns=(r+.012*sin(9*side+k)+.003*sin(21*side))*11.6;
      const strand=turns-floor(turns)-.5;
      const luster=sqrt(max(0,1-3.99*strand*strand));
      const spin=(.07*sin(120*side+12*strand)+.035*cos(266*side+9*strand));
      const relief=.28+.74*luster+spin+.25*(noise()-.5);
      const light=.82+.18*z;
      const shine=.09*z;
      const q=(j*D+i)*4;
      const edge=1-.41*exp(-max(0,a[3]-abs(r))*56);
      const tint=light*relief*edge;
      im.data[q]=51+181*tint+20*shine;
      im.data[q+1]=1+10*tint+shine*26*relief;
      im.data[q+2]=8+14*tint+shine*24*relief;
      im.data[q+3]=255*smooth(-.009,.011,rr+.014*(noise()-.5));
    }
    g.putImageData(im,0,0);
    for(let i=0;i<880;i++){
      const a=noise()*2*PI,x=cos(a),y=sin(a),r=D*(.478+noise()*.008);
      g.beginPath();g.moveTo(D/2+r*x,D/2+r*y);
      const h=r+2+noise()*6;
      g.quadraticCurveTo(D/2+h*x-3*y,D/2+h*y+3*x,D/2+r*x-7*y,D/2+r*y+7*x);
      g.strokeStyle=i%3?'#ae0d1952':'#ff8a7a5c';g.lineWidth=.67;g.stroke();
    }
    return m;
  }
  const texture=wool();
  function glow(g,x,y,w,h,col,amp=1){
    g.save();g.translate(x,y);g.scale(w,h);
    const a=g.createRadialGradient(0,0,0,0,0,1);a.addColorStop(0,col);a.addColorStop(1,'rgba(82,59,53,0)');
    g.globalAlpha*=amp;g.fillStyle=a;g.fillRect(-1,-1,2,2);g.restore();
  }
  // Soft bevels and a distinct speaker tail. Use the same neutral surface as the cloth shot.
  function pearl(g,unit){
    const mask=new Path2D('M -93 -83 H 93 C 140 -83 177 -47 177 -1 C 177 45 140 81 94 81 H -56 C -78 102 -107 111 -137 108 C -125 102 -112 90 -109 79 C -150 71 -177 43 -177 -1 C -177 -47 -140 -83 -93 -83 Z');
    const l=g.createLinearGradient(-20,-82,30,90);
    l.addColorStop(0,'#ffffff');l.addColorStop(.32,'#fafbfc');l.addColorStop(.75,'#f6f7f9');l.addColorStop(.95,'#e4e6eb');l.addColorStop(1,'#f1f3f5');
    g.fillStyle=l;g.save();g.shadowColor='rgba(57,67,88,.17)';g.shadowBlur=23*unit;g.shadowOffsetY=11*unit;
    g.fill(mask);g.restore();
    const light=g.createLinearGradient(0,-80,0,93);light.addColorStop(0,'#fff');light.addColorStop(.51,'#ffffff91');light.addColorStop(.83,'#d8dce16b');light.addColorStop(1,'#ffffffd0');
    g.strokeStyle=light;g.lineWidth=2.8;g.stroke(mask);
  }
  // Real-time cues, in seconds. Keep the previous drape bake and bounce at their
  // own clocks so retiming the throw never changes the face or the settled scarf.
  const cue=Object.freeze({dye:1.50,launch:2.50,spread:3.10,macro:3.70,
    wrap:5.00,display:6.30,stop:6.90,pop:7.20,end:8.00});
  const mix=(a,b,k)=>a+(b-a)*k;
  function studio(t){
    // Sample the drape at different rates. The sweep has its own acceleration;
    // the macro shot travels along the folds while the fabric slows down.
    if(t<cue.spread)return mix(.80,1.18,(t-cue.launch)/.60);
    if(t<cue.macro){
      const u=(t-cue.spread)/.60;
      return mix(1.18,1.55,u+u*u*(1-u)*.61);
    }
    if(t<cue.wrap)return mix(1.55,1.825,(t-cue.macro)/1.30);
    if(t<cue.display){
      const u=(t-cue.wrap)/1.30;
      return mix(1.925,3.048,u+.17*sin(PI*u));
    }
    if(t<6.68)return mix(3.048,3.15,(t-cue.display)/.38);
    return mix(3.15,3.39,(t-6.68)/.22);
  }
  function metrics(t,aspect=16/9){
    const W=1000*max(1,aspect),half=W/2;
    const zoom=(1.087+.119*smooth(0,.24,t)+.055*smooth(.24,1.54,t))*
      (1+.685*smooth(1.38,2.53,t)+.32*smooth(2.57,3.20,t));
    const spacing=82*zoom;
    const track=smooth(2.685,3.195,t);
    const shift=(half+spacing+172)*track;
    const dots=Array.from({length:3},(_,i)=>{
      const beat=(.5-.5*cos(2*PI*(t*1.41-.213*i+.076)))*(1-smooth(1.47,2.19,t));
      const dye=smooth(cue.dye+.092*i,2.032+.086*i,t);
      const yarn=smooth(1.677+.097*i,2.107+.098*i,t);
      const r=zoom*mix(18+3.25*beat,34.5,yarn)*(1-(i===2?.12:0)*smooth(2.51,3.11,t));
      const recoil=i===2?smooth(2.31,2.50,t)-smooth(2.50,2.72,t):0;
      return {x:spacing*(i-1)-shift-zoom*3.5*recoil,
        y:zoom*(3.5-13.7*beat)*(1-yarn),r,beat,dye,yarn,
        angle:[.1,.59,-.27][i]-.26*yarn+.14*recoil-(i===2?2.32:.12)*smooth(2.495,3.08,t)};
    });
    const right=dots[2];
    const left=right.x+right.r*.34;
    const run=.39*smooth(cue.launch,2.825,t)+.61*smooth(2.739,3.185,t);
    const tip=left+shift+(half+147-spacing-right.r*.34)*run;
    return {t,W,dots,zoom,left,tip,origin:right.y-.22*right.r,
      open:smooth(cue.spread,3.59,t),track};
  }
  function point(m,u){
    const {left,tip,origin,t,W,open}=m;
    const pulled=(tip-left)*u,x=left+pulled;
    const phase=1.1*smooth(cue.launch,3.12,t);
    const launch=1-exp(-pulled/110);
    const bow=sin(2*PI*pulled/(710+.21*W)+.66-phase);
    const lift=-108*bow-33*sin(2*PI*pulled/(390+.08*W)+phase);
    const y=origin+launch*(lift-21);
    // The thread broadens in place, then the camera follows a fold into the weave.
    const xx=(2*u-1)*max(8.2,W*.00485);
    const ph=xx*.98-4.8*studio(t)+.62;
    const wave=.48*sin(ph)+.24*sin(ph*1.58+.9)+.162*xx;
    return {x:mix(x,xx/.006,open),y:mix(y,-wave/.006,open),z:open*(.63*sin(ph*.89+1.3)+.29*sin(xx*1.32+2.77*studio(t)))};
  }
  function width(m,u){
    const tip=1-.59*smooth(.945,1,u);
    // The tip unfurls first. The width grows fastest during a short pulse.
    const a=smooth(3.259-.159*u,3.572-.157*u,m.t);
    return mix((2.61+.49*sin(10*u-5*m.t))*tip,241,a*a*(1.29-.29*a));
  }
  function shade(a,b,t){
    return 'rgb('+a.map((c,i)=>Math.round(mix(c,b[i],t))).join(',')+')';
  }
  function dot(g,d,i,t){
    const r=d.r;
    const s=.5+.5*cos(2*PI*(1.08*t-.225*i));
    const blue=[42+67*s,126-48*s,248-4*s];
    const rim=[81+75*s,170-57*s,249];
    const l=g.createLinearGradient(-r,r,r,-r);
    l.addColorStop(0,shade(blue,[158,7,21],d.dye));
    l.addColorStop(.48,shade(rim,[228,29,39],d.dye));
    l.addColorStop(1,shade([146+62*s,214-36*s,254],[255,102,95],d.dye));
    g.globalAlpha=.64+.36*max(d.beat,d.dye);
    g.beginPath();g.arc(0,0,r*.977,0,2*PI);g.fillStyle=l;g.fill();
    g.globalAlpha=1;
  }
  function paint(g,w,h,t){
    const scale=min(w,h)/1000,{dots,zoom}=metrics(t,w/h);
    g.save();g.translate(w/2,h/2);g.scale(scale,scale);
    if(t<2.385){
      g.save();g.globalAlpha=(.86+.14*smooth(0,.16,t))*(1-smooth(1.78,2.385,t));
      g.scale(zoom,zoom);pearl(g,scale*zoom);g.restore();
    }
    for(let i=0;i<3;i++){
      const d=dots[i];
      if(d.x+d.r*1.9<-w*.5/scale)continue;
      g.save();
      glow(g,d.x,zoom*(30+13*d.yarn),d.r*1.43,d.r*.345,
        d.dye<.5?'rgba(62,95,151,.085)':'rgba(92,19,22,.175)',(.34+.66*d.yarn)*(1-.55*d.beat));
      g.translate(d.x,d.y);
      if(d.yarn<1)dot(g,d,i,t);
      if(d.yarn>0){
        g.save();g.rotate(d.angle);
        g.globalAlpha=d.yarn;g.imageSmoothingQuality='high';
        g.drawImage(texture,-d.r,-d.r,d.r*2,d.r*2);
        g.restore();
        // Turn the winding under a fixed softbox, keeping the highlight on the lit side.
        const r=d.r,lighting=g.createRadialGradient(-.39*r,-.56*r,.06*r,-.32*r,-.58*r,1.62*r);
        lighting.addColorStop(0,'rgba(255,142,123,.26)');
        lighting.addColorStop(.32,'rgba(255,66,45,.08)');
        lighting.addColorStop(.47,'rgba(123,8,17,.06)');
        lighting.addColorStop(.79,'rgba(66,0,12,.47)');
        lighting.addColorStop(1,'rgba(39,0,8,.74)');
        g.globalAlpha=d.yarn;g.fillStyle=lighting;
        g.beginPath();g.arc(0,0,r*.975,0,2*PI);g.fill();
      }
      g.restore();
    }
    g.restore();
  }
  window.Typing=Object.freeze({cue,studio,paint,metrics,point,width});

})();
