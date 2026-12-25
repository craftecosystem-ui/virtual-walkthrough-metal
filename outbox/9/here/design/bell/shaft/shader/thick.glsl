#ifdef THICK
uniform vec2 uThick;
float metalAt(vec2 p,vec2 gx,vec2 gy){return (textureGrad(uColour,p*uTile,gx,gy).a-.5)*2.*uThick.y;}
bool through(vec2 p,vec2 slope,float far,vec2 gx,vec2 gy,out vec2 hit,out float depth){
  float run=length(slope),s=0.,end=uThick.x*run;vec2 way=slope/max(run,1e-5);hit=p;depth=0.;
  if(far<=0.||run<.02)return false;
  for(int i=0;i<9;i++){
    float d=-metalAt(p+way*s,gx,gy);
    if(d<.0007){hit=p+way*s;depth=s/run;return depth<uThick.x*far;}
    s+=max(d,.0009);if(s>end*far)return false;
  }
  hit=p+way*s;depth=s/run;return true;
}
vec2 sideOf(vec2 p,vec2 gx,vec2 gy){const float e=.002;vec2 g=vec2(metalAt(p+vec2(e,0.),gx,gy)-metalAt(p-vec2(e,0.),gx,gy),metalAt(p+vec2(0.,e),gx,gy)-metalAt(p-vec2(0.,e),gx,gy));return -g/max(length(g),1e-5);}
#endif
