import skinUrl from '../../../assets/side/v3/hud-skin.avif';
const image=typeof Image==='function'?new Image():null;
if(image)image.src=skinUrl;
const slots={shell:0,paper:1,ring:2,needle:3,bite:4,dash:5,song:6,skill:7};
function source(key){
  if(!image?.naturalWidth)return null;
  const col=slots[key]%4,row=slots[key]>>2,w=image.naturalWidth/4,h=image.naturalHeight/2;
  return [col*w+w*.06,row*h+h*.06,w*.88,h*.88];
}
export function icon(c,key,x,y,w,h=w){
  const src=source(key);if(!src)return false;
  c.drawImage(image,...src,x,y,w,h);return true;
}
export function nineSlice(c,key,x,y,w,h){
  const src=source(key);if(!src)return;
  const [sx,sy,sw,sh]=src,b=Math.min(15,w*.2,h*.28),border=.22;
  const xx=[0,b,w-b,w],yy=[0,b,h-b,h],ss=[0,border,1-border,1];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    c.drawImage(image,sx+sw*ss[i],sy+sh*ss[j],sw*(ss[i+1]-ss[i]),sh*(ss[j+1]-ss[j]),
      x+xx[i],y+yy[j],xx[i+1]-xx[i],yy[j+1]-yy[j]);
  }
}
