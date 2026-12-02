import layouts from '../../assets/side/sea-charts/outcrops.json' with {type:'json'};

// World-space shore contacts. Each pair sits on two surveyed ledges with open water in between.
const sites=[
  {scale:1.19, banks:[[10081,4322],[10964,4367]], inlet:[10872,4665], shelf:[1268,1929]},
  {scale:1.28, banks:[[11842,5296],[12731,5490]], inlet:[12639,5713], shelf:[1183,3144]},
  {scale:1.16, banks:[[11044,7457],[11909,7363]], inlet:[11817,7737], shelf:[1548,3552]},
  {scale:1.28, banks:[[6443,8316],[7400,8457]], inlet:[7308,8734], shelf:[1109,4547]},
  {scale:1.3, banks:[[10579,13846],[11555,14012]], inlet:[11463,14286], shelf:[2996,2496]}
];

export function chartOutcrops(region,material){
  const site=sites[region], pieces=[],solids=[];
  function place(frame,[x,y],scale){
    const art=layouts[region][frame], project=ring=>ring.map(([u,v])=>({x:x+u*scale,y:y+v*scale}));
    pieces.push({x,y,w:art.w*scale,h:art.h*scale,sx:art.sx,sw:art.w,sh:art.h});
    for(const [shell,...pores] of art.polys){
      solids.push({shape:'polygon',kind:'solid',painted:true,material,points:project(shell),holes:pores.map(project)});
    }
  }
  site.banks.forEach((p,frame)=>place(frame,p,site.scale));
  place(0,site.shelf,.79);
  const [x,y]=site.inlet;
  return {pieces,solids,inlet:{x,y}};
}

export function coveSide(terrain,inlet,sign,clearance){
  let x=inlet.x;
  for(let offset=16;offset<=225;offset+=16){
    const sample=inlet.x+sign*offset;
    if(terrain.contains(sample,inlet.y,clearance,2))break;
    x=sample;
  }
  return {x,y:inlet.y};
}
