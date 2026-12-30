(() => {
  'use strict';
  const {sin,cos,min,max,PI}=Math;
  const cycle=x=>x-Math.floor(x);
  function oval(c,x,y,w,h,angle,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,angle,0,PI*2);c.fill();
  }
  class SeasonalShore {
    constructor(canvas){
      this.canvas=canvas;this.c=canvas.getContext('2d');
    }
    resize(w,h,water,daylight,season,hidden){
      this.canvas.hidden=hidden;
      Object.assign(this,{w,h,water,daylight,season});
      if(hidden)return;
      if(this.canvas.width!==w||this.canvas.height!==h){
        this.canvas.width=w;this.canvas.height=h;
      }
    }
    // This artwork is a seasonal cue. It is independent of local weather.
    bank(c,width,foot,size,line,rand,right){
      const {season,daylight}=this;
      if(season===3){
        const grad=c.createLinearGradient(0,foot-size*.38,0,foot+size*.45);
        grad.addColorStop(0,daylight>.5?'#e7f7ff':'#b2c7d9');
        grad.addColorStop(.55,'#546f8c');grad.addColorStop(1,'#172c45');
        c.fillStyle=grad;c.beginPath();
        for(let x=0;x<=1;x+=.009)c.lineTo(x*width,line(x)+1.2*cos(x*46));
        for(let x=1;x>=0;x-=.009)c.lineTo(x*width,line(x)+size*(.2+.06*sin(x*24)+.03*cos(x*13)));
        c.closePath();c.fill();
        for(let i=0;i<40;i++){
          const f=rand();
          oval(c,f*width,line(f)+rand()*size*.09,size*rand()*.12,1+rand()*2,.12,'#cbe7f759');
        }
        return;
      }
      const autumn=season===2;
      const foliage=autumn?['#6e4026','#9d5435','#c88442','#723931']:['#234338','#35514a','#38634e','#517062'];
      const petals=['#f7d4cf','#d9bff3','#eaa6ba','#d5dffd'];
      for(let i=0;i<98;i++){
        const f=rand();
        if(!right&&f>.44&&f<.92)continue;
        const x=f*width,y=line(f)+1,len=(.1+rand()*.22)*size;
        const dx=(rand()-.5)*len,dy=rand()*len;
        c.strokeStyle=autumn?'#7e583c':'#345345';c.lineWidth=.8;
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x,y-dy*.7,x+dx,y-dy);c.stroke();
        const col=foliage[Math.floor(rand()*4)];
        oval(c,x+dx*.5,y-dy*.69,.035*size,1.3,dx>0?-.8:.8,col);
        if(autumn){
          oval(c,x+dx,y-dy,(.03+rand()*.055)*size,1.3+rand()*1.5,rand()*PI,col);
        }else if(season===0&&i%3===0){
          const r=max(1,size*.015),p=petals[i%4];
          for(let j=0;j<5;j++){
            const a=j*2*PI/5;oval(c,x+dx+r*cos(a),y-dy+r*sin(a),r,r*.7,a,p);
          }
          oval(c,x+dx,y-dy,r*.65,r*.65,0,'#ffd98b');
        }
      }
    }
    draw(t){
      const {w,h,water,daylight,season,c}=this;
      c.clearRect(0,0,w,h);
      const scale=min(1,w/680+.38);
      if(season===1){
        if(daylight>=1)return;
        c.save();c.globalCompositeOperation='lighter';
        for(let i=0;i<(w<600?13:26);i++){
          const r=.75+cycle(i*.4142)*1.15,a=cycle(i*.77871);
          const x=w*(i%2?.79+.19*a:.015+.31*a)+sin(.37*t+i*44)*12;
          const y=water+h*(.025+.24*cycle(i*.35839))+cos(t*.44+i*7)*7;
          const k=(.5+.5*sin(t*1.2+i*13.7))**2;
          c.globalAlpha=(.045+.91*k)*(1-daylight);
          const glow=c.createRadialGradient(x,y,0,x,y,r*8);
          glow.addColorStop(0,'#ffdf69c0');glow.addColorStop(.21,'#e9ac3555');glow.addColorStop(1,'#b8cc3200');
          c.fillStyle=glow;c.fillRect(x-r*8,y-r*8,r*16,r*16);
          oval(c,x,y,r*scale*.85,r*scale*.74,0,'#ffefa6');
        }
        c.restore();return;
      }
      const snow=season===3,fall=season===2;
      for(let i=1;i<(snow?86:22);i++){
        const speed=.046+.042*cycle(i*.366);
        const progress=cycle(t*speed+i*.618);
        const y=water+h*(progress*.5-.23);
        const x=w*(snow?cycle(i*.383):i%2?.85+.15*cycle(i*.825):.2*cycle(i*.687))+
          sin(t*.64+i*6.9)*17+progress*(snow?18:46);
        c.globalAlpha=sin(PI*progress)*(.25+.53*cycle(i*.37));
        const r=(.7+cycle(i*.83))*scale;
        if(snow)oval(c,x,y,r,r,0,'#d5eeff');
        else oval(c,x,y,r*(fall?3.5:2.6),r*(.5+.85*Math.abs(sin(t+i))),i+t*.8,
          fall?(i%3?'#edaa52':'#dc7247'):'#ffccdc');
      }
      c.globalAlpha=1;
    }
  }
  window.SeasonalShore=SeasonalShore;
})();
