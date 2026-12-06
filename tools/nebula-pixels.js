// Authoring-only nebula pixels. This module is never loaded by the application.
export async function runPixelTask({ kind, size, ornament }) {
  const yieldTask = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));
  const colors = new Uint8ClampedArray(size*size*4);
  const fract=x=>x-Math.floor(x), hash=(x,y)=>fract(Math.sin(x*127.1+y*311.7)*43758.5453), lerp=(a,b,t)=>a+(b-a)*t;
  const noise=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y);let fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);return lerp(lerp(hash(ix,iy),hash(ix+1,iy),fx),lerp(hash(ix,iy+1),hash(ix+1,iy+1),fx),fy);};
  const fbm=(x,y)=>{let value=0,amplitude=.5;for(let i=0;i<4;i++){value+=noise(x,y)*amplitude;x=x*2.03+3.2;y=y*2.03+3.2;amplitude*=.5;}return value;};
  for(let y=0;y<size;y++) {
    for(let x=0;x<size;x++) {
      const px=(x/size-.5)*2,py=y/size-.5,cloud=fbm(px*7,py*7),mix=fbm(px*4,py*4);
      const ribbon=Math.exp(-(((py+.18*Math.sin(px*4))*4.2)**2)),t=Math.min(1,Math.max(0,(Math.hypot(px,py)-.15)/.85));
      const vignette=1-.4*t*t*(3-2*t),i=(y*size+x)*4;
      colors[i]=(1+(12+mix*21)*cloud*ribbon)*vignette;colors[i+1]=(2+(22-mix*10)*cloud*ribbon)*vignette;colors[i+2]=(4+(49-mix*8)*cloud*ribbon)*vignette;colors[i+3]=255;
    }
    if(y%16===15) await yieldTask();
  }
  return {colors};
}
