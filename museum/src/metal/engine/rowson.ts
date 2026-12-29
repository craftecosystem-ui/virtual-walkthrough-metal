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
`
