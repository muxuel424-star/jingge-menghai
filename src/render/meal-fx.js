const TAU=Math.PI*2;
export function drawMeal(c,e,u){
  c.save();c.translate(e.mouthX,e.mouthY);c.rotate(e.angle);
  c.strokeStyle=e.golden?'#ffe28a':'#b8fff2';c.fillStyle=e.golden?'#ffe28a':'#e3fff9';c.lineWidth=2;
  if(e.tier===0){
    for(let i=0;i<3;i++){
      const x=(1-u)*(20+i*9),y=(i-1)*12*(1-u);
      c.beginPath();c.ellipse(x,y,5,2.5,0,0,TAU);c.moveTo(x+3,y);c.lineTo(x+9,y-4);c.lineTo(x+9,y+4);c.fill();
    }
  }else if(e.tier===1){
    const sep=8*(1-u);
    for(const side of [-1,1]){c.beginPath();c.moveTo(-8,side*sep);c.quadraticCurveTo(8,side*(sep+9),22,side*sep);c.stroke();}
    for(let i=0;i<4;i++){c.beginPath();c.arc(8+i*5,5-i*3-u*16,1.6+i*.4,0,TAU);c.stroke();}
  }else{
    for(let i=0;i<6;i++){
      const a=i*TAU/6+.2,rad=10+u*(e.tier===3?66:44),x=Math.cos(a)*rad,y=Math.sin(a)*rad;
      c.save();c.translate(x,y);c.rotate(a+u*1.4);c.beginPath();c.moveTo(-5,0);c.quadraticCurveTo(-1,-6,6,0);c.quadraticCurveTo(0,5,-5,0);c.fill();c.restore();
    }
  }
  if(e.combo>0&&e.combo%5===0&&u<.5){
    c.strokeStyle='#ffe18c';c.lineWidth=3*(1-u);
    for(let i=0;i<7;i++){c.beginPath();c.ellipse(0,0,20+u*125,12+u*70,0,i*.9+.1,i*.9+.65);c.stroke();}
  }
  c.restore();
}
