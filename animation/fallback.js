// Reduced renderer for machines without WebGL2. Every frame is a function of
// the same film clock. No frame history, external textures or animation timer.
(() => {
  'use strict';
  const {sin, cos, pow, exp, sqrt, hypot, min, max, PI, abs, floor} = Math;
  const mix = (a,b,u) => a + (b-a)*u;
  const clamp = u => max(0,min(1,u));
  const ease = (a,b,u) => { const k = clamp((u-a)/(b-a)); return k*k*(3-2*k); };
  const bell = (x,w) => exp(-((x/w)**2));
  const stops = [
    [0,70,1,8],[.15,111,2,9],[.43,163,3,11],[.70,199,5,14],
    [1.05,232,14,21],[1.34,246,28,31],[1.64,255,67,59],
    [2.15,255,153,135],[2.8,255,225,216]
  ];
  const shades = Array.from({length:281}, (_,i) => {
    const n = i/100;
    let j=1;
    while (stops[j][0]<n) j++;
    const a=stops[j-1], b=stops[j], v=(n-a[0])/(b[0]-a[0]);
    return 'rgb('+[1,2,3].map(k=>Math.round(mix(a[k],b[k],v))).join(',')+')';
  });
  const red = n => shades[max(0,min(280,Math.round(n*100)))];

  function shadow(g,x,y,w,h,opacity,angle=0,c='#4d4543') {
    g.save();
    g.translate(x,y);g.rotate(angle);g.scale(w,h);
    const a=g.createRadialGradient(0,0,0,0,0,1);
    a.addColorStop(0,c);a.addColorStop(.46,c+'77');a.addColorStop(1,c+'00');
    g.globalAlpha*=clamp(opacity);
    g.fillStyle=a;g.fillRect(-1,-1,2,2);
    g.restore();
  }

  // A moving cross-section is sampled across the cloth. Two displaced ridges
  // and a narrow specular peak follow the local roll instead of the camera.
  // Each strip carries its own light so front folds naturally cover rear ones.
  function silk(g,sample,N,phase,threads,batch=N) {
    const pts=Array.from({length:N+1},(_,i)=>sample(i/N));
    const edges=[];
    for(let i=0;i<=N;i++){
      const [x,y,hw,light,turn]=pts[i];
      const a=pts[max(0,i-1)], b=pts[min(N,i+1)];
      const dx=b[0]-a[0],dy=b[1]-a[1],d=max(.001,hypot(dx,dy));
      const nx=turn===undefined?-dy/d:cos(turn), ny=turn===undefined?dx/d:sin(turn);
      edges.push([x-nx*hw,y-ny*hw,x+nx*hw,y+ny*hw,light,dx/d,dy/d]);
    }
    const transform=g.getTransform();
    const px=1/max(.01,hypot(transform.a,transform.b));
    // Finish the thread work on each fold before the next fold covers it.
    let start=0;
    for(let i=1;i<=N;i++){
      const a=edges[i-1],b=edges[i],l=(a[4]+b[4])*.5;
      const u=(i-.5)/N;
      const ridge=.298+.144*sin(phase+u*5)+.051*cos(u*11-.8*phase);
      // Align the gradient to the strip's tangent even when its cross-edge is
      // oblique. Otherwise a grazing camera sees a little stair at every seam.
      const x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5;
      const dx=(a[2]+b[2])*.5-x,dy=(a[3]+b[3])*.5-y;
      const tx=(a[5]+b[5])*.5,ty=(a[6]+b[6])*.5;
      const bias=clamp(abs(dx*ty-dy*tx)*3/max(1,hypot(dx,dy))-.20);
      const skew=(dx*tx+dy*ty)*bias;
      const g1=g.createLinearGradient(x,y,x+dx-tx*skew,y+dy-ty*skew);
      g1.addColorStop(0,red(1.39*l));
      g1.addColorStop(.018,red(.56*l));
      g1.addColorStop(ridge*.48,red(.88*l));
      g1.addColorStop(ridge*.86,red(1.32*l));
      g1.addColorStop(ridge,red(1.57*l));
      g1.addColorStop(ridge+.073,red(1.29*l));
      g1.addColorStop(.49+ridge*.32,red(.75*l));
      g1.addColorStop(.59+ridge*.32,red(.50*l));
      g1.addColorStop(.80+ridge*.19,red(.86*l));
      g1.addColorStop(.967,red(.56*l));
      g1.addColorStop(1,red(1.36*l));
      // Overlap the internal seams by a device pixel, but never extend the tips.
      const ex=i===N?0:px*b[5],ey=i===N?0:px*b[6];
      g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0]+ex,b[1]+ey);
      g.lineTo(b[2]+ex,b[3]+ey);g.lineTo(a[2],a[3]);g.closePath();
      g.fillStyle=g1;g.fill();
      if(i===N||i%batch===0){
        traceThreads(g,edges,start,i,N,threads,phase);
        start=i;
      }
    }
  }
  function traceThreads(g,edges,start,end,N,threads,phase) {
    // Pearlescent edge threads and the darker ridges between fibres.
    for(let j=0;j<=threads;j++){
      const v=threads?j/threads:.5;
      const edge=j===0||j===threads;
      g.beginPath();
      for(let i=start;i<=end;i++){
        const a=edges[i];
        const q=edge?mix(.006,.994,v):v+.002*sin(14*i/N+phase+j*.039);
        const x=mix(a[0],a[2],q), y=mix(a[1],a[3],q);
        if(i===start)g.moveTo(x,y);else g.lineTo(x,y);
      }
      g.lineWidth=edge?1.42:1;
      g.strokeStyle=edge?'#ffaf9a49':(j%3?'#ffdabf18':'#3e000817');
      g.stroke();
    }
  }

  // The last knots match a collar folded over itself. The end of each sweep
  // passes over the previous one, leaving the short tail visible at the base.
  const collar = [
    [63,148,51],[34,62,51],[-37,-45,47],[-95,-83,40],
    [-135,-40,37],[-101,0,43],[-9,50,42],[72,23,39],[134,-16,42],
    [124,-69,43],[82,-80,44],[29,-48,49],[-63,2,45],[-91,51,43],
    [-57,82,37],[7,59,52],[87,19,51],[121,-8,37]
  ];
  function fold(u) {
    const f=u*(collar.length-1),k=floor(f),a=f-k;
    const get=i=>collar[max(0,min(collar.length-1,i))];
    return [0,1,2].map(j=>{
      const p=get(k-1)[j],q=get(k)[j],r=get(k+1)[j],s=get(k+2)[j];
      return q+.5*a*((r-p)+a*(2*p-5*q+4*r-s+a*(3*(q-r)+s-p)));
    });
  }
  function orbit(g,t,W,H){
    const c=ease(4.7,6.85,t), release=ease(6.76,8.15,t);
    const close=ease(8.19,8.64,t);
    shadow(g,0,292,434-134*release,49-1.6*close,.125);
    shadow(g,0,292,242,23,.057,0,'#90201b');
    const theta=-.57+7.8*(1-c)+.17*sin(2*t);
    const wind=ease(6.35,7.14,t);
    const pos=u=>{
      const m=ease(6.66+.36*u,7.95+.23*u,t);
      const a=mix(theta+1.93-8.61*u+.37*sin(u*5.88+t),-.38-12.15*u,wind);
      const r=205+90*(1-c)+98*u+49*sin(6*u+3*t)-wind*(1-u)*87;
      const x=r*cos(a)*1.27;
      const y=r*sin(a)*(.61+.31*c)+62*sin(u*7+3*t)*(1-wind);
      const w=(36+56*u)*(.18+.82*abs(cos(1.46*a+1.38*t)));
      const [sx,sy,sw]=fold(u);
      const s=1.46-.18*release+.043*close;
      const light=mix(.89+.46*cos(a+2.73), .57+.16*cos(28*u-2.43)+.52*u,m);
      return [mix(x,s*sx,m),mix(y,s*(sy-12),m),mix(w,sw*s,m),light+.07*close];
    };
    const size=.96-.075*c;
    g.save();g.scale(size,size);g.rotate((1-c)*.32);
    silk(g,pos,285,t*1.27,29,30);
    g.restore();
  }

  function draw(g,w,h,t){
    g.save();
    const k=min(w,h)/1000,W=w/k,H=h/k;
    const light=g.createLinearGradient(.31*w,0,.59*w,h);
    light.addColorStop(0,'#f6f6f8');light.addColorStop(.5,'#fff');light.addColorStop(1,'#f1f1f3');
    g.fillStyle=light;g.fillRect(0,0,w,h);g.translate(w/2,h/2);g.scale(k,k);
    if(t<Typing.cue.wrap){
      const flow=Typing.metrics(t,w/h);
      silk(g,u=>{
        const {x,y}=Typing.point(flow,u);
        const d=1+.68*flow.open+.34*bell(t-4.25,.49);
        const band=Typing.width(flow,u)*d;
        const light=.8+.61*bell(x-mix(-590,590,ease(3.38,4.94,t)),320)+.22*cos(13*u-5*Typing.studio(t));
        return [x*d,y*d,band,light];
      },188,t*4,flow.open<.1?3:45);
    }else{
      t=Typing.studio(t);
      const p=ease(3.15,3.398,t),scale=1.04-.32*ease(1.925,2.83,t)-.31*p;
      g.translate(0,115*p);g.scale(scale,scale);
      orbit(g,4.7+3.65*ease(1.84,3.15,t),W,H);
    }
    g.restore();
  }
  window.FallbackFilm={draw};
})();
