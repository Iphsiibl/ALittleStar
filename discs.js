(() => {
  'use strict';
  const { sin, cos, sqrt, abs, min, max, floor, exp, PI } = Math;
  const clamp = v => max(0, min(1, v));
  const blend = (a,b,f) => a + (b-a) * f;
  const smooth = v => (v=clamp(v), v*v*(3-2*v));
  const maps = new Map();
  const random = seed => () => ((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const next = random(8565);
  const grid = Float32Array.from({length:65536},() => next()-.5);
  function noise(x,y) {
    const i=floor(x), j=floor(y), t=i+j*271, u=smooth(x-i), v=smooth(y-j);
    return blend(blend(grid[t&65535],grid[(t+1)&65535],u),
                 blend(grid[(t+271)&65535],grid[(t+272)&65535],u),v);
  }
  function clouds(x,y) {
    return noise(x,y)+.55*noise(x*2.1,y*2.1)+.29*noise(x*4.6,y*4.6)+
      .16*noise(x*9.8,y*9.8)+.09*noise(x*20,y*20);
  }

  // Hand-shaped lowlands on the near side. A little noise breaks up their edges.
  const seas = [
    [-.28,-.47,.335,.275],[-.64,-.21,.19,.4],[-.49,-.28,.23,.155],
    [-.2,-.075,.215,.092],[-.35,.186,.213,.175],[-.54,.14,.14,.2],
    [-.69,.362,.108,.108],[-.76,.023,.148,.215],[-.853,-.14,.091,.154],
    [-.42,-.795,.198,.046],[-.16,-.79,.165,.034],[.037,-.75,.18,.047],
    [.251,-.711,.146,.038],[.282,-.399,.185,.175],[.31,-.322,.13,.15],
    [.494,-.182,.21,.146],[.455,-.09,.115,.074],[.354,-.16,.154,.098],
    [.786,-.283,.081,.118],[.731,.026,.1,.164],[.686,.098,.09,.092],
    [.557,.24,.089,.084],[.434,.252,.039,.074],[.036,.054,.065,.055]
  ];
  const circle = (x,y,w,h) => (x/w)**2+(y/h)**2;
  const palette = {
    Moon:[246,241,226], Mercury:[199,184,165], Venus:[255,226,164],
    Mars:[237,133,79], Jupiter:[246,223,193], Saturn:[248,214,153],
    Uranus:[143,224,229], Neptune:[75,136,229]
  };
  function tint(rgb,amount,offset=0) {
    return [rgb[0]*amount+offset,rgb[1]*amount+offset,rgb[2]*amount+offset];
  }
  const tilts={Venus:-.14,Mars:-.3,Jupiter:.11,Saturn:-.29,Uranus:1.38,Neptune:-.32};
  function field(id,x,y,z) {
    const base=palette[id];
    const cloud=clouds(x*5+4,y*5), fine=clouds(x*27,y*27);
    if(id==='Moon'||id==='Mercury'){
      let v=.944+cloud*.123+fine*.186+noise(x*119,y*119)*.133;
      if(id==='Moon') {
        let low=3;
        const sx=x+.092*cloud+.041*fine;
        const sy=y+.086*clouds(y*9,x*9)+.036*clouds(y*27,x*27);
        for(let i=0;i<seas.length;i++){
          const m=seas[i];
          low=min(low,circle(sx-m[0],sy-m[1],m[2],m[3]));
        }
        v-=.294*smooth((1.31-low+.5*fine+cloud*.46)*1.36);
        v+=.05*noise(x*76,y*76);
        // Ejecta around two conspicuous impact sites.
        for(const [cx,cy,scale] of [[-.175,.66,.46],[-.33,-.163,.16]]){
          const d=Math.hypot(x-cx,y-cy), a=Math.atan2(y-cy,x-cx);
          const ray=noise(a*50+fine*.65,d*2);
          v+=max(0,ray+.02)*.74*clamp(1-d/scale);
        }
      }
      return tint(base,v);
    }

    // Foreshorten bands near the limb, keeping the texture axes independent
    // of the changing position of the Sun.
    const tilt=tilts[id];
    const u=x*cos(tilt)+y*sin(tilt), v=y*cos(tilt)-x*sin(tilt);
    const lat=v*.985-z*.17;
    if(id==='Venus'){
      const winds=clouds(u*1.7,lat*8+u*u*2.3+cloud*.75);
      return tint(base,.93+.06*winds+.035*fine,.9+8*sin(14*lat+3*winds));
    }
    if(id==='Mars'){
      const land=clouds(u*3+7,v*4+.5*z);
      const iron=smooth((land+.17*fine+.08)*2.25)*.95;
      const ice=smooth((abs(lat+.025*cloud)-.895)*25);
      const color=tint(base,.83+cloud*.13+fine*.12+iron*.22);
      color[0]-=(1-iron)*56;
      color[1]-=(1-iron)*36;
      color[2]-=(1-iron)*3;
      return color.map((a,i)=>blend(a,i===0?250:230,ice));
    }
    if(id==='Jupiter'){
      const storm=circle(u+.33,lat-.31,.218,.094);
      const t=lat+.028*cloud+.016*fine+.094*exp(-storm*.55);
      const belt=clamp(smooth((.12-abs(t+.206))*40)+smooth((.11-abs(t-.24))*39));
      const bands=sin(t*58+fine*1.5)+.72*sin(t*98+cloud)+.35*sin(t*181);
      const g=.98+.036*bands+.046*fine+.026*cloud-.28*abs(lat)**2;
      const col=[base[0]*g-40*belt,base[1]*g-86*belt,base[2]*g-83*belt];
      const edge=smooth((1-storm+.15*fine)*4);
      return col.map((a,i)=>blend(a,[211,99,64][i]+16*sin(13*storm),edge));
    }
    if(id==='Saturn'){
      const t=v*.958-z*.287+.0025*fine;
      const belts=sin(22*t)+.44*sin(59*t)+.17*sin(148*t);
      return tint(base,1-.19*t*t+.038*belts+.025*cloud,14*cos(t*11));
    }
    if(id==='Uranus')return tint(base,.96+.015*sin(26*lat)+.017*cloud,12-9*lat);
    const jet=lat+.008*cloud+.005*fine;
    const streak=smooth((.022-abs(jet-.42))*62)*smooth(2*noise(u*3,jet*23)+.2);
    const spot=exp(-circle(u-.28,lat-.28,.22,.092));
    return tint(base,.97+.09*sin(jet*22)+.035*fine-.24*spot,67*streak);
  }

  // Add crater bowls, rims and slope components in texture coordinates.
  // Their relief will receive light from the same direction as the sphere.
  function craters(map,moon) {
    const {n,base,relief}=map, rnd=random(moon?11:77), R=n/2;
    function crater(x,y,r,bright){
      const width=r*R, depth=1-.72*(x*x+y*y), pad=width*1.5;
      const a=(x+1)*R-.5,b=(y+1)*R-.5,d=Math.hypot(x,y)||1;
      const sa=y/d,ca=x/d;
      for(let j=max(0,floor(b-pad));j<min(n,b+pad);j++){
        for(let i=max(0,floor(a-pad));i<min(n,a+pad);i++){
          const u=((i-a)*ca+(j-b)*sa)/(width*depth),v=((j-b)*ca-(i-a)*sa)/width;
          const t=sqrt(u*u+v*v);
          if(t>1.46)continue;
          const index=j*n+i;
          const ring=exp(-((t-.98)**2)*30);
          const rise=.44*ring-.42*exp(-((t-.64)**2)*12);
          relief[index*2]+=rise*(u*ca-v*sa);
          relief[index*2+1]+=rise*(u*sa+v*ca);
          const h=bright*(.14*ring-.13*exp(-t*t*2)+.16*exp(-t*t*35));
          for(let k=index*3;k<index*3+3;k++)base[k]+=h;
        }
      }
    }
    if(moon){
      for(const [x,y,r] of [[-.175,.66,.030],[-.33,-.163,.035],[-.16,-.78,.035],
        [-.32,.79,.06],[.33,.16,.033],[.39,.59,.034],[-.63,-.42,.019]])crater(x,y,r,230);
    }
    const total=moon?490:820;
    for(let i=0;i<total;i++){
      const x=rnd()*2-1,y=rnd()*2-1,r=.004+.029*rnd()**5;
      if(x*x+y*y>.97||r*R<.65)continue;
      if(moon&&base[3*(floor((y+1)*R)*n+floor((x+1)*R))]<175&&rnd()<.85)continue;
      crater(x,y,r,140+rnd()*50);
    }
  }

  function surface(id,n) {
    const key=id+n;
    if(maps.has(key))return maps.get(key);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=n;
    const ctx=canvas.getContext('2d'), image=ctx.createImageData(n,n);
    const rocky=id==='Moon'||id==='Mercury';
    const base=new Uint8ClampedArray(n*n*3), depth=new Float32Array(n*n);
    const relief=rocky?new Float32Array(n*n*2):null;
    const map={canvas,ctx,image,base,depth,relief,n};
    for(let i=0;i<n*n;i++){
      const x=(2*(i%n)+1)/n-1,y=(2*floor(i/n)+1)/n-1;
      const d=1-x*x-y*y;
      if(d<=0)continue;
      const z=depth[i]=sqrt(d);
      base.set(field(id,x,y,z),i*3);
      image.data[4*i+3]=255*clamp(d*n*.25+.45);
    }
    if(rocky)craters(map,id==='Moon');
    maps.set(key,map);
    return map;
  }

  function illuminate(map,id,lit,angle,color) {
    if(map.lit===lit&&map.angle===angle&&map.color===color)return;
    const rgb=/^#[a-f0-9]{6}$/i.test(color)?parseInt(color.slice(1),16):0xffffff;
    const red=.93+.07*(rgb>>16)/255;
    const green=.93+.07*((rgb>>8)&255)/255;
    const blueTint=.93+.07*(rgb&255)/255;
    const {n,depth,base,relief,image}=map,out=image.data;
    // Observer is on +Z. A projected unit sphere lit by this solar vector
    // has an illuminated area fraction (1 + sunZ)/2, including crescents.
    const sunZ=2*lit-1, side=2*sqrt(lit*(1-lit));
    const ca=cos(angle),sa=sin(angle),sunX=side*ca,sunY=side*sa;
    const earthshine=id==='Moon' ? .045+.095*(1-lit)**2 : .028;
    for(let i=0;i<n*n;i++){
      const z=depth[i]; if(!z)continue;
      const x=(2*(i%n)+1)/n-1, y=(2*floor(i/n)+1)/n-1;
      const solar=x*sunX+y*sunY+z*sunZ;
      const coverage=lit===0 ? 0 : lit===1 ? 1 : smooth(.5+solar*n*max(.13,z)*.62);
      let brightness=earthshine;
      if(coverage>0){
        const scatter=max(0,solar);
        const profile=relief
          ? .18+.68*sqrt(2*scatter/(scatter+z))+.17*sqrt(scatter)
          : .2+.86*sqrt(scatter);
        const slope=relief?relief[2*i]*ca+relief[2*i+1]*sa:0;
        brightness=blend(earthshine,profile*(1+slope*(.19+.78*side)),coverage);
      }
      const blue=(1-coverage)*(id==='Moon'?13:6);
      out[i*4]=base[i*3]*brightness*red;
      out[i*4+1]=base[i*3+1]*brightness*green+blue*.49;
      out[i*4+2]=base[i*3+2]*brightness*blueTint+blue;
    }
    map.ctx.putImageData(image,0,0);
    map.lit=lit;map.angle=angle;map.color=color;
  }

  // Far half of the rings goes behind the planet, near half in front.
  function rings(ctx,r,front,lit,angle) {
    ctx.save();ctx.rotate(-.29);ctx.scale(1,.287);
    ctx.lineCap='butt';
    const colors=['#bba78b','#d4c3a6','#e4cda7','#fff0ce','#c3ac86'];
    const start=front?0:PI;
    const alpha=ctx.globalAlpha*(.42+.58*lit);
    // Light the projected ring along exactly the same screen axis as the disc.
    const lighting=angle+.29;
    const dx=cos(lighting),dy=.287*sin(lighting);
    const normal=2.14*r/Math.hypot(dx,dy);
    const x=normal*dx,y=normal*dy;
    const inks=lit>.9999?colors:colors.map(color=>{
      const gradient=ctx.createLinearGradient(-x,-y,x,y);
      const hex=parseInt(color.slice(1),16);
      const dim=.34+.66*lit;
      gradient.addColorStop(0,'rgb('+[(hex>>16)*dim,((hex>>8)&255)*dim,(hex&255)*dim].join(',')+')');
      gradient.addColorStop(1,color);
      return gradient;
    });
    for(let i=0;i<46;i++){
      if(i===30||i===31)continue; // Cassini division
      const a=1.19+i*.021;
      ctx.lineWidth=r*(r<28 ? .064 : .031);
      ctx.strokeStyle=inks[(i*3+floor(i/4))%inks.length];
      ctx.globalAlpha=alpha*(i<8 ? .19 : i<30 ? .87 : .7);
      ctx.beginPath();ctx.arc(0,0,r*a,start,start+PI);ctx.stroke();
    }
    ctx.restore();
  }

  window.drawBodyDisc=function drawBodyDisc(ctx,x,y,r,body,angle=0) {
    if(!(r>0)||!body||!Array.isArray(palette[body.id]))return;
    const id=body.id, lit=Number.isFinite(body.lit)?clamp(body.lit):1;
    if(!Number.isFinite(angle))angle=0;
    const n=r<=19?64:r<=55?144:256;
    const map=surface(id,n);
    illuminate(map,id,lit,angle,body.color);
    ctx.save();
    ctx.translate(x,y);ctx.globalCompositeOperation='source-over';
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    if(id==='Saturn')rings(ctx,r,false,lit,angle);
    ctx.drawImage(map.canvas,-r,-r,r*2,r*2);
    if(id==='Saturn')rings(ctx,r,true,lit,angle);
    ctx.restore();
  };
})();
