/* ==========================================================================
   KUIBIERT QUIZ — Moteur 3D WebGL maison (sans dépendance externe)
   Monogramme K + Q extrudé en 3D (vert & or), anneaux tournants, particules
   ========================================================================== */
window.KQScene3D = (() => {
  const ready = [];

  /* ---- Math matricielle minimale ---- */
  const ident = () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  function mul(a,b){
    const o=new Float32Array(16);
    for(let c=0;c<4;c++) for(let r=0;r<4;r++){
      o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];
    }
    return o;
  }
  const translate=(x,y,z)=>{const m=ident();m[12]=x;m[13]=y;m[14]=z;return m;};
  const scale=(x,y,z)=>{const m=ident();m[0]=x;m[5]=y;m[10]=z;return m;};
  const rotX=a=>{const m=ident(),c=Math.cos(a),s=Math.sin(a);m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;};
  const rotY=a=>{const m=ident(),c=Math.cos(a),s=Math.sin(a);m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;};
  const rotZ=a=>{const m=ident(),c=Math.cos(a),s=Math.sin(a);m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;};
  function perspective(fovy,aspect,near,far){
    const f=1/Math.tan(fovy/2), nf=1/(near-far), m=new Float32Array(16);
    m[0]=f/aspect;m[5]=f;m[10]=(far+near)*nf;m[11]=-1;m[14]=2*far*near*nf;return m;
  }
  const normalMat = m => new Float32Array([m[0],m[1],m[2], m[4],m[5],m[6], m[8],m[9],m[10]]);

  /* ---- Générateurs de maillages [px,py,pz,nx,ny,nz,r,g,b,shin] ---- */
  function pushTri(out, a,b,c, n, col, shin){
    [a,b,c].forEach(p=>out.push(p[0],p[1],p[2], n[0],n[1],n[2], col[0],col[1],col[2], shin));
  }
  function box(w,h,d, col, mat, shin=.55){
    const out=[], hw=w/2,hh=h/2,hd=d/2;
    const V=(x,y,z)=>{const v=[x,y,z]; const m=mat||ident();
      return [m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12], m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13], m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]];};
    const N=(x,y,z)=>{const m=mat||ident();const v=[m[0]*x+m[4]*y+m[8]*z, m[1]*x+m[5]*y+m[9]*z, m[2]*x+m[6]*y+m[10]*z];
      const l=Math.hypot(...v)||1;return v.map(t=>t/l);};
    const faces=[
      {n:[0,0,1],v:[[-hw,-hh,hd],[hw,-hh,hd],[hw,hh,hd],[-hw,hh,hd]]},
      {n:[0,0,-1],v:[[hw,-hh,-hd],[-hw,-hh,-hd],[-hw,hh,-hd],[hw,hh,-hd]]},
      {n:[0,1,0],v:[[-hw,hh,hd],[hw,hh,hd],[hw,hh,-hd],[-hw,hh,-hd]]},
      {n:[0,-1,0],v:[[-hw,-hh,-hd],[hw,-hh,-hd],[hw,-hh,hd],[-hw,-hh,hd]]},
      {n:[1,0,0],v:[[hw,-hh,hd],[hw,-hh,-hd],[hw,hh,-hd],[hw,hh,hd]]},
      {n:[-1,0,0],v:[[-hw,-hh,-hd],[-hw,-hh,hd],[-hw,hh,hd],[-hw,hh,-hd]]}
    ];
    faces.forEach(f=>{
      const n=N(...f.n), p=f.v.map(v=>V(...v));
      pushTri(out,p[0],p[1],p[2],n,col,shin); pushTri(out,p[0],p[2],p[3],n,col,shin);
    });
    return out;
  }
  function torus(R,r,su,sv,a0,a1,col,mat,shin=.75){
    const out=[], m=mat||ident();
    const P=(u,v)=>{
      const ca=Math.cos(u),sa=Math.sin(u),cb=Math.cos(v),sb=Math.sin(v);
      const x=(R+r*cb)*ca, y=(R+r*cb)*sa, z=r*sb;
      const nx=cb*ca, ny=cb*sa, nz=sb;
      const p=[m[0]*x+m[4]*y+m[8]*z+m[12], m[1]*x+m[5]*y+m[9]*z+m[13], m[2]*x+m[6]*y+m[10]*z+m[14]];
      const n=[m[0]*nx+m[4]*ny+m[8]*nz, m[1]*nx+m[5]*ny+m[9]*nz, m[2]*nx+m[6]*ny+m[10]*nz];
      const l=Math.hypot(...n)||1;
      return {p,n:n.map(t=>t/l)};
    };
    for(let i=0;i<su;i++){
      const u0=a0+(a1-a0)*i/su, u1=a0+(a1-a0)*(i+1)/su;
      for(let j=0;j<sv;j++){
        const v0=2*Math.PI*j/sv, v1=2*Math.PI*(j+1)/sv;
        const A=P(u0,v0),B=P(u1,v0),C=P(u1,v1),D=P(u0,v1);
        const n=[(A.n[0]+B.n[0]+C.n[0])/3,(A.n[1]+B.n[1]+C.n[1])/3,(A.n[2]+B.n[2]+C.n[2])/3];
        const l=Math.hypot(...n)||1, nn=n.map(t=>t/l);
        pushTri(out,A.p,B.p,C.p,nn,col,shin);pushTri(out,A.p,C.p,D.p,nn,col,shin);
      }
    }
    return out;
  }

  /* Monogramme K + Q 3D inspiré du logo officiel */
  function buildMonogram(){
    const GREEN=[.00,.56,.42], GOLD=[.88,.68,.22], TEAL=[.08,.78,.72];
    let v=[];
    // Cercle extérieur vert
    v=v.concat(torus(1.48,.065,64,10,0,Math.PI*2,GREEN,ident(),.7));
    // Barre verticale du K
    v=v.concat(box(.20,1.34,.20,GREEN,translate(-.60,.02,0)));
    // Bras supérieur du K
    v=v.concat(box(.94,.19,.19,GREEN,mul(translate(-.12,.34,.03),rotZ(Math.PI/4))));
    // Bras inférieur du K
    v=v.concat(box(.78,.18,.18,GREEN,mul(translate(-.07,-.26,-.02),rotZ(-Math.PI/4))));
    // Anneau doré du Q (arc ouvert)
    v=v.concat(torus(.56,.105,48,10,-.35,4.55,GOLD,translate(.27,-.02,.10),.85));
    // Queue diagonale dorée du Q
    v=v.concat(box(.95,.17,.17,GOLD,mul(translate(.76,-.70,.16),rotZ(-Math.PI/4)),.85));
    // Petit éclat turquoise en profondeur (anneau incliné)
    v=v.concat(torus(1.72,.024,60,8,0,Math.PI*2,TEAL,mul(rotX(.55),rotY(.35)),.9));
    return new Float32Array(v);
  }

  /* Anneaux 3D orbitaux autour du logo officiel */
  function buildHalo(){
    const G=[.00,.56,.42], A=[.88,.68,.22], T=[.08,.78,.72];
    return new Float32Array(
      torus(1.46,.055,64,10,0,Math.PI*2,G,ident(),.85)
        .concat(torus(1.58,.022,60,8,0,Math.PI*2,T,mul(rotX(.6),rotY(.25)),.95))
        .concat(torus(1.22,.018,56,8,0,Math.PI*2,A,mul(rotX(-.5),rotY(-.3)),.95))
    );
  }
  const VS = `
    attribute vec3 aPos; attribute vec3 aNormal; attribute vec3 aColor; attribute float aShin;
    uniform mat4 uMVP; uniform mat3 uNorm;
    varying vec3 vN; varying vec3 vC; varying vec3 vP; varying float vS;
    void main(){ vN=normalize(uNorm*aNormal); vC=aColor; vS=aShin; vP=aPos;
      gl_Position=uMVP*vec4(aPos,1.0); }`;
  const FS = `
    precision mediump float;
    varying vec3 vN; varying vec3 vC; varying vec3 vP; varying float vS;
    uniform vec3 uEye; uniform float uAlpha;
    void main(){
      vec3 N=normalize(vN), V=normalize(uEye-vP);
      vec3 L1=normalize(vec3(0.65,0.8,1.1)), L2=normalize(vec3(-0.9,-0.4,0.6));
      float d1=max(dot(N,L1),0.0), d2=max(dot(N,L2),0.0);
      vec3 H1=normalize(L1+V), H2=normalize(L2+V);
      float s1=pow(max(dot(N,H1),0.0), 26.0)*vS;
      float s2=pow(max(dot(N,H2),0.0), 18.0)*vS*0.5;
      float rim=pow(1.0-max(dot(N,V),0.0),3.0)*0.42;
      vec3 col=vC*(0.26+0.82*d1+0.28*d2)+vec3(1.0,0.88,0.62)*s1+vec3(0.22,0.95,0.85)*s2+vec3(0.95,0.82,0.45)*rim;
      gl_FragColor=vec4(col,uAlpha);
    }`;
  const PVS = `
    attribute vec3 aPos; attribute vec3 aColor; attribute float aSize;
    uniform mat4 uMVP; varying vec3 vC;
    void main(){ vC=aColor; gl_Position=uMVP*vec4(aPos,1.0); gl_PointSize=aSize; }`;
  const PFS = `
    precision mediump float; varying vec3 vC;
    void main(){ vec2 p=gl_PointCoord-0.5; float d=length(p);
      if(d>0.5) discard; float a=pow(1.0-d*2.0,1.8);
      gl_FragColor=vec4(vC,a); }`;

  function shader(gl,vs,fs){
    const c=(t,src)=>{const o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);
      if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.warn(gl.getShaderInfoLog(o));return o;};
    const p=gl.createProgram();gl.attachShader(p,c(gl.VERTEX_SHADER,vs));gl.attachShader(p,c(gl.FRAGMENT_SHADER,fs));
    gl.linkProgram(p);return p;
  }
  function bind(gl,prog,data){
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    const stride=10*4;
    const at=(name,size,off)=>{const l=gl.getAttribLocation(prog,name);if(l>=0){gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l,size,gl.FLOAT,false,stride,off*4);}};
    at('aPos',3,0);at('aNormal',3,3);at('aColor',3,6);at('aShin',1,9);
    return {b,count:data.length/10};
  }

  function makeParticles(n, spread){
    const arr=[], cols=[[.95,.76,.30],[.12,.85,.78],[.55,.45,1.0],[.1,.7,.5]];
    for(let i=0;i<n;i++){
      const x=(Math.random()-.5)*spread, y=(Math.random()-.5)*spread, z=(Math.random()-.5)*spread*0.7;
      const c=cols[i%cols.length];
      arr.push(x,y,z,c[0],c[1],c[2],2+Math.random()*4);
    }
    return new Float32Array(arr);
  }

  function create(canvas, mode){
    if(!canvas) return null;
    const gl = canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false}) ||
               canvas.getContext('experimental-webgl',{alpha:true,antialias:true});
    if(!gl) return null;
    const meshProg=shader(gl,VS,FS), partProg=shader(gl,PVS,PFS);
    const mesh=bind(gl,meshProg,mode==='hero'?buildHalo():buildMonogram());
    const pd=makeParticles(mode==='hero'?45:90, mode==='hero'?5.5:13);
    const pbuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,pbuf);gl.bufferData(gl.ARRAY_BUFFER,pd,gl.STATIC_DRAW);
    return {canvas,gl,mode,meshProg,partProg,mesh,pbuf,count:pd.length/7};
  }

  function resize(sc){
    const dpr=Math.min(window.devicePixelRatio||1,2);
    const w=Math.max(1,Math.floor(sc.canvas.clientWidth*dpr)), h=Math.max(1,Math.floor(sc.canvas.clientHeight*dpr));
    if(sc.canvas.width!==w||sc.canvas.height!==h){sc.canvas.width=w;sc.canvas.height=h;}
    sc.gl.viewport(0,0,w,h);
  }

  let ptr={x:0,y:0}, t0=performance.now();
  function frame(now){
    const t=(now-t0)/1000;
    ready.forEach(sc=>{
      if(!sc || !sc.canvas.clientWidth || !sc.canvas.clientHeight) return;
      const gl=sc.gl; resize(sc);
      gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      const proj=perspective(Math.PI/4, sc.canvas.width/sc.canvas.height, .1, 50);
      const eye=[0,0,sc.mode==='hero'?5.3:6.4];
      if(sc.mode==='hero'){
        const model=mul(mul(mul(scale(1.28,1.28,1.28),rotY(t*.55+ptr.x*.55)),rotX(Math.sin(t*.5)*.14+ptr.y*.35)),rotZ(Math.sin(t*.32)*.05));
        const mvp=mul(proj,mul(translate(0,0,-eye[2]),model));
        gl.useProgram(sc.meshProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(sc.meshProg,'uMVP'),false,mvp);
        gl.uniformMatrix3fv(gl.getUniformLocation(sc.meshProg,'uNorm'),false,normalMat(model));
        gl.uniform3fv(gl.getUniformLocation(sc.meshProg,'uEye'),new Float32Array(eye));
        gl.uniform1f(gl.getUniformLocation(sc.meshProg,'uAlpha'),1.0);
        gl.bindBuffer(gl.ARRAY_BUFFER,sc.mesh.b);
        const stride=10*4, at=(n,s,o)=>{const l=gl.getAttribLocation(sc.meshProg,n);if(l>=0){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,stride,o*4);}};
        at('aPos',3,0);at('aNormal',3,3);at('aColor',3,6);at('aShin',1,9);
        gl.drawArrays(gl.TRIANGLES,0,sc.mesh.count);
      } else {
        /* Fond : particules flottantes + anneau 3D translucide */
        const model=mul(rotY(t*.18+ptr.x*.2),rotX(.45+ptr.y*.15));
        const mvpP=mul(proj,mul(translate(0,0,-eye[2]),mul(rotY(t*.06),scale(1,1,1))));
        gl.useProgram(sc.partProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(sc.partProg,'uMVP'),false,mvpP);
        gl.bindBuffer(gl.ARRAY_BUFFER,sc.pbuf);
        const st=7*4, at=(n,s,o)=>{const l=gl.getAttribLocation(sc.partProg,n);if(l>=0){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,st,o*4);}};
        at('aPos',3,0);at('aColor',3,3);at('aSize',1,6);
        gl.drawArrays(gl.POINTS,0,sc.count);

        gl.useProgram(sc.meshProg);
        const mvpM=mul(proj,mul(translate(0,0,-eye[2]-2.5),mul(scale(1.7,1.7,1.7),model)));
        gl.uniformMatrix4fv(gl.getUniformLocation(sc.meshProg,'uMVP'),false,mvpM);
        gl.uniformMatrix3fv(gl.getUniformLocation(sc.meshProg,'uNorm'),false,normalMat(model));
        gl.uniform3fv(gl.getUniformLocation(sc.meshProg,'uEye'),new Float32Array(eye));
        gl.uniform1f(gl.getUniformLocation(sc.meshProg,'uAlpha'),0.11);
        gl.bindBuffer(gl.ARRAY_BUFFER,sc.mesh.b);
        const stride=10*4, at2=(n,s,o)=>{const l=gl.getAttribLocation(sc.meshProg,n);if(l>=0){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,stride,o*4);}};
        at2('aPos',3,0);at2('aNormal',3,3);at2('aColor',3,6);at2('aShin',1,9);
        gl.drawArrays(gl.TRIANGLES,0,sc.mesh.count);
      }
    });
    requestAnimationFrame(frame);
  }

  function init(){
    const bg=create(document.getElementById('bg3d'),'bg');
    const hero=create(document.getElementById('hero3d'),'hero');
    ready.push(bg,hero);
    document.addEventListener('pointermove',e=>{
      ptr.x=(e.clientX/window.innerWidth-.5)*2;
      ptr.y=(e.clientY/window.innerHeight-.5)*2;
    },{passive:true});
    requestAnimationFrame(frame);
  }
  function refreshHero(){
    const c = document.getElementById('hero3d');
    if (ready[1] && ready[1].canvas === c) return;
    if (ready[1] && ready[1].gl && ready[1].gl.getExtension) {
      const ext = ready[1].gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
    }
    ready[1] = create(c, 'hero');
  }
  return {init,refreshHero};
})();
