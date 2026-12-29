/** What the rows of lamps in the two halls of the Lamp throw on a place: `N` as the thing is built, `n` with its relief. The pictures are made in rows.ts. On the walls that bear the lamps the fine one counts: the side walls, the wall beside the gate, the deep sides of the gate and the wall over it. It also knows the soot over the oldest lamps. */
export const ROWS_ON = `uniform highp sampler3D uRows;uniform highp sampler2DArray uRowsWall;uniform vec3 uRowsTone;float rowsSoot=0.;
vec3 rowsOn(vec3 p,vec3 N,vec3 n){float y=p.y-56.,d=length(p.xz),x=abs(p.x),z=abs(p.z),a=atan(x,z);if(a>.2131||y<-.3||y>8.3||d<11.25||z>22.75)return vec3(0.);
  vec3 s=vec3(p.x<0.?-1.:1.,1.,p.z<0.?-1.:1.),m=n*s,M=N*s,at=vec3((d-11.3)/11.4,a/.191986,y/7.8);vec4 V=textureLod(uRows,clamp(at,0.,1.)*vec3(39./40.,13./14.,29./30.)+vec3(.5/40.,.5/14.,.5/30.),0.);
  float e=max(dot(m,V.xyz),0.)+.22*max(V.w-length(V.xyz),0.),on=0.;vec2 of=vec2(0.);bool deep=z>21.09&&x<1.8;
  if(deep&&M.x<-.6){on=1.-smoothstep(.02,.06,abs(1.72-x));of=vec2((z-21.05)/1.55,2.);}
  else if(deep&&M.z<-.6){on=smoothstep(22.42,22.48,z);of=vec2(x/1.8,3.);}
  else if(M.z<-.9){on=1.-smoothstep(.02,.06,abs(21.05-z));of=vec2(x/4.5,1.);}
  else{on=(1.-smoothstep(.03,.10,abs(.190809*z-.981627*x)))*smoothstep(.6,.95,dot(M.xz,vec2(-.981627,.190809)));of=vec2(at.x,0.);}
  if(on>0.){vec4 w=textureLod(uRowsWall,vec3(clamp(vec2(of.x,at.z),0.,1.)*vec2(159./160.,127./128.)+vec2(.5/160.,.5/128.),of.y),0.);e=mix(e,w.r*max(1.+(dot(m,M)-1.)*2.,.2),on);rowsSoot=w.g*on;}
  return uRowsTone*(e*(1.-smoothstep(.1935,.2131,a)));}
/* What the oil of the two halls shows of the walls, the niches, the vault and the wall of the gate to the gong: the ray r goes from p to the nearest of them, and the light of the rows on that place is read. The colours are those of the skins. */
vec3 rowsMirror(vec3 p,vec3 r){float d0=length(p.xz);if(p.y>56.1||d0<11.25||abs(p.z)>22.6||atan(abs(p.x),abs(p.z))>.193)return vec3(0.);
  const vec3 GREEN=vec3(.05,.20,.13),BRONZE=vec3(.17,.075,.020),NICHE=vec3(.42,.25,.11);float h=p.z<0.?-1.:1.,far=60.;vec2 q=vec2(p.x,p.z*h),g=vec2(r.x,r.z*h);int on=0;
  if(q.y>21.05){if(abs(g.x)>1e-4){far=(1.72*sign(g.x)-q.x)/g.x;on=2;}if(g.y>1e-4){float t=(22.56-q.y)/g.y;if(t<far){far=t;on=3;}}if(g.y<0.){float t=(21.05-q.y)/g.y;if(t<far){far=60.;on=0;}}}
  if(on==0){for(int i=0;i<2;i++){float e=i==0?1.:-1.,den=.981627*g.x*e-.190809*g.y,t=(.190809*q.y-.981627*q.x*e)/den;if(den>1e-4&&t<far){far=t;on=1;}}
    if(g.y>1e-4&&q.y<=21.05){float t=(21.05-q.y)/g.y;if(t<far){float x=abs(q.x+g.x*t);if(x>1.72){far=t;on=4;}else{t=(22.56-q.y)/g.y;x=abs(q.x+g.x*t);far=t;on=3;if(x>1.72){far=(1.72*sign(g.x)-q.x)/g.x;on=2;}}}}
    if(g.y<-1e-4){float t=(11.3-q.y)/g.y;if(t<far){far=t;on=5;}}}
  vec2 w=q+g*far;float y=r.y*far+p.y-56.,x=abs(w.x),d=length(w),top=d<14.5?7.5:max(2.86,7.5-(d-14.5)*.72);
  if(y>top){float t=(top-p.y+56.)/max(r.y,1e-3);t=min(t,far);vec2 u=q+g*t;float e=textureLod(uRows,vec3((length(u)-11.3)/11.4,atan(abs(u.x),abs(u.y))/.191986,min(top,7.4)/7.8),0.).w;return BRONZE*uRowsTone*e*.9;}
  if(on==0)return vec3(0.);if(on==5)return x<1.5&&y<3.?vec3(.05,.045,.05):BRONZE*uRowsTone*textureLod(uRows,vec3(.03,x/11.3/.191986,y/7.8),0.).w*.9;
  float soft=.05+.012*far,open=0.;vec3 there=vec3(0.);
  if(on==3){open=(1.-smoothstep(1.45-soft,1.45+soft,x))*(1.-smoothstep(-soft,soft,y-1.55-.8*(1.-x*x/2.1)));there=vec3(.075,.040,.018)*(.55+.45*smoothstep(0.,1.6,y));}
  if(on==4){open=1.-smoothstep(.8-soft,.8+soft,length(vec2(x-2.9,max(y-1.45,0.)*.87)));float s=1.-smoothstep(.16-soft,.16+soft,abs(x-2.9)-.09*smoothstep(.4,.9,abs(y-.5)*2.));there=NICHE*(.05+.55*smoothstep(.1,1.1,y)*(1.-smoothstep(1.3,2.4,y)))*(1.-.7*s*(1.-smoothstep(.95-soft,.95+soft,y)));}
  if(on==1){open=(1.-smoothstep(1.55-soft,1.55+soft,abs(d-17.05)))*(1.-smoothstep(3.2-soft,3.2+soft,y));there=BRONZE*.12;}
  float u=on==1?(d-11.3)/11.4:on==4?x/4.5:on==2?(w.y-21.05)/1.55:x/1.8,layer=on==1?0.:on==4?1.:on==2?2.:3.;vec4 l=textureLod(uRowsWall,vec3(u,y/7.8,layer),0.);return mix(GREEN*(uRowsTone.r*l.r*(1.-l.g)),there,open);}
`
