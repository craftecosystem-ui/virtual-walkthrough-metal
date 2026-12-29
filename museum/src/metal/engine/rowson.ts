/** What the rows of lamps in the two halls of the Lamp throw on a place: `N` as the thing is built, `n` with its relief. The pictures are made in rows.ts. On the walls themselves the fine one counts. */
export const ROWS_ON = `uniform highp sampler3D uRows;uniform highp sampler2DArray uRowsWall;uniform vec3 uRowsTone;
vec3 rowsOn(vec3 p,vec3 N,vec3 n){float y=p.y-56.,d=length(p.xz),x=abs(p.x),z=abs(p.z),a=atan(x,z);if(a>.2131||y<-.3||y>8.3||d<11.25||z>22.7)return vec3(0.);
  vec3 s=vec3(p.x<0.?-1.:1.,1.,p.z<0.?-1.:1.),m=n*s,M=N*s,at=vec3((d-11.3)/11.4,a/.191986,y/7.8);vec4 V=textureLod(uRows,clamp(at,0.,1.)*vec3(39./40.,13./14.,29./30.)+vec3(.5/40.,.5/14.,.5/30.),0.);
  float e=max(dot(m,V.xyz),0.)+.22*max(V.w-length(V.xyz),0.),side=(1.-smoothstep(.03,.10,abs(.190809*z-.981627*x)))*smoothstep(.6,.95,dot(M.xz,vec2(-.981627,.190809))),front=(1.-smoothstep(.02,.06,abs(21.05-z)))*smoothstep(.6,.95,-M.z);
  if(side+front>0.){vec2 of=front>side?vec2(x/4.5,1.):vec2(at.x,0.);e=mix(e,textureLod(uRowsWall,vec3(clamp(vec2(of.x,at.z),0.,1.)*vec2(207./208.,159./160.)+vec2(.5/208.,.5/160.),of.y),0.).r*max(1.+(dot(m,M)-1.)*2.,.2),max(side,front));}
  return uRowsTone*(e*(1.-.75*smoothstep(21.1,21.5,z)*step(1.75,x))*(1.-smoothstep(.1935,.2131,a)));}
/* What a polished floor shows of the lit walls: r goes from p to the nearest of them. Bright is only what the lamps light; the bare wall is in the picture of the room. */
vec3 rowsMirror(vec3 p,vec3 r){float d0=length(p.xz);if(p.y>56.1||d0<11.25||abs(p.z)>21.1||atan(abs(p.x),abs(p.z))>.193)return vec3(0.);
  float h=p.z<0.?-1.:1.;vec2 q=vec2(p.x,p.z*h),g=vec2(r.x,r.z*h);float far=1e3;bool front=false;
  for(int i=0;i<2;i++){float e=i==0?1.:-1.,den=.981627*g.x*e-.190809*g.y;if(den>1e-4)far=min(far,(.190809*q.y-.981627*q.x*e)/den);}
  if(g.y>1e-4){float t=(21.05-q.y)/g.y;if(t<far){far=t;front=true;}}
  vec2 w=q+g*far;float y=p.y-56.+r.y*far,d=length(w),top=7.6-max(d-14.5,0.)*.72,on=(1.-smoothstep(top-.3,top,y))*smoothstep(11.2,11.6,d);if(on<=0.||(front&&abs(w.x)<1.72))return vec3(0.);
  if(front)on*=smoothstep(.72,.9,length(vec2(abs(w.x)-2.9,max(y-1.45,0.))));else on*=1.-(1.-smoothstep(1.45,1.7,abs(d-17.05)))*(1.-smoothstep(3.1,3.4,y));
  float e=textureLod(uRowsWall,vec3(front?abs(w.x)/4.5:(d-11.3)/11.4,y/7.8,front?1.:0.),0.).r;return vec3(.05,.20,.13)*(uRowsTone.r*e*on);}
`
