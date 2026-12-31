// One message, one length of thread. Identical cues for WebGL and Canvas.
(() => {
  const {end:duration,pop,launch,stop}=Typing.cue;
  const ease=(a,b,t)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x);};
  function create(canvas){
    const logo=document.getElementById('logo');
    let gpu;
    try{gpu=window.FieldFilm?.create();}catch(e){console.warn(e.message);}
    const g=canvas.getContext('2d',{alpha:false});
    function label(){document.documentElement.dataset.renderer=gpu?'webgl2':'canvas';}
    label();
    function draw(t){
      const w=canvas.width,h=canvas.height;
      g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';
      g.fillStyle='#fff';g.fillRect(0,0,w,h);
      if(t>=pop){Bounce.draw(g,logo,w,h,t-pop);return;}
      if(t>=stop)return;
      if(t<launch+.10){
        const grad=g.createLinearGradient(w*.4,0,w*.52,h);
        grad.addColorStop(0,'#fcfcfd');grad.addColorStop(.43,'#f8f9fa');grad.addColorStop(1,'#eeeef1');
        g.fillStyle=grad;g.fillRect(0,0,w,h);
      }
      if(t>launch){
        g.save();g.globalAlpha=ease(launch,launch+.065,t)*(1-ease(stop-.03,stop,t));
        if(gpu){
          try{gpu.draw(g,w,h,t);}catch(error){console.warn(error.message);gpu=null;label();}
        }
        if(!gpu)FallbackFilm.draw(g,w,h,t);
        g.restore();
      }
      if(t<=3.20)Typing.paint(g,w,h,t);
    }
    return {draw,duration};
  }
  window.DoubaoScene={create};
})();
