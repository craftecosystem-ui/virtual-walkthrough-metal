void main(){
  float t=clamp(q.y,0.,1.),sway=.055*t*t*sin(q.y*7.-uTime*7.3+id*43.)+.03*t*sin(q.y*13.-uTime*12.1+id*91.);
  float x=q.x-sway,r=.163*pow(sin(3.14159*pow(t,.62)),.9)*(1.-.35*t),w=max(fwidth(q.x),1e-4);
  float inside=step(0.,q.y)*step(q.y,1.),deep=1.-clamp(abs(x)/max(r,1e-3),0.,1.),far=smoothstep(.02,.12,w);
  float soft=mix(smoothstep(0.,.42,deep),smoothstep(r+w,r-w,abs(x)),far)*inside;
  vec3 root=vec3(.004,.008,.045),amber=vec3(.30,.105,.022),body=vec3(1.,.60,.19),tip=vec3(.42,.11,.015);
  vec3 c=mix(root,amber,smoothstep(.05,.24,t));c=mix(c,body,smoothstep(.20,.46,t));c=mix(c,tip,smoothstep(.70,1.,t));
  float wick=smoothstep(.022,.010,abs(x))*step(q.y,.13)*inside*(1.-far);
  c*=uFlame.x*mix(.55,1.,deep)*soft;c*=1.-wick;
  vec2 g=vec2(q.x,q.y-.42);float d=length(g),halo=max(1.-d/1.8,0.);
  c+=vec3(1.,.56,.22)*uFlame.y*halo*halo*halo/(1.+d*d*22.);
  o=give(c*k);
}
