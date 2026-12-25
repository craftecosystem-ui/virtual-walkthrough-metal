export const WVERT = `
in vec3 P,N;in vec4 U;in vec2 T;in float E;
uniform mat4 VP;uniform vec4 pose;
uniform sampler2D see;uniform int seeW;
out vec3 p,n;out vec4 u;out vec2 t;
flat out int id;out vec4 h0,h1;out float h2;
vec3 turn(vec3 q){float c=cos(pose.w),s=sin(pose.w);return vec3(c*q.x+s*q.z,q.y,c*q.z-s*q.x);}
void main(){
  p=turn(P)+pose.xyz;n=turn(N);u=vec4(turn(U.xyz),U.w);t=T;
  int k=gl_VertexID*3;
  #define TX(i) texelFetch(see,ivec2((k+i)%seeW,(k+i)/seeW),0)
  h0=TX(0);h1=TX(1);h2=TX(2).x;
  gl_Position=VP*vec4(p,1.);
}`;

export const WORK = `
in vec3 p,n;in vec4 u;in vec2 t;in vec4 h0,h1;in float h2;
uniform vec3 eye;uniform float clipY,mirror,expose;uniform vec4 pose;
uniform sampler2D colour,rms,relief,vis0,vis1;
uniform vec3 spotP[6],spotD[6],spotC[6];uniform vec2 spotK[6];
out vec4 o;
float sh(vec3 d){
  return .282095*h0.x+.488603*(h0.y*d.y+h0.z*d.z+h0.w*d.x)+1.092548*(h1.x*d.x*d.y+h1.y*d.y*d.z+h1.w*d.x*d.z)+.315392*h1.z*(3.*d.z*d.z-1.)+.546274*h2*(d.x*d.x-d.y*d.y);
}
float shc(vec3 d){
  return .282095*h0.x+.6667*.488603*(h0.y*d.y+h0.z*d.z+h0.w*d.x)+.25*(1.092548*(h1.x*d.x*d.y+h1.y*d.y*d.z+h1.w*d.x*d.z)+.315392*h1.z*(3.*d.z*d.z-1.)+.546274*h2*(d.x*d.x-d.y*d.y));
}
void main(){
  if(p.y<clipY)discard;
  vec3 N=normalize(n),v=normalize(eye-p);
  vec3 base=texture(colour,t).rgb,q=texture(rms,t).rgb;
  float rough=clamp(q.r,.04,1.),metal=q.g,var=0.;
  vec3 nn=N;
  #ifdef RELIEF
  vec3 m=texture(relief,t).xyz*2.-1.;float l=length(m);
  vec3 U=normalize(u.xyz-N*dot(N,u.xyz)),V=cross(N,U)*u.w;
  nn=normalize(U*m.x+V*m.y+N*m.z);var=max(2.*(1.-l)-.012,0.);
  #endif
  float nv=dot(nn,v);if(nv<.02){nn=normalize(nn+v*(.02-nv));nv=.02;}
  vec3 r=reflect(-v,nn);
  float a=min(sqrt(rough*rough*rough*rough+var),1.),re=sqrt(a);
  float cs=cos(pose.w),sn=sin(pose.w);
  #define LOCAL(d) vec3(cs*(d).x-sn*(d).z,(d).y,cs*(d).z+sn*(d).x)
  float so=clamp(sh(LOCAL(r))*1.06-.03,0.,1.),ao=clamp(shc(LOCAL(nn)),0.,1.);
  so*=smoothstep(-.25,.05,dot(r,N));
  vec2 ab=split(re,nv);float ess=ab.x+ab.y;
  vec3 sm=(base*ab.x+ab.y)*(1.+base*(1./max(ess,.2)-1.));float sd=.04*ab.x+ab.y;
  vec3 amb=around(p,nn),L=env(p,r,a,trace(p,r,3.,a),0.);
  vec3 self=base*amb*(.35+.65*ao);
  L=L*so+self*(1.-so);
  vec3 c=metal*sm*L+(1.-metal)*(base*amb*ao*(1.-sd)+sd*L);
  vec4 s0=texture(vis0,t);
  #if SPOTS>4
  vec4 s1=texture(vis1,t);
  #endif
  for(int i=0;i<SPOTS;i++){
    vec3 to=spotP[i]-p;float d2=dot(to,to);to/=sqrt(d2);
    float nl=dot(nn,to);if(nl<=0.)continue;
    float cone=clamp((dot(-to,spotD[i])-spotK[i].x)*spotK[i].y,0.,1.);cone=cone*cone*(3.-2.*cone);
    float sha=i<4?s0[i]:
    #if SPOTS>4
    s1[i-4];
    #else
    1.;
    #endif
    c+=light(spotC[i]/d2*cone*sha,to,v,nn,nv,base,metal,a,ess);
  }
  o=give(c*expose,mirror,p.y);
}`;

export const FLAMEV = `
in vec3 P;in vec4 Q;uniform mat4 VP;out float y;out vec3 p,n;
void main(){n=vec3(P.x,.0012,P.z);vec3 q=P*Q.w;p=q+Q.xyz+vec3(0.,.017*Q.w,0.);y=P.y/.038;gl_Position=VP*vec4(p,1.);}`;
export const FLAME = `
in float y;in vec3 p,n;uniform vec3 eye;uniform float expose,clipY,mirror,power;uniform vec3 tint;out vec4 o;
void main(){
  if(p.y<clipY)discard;
  if(mirror>0.){o=vec4(tint*power,mirror>1.5?1.:p.y);return;}
  vec3 v=normalize(eye-p);float f=clamp(abs(dot(normalize(n),v)),0.,1.);
  float b=ramp(y,.03,.24)*(1.-ramp(y,.50,1.)*.8)*(.30+.70*f);
  vec3 c=mix(vec3(1.,.34,.07)*3.,vec3(1.,.80,.46)*26.,b*b);
  c=mix(vec3(.10,.22,.9)*1.2,c,ramp(y,.0,.16));
  o=vec4(squeeze(c),1.);
}`;
export const BOWLV = `
in vec3 P,N;in vec4 Q;uniform mat4 VP;out vec3 p,n;out vec4 u;out vec2 t;out float e;
void main(){p=P*Q.w+Q.xyz;n=N;u=vec4(1.,0.,0.,1.);t=P.xz+Q.xz;e=1.;gl_Position=VP*vec4(p,1.);}`;
export const PANE = `
in vec3 p,n;in vec4 u;in vec2 t;in float e;uniform float expose,clipY,mirror,power;uniform vec3 tint;out vec4 o;
void main(){o=give(tint*power*expose,mirror,p.y);}`;
export const SKYV = `
out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(q,.9999999,1.);}`;
export const SKY = `
in vec2 q;uniform mat4 back;uniform vec3 eye;uniform float expose,power,mirror;out vec4 o;
void main(){
  vec4 a=back*vec4(q,1.,1.);vec3 d=normalize(a.xyz/a.w-eye);if(mirror>0.)d.y=-d.y;
  o=give(dusk(d.y)*power*expose,mirror,25.);
}`;

export const FULL = `
out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0.,1.);}`;
export const BRIGHT = `
in vec2 q;uniform sampler2D src;uniform vec2 px;uniform float first;uniform vec3 flameE;out vec4 o;
vec3 get(vec2 k){vec4 c=texture(src,k);return first>0.?min(c.rgb/max(1.-max(c.r,max(c.g,c.b)),.004),vec3(60.))*(1.-c.a)+flameE*c.a:c.rgb;}
void main(){
  vec3 a=get(q)*4.;
  a+=get(q+px*vec2(-1.,-1.))+get(q+px*vec2(1.,-1.))+get(q+px*vec2(-1.,1.))+get(q+px*vec2(1.,1.));
  o=vec4(a/8.,1.);
}`;
export const SPREAD = `
in vec2 q;uniform sampler2D src;uniform vec2 px;out vec4 o;
void main(){
  vec3 a=texture(src,q+px*vec2(-2.,0.)).rgb+texture(src,q+px*vec2(2.,0.)).rgb+texture(src,q+px*vec2(0.,2.)).rgb+texture(src,q+px*vec2(0.,-2.)).rgb;
  a+=2.*(texture(src,q+px*vec2(-1.,1.)).rgb+texture(src,q+px*vec2(1.,1.)).rgb+texture(src,q+px*vec2(1.,-1.)).rgb+texture(src,q+px*vec2(-1.,-1.)).rgb);
  o=vec4(a/12.,1.);
}`;
export const FILM = `
in vec2 q;uniform sampler2D src,glow;uniform sampler3D lut;uniform float bloom,edge,grain;uniform vec2 px;out vec4 o;
void main(){
  vec3 c=texture(src,q).rgb;c/=max(1.-max(c.r,max(c.g,c.b)),.0008);
  c=mix(c,texture(glow,q).rgb,bloom);
  vec2 k=(q-.5)*vec2(px.y/px.x,1.);c*=1.-edge*dot(k,k);
  vec3 x=(log2(max(c,1e-6))+12.)/21.;
  vec3 d=texture(lut,(clamp(x,0.,1.)*47.+.5)/48.).rgb;
  float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
  o=vec4(d+g*grain/255.,1.);
}`;
