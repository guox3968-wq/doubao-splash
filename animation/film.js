// Short, deterministic camera cuts. The playhead is the only clock.
// A neutral studio, a soft contact shadow and one restrained lens pass.
(() => {
  'use strict';
  const T=globalThis.THREE;
  if(!T) return;
  const {max,min,sin,cos,exp}=Math;
  const clamp=x=>min(1,max(0,x));
  const ease=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};
  const pulse=(t,c,w)=>exp(-(((t-c)/w)**2));
  const simple=`varying vec2 q; void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`;
  const background=`
    varying vec2 q;
    uniform float sec,shot,ratio,scaleFit;
    float b(float a){return exp(-a*a);}
    void main(){
      vec2 p=(q-.5)*vec2(ratio,1.);
      float roll=.5+.5*cos(q.x*2.17+q.y*2.12+sec*.18);
      vec3 c=mix(vec3(.80,.811,.826),vec3(1.),.45+.55*roll);
      c+=vec3(.056)*b(length(p-vec2(-.19,.16))*2.4);
      if(shot>=2.5){
        vec2 a=p*scaleFit;
        float y=.25-.025*smoothstep(2.45,3.17,sec);
        float shadow=b((a.y+y)*45.)*b(a.x*5.28)+.6*b((a.y+y)*21.)*b(a.x*3.64);
        c-=vec3(.075,.088,.086)*shadow*smoothstep(2.12,2.93,sec)*(1.-smoothstep(3.16,3.38,sec));
        c=mix(c,vec3(1.026),smoothstep(3.02,3.38,sec));
      }
      gl_FragColor=vec4(c,1.);
    }`;
  const lens=`
    varying vec2 q;
    uniform sampler2D beauty;
    uniform float shot,sec,ratio,zoom;
    uniform vec2 delta;
    void main(){
      vec2 p=q-.5;
      vec3 c=texture2D(beauty,q).rgb;
      vec3 n=texture2D(beauty,q+vec2(0.,delta.y)).rgb;
      vec3 e=texture2D(beauty,q+vec2(delta.x,0.)).rgb;
      vec3 w=texture2D(beauty,q-vec2(delta.x,0.)).rgb;
      vec3 s=texture2D(beauty,q-vec2(0.,delta.y)).rgb;
      c=mix(c,(n+e+w+s)*.25,.31*smoothstep(.03,.26,length(n-s)+length(e-w)));
      if(zoom>.0001){
        vec3 streak=vec3(0.);
        for(int i=1;i<=9;i++)streak+=textureLod(beauty,q-p*float(i)*zoom*.11,0.).rgb;
        c=mix(c,streak/9.,min(.88,zoom*8.));
      }
      float blur=shot<1.5?smoothstep(1.34,1.78,sec)*smoothstep(.15,.64,abs(p.y+.48*p.x+.043*sin(sec*3.))):0.;
      if(blur>.025){
        vec3 t=vec3(0.);
        for(int i=0;i<12;i++){
          float a=float(i)*2.4;
          t+=textureLod(beauty,q+vec2(cos(a),sin(a))*sqrt(float(i))*delta*blur*2.,0.).rgb;
        }
        c=mix(c,t/12.,smoothstep(.03,.32,blur));
      }
      c=c-.075*max(c-.67,vec3(0.));
      gl_FragColor=vec4(pow(max(c,0.),vec3(.454545)),1.);
    }`;
  function create(){
    const output=document.createElement('canvas');
    const gl=output.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
    if(!gl)return null;
    const renderer=new T.WebGLRenderer({canvas:output,context:gl,alpha:false});
    renderer.autoClear=false;
    const cam=new T.PerspectiveCamera(40,1,.04,90);
    const quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const world=new T.Scene();
    const uniforms={};
    for(const id of ['sec','shot','ratio','knit','scan','zoom','scaleFit'])uniforms[id]={value:0};
    let bad=false;
    renderer.debug.onShaderError=(context,prg,vs,fs)=>{
      console.error(context.getShaderInfoLog(vs),context.getShaderInfoLog(fs));bad=true;
    };
    const half=gl.getExtension('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
    const target=(depthBuffer)=>new T.WebGLRenderTarget(1,1,{type:half,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer});
    const main=target(true);
    main.samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
    // Render the nearest fabric point towards a large oblique studio light.
    // The material filters these samples across the size of the light.
    const shade=target(true);shade.setSize(768,768);
    uniforms.occluders={value:shade.texture};
    const depthMat=new T.ShaderMaterial({side:T.DoubleSide,
      vertexShader:`varying float z;
        void main(){
          z=position.z;
          gl_Position=vec4((position.xy+vec2(.48,-.74)*position.z)/4.,-z*.2,1.);
        }`,
      fragmentShader:`varying float z;void main(){gl_FragColor=vec4(.5+z*.10,0.,0.,1.);}`
    });
    const delta=new T.Vector2();
    const quad=new T.PlaneGeometry(2,2);
    function pass(code,custom={}){
      const scene=new T.Scene();
      const material=new T.ShaderMaterial({uniforms:{...uniforms,...custom},vertexShader:simple,
          fragmentShader:code,depthWrite:false,depthTest:false});
      const plane=new T.Mesh(quad,material);plane.frustumCulled=false;scene.add(plane);return scene;
    }
    const bg=pass(background);
    const grade=pass(lens,{beauty:{value:main.texture},delta:{value:delta}});
    const silk=FieldSilk.build(uniforms);
    world.add(silk.cloth);
    const blockers=new T.Scene();
    const silhouette=new T.Mesh(silk.cloth.geometry,depthMat);silhouette.frustumCulled=false;
    blockers.add(silhouette);
    let lastW=0,lastH=0;
    function draw(g,w,h,t){
      if(bad||gl.isContextLost())throw Error('GPU unavailable');
      const size=min(1.4,Math.sqrt(2200000/(w*h)));
      const W=max(1,Math.round(w*size)),H=max(1,Math.round(h*size));
      if(W!==lastW||H!==lastH){
        renderer.setSize(W,H,false);main.setSize(W,H);
        delta.set(1/W,1/H);
        lastW=W;lastH=H;
      }
      const shot=t<Typing.cue.wrap?0:5;
      const stamp=t;
      t=Typing.studio(t);
      const U=uniforms;
      U.sec.value=t;U.shot.value=shot;U.ratio.value=W/H;
      const slide=ease(3.49,5.12,stamp);
      const concertina=ease(6.08,6.36,stamp)*(1-ease(6.55,6.86,stamp));
      U.scan.value=-3.9+8.1*ease(3.39,4.92,stamp);
      U.zoom.value=.045*pulse(stamp,5,.056)+.026*pulse(t,3.31,.035);
      cam.aspect=W/H;
      const fit=max(1,1/cam.aspect);
      U.scaleFit.value=fit;
      const sizeUp=ease(3.17,3.74,stamp),release=ease(1.925,2.78,t);
      cam.fov=40;
      if(shot===0){
        const close=Math.sin(slide*Math.PI);
        const travel=.98*slide-.46*sizeUp;
        cam.position.set(travel-.25*sizeUp,.04*sizeUp-.44*slide,(8.2424-3.35*sizeUp-1.24*close)*fit);
        cam.lookAt(travel,.025*sizeUp,0);cam.rotateZ(-.19*sizeUp+.22*slide);
      }else{
        const p=ease(3.15,3.398,t),d=ease(3.08,3.27,t);
        cam.position.set(2.96*(1-release),-1.31*(1-release),(3.17+4.13*release+9.9*p-.13*concertina)*fit);
        cam.lookAt(-.08-.15*(1-release)+.06*p,-.089+.25*(1-release)+1.41*p-.031*concertina,0);
        cam.rotateZ(.26*(1-release)-.046*d);
      }
      cam.updateProjectionMatrix();
      silk.shape(t,shot,stamp,W/H);
      if(shot!==0){
        renderer.setRenderTarget(shade);renderer.clear();renderer.render(blockers,quadCam);
      }
      renderer.setRenderTarget(main);renderer.clear();renderer.render(bg,quadCam);renderer.render(world,cam);

      renderer.setRenderTarget(null);renderer.render(grade,quadCam);
      if(bad)throw Error('Shader compilation failed');
      g.drawImage(output,0,0,w,h);
    }
    return {draw};
  }
  globalThis.FieldFilm={create};
})();
