import { VIEW } from '../../data/render.js';

// Distant silhouettes sit across the channel. Breaks in the land leave open
// horizon between the islands, including on the long sweep after a breach.
const coasts = [
  {
    far:'#6c9a94', near:'#3c7370', lit:'#a5cba5',
    profile:'M0 1 Q18 -5 39 -8 Q56 -12 62 -35 Q67 -54 77 -53 Q88 -53 90 -39 L96 -23 Q102 -18 107 -32 Q113 -49 124 -46 Q135 -42 138 -25 Q152 -10 181 -10 L199 -6 Q212 -10 230 -6 Q243 -4 260 1 Z',
    facet:'M67 -37 Q69 -50 76 -50 L78 -48 Q74 -41 73 -32 L69 -23 Z M112 -32 Q117 -45 123 -43 L125 -40 L116 -28 Z',
  },
  {
    far:'#83917e', near:'#686d5b', lit:'#cfb790',
    profile:'M0 1 L22 -4 L36 -5 L40 -13 L46 -16 L51 -13 L65 -13 L73 -20 L81 -16 L94 -17 L103 -13 L115 -14 L118 -32 L123 -32 L124 -14 L136 -13 L139 -26 L144 -26 L145 -11 L162 -11 L172 -20 L181 -15 L196 -14 L211 -8 L232 -7 L249 -3 L270 1 Z',
    facet:'M40 -12 L45 -15 L50 -12 Z M70 -16 L74 -19 L82 -15 Z M166 -15 L172 -19 L180 -15 Z',
  },
  {
    far:'#8e83ac', near:'#655f8b', lit:'#caaddd',
    profile:'M0 1 L26 -5 L44 -5 L58 -17 L69 -19 L82 -41 L85 -30 L99 -54 L110 -62 L109 -35 L128 -48 L130 -36 L146 -31 L161 -14 L178 -20 L187 -16 L206 -8 L227 -10 L252 1 Z',
    facet:'M85 -28 L100 -52 L108 -59 L101 -32 L98 -37 Z M112 -33 L127 -46 L123 -30 Z M161 -12 L177 -19 L171 -12 Z',
  },
  {
    far:'#6e8381', near:'#4b6565', lit:'#a3a69b',
    profile:'M0 1 Q29 -5 53 -14 L83 -26 L109 -45 L122 -49 L126 -45 L142 -46 L147 -50 L162 -44 L182 -29 L206 -19 L238 -9 L267 -6 L289 1 Z',
    facet:'M57 -13 L107 -44 L121 -48 L112 -39 L92 -28 Z M148 -48 L159 -43 L185 -24 L166 -33 Z',
  },
  {
    far:'#6f839e', near:'#4c637e', lit:'#adbfca',
    profile:'M0 1 L22 -4 L34 -3 L40 -8 L45 -27 L54 -33 L68 -31 L69 -19 L80 -21 L84 -39 L97 -43 L108 -41 L111 -16 L119 -14 L125 -21 L131 -18 L134 -8 L155 -6 L169 1 Z M198 1 L205 -4 L210 -24 L217 -25 L221 -6 L233 -3 L245 1 Z',
    facet:'M44 -16 L47 -27 L54 -30 L58 -29 L53 -23 L50 -11 Z M84 -28 L87 -38 L96 -41 L98 -39 L91 -31 Z',
  },
];
const geometry = new Map();
function shape(region){
  if(!geometry.has(region)){
    const coast=coasts[region];
    geometry.set(region,{land:new Path2D(coast.profile),face:new Path2D(coast.facet)});
  }
  return geometry.get(region);
}

export function drawCoastline(c,g,cam,line,time){
  const region=g.scene.chart;
  if(!coasts[region]||line>VIEW.h+96||line<0)return;
  const coast=coasts[region],{land,face}=shape(region),surface=g.surface;
  const flatLight=surface.weather==='fog'?.54:surface.weather==='storm'?.67:1;
  const night=surface.dayPhase===3;
  c.save();
  for(let layer=0;layer<2;layer++){
    const spacing=layer?546:669,offset=cam.x*(layer?.088:.041)+137*layer;
    const first=Math.floor((offset-475)/spacing),last=Math.ceil((offset+VIEW.w+30)/spacing);
    for(let i=first;i<=last;i++){
      const seed=i*2.54+region*1.91+layer;
      const x=i*spacing-offset+82*Math.sin(seed);
      const scale=(layer?1.05:.78)+.18*Math.cos(seed*1.3);
      const reverse=(i+layer)%2!==0, low=(i%3+3)%3===0;
      c.save();c.translate(x+(reverse?260*scale:0),line+.8);
      c.scale((reverse?-1:1)*scale,(layer?1:.49)*scale*(low?.57:1));
      c.globalAlpha=(layer?.63:.31)*flatLight;
      c.fillStyle=night?'#283b56':layer?coast.near:coast.far;c.fill(land);
      if(layer){
        c.globalAlpha=(night?.13:.38)*flatLight;c.fillStyle=coast.lit;c.fill(face);
        if(region===1||region===3){
          const kiln=region===1,ox=kiln?121:140,oy=kiln?-32:-46;
          c.strokeStyle=kiln?'#abafa1':'#9fa6a5';c.lineCap='round';
          for(let j=0;j<5;j++){
            const u=(time*.105+j/5)%1,xp=ox+u*u*(kiln?17:42);
            const yp=oy-u*(kiln?22:35);
            c.globalAlpha=(1-u)*flatLight*(night?.13:.35);
            c.lineWidth=(kiln?2:4)+u*(kiln?5:11);
            c.beginPath();c.moveTo(xp,yp);c.quadraticCurveTo(xp+2+u*5,yp-1+Math.sin(seed+u*7)*2,xp+4+u*10,yp-3);c.stroke();
          }
        }
      }
      c.restore();
    }
  }
  c.restore();
}
