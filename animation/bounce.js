// Y positions use the contact line of the circular portrait as the reference.
// Scale, lift, and lean have separate timing so the impact reads at small sizes.
(() => {
  'use strict';
  const {min,max,PI}=Math;
  const keys=[
    // seconds, width, height, distance above floor, angle (degrees)
    [0,     .32, .185, 0,    -4.5],
    [.042,  .74, .68, .017,  -3.3],
    [.095,  .928,1.098,.090, -1.9],
    [.158,  1.026,1.022,.176,1.8],
    [.199,  1.018,1.026,.146,2.0],
    [.254,  .975,1.038,.004, .48],
    [.295,  1.112,.858, 0,   -.82],
    [.332,  1.019,.979, 0,   -.70],
    [.384,  .977,1.034,.029, -.17],
    [.43,   1.009,.990, 0,    .24],
    [.448,  1.016,.981, 0,    .15],
    [.502,  .997,1.003, 0,   -.05],
    [.575,  1,   1,     0,     0]
  ];
  function at(t){
    if(t>=.575)return keys[keys.length-1];
    let i=0;while(i<keys.length-2&&t>keys[i+1][0])i++;
    const a=keys[max(0,i-1)],b=keys[i],c=keys[i+1],d=keys[min(i+2,keys.length-1)];
    const h=c[0]-b[0],x=max(0,min(1,(t-b[0])/h));
    const slope=(x,y)=>x*y<=0?0:2*x*y/(x+y);
    return b.map((s,j)=>{
      const sec=(c[j]-s)/h;
      const m=i===0?sec:slope((s-a[j])/(b[0]-a[0]),sec);
      const n=i===keys.length-2?0:slope(sec,(d[j]-c[j])/(d[0]-c[0]));
      return s+(c[j]-s)*x*x*(3-2*x)+x*(1-x)*h*((1-x)*m-x*n);
    });
  }
  function draw(g,logo,w,h,dt){
    const size=min(w,h)*.402;
    if(!logo.naturalWidth)return;
    if(dt>=.575){
      g.drawImage(logo,(w-size)/2,(h-size)/2,size,size);return;
    }
    const [,x,y,lift,lean]=at(dt);
    const floor=h*.5+size*.412;
    g.save();
    g.translate(w*.5,floor-size*lift);
    g.rotate(lean*PI/180);
    g.scale(x,y);
    g.drawImage(logo,-size*.5,-size*.912,size,size);
    g.restore();
  }
  window.Bounce={draw,at};
})();
