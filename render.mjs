import {TRACKS,at,locate,clamp,mix,angle,TAU} from './sim.mjs';

export const THEMES=[
 {sky:'#071321',haze:'#30475d',horizon:'#55717a',fog:'#263649',land:'#202634',road:'#303842',shoulder:'#272d39',wall:'#424e61',glow:'#55e9dd',light:'#89b9e0',sun:'#8effdd'},
 {sky:'#130c25',haze:'#423352',horizon:'#78536d',fog:'#30243b',land:'#261f31',road:'#363341',shoulder:'#302637',wall:'#594456',glow:'#ff74ba',light:'#c69fe1',sun:'#ff91c9'},
 {sky:'#241221',haze:'#744b55',horizon:'#ae755d',fog:'#4e2c39',land:'#49313a',road:'#38313a',shoulder:'#59393c',wall:'#684951',glow:'#ffb26a',light:'#f2b797',sun:'#ffab71'},
 {sky:'#060a11',haze:'#101926',horizon:'#222e40',fog:'#111923',land:'#171d28',road:'#2c3540',shoulder:'#1e2835',wall:'#47586b',glow:'#d5fc42',light:'#c4e7ff',sun:'#7fa5cd'}
];
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const palette=(h,k=1)=>rgb(h).map(x=>x*k);
const VERT=`attribute vec3 p;attribute vec3 n;attribute vec4 col;attribute float emiss;
uniform mat4 vp;uniform mat4 world;uniform vec3 tint;uniform vec3 eye;varying mediump vec4 vc;varying mediump vec3 vn;varying mediump float ve;varying mediump float vd;varying mediump vec3 toEye;
void main(){vec4 w=world*vec4(p,1.);gl_Position=vp*w;vc=vec4(col.rgb*tint,col.a);vn=mat3(world)*n;ve=emiss;toEye=eye-w.xyz;vd=length(toEye);}`;
const FRAG=`precision mediump float;varying mediump vec4 vc;varying mediump vec3 vn;varying mediump float ve;varying mediump float vd;varying mediump vec3 toEye;uniform vec3 haze;uniform vec3 lamp;uniform float fogScale;
void main(){vec3 N=normalize(vn);vec3 L=normalize(vec3(-.42,.82,-.35));vec3 V=normalize(toEye);float d=max(dot(N,L),0.);float rim=pow(1.-abs(dot(N,V)),2.);float spec=pow(max(dot(N,normalize(V+L)),0.),26.);vec3 base=vc.rgb*(.57+d*.62)+lamp*(rim*.052+spec*.18)*(1.-min(ve,1.));base=mix(base,vc.rgb*(1.+ve*.24),min(ve,1.));float f=1.-exp(-vd*fogScale);gl_FragColor=vec4(mix(base,haze,f),vc.a);}`;
const SV=`attribute vec2 q;varying mediump vec2 uv;void main(){uv=q;gl_Position=vec4(q,0.99999,1.);}`;
const SF=`precision mediump float;varying mediump vec2 uv;uniform vec3 sky,haze,horizon,moon;uniform vec2 orb;uniform float pitch,aspect;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){float y=uv.y-pitch;vec3 c=mix(horizon,haze,smoothstep(-.15,.10,y));c=mix(c,sky,smoothstep(0.,.85,y));vec2 dv=(uv-orb)*vec2(aspect,1.);float d=length(dv);c+=moon*.12*exp(-d*13.)+moon*.43*(1.-smoothstep(.038,.044,d));float h=hash(floor((uv+1.)*vec2(355.,182.)));c+=step(.998,h)*smoothstep(.22,.75,y)*.31;c+=.018*sin(uv.x*8.+y*34.)*sin(uv.x*5.-y*19.)*exp(-abs(y-.17)*13.);gl_FragColor=vec4(c,1.);}`;
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)};
const dot=(a,b)=>a.reduce((t,x,i)=>t+x*b[i],0);
const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function model(x,y,z,a=0,sx=1,sy=1,sz=1){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c*sx,0,-s*sx,0,0,sy,0,0,s*sz,0,c*sz,0,x,y,z,1]);}
function matmul(a,b){const d=new Float32Array(16);for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)d[j*4+i]+=a[k*4+i]*b[j*4+k];return d;}
function matrix(eye,target,aspect,fov){
 const f=unit(sub(target,eye)),r=unit([f[2],0,-f[0]]),u=cross(f,r);
 const view=[r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(r,eye),-dot(u,eye),dot(f,eye),1];
 const k=1/Math.tan(fov/2),n=.15,q=560;
 return {vp:matmul([k/aspect,0,0,0,0,k,0,0,0,0,(q+n)/(n-q),-1,0,0,2*q*n/(n-q),0],view),pitch:clamp(-f[1]*k,-.63,.8),head:Math.atan2(f[0],f[2])};
}
class Mesh{
 constructor(){this.v=[];}
 vert(p,n,c,e){this.v.push(...p,...n,c[0],c[1],c[2],c[3]??1,e);}
 tri(a,b,c,col,e=0,n=null){n=n||unit(cross(sub(b,a),sub(c,a)));this.vert(a,n,col,e);this.vert(b,n,col,e);this.vert(c,n,col,e);}
 quad(a,b,c,d,col,e=0,n=null){this.tri(a,b,c,col,e,n);this.tri(a,c,d,col,e,n);}
 box(x,y,z,w,h,d,col,e=0,ang=0){
  const ca=Math.cos(ang),sa=Math.sin(ang),P=(a,b,c)=>[x+a*w*ca+c*d*sa,y+b*h,z-a*w*sa+c*d*ca];
  const A=P(-.5,0,-.5),B=P(.5,0,-.5),C=P(.5,0,.5),D=P(-.5,0,.5),E=P(-.5,1,-.5),F=P(.5,1,-.5),G=P(.5,1,.5),H=P(-.5,1,.5);
  this.quad(A,E,F,B,col,e);this.quad(B,F,G,C,col,e);this.quad(C,G,H,D,col,e);this.quad(D,H,E,A,col,e);this.quad(H,G,F,E,col,e);this.quad(A,B,C,D,col,e);
 }
 beam(a,b,w,h,c,e=0){const x=b[0]-a[0],z=b[2]-a[2];this.box((a[0]+b[0])/2,a[1],(a[2]+b[2])/2,w,h,Math.hypot(x,z)+.035,c,e,Math.atan2(x,z));}
 ring(cx,y,cz,a,b,c,e=0,N=64){for(let j=0;j<N;j++){const p=j*TAU/N,q=(j+1)*TAU/N;const pt=(t,r)=>[cx+Math.sin(t)*r,y,cz+Math.cos(t)*r];this.quad(pt(p,a),pt(p,b),pt(q,b),pt(q,a),c,e,[0,1,0]);}}
}
const floor=(m,y,c,s)=>m.quad([-s,y,s],[s,y,s],[s,y,-s],[-s,y,-s],c,0,[0,1,0]);
const point=(p,w,y)=>[p.x+p.nx*w,y,p.z+p.nz*w];
function strip(m,t,start,end,lo,hi,y,col,em=0){const a=at(t,start),b=at(t,end);m.quad(point(a,lo,y),point(a,hi,y),point(b,hi,y),point(b,lo,y),col,em,[0,1,0]);}
function rng(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};}
function terrain(t){
 const m=new Mesh(),theme=THEMES[t.map],w=t.width, r=rng(174+t.map*347);floor(m,-.075,rgb(theme.land),380);
 for(let i=0;i<t.p.length;i++){
  const a=t.p[i],b=t.p[(i+1)%t.p.length],p=(o,y)=>point(a,o,y),q=(o,y)=>point(b,o,y);
  const slab=(x,z,y,c,e=0)=>m.quad(p(x,y),p(z,y),q(z,y),q(x,y),c,e,[0,1,0]);
  const road=palette(theme.road,.91+r()*.13);slab(-w,w,.008,road);
  for(const side of [-1,1]){
   slab(w*side,(w+3.48)*side,.014,palette(theme.shoulder,.91+r()*.2));
   slab((w-.13)*side,(w+.005)*side,.025,[.72,.75,.74],.12);
   slab((w+.1)*side,(w+.56)*side,.025,i%4<2?rgb(theme.glow):[.78,.79,.81],i%4<2?.45:0);
   const o=(w+3.15)*side, oo=(w+3.55)*side;
   m.quad(p(o,0),q(o,0),q(o,.75),p(o,.75),rgb(theme.wall));
   m.quad(p(o,.75),q(o,.75),q(oo,.75),p(oo,.75),palette(theme.wall,1.35),0,[0,1,0]);
   m.quad(p(o,.67),q(o,.67),q(o,.72),p(o,.72),rgb(theme.glow),i%7===0?1:.30);
   if(i%11===0){const u=p(oo,.01),h=5.7+r()*1.7;m.box(u[0],0,u[2],.12,h,.12,[.31,.37,.45]);m.box(u[0]-.3*a.nx*side,h,u[2]-.3*a.nz*side,.75,.08,.32,rgb(theme.light),1,a.head+Math.PI/2);slab((w-1.1)*side,(w-.65)*side,.027,palette(theme.light,.52),.2);}
  }
 }
 for(let s=11;s<t.len;s+=11){if(s>t.len-3)break;strip(m,t,s,Math.min(t.len-.2,s+4.4),-.075,.075,.023,[.62,.65,.69],.10);}
 for(let j=0;j<14;j++)for(let k=0;k<2;k++)strip(m,t,k*.67,(k+1)*.67,-w+j*2*w/14,-w+(j+1)*2*w/14,.026,(j+k)%2?[.84,.86,.84]:[.10,.13,.18],.08);
 for(let j=0;j<8;j++){
  const s=-7-Math.floor(j/2)*7,w=j%2===0?-2.6:2.6;
  strip(m,t,s-2.45,s-2.22,w-1.16,w+1.16,.028,[.72,.75,.76]);
  strip(m,t,s-2.45,s-1.40,w-1.16,w-.99,.028,[.72,.75,.76]);strip(m,t,s-2.45,s-1.40,w+.99,w+1.16,.028,[.72,.75,.76]);
 }
 const gate=at(t,3), A=point(gate,-w-2.2,0),B=point(gate,w+2.2,0);m.box(A[0],0,A[2],.42,5.1,.55,rgb(theme.wall),.15,gate.head);m.box(B[0],0,B[2],.42,5.1,.55,rgb(theme.wall),.15,gate.head);
 m.beam([A[0],4.75,A[2]],[B[0],4.75,B[2]],.76,1.1,[.10,.14,.20]);m.beam([A[0],4.70,A[2]],[B[0],4.70,B[2]],.83,.09,rgb(theme.glow),1);
 for(let k=-2;k<=2;k++){const Q=point(gate,k*1.03,5.07);m.box(Q[0],Q[1],Q[2],.58,.33,.86,k===0?[.92,.95,.94]:rgb(theme.glow),1,gate.head);}
 // Direction boards flag the tightest corners before turn-in.
 let lastBoard=-25;
 for(let s=14;s<t.len-16;s+=5){
  const delta=angle(at(t,s+7).head-at(t,s-7).head);if(Math.abs(delta)<.68||s-lastBoard<27)continue;lastBoard=s;
  const a=at(t,s-9),sign=Math.sign(delta),p=point(a,-sign*(w+2.45),0),f=[Math.sin(a.head),0,Math.cos(a.head)],Q=(u,y,v)=>[p[0]+a.nx*u+f[0]*v,y,p[2]+a.nz*u+f[2]*v];
  m.box(p[0],0,p[2],.14,1.85,.14,[.32,.35,.42]);m.box(p[0],1.62,p[2],2.06,.83,.14,[.10,.15,.21],.1,a.head);
  for(let j=-1;j<=1;j++){
   const O=(u,y)=>Q(j*.55+sign*u,y,-.077);
   m.quad(O(-.20,1.80),O(-.07,1.80),O(.21,2.04),O(.07,2.04),rgb(theme.glow),.9);
   m.quad(O(-.20,2.28),O(-.07,2.28),O(.21,2.04),O(.07,2.04),rgb(theme.glow),.9);
  }
 }
 for(let k=0;k<410;k++){
  const x=(r()-.5)*550,z=(r()-.5)*510,g=locate(t,x,z);if(Math.hypot(x-g.x,z-g.z)<w+9)continue;
  if(t.map===2){
   const w=3+r()*17,h=2+r()*22,d=4+r()*16,y=-.05,rot=r()*TAU;
   if(Math.hypot(x-g.x,z-g.z)<t.width+4+Math.hypot(w,d))continue;
   const p=(i,f,hh)=>[x+Math.sin(i*TAU/6+rot)*w*f,y+hh,z+Math.cos(i*TAU/6+rot)*d*f];
   for(let j=0;j<6;j++){const k=j+1, c=palette(theme.land,.82+r()*.45);m.quad(p(j,1,0),p(k,1,0),p(k,.54,h*.73),p(j,.54,h*.73),c);m.tri(p(j,.54,h*.73),p(k,.54,h*.73),[x+2,h,z-1],palette(theme.haze,.72+r()*.19));}
  }else{
   const isContainer=t.map===0&&r()<.78, w=isContainer?5+r()*5:6+r()*12,d=isContainer?3+r()*3:7+r()*9,h=isContainer?2.8*(r()>.6?2:1):10+r()*(t.map===0?24:53);
   if(Math.hypot(x-g.x,z-g.z)<t.width+4+Math.hypot(w,d)*.5)continue;
   const base=palette(isContainer?(r()>.53?'#384b57':'#68434c'):theme.wall,.52+r()*.36);m.box(x,0,z,w,h,d,base);m.box(x,h,z,w+.2,.23,d+.2,palette(theme.wall,.62));
   if(isContainer){for(let s=-w/2+.36;s<w/2;s+=.65)m.box(x+s,.2,z,w*.016,h-.42,d+.055,palette(theme.wall,.91));}
   else{
    const lit=r()<.44?rgb(theme.glow):rgb(theme.light);
    for(let y=2.1;y<h-1;y+=2.8)for(let s=-w/2+1.3;s<w/2-.5;s+=2.4)if(r()>.47)for(const side of [-1,1]){const a=x+s,b=z+side*(d/2+.025);m.quad([a-.525,y,b],[a+.525,y,b],[a+.525,y+.60,b],[a-.525,y+.60,b],lit,.65,[0,0,side]);}
    for(let y=2.1;y<h-1;y+=3.6)for(let s=-d/2+1.5;s<d/2-.5;s+=2.7)if(r()>.55)for(const side of [-1,1]){const a=x+side*(w/2+.025),b=z+s;m.quad([a,y,b-.425],[a,y,b+.425],[a,y+.56,b+.425],[a,y+.56,b-.425],lit,.67,[side,0,0]);}
    if(r()>.62)m.box(x,h+.22,z,w*.62,.17,d+.08,lit,.8);
   }
  }
 }
 return m;
}
function showroom(){
 const m=new Mesh();floor(m,-.021,[.11,.14,.20],120);
 m.ring(0,.008,0,0,4.65,[.19,.23,.28],0,100);m.ring(0,.014,0,4.52,4.63,[.77,.92,.27],.7,100);m.ring(0,.005,0,5.05,5.11,[.38,.47,.56],.14,100);m.ring(0,.005,0,7.95,7.98,[.38,.47,.56],.1,110);
 for(let k=-13;k<=13;k++){m.box(k*2.3,-.013,0,.022,.01,66,[.24,.30,.35]);m.box(0,-.013,k*2.3,66,.01,.022,[.24,.30,.35]);}
 for(let j=0;j<12;j++){
  const a=j*TAU/12,r=16,x=Math.sin(a)*r,z=Math.cos(a)*r;
  m.box(x,0,z,7,5.8,.32,[.14,.19,.26],0,a);m.box(x,3.9,z,6.3,.13,.52,[.66,.83,.94],.83,a);
  m.box(x,0,z-0.2,7.2,.16,.55,[.33,.39,.48],0,a);
 }
 return m;
}
const buildCar=shape=>{
 const body=new Mesh(),hard=new Mesh(),glass=new Mesh(),stripe=new Mesh(),wing=new Mesh();
 const W=[1,1.04,1.075][shape],F=[1,.97,1.13][shape], white=[1,1,1];
 // Each transverse section describes the skirt, shoulder and inset hood.
 const slices=[[-2.29,.78,.27,.55,.64],[-1.83,1.00,.23,.68,.77],[-.92,1.01,.24,.65,.70],[.84,.99,.23,.62,.67],[1.62,.96,.25,.56,.61],[2.23,.78,.29,.47,.53]];
 const section=([z,w,low,side,top])=>[[-w*.85*W,low,z*F],[-w*W,side,z*F],[-w*.73*W,top,z*F],[w*.73*W,top,z*F],[w*W,side,z*F],[w*.85*W,low,z*F]];
 const q=slices.map(section);
 for(let j=0;j<q.length-1;j++)for(let k=0;k<5;k++)body.quad(q[j][k],q[j+1][k],q[j+1][k+1],q[j][k+1],k===0||k===4?[.82,.82,.82]:white);
 for(const [j,sg] of [[0,-1],[q.length-1,1]]){const a=q[j], center=[0,.43,slices[j][0]*F];for(let k=0;k<6;k++)body.tri(a[k],a[(k+1)%6],center,white,0,[0,0,sg]);}
 const cabin=[[-1.45,.70,.752],[-.73,.61,1.145+shape*.043],[.31,.57,1.18+shape*.043],[1.16,.72,.628]].map(([z,w,y])=>({z:z*F,w:w*W,y}));
 const P=(j,side)=>[side*cabin[j].w,cabin[j].y,cabin[j].z];
 glass.quad(P(0,1),P(0,-1),P(1,-1),P(1,1),[.18,.29,.39]);
 body.quad(P(1,1),P(1,-1),P(2,-1),P(2,1),[.82,.82,.85]);
 glass.quad(P(2,1),P(2,-1),P(3,-1),P(3,1),[.22,.35,.43]);
 for(const s of [-1,1]){
  const g=[[s*.83*W,.68,-1.40*F],P(1,s),P(2,s),[s*.87*W,.635,1.15*F]];
  glass.quad(...g,[.13,.23,.31],0,[s,.30,0]);
  hard.box(s*.78*W,.55,.71*F,.27,.14,.22,[.10,.14,.19]);
  hard.box(s*.80*W,.37,1.96*F,.29,.13,.34,[.75,.92,1],1);
  hard.box(s*.55*W,.44,-2.267*F,.63,.13,.085,[1,.13,.27],1);
  hard.box(s*.76*W,.29,-2.17*F,.22,.12,.26,[.14,.18,.22]);
  hard.box(s*.94*W,.24,0,.16,.12,2.61*F,[.11,.14,.18]);
  wing.box(s*.53*W,.64,-1.97*F,.08,.38,.13,[.28,.31,.36]);
  wing.box(s*.91*W,.96,-2.00*F,.08,.16,.43,[.42,.45,.48]);
 }
 hard.box(0,.28,2.20*F,1.16,.13,.103,[.086,.11,.15]);hard.box(0,.27,-2.20*F,1.17,.115,.16,[.10,.13,.18]);hard.box(0,.40,-2.30*F,.42,.12,.034,[.73,.83,.87],.24);
 wing.box(0,.98,-2.00*F,1.9*W,.087,.37,[.77,.82,.85]);
 const decals=[];
 for(const style of [0,1,2,3]){
  const v=new Mesh();
  if(style===1||style===2){
   const line=(a,b,lo,hi)=>{const S=(j,x)=>[x*W,slices[j][4]+.006,slices[j][0]*F];v.quad(S(a,lo),S(a,hi),S(b,hi),S(b,lo),white,.045,[0,1,0]);};
   const spans=style===1?[[-.21,-.105],[.105,.21]]:[[.32,.55]];
   for(const [l,r] of spans){for(let j of [0,3,4])line(j,j+1,l,r);const s=(j,x)=>[x*W,cabin[j].y+.006,cabin[j].z];v.quad(s(1,l),s(1,r),s(2,r),s(2,l),white,.04,[0,1,0]);}
  }
  if(style===3)for(const s of [-1,1]){const x=s*W*1.014;v.quad([x,.37,-.9*F],[x,.50,-.52*F],[x,.56,.76*F],[x,.36,.30*F],white,.2,[s,0,0]);}
  decals.push(v);
 }
 return {body,hard,glass,wing,decals,W,F};
};
function wheel(rim){
 const m=new Mesh(),R=.346,ax=.144,N=22;
 const pp=(x,r,t)=>[x,r*Math.sin(t),r*Math.cos(t)];
 for(let j=0;j<N;j++){
  const a=j*TAU/N,b=(j+1)*TAU/N,tire=[.079,.090,.108],rubber=[.105,.111,.124];
  m.quad(pp(-ax,R*.92,a),pp(ax,R*.92,a),pp(ax,R*.92,b),pp(-ax,R*.92,b),tire,0,[0,Math.sin((a+b)/2),Math.cos((a+b)/2)]);
  for(const s of [-1,1]){m.quad(pp(s*ax,R*.92,a),pp(s*ax,R*.92,b),pp(s*ax,R*.70,b),pp(s*ax,R*.70,a),rubber,0,[s,0,0]);m.tri(pp(s*(ax-.018),R*.70,a),pp(s*(ax-.018),R*.70,b),[s*(ax-.018),0,0],[.14,.17,.20],0,[s,0,0]);}
 }
 const n=[6,5,10][rim], c=[[.52,.62,.69],[.26,.31,.39],[.81,.68,.40]][rim];
 for(let j=0;j<n;j++)for(const s of [-1,1]){const a=j*TAU/n,b=a+(rim===2?.13:.21),x=s*(ax+.014);m.quad(pp(x,.056,a-.24),pp(x,.234,a),pp(x,.234,b),pp(x,.058,b+.24),c,.04,[s,0,0]);}
 return m;
}
function shadow(){const m=new Mesh(),N=32;for(let j=0;j<N;j++){const a=j*TAU/N,b=(j+1)*TAU/N;const P=t=>[Math.sin(t)*1.47,.033,Math.cos(t)*2.72];m.vert([0,.033,0],[0,1,0],[.012,.019,.025,.82],1);m.vert(P(a),[0,1,0],[.012,.019,.025,0],1);m.vert(P(b),[0,1,0],[.012,.019,.025,0],1);}return m;}
function glProgram(gl,v,f){
 const p=gl.createProgram();for(const [k,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const s=gl.createShader(k);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);gl.deleteShader(s);}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p;
}
export class Renderer{
 constructor(canvas){
  this.canvas=canvas;const gl=this.gl=canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:false});
  if(!gl)throw new Error('WebGL is unavailable. Enable hardware acceleration or try another desktop browser.');
  this.p=glProgram(gl,VERT,FRAG);this.sp=glProgram(gl,SV,SF);
  this.loc=Object.fromEntries(['p','n','col','emiss'].map(k=>[k,gl.getAttribLocation(this.p,k)]));
  this.un=Object.fromEntries(['vp','world','tint','eye','haze','lamp','fogScale'].map(k=>[k,gl.getUniformLocation(this.p,k)]));
  this.sl=Object.fromEntries(['sky','haze','horizon','moon','orb','pitch','aspect'].map(k=>[k,gl.getUniformLocation(this.sp,k)]));this.sq=gl.getAttribLocation(this.sp,'q');
  this.skyMesh=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.skyMesh);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  this.track=[];this.studio=this.upload(showroom());this.sh=this.upload(shadow());this.cars=Array.from({length:3},(_,i)=>{const c=buildCar(i);for(const k of ['body','hard','glass','wing'])c[k]=this.upload(c[k]);c.decals=c.decals.map(m=>this.upload(m));return c;});this.wheels=[0,1,2].map(k=>this.upload(wheel(k)));this.cam=null;this.spin=0;this.resetDriftFX();
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 }
 upload(mesh){const gl=this.gl,b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.v),gl.STATIC_DRAW);return {b,n:mesh.v.length/11};}
 draw(m,world=identity,tint=[1,1,1]){
  if(!m.n)return;const gl=this.gl;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.b);
  for(const [k,n,start] of [['p',3,0],['n',3,3],['col',4,6],['emiss',1,10]]){const i=this.loc[k];gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,44,start*4);}
  gl.uniformMatrix4fv(this.un.world,false,world);gl.uniform3fv(this.un.tint,tint);gl.drawArrays(gl.TRIANGLES,0,m.n);
 }
 resetDriftFX(){this.skids=[];this.smoke=[];this.driftEmit=new Map();this.driftClock=0;}
 updateDriftFX(track,cars,dt){
  if(dt<=0)return;
  this.driftClock+=dt;
  for(const p of this.smoke){p.age+=dt;p.x+=p.dx*dt;p.z+=p.dz*dt;}
  this.smoke=this.smoke.filter(p=>p.age<p.life);
  for(const c of cars){
   let e=this.driftEmit.get(c.id);
   if(!e){e={time:0,xy:null};this.driftEmit.set(c.id,e);}
   const speed=Math.hypot(c.vx,c.vz),slip=Math.abs(c.slip??0),load=c.driftLoad??0;
   if(c.finish!==null||speed<8.5||(slip<.15&&load<.68)){e.xy=null;e.time=0;continue;}
   const mesh=this.cars[c.tune.car], w=.953*mesh.W,f=1.376*mesh.F, sin=Math.sin(c.a),cos=Math.cos(c.a);
   const xy=[-1,1].map(side=>[c.x-f*sin+w*side*cos,c.z-f*cos-w*side*sin]);
   const severity=clamp(Math.max(slip*1.52,load*.48),.18,1);
   const ground=locate(track,c.x,c.z,c.idx);
   if(Math.abs(ground.off)<track.width-.8){
    const prev=e.xy, step=prev?Math.hypot(xy[0][0]-prev[0][0],xy[0][1]-prev[0][1]):0;
    if(!prev||step>4.8)e.xy=xy;
    else if(step>=.60){
     for(let i=0;i<2;i++)this.skids.push({a:prev[i],b:xy[i],at:this.driftClock,k:severity});
     e.xy=xy;
    }
   }else e.xy=null;
   e.time+=dt;
   if(e.time>=.11-severity*.055){e.time=0;
    for(const [x,z] of xy)this.smoke.push({x,z,age:0,k:severity,life:.58+severity*.51,dx:c.vx*.1+(Math.random()-.5)*.95,dz:c.vz*.1+(Math.random()-.5)*.95});
   }
  }
  if(this.skids.length>420)this.skids.splice(0,this.skids.length-420);
  while(this.skids.length&&this.driftClock-this.skids[0].at>19)this.skids.shift();
  if(this.smoke.length>96)this.smoke.splice(0,this.smoke.length-96);
 }
 drawDriftMesh(mesh,kind){
  if(!mesh.v.length)return;
  const gl=this.gl,key=kind==='marks'?'skidBuffer':'smokeBuffer';this[key]??=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,this[key]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.v),gl.DYNAMIC_DRAW);
  gl.depthMask(false);this.draw({b:this[key],n:mesh.v.length/11});gl.depthMask(true);
 }
 drawSkids(){
  const m=new Mesh();
  for(const {a,b,at,k} of this.skids){
   const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);if(d<.001)continue;
   const thickness=.072+k*.035, nx=dz/d*thickness,nz=-dx/d*thickness;
   const P=(p,v)=>[p[0]+v*nx,.032,p[1]+v*nz];
   m.quad(P(a,-1),P(a,1),P(b,1),P(b,-1),[.018,.022,.027,(.37+k*.48)*clamp((19-this.driftClock+at)/3,0,1)],.9,[0,1,0]);
  }
  this.drawDriftMesh(m,'marks');
 }
 drawSmoke(eye,target){
  if(!this.smoke.length)return;
  const f=unit(sub(target,eye)),right=unit([f[2],0,-f[0]]),up=cross(f,right),m=new Mesh(), N=9;
  const visible=this.smoke.map(p=>({p,depth:dot(sub([p.x,0,p.z],eye),f)})).filter(x=>x.depth>.32).sort((a,b)=>b.depth-a.depth);
  for(const {p} of visible){
   const amp=p.age/p.life,rad=(.32+amp*1.50)*(.72+p.k*.49),y=.19+amp*.68;
   const opacity=(.27+p.k*.18)*Math.pow(1-amp,1.5)*clamp((p.age+.025)*17,0,1);
   const center=[p.x,y,p.z], hue=[.74,.83,.88];
   const ring=(i,k)=>{const a=i*TAU/N;const X=Math.cos(a)*rad*k*1.12,Y=Math.sin(a)*rad*k*.64;return [p.x+X*right[0]+Y*up[0],Math.max(.04,y+Y*up[1]),p.z+X*right[2]+Y*up[2]];};
   const add=(v,alpha)=>m.vert(v,[0,1,0],[...hue,alpha],.70);
   for(let i=0;i<N;i++){
    const a=ring(i,.47),b=ring(i+1,.47),c=ring(i,1),d=ring(i+1,1),mid=opacity*.50;
    add(center,opacity);add(a,mid);add(b,mid);
    add(a,mid);add(c,0);add(b,mid);
    add(b,mid);add(c,0);add(d,0);
   }
  }
  this.drawDriftMesh(m,'smoke');
 }
 car(c,skip=false,dt=0){
  const t=c.tune, mesh=this.cars[t.car], gl=this.gl, mat=model(c.x,0,c.z,c.a), color=rgb(t.paint), trim=rgb(t.trim);
  gl.depthMask(false);this.draw(this.sh,model(c.x,0,c.z,c.a,mesh.W,1,mesh.F));gl.depthMask(true);
  if(skip)return;
  const sway=(c.steer||0)*.064*clamp(Math.hypot(c.vx,c.vz)/20,0,1);
  const Cs=Math.cos(sway),Ss=Math.sin(sway),roll=new Float32Array([Cs,-Ss,0,0,Ss,Cs,0,0,0,0,1,0,0,0,0,1]);
  const body=matmul(model(c.x,.024,c.z,c.a),roll);
  this.draw(mesh.body,body,color);this.draw(mesh.hard,body);this.draw(mesh.glass,body);this.draw(mesh.decals[t.livery],body,trim);if(t.wing)this.draw(mesh.wing,body,trim.map(x=>.34+x*.66));
  if(c.braking>.15){this.brakeMesh??=(()=>{const m=new Mesh();for(const s of [-1,1])m.box(s*.55,.466,-2.32,.60,.070,.04,[1,.095,.13],1.7);return this.upload(m);})();this.draw(this.brakeMesh,matmul(body,model(0,0,0,0,mesh.W,1,mesh.F)));}
  const speed=(c.vx*Math.sin(c.a)+c.vz*Math.cos(c.a));c.wheelSpin=((c.wheelSpin||0)+speed*dt/.33)%TAU;
  const cw=Math.cos(c.wheelSpin),sw=Math.sin(c.wheelSpin),rot=new Float32Array([1,0,0,0,0,cw,-sw,0,0,sw,cw,0,0,0,0,1]);
  for(const s of [-1,1])for(const end of [-1,1])this.draw(this.wheels[t.rims],matmul(mat,matmul(model(s*.953*mesh.W,.315,end*1.376*mesh.F,end===1?(c.steer||0):0),rot)));
 }
 frame({track=null,cars=[],driver=null,tune,t,dt=.016,fxDt=dt,view=0,menu='home',orbit=0}){
  const gl=this.gl,canvas=this.canvas, ratio=Math.min(1.55,window.devicePixelRatio||1), width=Math.round(canvas.clientWidth*ratio),height=Math.round(canvas.clientHeight*ratio);
  if(!width||!height)return;if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const aspect=width/height;let eye,target,fov,speed=0,hood=false,theme=THEMES[track?.map??3];
  if(!track||!driver){
   this.cam=null;const a=-.91+t*.093+orbit, compact=aspect<.9, radius=compact?10.5:menu==='garage'?8.6:9.35,y=menu==='garage'?3.1:2.96;
   const offset=compact?0:clamp(aspect*.46*radius*(menu==='garage'?.44:.39),1.6,4.6);
   const center=[Math.cos(a)*offset,0,-Math.sin(a)*offset];
   eye=[Math.sin(a)*radius+center[0],y,Math.cos(a)*radius+center[2]];target=[center[0],compact?-1.32:.47,center[2]];fov=compact?.91:.86;
  }else{
   speed=Math.hypot(driver.vx,driver.vz);const h=driver.a, d=view===0?7.40:9.65, y=view===0?3.55:5.25, wob=driver.impact*Math.sin(t*73)*.13;
   if(view===2){hood=true;eye=[driver.x+Math.sin(h)*1.58,.94,driver.z+Math.cos(h)*1.58];target=[driver.x+Math.sin(h)*12,.83,driver.z+Math.cos(h)*12];this.cam=null;}
   else{
    const chase=h+clamp(driver.slip??0,-.82,.82)*.40;
    const desired=[driver.x-Math.sin(chase)*d+Math.cos(chase)*wob,y+wob*.4,driver.z-Math.cos(chase)*d-Math.sin(chase)*wob];
    if(!this.cam||Math.hypot(this.cam[0]-desired[0],this.cam[2]-desired[2])>23)this.cam=desired;else this.cam=this.cam.map((x,i)=>mix(x,desired[i],1-Math.exp(-dt*9.7)));
    eye=this.cam;target=[driver.x+Math.sin(chase)*4.2,.91,driver.z+Math.cos(chase)*4.2];
   }
   fov=.96+clamp(speed/65,0,1)*.22;
  }
  const {vp,pitch,head}=matrix(eye,target,aspect,fov);
  gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.useProgram(this.sp);gl.bindBuffer(gl.ARRAY_BUFFER,this.skyMesh);gl.enableVertexAttribArray(this.sq);gl.vertexAttribPointer(this.sq,2,gl.FLOAT,false,0,0);
  const su=this.sl;
  for(const [k,color] of [['sky',theme.sky],['haze',theme.haze],['horizon',theme.horizon],['moon',theme.sun]])gl.uniform3fv(su[k],rgb(color));
  gl.uniform2f(su.orb,Math.sin(head-.8)*1.52,pitch+.36);gl.uniform1f(su.pitch,pitch);gl.uniform1f(su.aspect,aspect);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.useProgram(this.p);gl.uniformMatrix4fv(this.un.vp,false,vp);gl.uniform3fv(this.un.eye,eye);gl.uniform3fv(this.un.haze,rgb(theme.fog));gl.uniform3fv(this.un.lamp,rgb(theme.light));gl.uniform1f(this.un.fogScale,track?.map===2?.0078:track?.map===1?.007:track?.map===0?.006:.027);
  if(track){const model=this.track[track.map]??(this.track[track.map]=this.upload(terrain(TRACKS[track.map])));this.updateDriftFX(track,cars,fxDt);this.draw(model);this.drawSkids();for(const c of cars)this.car(c,hood&&c.id===driver?.id,dt);this.drawSmoke(eye,target);}
  else{this.draw(this.studio);this.car({x:0,z:0,a:.25,tune,vx:0,vz:0,steer:0,braking:0});}
 }
}
