(() => {
  'use strict';
  const rad = Math.PI / 180, tau = 2 * Math.PI;
  const { sin, cos, atan2, sqrt, max, min, abs } = Math;
  const clamp = (v, a, b) => min(b, max(v, a));
  const spectral = { O:'#a2bfff', B:'#b3d0ff', A:'#d6e6ff', F:'#fff9ed', G:'#ffe5be', K:'#ffc28e', M:'#ffa576', X:'#ffe5cb' };
  const patterns = [
    [5340,5056,4534,5340], [7001,7924,7557,7001], [15,8775,8781,39,15], [2491,2943,2061,2491],
    [4301,4295,4554,4660,4301], [4660,4905,5054,5191], [21,168,264,403,542],
    [4763,4730], [4853,4656], [2061,1790,1852,1903,1948,2061], [1852,1713,2004,1948]
  ];
  function glow(c,x,y,r,color,alpha) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(.24,color+'65'); g.addColorStop(1,color+'00');
    c.save(); c.globalAlpha*=alpha; c.fillStyle=g; c.fillRect(x-r,y-r,2*r,2*r); c.restore();
  }
  function orb(c,x,y,r,color,galaxy=false) {
    c.save(); c.translate(x,y); c.globalCompositeOperation='lighter';
    if (galaxy) {
      c.rotate(-.6); c.scale(1,.34); glow(c,0,0,r*6,'#b6cbff',.53);
      glow(c,0,0,r*3,color,.65); glow(c,0,0,r,color,.85);
    } else {
      glow(c,0,0,r*9,color,.18); glow(c,0,0,r*3.2,color,.48);
      for(let i=0;i<4;i++){
        c.rotate(Math.PI/2); c.beginPath(); c.moveTo(-r*.17,0);
        c.lineTo(0,r*(i%2?3.2:4.7)); c.lineTo(r*.17,0);c.fillStyle=color+'80';c.fill();
      }
      c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle=color;c.fill();
    }
    c.restore();
  }
  function portrait(canvas,o) {
    const c=canvas.getContext('2d');
    c.clearRect(0,0,144,144);c.strokeStyle='#8aaad46e';c.lineWidth=1.5;
    c.beginPath();c.arc(72,72,69,0,tau);c.stroke();
    c.setLineDash([2,8]);c.beginPath();c.arc(72,72,58,0,tau);c.stroke();c.setLineDash([]);
    glow(c,72,72,59,o.color,.23);
    if(o.solar)drawBodyDisc(c,72,72,o.id==='Saturn'?29:53,o,Solar.brightLimb(o));
    else orb(c,72,72,10,o.color,o.id===-31);
  }
  // In the local frame x points east, y north and z to the zenith.
  function camera(az,alt) {
    const a=az*rad, p=alt*rad;
    return { sa:sin(a),ca:cos(a),sp:sin(p),cp:cos(p) };
  }
  function rotate(v,{sa,ca,sp,cp}) {
    const f=v.north*ca+v.east*sa;
    return [v.east*ca-v.north*sa,v.up*cp-f*sp,f*cp+v.up*sp];
  }
  // Differentiate the stereographic camera projection in the direction of
  // the luminous limb. The Sun can be behind the camera or below the horizon.
  function projectedLight(s,cam,x,y,z){
    const [a,b,d]=rotate(s.sun,cam);
    const dot=x*a+y*b+z*d;
    return atan2(y*(dot+d)-b*(1+z),a*(1+z)-x*(dot+d));
  }
  class SkyView {
    constructor(canvas,onLoad) {
      this.canvas=canvas;
      this.c=canvas.getContext('2d',{alpha:false});
      this.bg=document.createElement('canvas');
      this.texture=null;
      this.lines=true; this.focus=null; this.hover=null; this.objects=[]; this.targets=[];
      this.az=125; this.alt=42; this.zoom=1;
      this.stars=window.starCatalog.map(([id,ra,dec,mag,type])=>{
        const d=dec*rad, a=ra*rad;
        return {id,mag,color:spectral[type]||'#ffcbab',note:window.starNotes[id],
          i:cos(d)*cos(a),j:cos(d)*sin(a),k:sin(d)};
      });
      this.resize();
      const photo=new Image();
      photo.onload=()=>{
        const source=document.createElement('canvas');
        source.width=photo.width; source.height=photo.height;
        const c=source.getContext('2d'); c.drawImage(photo,0,0);
        this.texture=c.getImageData(0,0,source.width,source.height);onLoad();
      };
      photo.src=window.milkyWaySource;
    }
    resize(){
      this.w=this.canvas.clientWidth; this.h=this.canvas.clientHeight;
      const dpr=min(2,devicePixelRatio||1);
      this.canvas.width=Math.round(this.w*dpr); this.canvas.height=Math.round(this.h*dpr);
      this.c.setTransform(dpr,0,0,dpr,0,0);
    }
    setFrame(frame,bodies=[]){
      this.frame=frame;
      this.bodies=bodies;
      // Three transformed axes form the complete J2000 to local rotation.
      const a=frame.project(0,0), b=frame.project(90,0), d=frame.project(0,90);
      this.axes=[a,b,d]; this.objects=bodies.filter(s=>s.up>=0);
      for(const s of this.stars) {
        s.up=s.i*a.up+s.j*b.up+s.k*d.up;
        if(s.up<0)continue;
        s.east=s.i*a.east+s.j*b.east+s.k*d.east;
        s.north=s.i*a.north+s.j*b.north+s.k*d.north;
        if(s.note){
          s.az=(atan2(s.east,s.north)/rad+360)%360; s.alt=Math.asin(min(1,s.up))/rad;
          this.objects.push(s);
        }
      }
    }
    get lens(){return min(this.h*1.11,this.w*1.69)*this.zoom}
    pan(dx,dy){
      // Drag the scene by the angular extent of the movement.
      this.az=(this.az-2*Math.atan(dx/this.lens)/rad/max(.32,cos(this.alt*rad))+360)%360;
      this.alt=clamp(this.alt+2*Math.atan(dy/this.lens)/rad,0,90);
    }
    zoomAt(factor,x,y){
      // Invert the stereographic projection on a unit sphere. Reorient the
      // camera to keep the old celestial direction under the pointer.
      const ray=()=>{
        const i=(x-this.w/2)/this.lens,j=(this.h/2-y)/this.lens,t=2/(1+i*i+j*j);
        return [i*t,j*t,t-1];
      };
      const [a,b,c]=ray(),p=this.alt*rad;
      const h=b*cos(p)+c*sin(p),delta=atan2(a,c*cos(p)-b*sin(p));
      const z=clamp(this.zoom*factor,.83,7);
      if(z===this.zoom)return;
      this.zoom=z;
      const [i,j,k]=ray(),angle=atan2(j,k);
      const base=Math.asin(clamp(h/max(1e-8,Math.hypot(j,k)),-1,1));
      const nearest=[base-angle,Math.PI-base-angle,-Math.PI-base-angle]
        .sort((u,v)=>abs(u-p)-abs(v-p))[0];
      const pitch=clamp(nearest,0,Math.PI/2);
      let diff=delta-atan2(i,k*cos(pitch)-j*sin(pitch));
      diff=atan2(sin(diff),cos(diff));
      this.az=(this.az+clamp(diff,-.45,.45)/rad+360)%360;
      this.alt=pitch/rad;
    }
    skyBackground(cam,quick){
      const {w,h,bg,texture}=this;
      const scale=min(1,(quick?410:990)/max(w,h));
      const W=max(1,Math.round(w*scale)),H=max(1,Math.round(h*scale));
      if(bg.width!==W||bg.height!==H){bg.width=W;bg.height=H}
      const c=bg.getContext('2d'),im=c.createImageData(W,H);
      const p=im.data, lens=this.lens*scale;
      const [r,d,n]=this.axes.map(axis=>rotate(axis,cam));
      const tex=texture?.data,tw=texture?.width,th=texture?.height;
      const daylight=clamp((this.frame.sun.alt+17)/17,0,1);
      const day=clamp((this.frame.sun.alt+5)/22,0,1);
      const twilight=clamp(1-abs(this.frame.sun.alt+4)/12,0,1);
      const [sx,sy,sz]=rotate(this.frame.sun,cam);
      for(let row=0,q=0;row<H;row++) {
        const y=(H/2-row-.5)/lens;
        for(let col=0;col<W;col++,q+=4) {
          const x=(col+.5-W/2)/lens, z=(1-x*x-y*y)/2, inv=1/(1-z);
          const up=(cam.cp*y+cam.sp*z)*inv;
          p[q+3]=255;
          const fog=1/(1+max(0,up)*5.4),rim=fog*fog;
          let a=1+fog*23+rim*88,b=6+fog*48+rim*56,g=19+fog*85+rim*35;
          if(tex){
            const ra=atan2(x*d[0]+y*d[1]+z*d[2],x*r[0]+y*r[1]+z*r[2]);
            const dec=Math.asin(clamp((x*n[0]+y*n[1]+z*n[2])*inv,-1,1));
            const tx=(.5-ra/tau)*tw-.5,ty=clamp((.5-dec/Math.PI)*th-.5,0,th-1.01);
            const u=Math.floor(tx),v=Math.floor(ty),fx=tx-u,fy=ty-v;
            const idx=4*(v*tw+(u+tw)%tw),adj=4*(v*tw+(u+1)%tw),stride=tw*4;
            const intensity=(1-fy)*((1-fx)*tex[idx+1]+fx*tex[adj+1])+
               fy*((1-fx)*tex[idx+stride+1]+fx*tex[adj+stride+1]);
            // Suppress plate-carrée sampling artifacts at the celestial poles.
            const light=max(0,intensity-19)*.69*(1-rim*.85)*min(1,(1.571-abs(dec))*4);
            a+=light*.93+(tex[idx]-tex[idx+1])*.54;
            b+=light;g+=light*1.19;
          }
          const alignment=max(0,(sx*x+sy*y+sz*z)*inv);
          const dusk=twilight*(.28+.72*alignment*alignment)*fog;
          p[q]=a+daylight*18+day*34+dusk*142;
          p[q+1]=b+daylight*33+day*58+dusk*52;
          p[q+2]=g+daylight*45+day*68+dusk*14;
        }
      }
      c.putImageData(im,0,0);this.c.drawImage(bg,0,0,w,h);
    }
    horizon(cam) {
      const {c,w,h,lens}=this;
      // Each point is anchored to a fixed compass bearing, even when zooming.
      for(let layer=0;layer<3;layer++){
        c.beginPath(); c.moveTo(0,h);
        const step=layer===2?1:2;
        for(let x=0;x<=w+step;x+=step){
          const nx=(x-w*.5)/lens;
          const y=cam.sp*(1-nx*nx)/max(.0001,cam.cp+sqrt(max(0,1-(cam.sp*nx)**2)));
          const a=this.az*rad+atan2(nx,(1-nx*nx-y*y)*.5*cam.cp+y*cam.sp);
          const amp=.018+.008*sin(a*13+layer)+.007*sin(a*25+layer*7)+.004*cos(a*67)+
            .002*sin(a*107+layer)+.0018*sin(a*193)+.0013*cos(a*367);
          // Keep decorative ridges below the geometric horizon.
          const edge=h*.5+y*lens+(.041+.011*layer-amp)*lens;
          c.lineTo(x,edge);
          if(layer===2){
            const k=Math.round(a*1400);
            const height=lens*(.003+.004*cos(k*73)+.002*sin(a*90)+.001*cos(a*508));
            c.lineTo(x,edge-height);
          }
        }
        c.lineTo(w,h);c.closePath();c.fillStyle=['#2c405a','#15263e','#060f20'][layer];c.fill();
      }
    }
    draw(quick=false) {
      if(!this.frame||!this.w||!this.h)return;
      const {w,h,lens,c}=this,cam=camera(this.az,this.alt);
      this.skyBackground(cam,quick);
      if(!this.lake?.enabled)this.horizon(cam);
      const named=new Map(); this.targets=[];
      for(let i=this.stars.length-1;i>=0;i--){
        const s=this.stars[i];
        if(s.up<0)continue;
        const f=s.north*cam.ca+s.east*cam.sa;
        const denom=1+f*cam.cp+s.up*cam.sp;
        if(denom<.001)continue;
        const x=w/2+(s.east*cam.ca-s.north*cam.sa)*lens/denom;
        const y=h/2-(s.up*cam.cp-f*cam.sp)*lens/denom;
        if(x< -8 || x>w+8 || y< -8 || y>h+8)continue;
        if(s.note){
          const target={x,y,s};
          this.targets.push(target);named.set(s.id,target);continue;
        }
        const radius=(.58+.16*(5.8-s.mag))*this.zoom**.23;
        c.globalAlpha=clamp(.58+(5.8-s.mag)*.18,.34,1)*min(1,.46+s.up*4);
        if(s.mag<3.6)glow(c,x,y,radius*4,s.color,.21);
        c.fillStyle=s.color; c.beginPath();c.arc(x,y,radius,0,tau);c.fill();
      }
      c.globalAlpha=1;
      if(this.lines&&!this.immersive){
        c.save();c.setLineDash([3,6]);c.lineWidth=1;c.strokeStyle='#cae4ff66';
        for(const path of patterns){
          c.beginPath();
          for(let i=1;i<path.length;i++){
            const start=named.get(path[i-1]),end=named.get(path[i]);
            if(!start||!end)continue;
            c.moveTo(start.x,start.y);c.lineTo(end.x,end.y);
          }
          c.stroke();
        }
        c.restore();
      }
      for(const {x,y,s} of this.targets){
        const r=(1.8+max(0,3.6-s.mag)*.43)*this.zoom**.2;
        orb(c,x,y,s.id===-31?max(2.4,lens*.005):r,s.color,s.id===-31);
      }
      for(const s of this.bodies){
        if(s.up<0)continue;
        const [dx,dy,dz]=rotate(s,cam);
        if(1+dz<.001)continue;
        const x=w/2+dx*lens/(1+dz),y=h/2-dy*lens/(1+dz);
        let r=s.id==='Moon'?13*this.zoom**.51:clamp(4-s.mag*.5,1.85,6)*this.zoom**.23;
        if(x< -r||x>w+r||y< -r||y>h+r)continue;
        if(s.id==='Moon'){
          // Don't let the enlarged icon create a false occultation near a
          // planet. At conjunction, scale back toward the lunar angular radius.
          const physical=Math.asin(1737.4/(s.dist*149597870.7))*lens/(1+dz);
          for(const t of this.targets){
            const separation=Math.hypot(t.x-x,t.y-y);
            r=min(r,max(physical,separation*.46));
          }
        }
        this.targets.push({x,y,s,r});
        if(s.id==='Moon'){
          glow(c,x,y,r*5,s.color,.38*s.lit);
          drawBodyDisc(c,x,y,r,s,projectedLight(s,cam,dx,dy,dz));
        }else orb(c,x,y,r,s.color);
      }
      this.lake?.update(this,quick);
      this.mark();
    }
    mark(){
      const c=this.c;
      for(const {x,y,s,r} of this.targets){
        if(s.id!==this.focus && s.id!==this.hover)continue;
        const size=max(15,(r||0)+4);
        c.strokeStyle='#ffdfa3';c.lineWidth=1.2;c.beginPath();c.arc(x,y,size,0,tau);c.stroke();
        c.beginPath();c.moveTo(x,y-size-4);c.lineTo(x,y-size+2);
        c.moveTo(x,y+size-2);c.lineTo(x,y+size+4);c.stroke();
      }
    }
    hit(x,y){
      let best=null,distance=matchMedia('(pointer:coarse)').matches?23:15;
      for(const t of this.targets){
        const delta=Math.hypot(x-t.x,y-t.y);
        if(t.s.id==='Moon'&&delta<=t.r)return t;
        if(delta<distance){best=t;distance=delta}
      }
      return best;
    }
  }
  window.SkyView=SkyView;
  window.drawPortrait=portrait;
})();
