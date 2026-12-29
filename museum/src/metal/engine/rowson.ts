/** What the rows of lamps in the two halls of the Lamp throw on a place: `N` as the thing is built, `n` with its relief. The pictures are made in rows.ts. On the walls themselves the fine one counts. */
export const ROWS_ON = `uniform highp sampler3D uRows;uniform highp sampler2DArray uRowsWall;uniform vec3 uRowsTone;
vec3 rowsOn(vec3 p,vec3 N,vec3 n){float y=p.y-56.,d=length(p.xz),x=abs(p.x),z=abs(p.z),a=atan(x,z);if(a>.2131||y<-.3||y>8.3||d<11.25||z>22.7)return vec3(0.);
  vec3 s=vec3(p.x<0.?-1.:1.,1.,p.z<0.?-1.:1.),m=n*s,M=N*s,at=vec3((d-11.3)/11.4,a/.191986,y/7.8);vec4 V=textureLod(uRows,clamp(at,0.,1.)*vec3(39./40.,13./14.,29./30.)+vec3(.5/40.,.5/14.,.5/30.),0.);
  float e=max(dot(m,V.xyz),0.)+.22*max(V.w-length(V.xyz),0.),side=smoothstep(.10,.03,abs(.190809*z-.981627*x))*smoothstep(.6,.95,dot(M.xz,vec2(-.981627,.190809))),front=smoothstep(.06,.02,abs(21.05-z))*smoothstep(.6,.95,-M.z);
  if(side+front>0.){vec2 of=front>side?vec2(x/4.5,1.):vec2(at.x,0.);e=mix(e,textureLod(uRowsWall,vec3(clamp(vec2(of.x,at.z),0.,1.)*vec2(207./208.,159./160.)+vec2(.5/208.,.5/160.),of.y),0.).r*max(1.+(dot(m,M)-1.)*2.,.2),max(side,front));}
  return uRowsTone*(e*(1.-.75*smoothstep(21.1,21.5,z))*(1.-smoothstep(.1935,.2131,a)));}
`
