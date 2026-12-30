(() => {
  'use strict';
  const {sin,cos,tan,atan,min,max,round,PI}=Math;
  const clamp=x=>max(0,min(1,x));
  class Lakeside {
    constructor(canvas){
      this.canvas=canvas;
      this.c=canvas.getContext('2d');
      this.shore=new Shore(document.getElementById('shore'),document.getElementById('wildlife'));
      this.mirror=document.createElement('canvas');
      this.enabled=true;
      this.frozen=false;
      this.elapsed=0;
      this.season=1;
      this.motion=matchMedia('(prefers-reduced-motion: reduce)');
      this.tick=ms=>{
        this.frame=0;
        if(!this.visible||this.motion.matches||this.frozen||document.hidden)return;
        if(ms-this.prev>55){
          if(!document.querySelector('#als-sky dialog[open]')){
            this.elapsed+=min(.12,(ms-this.prev)/1000);
            this.water(this.elapsed);
          }
          this.prev=ms;
        }
        this.frame=requestAnimationFrame(this.tick);
      };
      const restart=()=>{if(!this.frame)this.tick(performance.now())};
      document.addEventListener('visibilitychange',restart);
      this.motion.addEventListener('change',restart);
    }
    update(view,quick){
      const {w,h,lens,az,alt,frame}=view;
      const {canvas,c,mirror}=this;
      // Lake shore sits slightly below the centre ray's geometric horizon.
      const height=round(min(h*.124,lens*.127));
      const margin=.072+.078*clamp((view.zoom-1)*2);
      const y=round(h*(.5+margin)+lens*tan(alt*PI/360));
      this.visible=this.enabled&&y<h;
      const daylight=clamp((frame.sun.alt+11)/16);
      this.shore.layout(view,y,this.season,daylight,this.enabled);
      canvas.hidden=!this.enabled||y-height>h;
      if(canvas.hidden)return;
      if(canvas.width!==view.canvas.width||canvas.height!==view.canvas.height){
        canvas.width=view.canvas.width;canvas.height=view.canvas.height;
        mirror.width=w;mirror.height=h;
      }
      const span=720/PI*atan(w/(2*lens));
      this.props={w,h,y,lens,az,alt,span,daylight,quick};
      c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      c.clearRect(0,0,w,h);
      c.save();c.translate(0,y-height);
      drawRidges(c,w,height,az,span,this.season,daylight);
      c.restore();
      // Keep the hit map consistent with mountain silhouettes. The observing
      // panel still lists every body above the real geometric horizon.
      view.targets=view.targets.filter(t=>{
        if(t.y<y-height)return true;
        if(t.y>=y)return false;
        return c.getImageData(round(t.x*canvas.width/w),round(t.y*canvas.height/h),1,1).data[3]<128;
      });
      if(!this.visible)return;
      // Keep the sky and shoreline separate from the moving water. Reflections
      // are made from this exact frame before the selection markers are drawn.
      const back=mirror.getContext('2d');
      back.drawImage(view.canvas,0,0,w,h);
      back.drawImage(canvas,0,0,w,h);
      this.moon=view.targets.find(t=>t.s.id==='Moon'&&t.y<y);
      this.prev=performance.now();
      this.water(this.elapsed);
      if(!this.frame&&!this.motion.matches&&!this.frozen)this.frame=requestAnimationFrame(this.tick);
    }
    water(t){
      const {w,h,y,daylight,quick}=this.props;
      const c=this.c;
      c.save();
      c.fillStyle='#0b1930';c.fillRect(0,y,w,h-y);
      c.globalAlpha=.74;
      const step=quick?3:1;
      for(let i=0;i<h-y;i+=step){
        const u=i/h, wave=(1+22*u);
        const shift=wave*(sin(i*12.37+t*.73)+.55*sin(i*.39-t*1.44)+.31*sin(i*2.1+t));
        const line=round(y-1-i*.83+wave*.48*sin(3.18*i+.67*t));
        c.drawImage(this.mirror,0,max(0,min(y-1,line)),w,step,-12+shift,y+i,w+24,step+.25);
      }
      c.globalAlpha=1;
      const wash=c.createLinearGradient(0,y,0,y+.42*h);
      wash.addColorStop(0,['#5fae952e','#42638a24','#be6d4126','#bddff542'][this.season]);
      wash.addColorStop(.37,['#25565933','#15305233','#57354136','#6792b344'][this.season]);
      wash.addColorStop(1,daylight>.7?'#12375094':'#06172eb8');
      c.fillStyle=wash;c.fillRect(0,y,w,h-y);
      const m=this.moon;
      // Narrow glints spread out and grow longer closer to the viewer.
      c.fillStyle=daylight>.6?'#e5fbff':'#c2dcff';
      for(let j=1;j<=w*.94;j++){
        const u=(j*.754877666)%1,d=u*(h-y),k=d/h;
        const x=(j*135.57+w*.08*sin(j*37)+sin(t*.83+j)*5)%w;
        c.globalAlpha=(.025+.11*(.5+.5*sin(j*3.62+t)))*(1-.8*k);
        c.fillRect(x,y+d,(2+38*k)*(1+.65*cos(j*8)),.5+.45*u);
      }
      if(m){
        const strength=m.s.lit*(1-daylight*.8);
        c.fillStyle='#ffefc9';
        for(let i=0;i<260;i++){
          const u=i/260,d=u*(h-y);
          const x=m.x+(3+u*32)*(sin(i*93+t*.62)+cos(i*4.7-t));
          const len=1+u*20*(.55+.45*sin(i*62+t*1.5));
          c.globalAlpha=strength*(.13+.41*(.5+.5*cos(i*24-t*1.5)))*(1-.73*u);
          c.fillRect(x-len/2,y+d,len,.65+u*.65);
        }
      }
      c.restore();
      this.shore.animate(t);
    }
  }
  window.Lakeside=Lakeside;
})();
