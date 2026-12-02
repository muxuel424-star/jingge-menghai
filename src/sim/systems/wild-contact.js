import { wildStretch, wildOutlines, swimBody, swimBend } from '../../data/wild-body.js';

const clamp=(n,low,high)=>Math.max(low,Math.min(high,n));

// Find the nearest opaque edge in the same orientation and swim pose as the
// rendered fish. Distance to its centre is a poor proxy for a 740-unit whale.
export function wildBiteContact(player,fish,time=fish.time) {
  const {spec}=fish, shape=wildOutlines[spec.artKey??fish.key];
  if(!shape)return fish;
  const length=fish.r*wildStretch(spec.form), pitch=clamp(fish.vy/330,-.34,.34);
  const facing=fish.facing??fish.dir, dir=Math.sign(facing||fish.dir);
  const attack=fish.mode==='attack',tell=fish.mode==='tell',recover=fish.mode==='recover';
  const animated=Boolean(spec.damage),body=swimBody(spec.form);
  const phase=time*body.rate+fish.phase+(attack?fish.age*7:0);
  const power=fish.stun>0?.22:attack?1.38:tell?.48:recover?.72:1;
  const pulse=Math.sin(fish.phase+time*4);
  const angle=animated?pitch*dir+Math.sin(phase)*.026:clamp(fish.vy/165,-.32,.32)*fish.dir+pulse*.045;
  const sx=animated?dir*clamp(Math.abs(facing),.13,1)*(attack?1.12:tell?.91:1):fish.dir*(1+pulse*.036);
  const sy=animated?(attack?.94:tell?1.08:1):1-pulse*.025;
  const cosine=Math.cos(angle),sine=Math.sin(angle);
  const width=length*shape.width/Math.max(shape.width,shape.height);
  const height=length*shape.height/Math.max(shape.width,shape.height);
  const aimX=player.x+Math.cos(player.angle??0)*player.r*.55, aimY=player.y+Math.sin(player.angle??0)*player.r*.55;
  const dx=aimX-fish.x,dy=aimY-fish.y,qx=dx*cosine+dy*sine,qy=dy*cosine-dx*sine;
  let ax,ay,nearest=Infinity,nx=qx,ny=qy,inside=false;
  const points=shape.outline;
  for(let n=0;n<=points.length;n+=2){
    const i=n%points.length;
    let x=points[i]*length/100,y=points[i+1]*length/100;
    if(animated){
      if(fish.key==='bellSquid')x=-x;
      const u=clamp(.5+x/width,0,1);
      y+=swimBend(body,phase,u,height,power);
    }
    x*=sx;y*=sy;
    if(n){
      const ex=x-ax,ey=y-ay,span=ex*ex+ey*ey;
      const t=span?clamp(((qx-ax)*ex+(qy-ay)*ey)/span,0,1):0;
      const bx=ax+ex*t,by=ay+ey*t,d=(qx-bx)**2+(qy-by)**2;
      if(d<nearest){nearest=d;nx=bx;ny=by;}
      if((ay>qy)!==(y>qy)&&qx<ax+(qy-ay)*ex/ey)inside=!inside;
    }
    ax=x;ay=y;
  }
  if(inside){nx=qx;ny=qy;}
  const ox=nx*cosine-ny*sine,oy=nx*sine+ny*cosine;
  return {x:fish.x+ox,y:fish.y+oy,prevX:fish.prevX+ox,prevY:fish.prevY+oy,r:0};
}
