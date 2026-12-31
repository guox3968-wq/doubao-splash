// A double-sided woven ribbon. A common (u,v) domain survives every camera cut.
// Instead of a billboard we rotate the cross section about the path tangent.
(() => {
  'use strict';
  const T=globalThis.THREE;
  if(!T) return;
  const {sin,cos,max,min,exp}=Math;
  const clamp=x=>max(0,min(1,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  const V=(...a)=>new T.Vector3(...a);
  const neck=new T.CatmullRomCurve3([
    [.47,-.76,-.36],[.35,-.29,-.38],[-.37,.36,-.44],[-.57,.455,-.28],
    [-.805,.055,-.075],[-.54,-.08,.01],[-.12,-.235,.04],[.47,-.08,-.22],
    [.72,.19,-.21],[.592,.46,-.12],[.24,.28,.16],[-.415,.005,.24],
    [-.48,-.129,.29],[-.38,-.327,.37],[-.165,-.325,.445],[.463,-.091,.465],
    [.732,.074,.325],[.73,.17,.017],[.53,.325,-.19]
  ].map(a=>V(...a)));
  const vertexShader=`
    varying vec3 P, N;
    varying vec2 st;
    void main(){
      P=(modelMatrix*vec4(position,1.)).xyz;
      N=normalize(mat3(modelMatrix)*normal);
      st=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`;
  const fragmentShader=`
    varying vec3 P,N;
    varying vec2 st;
    uniform float sec,shot,knit,scan;
    uniform sampler2D occluders;
    float clothShadow(vec3 x){
      vec2 c=(x.xy+vec2(.48,-.74)*x.z)/8.+.5;
      if(shot<.5)return 1.;
      if(any(greaterThan(abs(c-.5),vec2(.486))))return 1.;
      float total=0.;
      for(int i=0;i<14;i++){
        float a=float(i)*2.4;
        float r=pow((.5+float(i))/14.,1.38)*.016;
        vec2 px=c+vec2(cos(a),sin(a))*r;
        float z=(textureLod(occluders,px,0.).r-.5)*10.;
        total+=smoothstep(.057+9.*r,.19+17.*r,z-x.z);
      }
      return 1.-total*(.66/14.);
    }
    float power(float x,float w){return pow(clamp(x,0.,1.),w);}
    float bell(float x){return exp(-x*x);}
    float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    float thread(float p){return cos(p*6.283185)*(1.-smoothstep(.09,.67,fwidth(p)));}
    void main(){
      vec3 V=normalize(cameraPosition-P);
      vec3 n=normalize(N);
      if(dot(n,V)<0.)n=-n;
      vec3 S=dFdx(P),B=dFdy(P);
      vec2 ds=dFdx(st),dt=dFdy(st);
      vec3 tangent=normalize(S*dt.y-B*ds.y+vec3(.0000001));
      vec3 bitangent=normalize(cross(n,tangent));
      float u=st.x,v=st.y;
      float edge=abs(v*2.-1.);
      float fiber=thread(205.*v+.28*sin(u*76.+.6*sin(v*50.)));
      float fleck=hash(gl_FragCoord.xy);
      float woof=thread(u*641.+.32*fiber);
      float interlace=thread(v*93.+sin(656.*u)*.11);
      float braid=thread(34.*v+abs(fract(u*153.)-.5)*.64);
      n=normalize(n+bitangent*(.024*fiber+.013*interlace+.048*knit*braid)
                    +tangent*.009*woof);
      float f=1.-abs(dot(n,V));
      vec3 R=reflect(-V,n);
      vec3 key=normalize(vec3(-.47,.86,.36)), fill=normalize(vec3(.43,.1,1.));
      float keyLight=dot(key,n)*.5+.5;
      float soft=bell((R.x+.34*R.y-.17*sin(sec*2.4))*2.38);
      float lobe=bell((R.y-.38-.35*R.x)*3.3);
      float away=bell((R.x+.41*R.z+.15)*4.12);
      float rim=power(f,3.4);
      float spec=power(1.-abs(dot(tangent,normalize(V+key))),4.);
      float shadow=.37+.63*power(keyLight,1.8);
      float subtle=.030*woof+.065*fiber+.035*interlace+.045*(fleck-.5);
      float light=clamp(.54*keyLight+.28*dot(fill,n)+.16*abs(n.z)+.22*soft,0.,1.);
      vec3 crimson=mix(vec3(.126,.0007,.0035),vec3(.96,.008,.023),smoothstep(.0,.92,light));
      vec3 c=crimson*(.83+.15*lobe+subtle)*shadow;
      c+=vec3(.43,.021,.022)*(.24+.67*spec)*lobe;
      c+=vec3(.44,.181,.151)*(.17+.75*soft)*pow(soft,4.)*(.09+.51*spec);
      c+=vec3(.61,.26,.22)*rim*(.18+.35*keyLight+.24*away);
      c+=vec3(.47,.17,.145)*power(1.-abs(R.y-.62+.33*R.x),19.)*(.055+.31*soft);
      float hem=bell((edge-.975)*124.)+.32*bell((edge-.945)*230.);
      c+=vec3(.18,.04,.023)*hem*(.11+.61*keyLight);
      c*=1.-.29*bell((edge-.958)*123.);
      if(shot<.5){
        float s=P.x+.54*P.y-.21*P.z-scan;
        c*=.69+.33*bell(s*.65);
        c+=vec3(.19,.072,.068)*bell(s*1.8)*(.59*keyLight+rim);
      }
      // Parallel V-shaped knitted rows replace the fine, longitudinal satin yarns.
      float stitch=thread(v*20.+.46*abs(fract(118.*u)-.5));
      float column=thread(u*118.+.14*sin(113.*v));
      float weft=thread(u*73.+.41*abs(fract(17.*v+.09*sin(173.*u))-.5));
      float row=thread(v*17.+.05*sin(u*90.)+.12*sin(v*2.+u*48.));
      float woolV=.99-.24*edge*edge;
      float occ=.67+.33*smoothstep(-.38,.34,P.z);
      vec3 wool=mix(vec3(.19,.004,.003),vec3(.86,.045,.023),keyLight);
      wool*=(.57+.43*abs(n.z))*woolV*occ;
      wool*=.84+.047*braid+.091*stitch+.035*column+.25*(fleck-.5)+.08*fiber+.085*weft+.076*row;
      wool*=.86+.092*sin(8.9*v+1.5*sin(15.*u))+.054*sin(15.*v+3.*sin(u*20.));
      wool+=vec3(.29,.069,.043)*rim;
      c=mix(c,wool,knit);
      c*=clothShadow(P);
      c+=vec3(.12,.036,.035)*soft*soft*spec*(1.-knit);
      c+=vec3(.029,.023,.018)*rim;
      gl_FragColor=vec4(c,1.);
    }`;
  // Interpolate Blender's centre-relative lift in time, then subdivide the small
  // simulation grid along and across the cloth. Keep the authored centreline free.
  function drapeFrames(rows,cols){
    const d=globalThis.DrapeData;
    const values=new Float32Array((rows+1)*(cols+1));
    if(!d)return ()=>values;
    const pitch=d.rows*d.cols,coarse=new Float32Array(pitch);
    const smooth=new Float32Array(values.length);
    return t=>{
      const sec=Math.min(t*d.fps,d.frames-1.01);
      const a=Math.floor(sec),f=sec-a;
      for(let i=0;i<pitch;i++)
        coarse[i]=(mix(d.raw[a*pitch+i],d.raw[(a+1)*pitch+i],f)-128)*d.unit;
      for(let i=0,l=0;i<=rows;i++){
        const x=i*(d.rows-1)/rows,p=Math.min(d.rows-2,Math.floor(x)),u=x-p;
        for(let j=0;j<=cols;j++){
          const y=j*(d.cols-1)/cols,q=Math.min(d.cols-2,Math.floor(y)),v=y-q;
          const k=p*d.cols+q,m=k+d.cols;
          values[l++]=mix(mix(coarse[k],coarse[k+1],v),mix(coarse[m],coarse[m+1],v),u);
        }
      }
      for(let i=0;i<values.length;i++){
        const a=i%(cols+1);
        smooth[i]=(a===0||a===cols)?values[i]:(values[i-1]+values[i]*2+values[i+1])*.25;
      }
      // Suppress coarse sampling ridges before generating the shading normals.
      const step=cols+1;
      for(let i=0;i<smooth.length;i++){
        const h=i%step;
        values[i]=.25*(2*smooth[i]+smooth[i-Math.min(h,3)]+smooth[i+Math.min(cols-h,3)]);
      }
      for(let i=2*step;i<values.length-2*step;i++)
        smooth[i]=(values[i-step*2]+values[i+step*2]+2*values[i])*.25;
      return smooth;
    };
  }
  function build(uniforms){
    const rows=328,cols=76,n=(rows+1)*(cols+1);
    const geom=new T.BufferGeometry();
    const pos=new Float32Array(3*n),uv=new Float32Array(2*n),ix=[];
    const coords=new T.BufferAttribute(pos,3);coords.setUsage(T.DynamicDrawUsage);
    for(let i=0,k=0;i<=rows;i++) for(let j=0;j<=cols;j++){
      const a=i*(cols+1)+j,b=a+cols+1;
      uv[k++]=i/rows;uv[k++]=j/cols;
      if(i<rows&&j<cols)ix.push(a,b,b+1,a,b+1,a+1);
    }
    geom.setAttribute('position',coords);geom.setAttribute('uv',new T.BufferAttribute(uv,2));
    geom.setIndex(ix);
    const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide});
    const cloth=new T.Mesh(geom,mat);cloth.frustumCulled=false;
    const spine=Array.from({length:rows+1},()=>V());
    const scarf=spine.map((_,i)=>neck.getPoint(i/rows));
    const tangent=V(),across=V(),lift=V(),axis=V();
    const liftAt=drapeFrames(rows,cols);
    // Successive poses use the same material order. The tip is drawn around the
    // collar once, then the free length slides through the front fold.
    const open=new T.CatmullRomCurve3([
      [-1.95,-1.64,-.33],[-1.35,-.56,-.8],[-1.06,.47,-.84],[-.93,.94,-.61],
      [-1.34,.51,-.19],[-.9,-.41,.04],[.05,-.65,-.04],[1.04,-.12,-.56],
      [1.25,.59,-.64],[.81,1.22,-.47],[-.04,1.26,.02],[-.76,.84,.66],
      [-.99,.17,.97],[-.81,-.35,1.11],[-.28,-.40,1.13],[.36,-.01,.98],
      [1.37,.69,.95],[2.18,.7,.82],[4.59,-.61,-.34]
    ].map(a=>V(...a)));
    const loop=spine.map((_,i)=>open.getPoint(i/rows));
    function shape(t,shot,stamp,aspect){
      const time=shot===0?.13+1.93*(t-.76):5.25+2.06*(t-1.9);
      const sim=liftAt(time);
      const fit=ease(2.36,3.03,t);
      uniforms.knit.value=ease(2.45,3.04,t);
      const flow=shot===0?Typing.metrics(stamp,aspect):null;
      for(let i=0;i<=rows;i++){
        const u=i/rows,p=spine[i];
        if(shot===0){
          const pt=Typing.point(flow,u);
          p.set(pt.x*.006,-pt.y*.006,pt.z);
        }else{
          const a=ease(1.91+.19*u,2.62+.34*u,t);
          p.lerpVectors(loop[i],scarf[i],a);
          const free=(1-a)*(1-ease(1.95,2.57,t));
          p.x+=free*(.41*cos(6*u-5*t)-.29);
          p.y+=free*(.17*sin(11*u-time*2.2)+.06);
        }
      }
      let ix=0;
      for(let i=0;i<=rows;i++){
        const u=i/rows,p=spine[i];
        tangent.subVectors(spine[min(i+1,rows)],spine[max(0,i-1)]).normalize();
        axis.set(0,0,1);
        across.crossVectors(axis,tangent).normalize();
        lift.crossVectors(tangent,across).normalize();
        const wave=u*14.-time*4.71;
        let angle,w;
        if(shot===0){
          angle=flow.open*(.27+.67*sin(10*u-3.6*time));
          w=Typing.width(flow,u)*.006;
        }else{
          w=mix(.221,.265+.16*ease(.154,.015,u)+.014*sin(18*u),fit);
          angle=(.45+1.14*sin(12*u-1.05*time+1.2))*(1-fit)+.075*sin(23*u);
        }
        const co=cos(angle),si=sin(angle);
        for(let j=0;j<=cols;j++){
          const v=j/cols*2-1;
          const drape=.132*sin(5.3*v+1.1*sin(wave)+3.5*u)+.064*sin(v*9.8-6.*u+sin(wave*.68))+
                    .021*cos(17.*v+u*15.-2*time)+.008*sin(v*36.-u*16.+time*3.);
          const fold=w*mix(drape*(shot===0?1.02:.71)+sim[i*(cols+1)+j]*(shot<1.5?.54:.52),.39*Math.sqrt(max(0,1-v*v))+.071*sin(8.*v+2.4*sin(12.*u))+.03*cos(14.*v+1.25*cos(13.*u)),fit);
          const q=v*w*co-fold*si,h=v*w*si+fold*co;
          const tail=(1-v*v)*w*.16*(ease(.96,1,u)-ease(.04,0,u));
          pos[ix++]=p.x+across.x*q+lift.x*h+tangent.x*tail;
          pos[ix++]=p.y+across.y*q+lift.y*h+tangent.y*tail;
          pos[ix++]=p.z+across.z*q+lift.z*h+tangent.z*tail;
        }
      }
      coords.needsUpdate=true;geom.computeVertexNormals();
    }
    return {cloth,shape};
  }
  globalThis.FieldSilk={build};
})();
