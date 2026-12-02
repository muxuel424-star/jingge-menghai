// node tools/room-cut-preview.cjs [output.jpg]
const fs = require('node:fs/promises');
const path = require('node:path');
const {openBrowser,project} = require('./browser.cjs');

async function run(){
  const {ROOM_ART,makeDuelRoom}=await import('../src/data/duel-rooms.js');
  const output=path.resolve(process.argv[2]??path.join(project,'artifacts/v3.1验收/首领房切图对照.jpg'));
  const app=await openBrowser({entry:ROOM_ART[0].source});
  try{
    await app.page.route(app.base+'/preview',route=>route.fulfill({contentType:'text/html',body:'<title>Room cuts</title>'}));
    await app.page.goto(app.base+'/preview');
    const jpeg=await app.page.evaluate(async rooms=>{
      const width=720,height=405,margin=16,header=37,row=header+height+margin;
      const canvas=document.createElement('canvas');canvas.width=2*width+3*margin;canvas.height=row*rooms.length;
      const c=canvas.getContext('2d');c.fillStyle='#101d26';c.fillRect(0,0,canvas.width,canvas.height);
      const colors=['#6affc8','#ffe571','#fc90d3','#60d5ff','#ffa08a','#d6a4ff'];
      for(const [i,room] of rooms.entries()){
        const image=new Image();image.src='/'+room.source;await image.decode();
        const top=i*row,original=margin,overlay=width+2*margin;
        c.fillStyle='#e9edf1';c.font='16px sans-serif';c.fillText(room.name+' · '+room.source.split('/').at(-1),original,top+25);
        c.drawImage(image,original,top+header,width,height);
        c.drawImage(image,overlay,top+header,width,height);
        c.fillStyle='rgba(7,13,21,.25)';c.fillRect(overlay,top+header,width,height);
        let legend=overlay;
        for(const [n,[key,points]] of Object.entries(room.cuts).entries()){
          const color=colors[n%colors.length];
          c.strokeStyle=color;c.fillStyle=color+'2e';c.lineWidth=2;c.beginPath();
          for(const [x,y] of points)c.lineTo(overlay+x*width,top+header+y*height);
          c.closePath();c.fill();c.stroke();
          c.fillStyle=color;c.fillRect(legend,top+16,10,10);c.fillText(key,legend+16,top+26);
          legend+=c.measureText(key).width+33;
        }
      }
      return canvas.toDataURL('image/jpeg',.9).split(',')[1];
    },ROOM_ART.map((art,i)=>({...art,name:makeDuelRoom(i).name})));
    await fs.mkdir(path.dirname(output),{recursive:true});await fs.writeFile(output,Buffer.from(jpeg,'base64'));
    console.log(output);
  }finally{await app.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
