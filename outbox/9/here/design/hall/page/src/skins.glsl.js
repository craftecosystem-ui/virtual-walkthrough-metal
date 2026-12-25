export const VERT = `
in vec3 P,N;in vec4 U;in vec2 T;in float E;
uniform mat4 VP;
out vec3 p,n;out vec4 u;out vec2 t;out float e;
void main(){p=P;n=N;u=U;t=T;e=E;gl_Position=VP*vec4(P,1.);}`;

export const COMMON = `
const float PI=3.14159265;
vec2 rot(vec2 q,float a){float c=cos(a),s=sin(a);return vec2(c*q.x-s*q.y,s*q.x+c*q.y);}
vec2 place(vec2 v,float size,float turn,vec2 move){return rot(v/size,turn)+move;}
float ramp(float x,float a,float b){float k=clamp((x-a)/(b-a),0.,1.);return k*k*(3.-2.*k);}
vec2 split(float r,float nv){
  vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04),q=r*c0+c1;
  float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;
  return vec2(-1.04,1.04)*a+q.zw;
}
float level(float a){return a<.008?a/.008:min(1.+log2(a/.008)/1.2630,6.);}
vec3 squeeze(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}
vec4 give(vec3 c,float mirror,float y){return mirror>0.?vec4(c*min(1.,24./max(max(c.r,max(c.g,c.b)),24.)),mirror>1.5?1.:y):vec4(squeeze(c),0.);}
vec3 dusk(float y){
  float k=(y+1.)*.5;
  vec3 c[7]=vec3[7](vec3(.030,.040,.062),vec3(.050,.068,.105),vec3(.13,.15,.20),vec3(.62,.42,.31),vec3(.36,.34,.42),vec3(.070,.12,.26),vec3(.012,.028,.085));
  float x[7]=float[7](0.,.34,.46,.505,.54,.66,1.);
  vec3 s=c[0];for(int i=0;i<6;i++)if(k>=x[i])s=mix(c[i],c[i+1],clamp((k-x[i])/(x[i+1]-x[i]),0.,1.));
  return s;
}
vec3 light(vec3 E,vec3 to,vec3 v,vec3 nn,float nv,vec3 base,float metal,float a,float ess){
  float nl=dot(nn,to);if(nl<=0.)return vec3(0.);
  vec3 hv=normalize(to+v);float nh=max(dot(nn,hv),0.),vh=max(dot(v,hv),0.);
  float a2=max(a*a,1e-5),dd=nh*nh*(a2-1.)+1.,D=a2/(PI*dd*dd);
  float gv=nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2);
  float G=.5/max(gv,1e-4),f5=pow(1.-vh,5.);
  vec3 F=base+(1.-base)*f5;float fd=.04+.96*f5;
  return E*nl*(metal*F*D*G*(1.+base*(1./max(ess,.2)-1.))+(1.-metal)*(base/PI*(1.-fd)+fd*D*G));
}
`;

export const ENV = `
uniform samplerCube R0,R1,R2,R3;
#ifdef SHARP
uniform samplerCube D0,D1,D2,D3;
#endif
#ifdef SOFT
uniform samplerCube S0,S1,S2,S3;
#define LOOK(R,S,k,x) mix(textureLod(S,k,max(level(x)-2.,0.)).rgb,textureLod(R,k,level(x)).rgb,tail)
#else
#define LOOK(R,S,k,x) textureLod(R,k,level(x)).rgb
#endif
float tail=1.;
#if defined(FLOOR)||defined(TOP)
uniform sampler2D floorT;uniform mat4 VPm;uniform float plane,dens,topOn;
vec2 onto(vec3 X){vec4 c=VPm*vec4(X.x,2.*plane-X.y,X.z,1.);return c.xy/max(c.w,.05)*.5+.5;}
#endif
#ifdef FLOOR
float clear(vec3 c){vec2 q=onto(c),k=min(q,1.-q);return min(k.x,k.y)<0.?1.:ramp(textureLod(floorT,q,0.).a-c.y,-.050,-.022);}
#endif
vec2 thing(vec3 p,vec3 r,float a){
  vec3 k=vec3(1./.84,1./1.12,1./.84),o=(p-vec3(0.,5.66,0.))*k,d=r*k;
  float s=-dot(o,d)/dot(d,d),h=length(o+d*s),w=.05+1.2*a*max(s,0.);
  vec2 m=vec2(s>.1?ramp(h,1.+w,max(1.-w,0.)):0.,s-.6);
  float A=max(dot(r.xz,r.xz),1e-4),z=-dot(p.xz,r.xz)/A,y=p.y+r.y*z,g=length(p.xz+r.xz*z),f=.05+1.2*a*max(z,0.);
  float n=z>.1?ramp(g,.46+f*.5,max(.46-f*.5,0.))*ramp(y,2.75+f,2.75-f):0.;
  return n>m.x?vec2(n,z-.3):m;
}
uniform sampler2D hull;
uniform vec3 C[4];
float wallAt(vec3 q,float lod){return textureLod(hull,vec2(atan(q.x,-q.z)/(2.*PI)+.5,(q.y+1.3)/23.8),lod).x;}
float post(vec3 p,vec3 r,float R,float y0,float y1){
  float A=max(dot(r.xz,r.xz),1e-5),B=dot(p.xz,r.xz),D=B*B-A*(dot(p.xz,p.xz)-R*R),t=1e5;
  if(D>0.){float s=(-B-sqrt(D))/A,y=p.y+r.y*s;if(s>.004&&y>y0&&y<y1)t=s;}
  if(r.y<0.){float s=(y1-p.y)/r.y;vec2 q=p.xz+r.xz*s;if(s>.004&&dot(q,q)<R*R)t=min(t,s);}
  return t;
}
#ifdef SHARP
uniform vec4 boxA[12],boxB[12],ball[14];
float things(vec3 p,vec3 r,float t){
  for(int i=0;i<12;i++){
    vec2 q=p.xz-boxA[i].xy;float c=boxB[i].y,s=boxB[i].z;
    vec3 o=vec3(c*q.x-s*q.y,p.y,s*q.x+c*q.y),d=vec3(c*r.x-s*r.z,r.y,s*r.x+c*r.z);
    vec3 a=(vec3(-boxA[i].z,0.,-boxA[i].w)-o)/d,b=(vec3(boxA[i].z,boxB[i].x,boxA[i].w)-o)/d,m=min(a,b),M=max(a,b);
    float n=max(m.x,max(m.y,m.z)),f=min(M.x,min(M.y,M.z));
    if(n<f&&n>0.)t=min(t,n);
  }
  return min(t,post(p,r,.21,6.9,22.5));
}
uniform sampler2D figs;uniform float pix;
vec4 fig(float i,vec2 q,float w){return textureLod(figs,(vec2(mod(i,4.),floor(i/4.))+q*.5+.5)/4.,clamp(log2(max(w,1.)),0.,4.5));}
vec4 statues(vec3 p,vec3 r,float a,float stop,float far){
  vec4 one=vec4(0.,0.,stop,-1.),two=one,c=vec4(0.);
  for(int i=0;i<14;i++){
    vec3 g=ball[i].xyz-p;float d=length(g);vec3 f=g/d,R=normalize(vec3(-f.z,0.,f.x)),Q=cross(R,f);
    float k=dot(r,f),s=d/max(k,.05);vec3 X=r*s-g;vec2 q=vec2(dot(X,R),dot(X,Q))/(ball[i].w*1.06);
    if(k>.2&&max(abs(q.x),abs(q.y))<.98&&s<two.z){vec4 h=vec4(q,s,float(i));if(s<one.z){two=one;one=h;}else two=h;}
  }
  #define FIG(k) if(k.w>=0.){float w=(k.z*a*1.3+(far+k.z)*pix)/(ball[int(k.w)].w*1.06)*192.;vec4 z=fig(k.w,k.xy,w);if(k.w>12.5)z=mix(z,fig(14.,k.xy,w),ramp(p.y,2.6,7.4));c+=(1.-c.a)*z;}
  FIG(one)
  FIG(two)
  return c;
}
#endif
float solid=1e5,gap=0.,shut=0.,face=0.,ground=0.,pan=0.,deep=0.,veil=0.;uniform float skyP;
float trace(vec3 p,vec3 r,float soft,float a){
  if(dot(p.xz,p.xz)<107.&&p.y>-.1)p.y=max(p.y,.002);
  float A=max(dot(r.xz,r.xz),1e-4),B=dot(p.xz,r.xz),P=dot(p.xz,p.xz),R=10.9,t=0.;
  for(int i=0;i<4;i++){
    t=(-B+sqrt(max(B*B-A*(P-R*R),0.)))/A;
    vec3 q=p+r*t;q.y=clamp(q.y,-1.2,22.4);
    R=mix(R,wallAt(q,soft),i<1?1.:.75);
  }
  t=(-B+sqrt(max(B*B-A*(P-R*R),0.)))/A;
  float s0=-p.y/(abs(r.y)<1e-4?1e-4:r.y),w0=.012+1.2*a*max(s0,0.)/max(abs(r.y),.01),q0=length(p.xz+r.xz*s0),g0=max(ramp(q0,10.55-w0,10.55+w0)-ramp(q0,12.2-w0,12.2+w0),0.);
  bool out1=P>111.3;
  gap=0.;shut=0.;face=0.;ground=0.;pan=0.;
  if(r.y>=0.)t=min(t,(22.4-p.y)/max(r.y,1e-4));
  if(out1){
    float D=B*B-A*(P-111.3025),y1,w1;
    if(D>0.&&B<0.){float s1=(-B-sqrt(D))/A;y1=p.y+r.y*s1;w1=.008+1.1*a*s1;}
    else{y1=r.y<0.?(p.y+r.y*t+1.2)*1e2-.45:9.;w1=.02+1.1*a*t;}
    float under=1.-ramp(y1,-.45-w1,-.45+w1);
    face=1.-ramp(y1,.10-w1,.10+w1)-under;deep=ramp(y1,-.45,.09);
    if(r.y<0.){gap=under;if(p.y>0.)t=min(t,s0);}else shut=under;
  }else if(r.y<0.&&p.y>0.){t=min(t,s0);gap=g0;}
  if(r.y<0.&&p.y>0.&&t==s0){ground=ramp(q0,4.5-w0,4.52+w0)*(1.-ramp(q0,10.21-w0,10.23+w0));pan=ramp(q0,1.6-w0,1.62+w0)*(1.-ramp(q0,4.39-w0,4.41+w0));}
  float t0=t;
  #ifdef DAIS
  t=min(t,min(post(p,r,1.55,-.1,.15),min(post(p,r,1.15,.15,.30),post(p,r,.46,.30,1.243))));
  #endif
  #ifdef SHARP
  t=things(p,r,t);
  #endif
  solid=t<t0-.01?t:1e5;if(t<t0-.01){ground=0.;pan=0.;}
  return max(t,.02);
}
#ifdef SHARP
#define TAKE(R,D,S,c,w) {vec3 k=X-c;float l=length(k),d=textureLod(D,k,0.).x;float g=w*(1.-ramp(abs(d-l)/l,.025,.10)+.002);s+=g*textureLod(R,k,level(a*t/l)).rgb;tot+=g;}
#else
#ifdef CLOSE
#define TAKE(R,D,S,c,w) if(w>0.){vec3 k=X-c;float l=max(length(k),.05),x=min(a*t/l,1.),g=w*(1.002-ghost*thing(c,k/l,x).x);s+=g*LOOK(R,S,k,x);tot+=g;}
#else
#define TAKE(R,D,S,c,w) if(w>0.){vec3 k=X-c;float l=max(length(k),.05),x=min(a*t/l,1.);s+=w*LOOK(R,S,k,x);tot+=w;}
#endif
#endif
vec3 env(vec3 p,vec3 r,float a,float t,float ghost){
  vec3 X=p+r*t,s=vec3(0.);float tot=0.;
  vec4 w;
  for(int i=0;i<4;i++){vec3 d=p-C[i];float k=dot(d,d)+.15;w[i]=1./(k*k);}
  #if CAPS<4
  w.w=0.;
  #endif
  #if CAPS<3
  w.z=0.;
  #endif
  #if CAPS<2
  w.y=0.;
  #endif
  w/=dot(w,vec4(1.));
  #ifndef SHARP
  w=max(w-.06,0.);
  #endif
  TAKE(R0,D0,S0,C[0],w.x)
  #if CAPS>1
  TAKE(R1,D1,S1,C[1],w.y)
  #endif
  #if CAPS>2
  TAKE(R2,D2,S2,C[2],w.z)
  #endif
  #if CAPS>3
  TAKE(R3,D3,S3,C[3],w.w)
  #endif
  return s/tot;
}
vec3 around(vec3 p,vec3 d){return textureLod(R0,d,6.).rgb;}
#ifdef ROWS
uniform vec4 row[ROWS];uniform vec2 edge[ROWS];
float one(vec3 p,vec3 v,vec3 n,vec3 T1,vec3 T2,vec2 a,vec3 c,vec3 al,float wide,float tall,vec2 ed){
  vec3 l=c-p;float see=1.;
  if(ed.x>0.){float A=dot(l.xz,l.xz),B=dot(p.xz,l.xz),C=dot(p.xz,p.xz)-ed.x*ed.x,D=B*B-A*C;if(C>1e-4&&D>0.){float s=(-B-sqrt(D))/A;if(s>0.&&s<1.)see=ramp(p.y+l.y*s-ed.y,-.016,.022);}}
  #ifdef FLOOR
  if(ed.x>10.)see*=clear(c);
  #endif
  if(see<=0.)return 0.;
  float d2=max(dot(l,l),.0016),d=sqrt(d2);l/=d;
  float nl=dot(n,l);if(nl<=0.)return 0.;{float g2=a.x*a.y;see*=2.*nl/(nl+sqrt(g2+(1.-g2)*nl*nl));}
  vec3 h=l+v;float k2=length(h);h/=k2;float nh=dot(n,h);if(nh<=0.)return 0.;
  vec3 gx=al-l*dot(l,al),gy=vec3(0.,1.,0.)-l*l.y;
  gx=(gx-h*dot(h,gx))*(wide/(d*k2));gy=(gy-h*dot(h,gy))*(tall/(d*k2));
  vec2 X=vec2(dot(gx,T1),dot(gx,T2)),Y=vec2(dot(gy,T1),dot(gy,T2)),q=vec2(dot(h,T1),dot(h,T2));
  float A=a.x*a.x+X.x*X.x+Y.x*Y.x,B=X.x*X.y+Y.x*Y.y,D=a.y*a.y+X.y*X.y+Y.y*Y.y,det=sqrt(max(A*D-B*B,1e-14));
  float n2=nh*nh,g=(D*q.x*q.x-2.*B*q.x*q.y+A*q.y*q.y)/(det*det),e=g+n2,far=tail*a.x*a.y/det;
  return see*nh/(2.*k2*PI*det*d2)*(far/(e*e)+(1.-far)*exp(-min(g/n2,60.))/(n2*n2));
}
float rows(vec3 p,vec3 v,vec3 n,vec3 ax,vec3 r,vec2 a,float stop,float first){
  vec3 T1=normalize(ax-n*dot(n,ax)),T2=cross(n,T1);
  float A=max(dot(r.xz,r.xz),1e-5),B=dot(p.xz,r.xz),P=dot(p.xz,p.xz),sum=0.;
  for(int i=0;i<ROWS;i++){
    float R=row[i].x,q=sqrt(max(B*B-A*(P-R*R),0.)),st=2.*PI/row[i].z,gap=R*st,on=i==0?first:1.;
    for(int j=0;j<2;j++){
      float t=(-B+(j==0?-q:q))/A;
      if(t<.0||t>stop)continue;
      vec3 X=p+r*t;float th=atan(X.x,-X.z),k=(floor(th/st-row[i].w+.5)+row[i].w)*st;
      vec3 al=vec3(cos(th),0.,sin(th));
      vec3 li=vec3(X.x,row[i].y+.034,X.z)-p;float dl=length(li);li/=dl;vec3 hh=normalize(li+v),gg=al-li*dot(li,al);gg=(gg-hh*dot(hh,gg))/(dl*length(li+v));
      float many=ramp(1./max(length(vec2(dot(gg,T1),dot(gg,T2))/a)*gap,1e-4),.42,1.25),S=0.;
      if(many<1.)for(int m=-1;m<=1;m++){float g=k+float(m)*st;S+=one(p,v,n,T1,T2,a,vec3(R*sin(g),row[i].y+.034,-R*cos(g)),al,.0042,.0120,edge[i]);}
      if(many>0.)S=mix(S,one(p,v,n,T1,T2,a,vec3(R*sin(th),row[i].y+.034,-R*cos(th)),al,gap*40.,.0120,edge[i])*40.*2.*.785398,many);
      sum+=S*on*(j==1?1.-veil:1.);
    }
  }
  return sum;
}
#endif
`;

export const SKIN = `
in vec3 p,n;in vec4 u;in vec2 t;in float e;
uniform vec3 eye;uniform float clipY,mirror;
uniform sampler2D stain,hit1,rub,pattern,huntS,plate,light0,cookie;
uniform vec4 lightAt;uniform float expose,starI;uniform vec3 huntAt,flameI,starC;
out vec4 o;
#define IS(k) (KIND==k)
const int BRASS=0,COPPER=1,IRON=2,VERDIGRIS=3,SILVER=4,LATTICE=5,GOLD=6,BIDRI=7,VAULT=8,VAULT2=9,KERB=10,CLAPPER=11,LANTERN=12,STONE=13,STONE2=14,SAND=15,PLINTH=16;
vec4 slope(sampler2D s,vec2 v,float tile,float amp,float turn,vec2 move){
  vec4 q=texture(s,place(v,tile,turn,move));
  float c=cos(turn),k=sin(turn);
  return vec4(vec2(q.x*c+q.y*k,q.y*c-q.x*k)*amp,max(q.z-dot(q.xy,q.xy),0.)*amp*amp,q.w);
}
#if defined(FLOOR)||defined(TOP)
vec4 pool(vec3 v,vec3 nn,vec3 ax,float a,float b){
  float way=distance(eye,p),in1=0.,tot=0.;vec3 sum=vec3(0.);
  float d=way*(max(textureLod(floorT,onto(vec3(p.x,2.*plane-p.y,p.z)),0.).a-p.y,.004))/max(eye.y-p.y,.02);
  const int K=11;
  for(int i=0;i<K;i++){
    float f=(2.*float(i)+1.)/float(K)-1.,s=a*f/sqrt(1.-f*f+.004);
    vec3 m=normalize(nn+ax*s),r=reflect(-v,m);
    float g=max(dot(m,v),0.);r.y=max(r.y,.004);
    for(int j=0;j<2;j++){
      vec3 X=p+r*d;float y=textureLod(floorT,onto(X),0.).a;
      vec3 Z=eye+(vec3(X.x,2.*plane-X.y,X.z)-eye)*((eye.y+y-2.*plane)/max(eye.y+X.y-2.*plane,.01));
      d=clamp(distance(vec3(Z.x,2.*plane-Z.y,Z.z),p),.001,60.);
    }
    vec2 q=onto(p+r*d);
    float px=max(2.*b*g,1.3*a/float(K))*d/(way+d)*dens*1.4;
    vec4 c=textureLod(floorT,q,clamp(log2(max(px,1.)),0.,7.));
    vec2 k=min(q,1.-q);float ok=ramp(min(k.x,k.y),-.004,.09);
    sum+=c.rgb*ok*g;in1+=ok*g;tot+=g;
  }
  return vec4(sum/max(in1,1e-4),in1/max(tot,1e-4));
}
#endif
float foot(vec2 x,float size){vec2 a=dFdx(x),b=dFdy(x);return .25*log2(max(dot(a,a)*dot(b,b),1e-24))+log2(size);}
float vg(float l){l=max(l,0.);return min(.0073*min(l,1.)+.0046*max(l-1.,0.),.044);}
float vr(float l){return min(.00013*exp2(l),.046);}
float vh(float l){return .027*ramp(l,2.5,7.);}
float film(float x,float lo,float hi,float v){float w=fwidth(x),k=.5*sqrt((hi-lo)*(hi-lo)+v*20.+w*w*2.6),c=(lo+hi)*.5;return ramp(x,c-k,c+k);}
void main(){
  if(p.y<clipY)discard;
  vec3 N=normalize(n),v=normalize(eye-p);
  vec3 nx=dFdx(N),ny=dFdy(N);float bent=(IS(KERB)?min(.5*(dot(nx,nx)+dot(ny,ny)),.22):min(.22*(dot(nx,nx)+dot(ny,ny)),.10));
  if(dot(N,v)<0.)N=-N;
  vec3 U=normalize(u.xyz-N*dot(N,u.xyz)),V=cross(normalize(n),U)*u.w;
  vec3 base=vec3(0.);float metal=1.,rough=.3,var=0.,f0=.04;vec2 s=vec2(0.);
  float aniso=0.,steep=0.;
  bool wall=KIND<=9;
  if(wall){
    float rim=KIND<=7?ramp(e,.17,.15):0.;
    vec4 big=texture(stain,place(t,7.3,.3,vec2(.13,.41))),mid=texture(stain,place(t,1.31,1.1,vec2(.53,.07)));
    vec4 r=slope(rub,t,.5,1.,.7,vec2(0.)),h;
    vec3 dark;
    float lo=.5,hi=1.,r0=.14,r1=.40,loss=.10;
    if(IS(BRASS)){base=vec3(.910,.760,.425);dark=vec3(.42,.27,.12);h=vec4(textureLod(hit1,t/11.,clamp(foot(t,186.),4.6,9.)).xy*.26,0.,0.);lo=.60;hi=1.05;r0=.055;r1=.24;}
    else if(IS(COPPER)){base=vec3(.955,.638,.538);dark=vec3(.30,.13,.085);h=slope(hit1,t,2.4,1.,0.,vec2(0.));lo=.42;hi=.98;r0=.13;r1=.42;}
    else if(IS(VERDIGRIS)){base=vec3(.840,.690,.470);dark=vec3(.16,.11,.065);h=slope(hit1,t,3.84,.6,0.,vec2(0.));lo=.34;hi=.74;r0=.20;r1=.60;loss=.25;}
    else if(IS(IRON)){base=vec3(.36,.355,.35);dark=vec3(.060,.052,.047);h=slope(hit1,t,2.4,1.,0.,vec2(0.));lo=.10;hi=.92;r0=.30;r1=.55;loss=.35;}
    else if(IS(LATTICE)){base=vec3(.910,.760,.425);dark=vec3(.22,.13,.06);h=slope(hit1,t,2.4,.35,0.,vec2(0.));}
    else if(IS(GOLD)){base=vec3(1.,.766,.336);dark=vec3(.05,.05,.055);h=slope(hit1,t,2.4,.35,0.,vec2(0.));}
    else if(IS(BIDRI)){base=vec3(.972,.955,.910);dark=vec3(.02,.02,.022);h=slope(hit1,t,2.4,.35,0.,vec2(0.));}
    else if(IS(SILVER)){base=vec3(.972,.955,.910);dark=vec3(.30,.27,.24);h=slope(hit1,t,2.4,.35,0.,vec2(0.));lo=.55;hi=1.;r0=.17;r1=.38;}
    else if(IS(VAULT)){base=vec3(.25,.235,.235);dark=vec3(.035,.034,.038);h=slope(hit1,t,6.,1.,0.,vec2(0.));lo=.12;hi=1.25;r0=.24;r1=.52;loss=.30;}
    else{base=vec3(.25,.252,.268);dark=vec3(.034,.035,.040);h=slope(hit1,t,6.,1.,0.,vec2(0.));lo=.20;hi=1.25;r0=.20;r1=.46;loss=.25;}
    float keep=1.-rim*.85;
    s=h.xy*keep+r.xy;var=h.z*keep*keep+r.z;
    float dirt=big.g*.62+mid.r*.38;
    if(IS(COPPER)||IS(IRON)||IS(VERDIGRIS)||KIND>=8)dirt+=(h.w-.42)*.55;
    float ft=foot(t,2048.),lb=max(ft-2.868,0.),lm=max(ft-.39,0.),lost=.3844*vg(lb)+.1444*vr(lm)+(IS(COPPER)||IS(IRON)||IS(VERDIGRIS)||KIND>=8?.3025*vh(max(ft+(KIND>=8?-1.585:-.263),0.)):0.);
    float m=film(dirt,lo,hi,lost)*(1.-rim*.75);
    base=mix(base,dark,m);rough=mix(r0,r1,m)+(mid.b-.5)*.05;metal=1.-m*loss;
    if(IS(SILVER)){
      vec2 q=vec2(t.x/huntAt.x+.5,(t.y-huntAt.z)/huntAt.y);
      if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){
        vec4 g=textureLod(huntS,q,max(foot(t,4096./huntAt.x)-.4,2.8));vec3 c=texture(pattern,q).rgb;
        float fade=ramp(e,.24,.42);
        vec4 b=slope(hit1,t,.62,1.,0.,vec2(0.));
        steep=ramp(length(g.xy)*fade,.22,.80);s+=g.xy*fade+b.xy*c.b*1.1;var+=(g.z-dot(g.xy,g.xy))*fade+b.z*c.b*c.b*1.21;
        float old=max(c.r*.95,c.b*(.62+b.w*.30))*(1.-c.g*.8);
        base=mix(base,vec3(.055,.050,.052),old);rough=mix(rough+.10,.46,old);
      }else rough+=.10;
    }
    if(IS(VERDIGRIS)){
      float g=film(big.r*.6+mid.g*.4,.52,.72,.36*vr(lb)+.16*vg(lm));
      base=mix(base,mix(vec3(.075,.20,.145),vec3(.20,.36,.27),mid.r),g);rough=mix(rough,.82,g);metal*=1.-g*.97;
    }
    if(IS(BIDRI)||IS(GOLD)){
      vec3 c=texture(pattern,vec2(t.x/8.6+.5,t.y/10.6)).rgb;
      vec3 inlay=IS(GOLD)?vec3(1.,.766,.336):vec3(.972,.955,.910);
      base=mix(vec3(.022,.021,.022),mix(inlay,dark,m),max(c.r,rim));
      base=mix(base,vec3(.910,.760,.425),c.g);
      float on=max(max(c.r,c.g),rim);
      metal=on;rough=mix(.42,.16,on);
    }
  }else if(IS(KERB)||IS(CLAPPER)||IS(LANTERN)){
    vec4 mid=texture(stain,place(t,.9,1.1,vec2(0.)));vec4 r=slope(rub,t,.5,1.,0.,vec2(0.));
    float m=film(mid.g,.42,1.08,.02);
    base=mix(IS(KERB)?vec3(.850,.640,.410):vec3(.910,.760,.425),vec3(.20,.12,.06),m);
    rough=IS(LANTERN)?.2:mix(.13,.36,m);s=r.xy;var=r.z;
  }else if(IS(PLINTH)){
    vec4 mid=texture(stain,place(t,1.1,.4,vec2(0.)));vec4 r=slope(rub,t,.5,1.,0.,vec2(0.));
    float m=ramp(mid.g,.1,1.3);
    base=mix(vec3(.205,.172,.135),vec3(.115,.094,.074),m);rough=mix(.27,.36,m)*(N.y>.9?.6:1.);s=r.xy;var=r.z;
  }else if(IS(SAND)){
    vec4 fine=texture(stain,place(t,.31,1.4,vec2(0.))),g=texture(stain,place(t,.043,.9,vec2(0.)));
    vec4 q=texture(plate,t/8.84+.5),k=slope(hit1,t,.115,.9,0.,vec2(0.)),b=slope(hit1,t,2.4,.5,0.,vec2(0.));
    float ft=foot(t,2048.),cover=film(q.b+(g.g-.5)*.42+(k.w-.5)*.55,.30,.52,.176*vg(ft+4.54)+.3025*vh(ft+4.12));
    float r=length(t),wob=r+(fine.r-.5)*.012,bright=ramp(wob,2.02,2.05)*(1.-ramp(wob,3.95,3.98));
    vec4 lines=texture(stain,vec2(r/.093,.37));
    float old=ramp(fine.g*.88+lines.g*.12,.40,1.25);
    vec3 shine=mix(vec3(.90,.73,.50),vec3(.60,.42,.25),old),black=mix(vec3(.060,.046,.038),vec3(.25,.185,.13),ramp(b.w,.45,.95));
    float keep=1.-bright*.82;
    s=mix(b.xy*keep,(q.xy-.5)*4.+k.xy,cover);var=mix(b.z*keep*keep,k.z,cover);
    base=mix(mix(black,shine,bright),mix(vec3(.42,.33,.22),vec3(.70,.60,.45),g.r),cover);
    metal=1.-cover;rough=mix(mix(.36,.17+lines.r*.05,bright),.92,cover);
    aniso=.92*bright*(1.-cover);
  }else{
    vec4 mid=texture(stain,place(t,1.7,.4,vec2(0.))),fine=texture(stain,place(t,.31,1.4,vec2(0.)));
    base=mix(vec3(.007,.007,.008),vec3(.024,.023,.022),mid.g*fine.r);rough=.10+mid.r*.12;metal=0.;
    if(IS(STONE)){
      float r=length(t),a=atan(t.x,t.y);
      #define NEAR(v,step) abs(fract((v)/(step)+.5)-.5)
      float ray16=NEAR(a,2.*PI/16.)*2.*PI/16.*r,ray48=NEAR(a+.0654498,2.*PI/48.)*2.*PI/48.*r;
      float brass=min(min(abs(r-4.86)-.005,abs(r-9.72)-.005),ray16-.0035),joint=min(min(ray48,abs(r-6.45)),abs(r-8.10))-.0011;
      float w=max(length(fwidth(t))*.5,1e-4);
      float in1=clamp(.5-brass/w,0.,1.)*min(1.,.007/w),in2=clamp(.5-joint/w,0.,1.)*min(1.,.0022/w);
      base=mix(base,vec3(.002),in2);rough=mix(rough,.8,in2);
      base=mix(base,vec3(.80,.62,.33),in1);metal=in1;rough=mix(rough,.20,in1);
    }
  }
  vec3 nn=normalize(N-s.x*U-s.y*V);
  float nv=clamp(dot(nn,v),.03,1.);
  vec3 r=reflect(-v,nn);
  var+=bent;
  float own=rough*rough*rough*rough,a=sqrt(own+var);
  #ifdef SOFT
  tail=own/(own+var);
  #endif
  float up=dot(r,N);vec3 again=vec3(1.);if(up<0.){r=normalize(r-2.*N*up);again=mix(vec3(1.),base*.92,metal*ramp(-up,0.,.06));}
  if(abs(r.y)<4e-4)r.y=4e-4;
  float re=sqrt(a);
  vec2 ab=split(re,nv);
  float ess=ab.x+ab.y;
  vec3 L;
  float way=trace(p,r,
  #ifdef SHARP
  0.,a);
  #else
  3.,a);
  #endif
  L=env(p,r,a,way,1.);
  L=mix(mix(L,dusk(r.y)*skyP,gap)*(1.-.9*shut),vec3(.105,.084,.050)*(.42+.95*deep),face);
  #ifdef BOUNCE
  if(ground*(1.-gap-face)>.01){
    float stop=solid,part=ground*(1.-gap-face);
    vec3 X=p+r*way,r2=vec3(r.x,-r.y,r.z),k=X-C[0];
    float c=max(-r.y,.02),ck=clamp(abs(k.y)/length(k),.02,1.);
    vec2 f1=split(.40,c),f2=split(.40,ck);float F=.04*f1.x+f1.y,G=.04*f2.x+f2.y,a2=sqrt(a*a+.0007),w2=trace(X+vec3(0.,.002,0.),r2,3.,a2);
    L=mix(L,L*min(F/G,1.)+max(F-G,0.)*env(X,r2,a2,w2,1.),part);
    solid=stop;
  }
  #ifdef PLATE
  if(pan>.01){
    float stop=solid,part=pan*.6;vec3 X=p+r*way,r2=vec3(r.x,-r.y,r.z);float a2=sqrt(a*a+.02),w2=trace(X+vec3(0.,.002,0.),r2,3.,a2);
    L=mix(L,vec3(.66,.49,.31)*env(X,r2,a2,w2,1.),part);solid=stop;
  }
  #endif
  #endif
  #ifdef SHARP
  vec4 st=statues(p,r,a,solid<1e4?solid:way,distance(eye,p));L=L*(1.-st.a)+st.rgb;veil=st.a;
  #endif
  L*=again;
  #ifdef CLOSE
  vec2 th=thing(p,r,a);
  if(th.x>.004)L=mix(L,env(p,r,a,th.y,0.),th.x);
  #endif
  #ifdef TOP
  if(mirror<.5&&topOn>.5&&N.y>.9&&p.y>plane-.012){vec4 q=pool(v,nn,normalize(vec3(v.x,0.,v.z)+vec3(1e-5,0.,0.)),min(a,.6),a);L=mix(L,q.rgb,q.a);}
  #endif
  #ifdef FLOOR
  vec3 ax=normalize(vec3(v.x,0.,v.z)+vec3(1e-5,0.,0.));vec2 al=vec2(a);
  if(aniso>0.){float asp=sqrt(1.-.9*aniso);ax=normalize(vec3(p.x,0.,p.z));al=vec2(min(a/asp,.6),a*asp);}
  vec4 q=pool(v,nn,ax,al.x,al.y);
  L=mix(L,q.rgb,q.a)+flameI*rows(p,v,nn,ax,r,al,1e5,q.a);
  #elif defined(ROWS)
  L+=flameI*rows(p,v,nn,abs(nn.y)<.95?cross(vec3(0.,1.,0.),nn):vec3(1.,0.,0.),r,vec2(a),solid,1.);
  #endif
  if(IS(SILVER)&&steep>0.){vec3 r0=reflect(-v,N);L=mix(L,mix(textureLod(R0,r0,5.).rgb,textureLod(R0,normalize(r0+nn),5.4).rgb,.5)*.8,steep*.88);}
  vec3 sm=(base*ab.x+ab.y)*(1.+base*(1./max(ess,.2)-1.));
  float sd=f0*ab.x+ab.y;
  vec3 D;
  #ifdef BAKED
  D=texture(light0,t*lightAt.xy+lightAt.zw).rgb;
  #else
  D=around(p,nn);
  #endif
  vec3 c=metal*sm*L+(1.-metal)*(base*D*(1.-sd)+sd*L);
  #ifdef STARS
  {
    vec3 l=vec3(0.,5.56,0.)-p;float d2=dot(l,l);l/=sqrt(d2);
    float k=textureLod(cookie,vec2(atan(-l.x,l.z)/(2.*PI)+.5,-asin(l.y)/PI*2.),0.).r;
    if(l.y<0.&&k>.003)c+=light(starC*(starI*k*ramp(-l.y,.004,.05)/d2),l,v,nn,nv,base,metal,a,ess);
  }
  #endif
  o=give(c*expose,mirror,p.y);
}`;
