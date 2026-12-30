(() => {
  'use strict';
  const {sin,cos,min,max,PI}=Math;
  function random(seed){
    const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
    next.state=()=>seed;
    return next;
  }
  // A tree is generated only once. Groups of boughs share a tapered trunk,
  // and sparse twigs break up the outside edges of its silhouette.
  function evergreen(seed,front){
    const rand=random(seed),tree=document.createElement('canvas');
    tree.width=282;tree.height=684;
    // These sprites always feed the CPU-backed, readable shoreline.
    const c=tree.getContext('2d',{willReadFrequently:true});
    const trunk=front?'#070f1c':'#102133',tip=front?'#102339':'#1e3345';
    c.fillStyle=trunk;c.beginPath();c.moveTo(132,684);c.lineTo(141,2);c.lineTo(152,684);c.fill();
    c.lineCap='round';
    function stroke(x,y,u,v,r,col){
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=r;c.strokeStyle=col;c.stroke();
    }
    for(let i=0;i<118;i++){
      const f=(i+.6)/118,y=5+f*599+rand()*10,side=i%2===0?1:-1;
      const w=(3+Math.pow(f,.81)*121)*(.32+rand()*.68);
      const rise=(.2+rand()*.67)*w,curve=rand()*.53;
      let px=141,py=y;
      for(let j=1;j<=13;j++){
        const k=j/13,x=141+side*w*k,z=y+rise*(k-curve*k*k);
        stroke(px,py,x,z,1+(1-k)*4,trunk);
        const a=(.37+rand()*.63)*(1-k*.48)*(9+f*60);
        const endX=x+side*(.34+rand()*.55)*a,endY=z+a*(rand()-.21)-k*k*6;
        stroke(x,z,endX,endY,2,trunk);
        for(let n=0;n<10;n++){
          const t=n/10,bx=x+(endX-x)*t,by=z+(endY-z)*t,sz=(rand()*.56+.44)*(1-t*.6)*a*.67;
          stroke(bx,by,bx+side*sz*(.45+rand()),by+(rand()-.46)*sz,1.1+rand()*1.6,rand()>.91?tip:trunk);
        }
        px=x;py=z;
      }
    }
    return tree;
  }
  class Shore {
    constructor(land,animals){
      this.land=land;this.animals=animals;
      this.weather=new SeasonalShore(document.getElementById('weather'));
      this.c=land.getContext('2d',{willReadFrequently:true});this.a=animals.getContext('2d');
      this.leftSeeds=[];
      this.tiles=new Map();
      this.bounds=[];
    }
    layout(view,water,season,daylight,enabled,moving=false){
      const {land,animals}=this,{w,h,az,zoom}=view;
      const mobile=w<610;
      const parallax=sin((az-248)*PI/180),scale=min(1.9,zoom**.6);
      const ground=water+h*(mobile?.15:.162)*scale;
      const x=w*((mobile?.254:.212)-.022*parallax);
      const size=min(h*.125,w*(mobile?.154:.105))*scale;
      const ratio=view.canvas.width/w;
      const prev=this.anim;
      if(!prev||prev.size!==size||prev.season!==season||prev.ratio!==ratio||prev.daylight!==daylight){
        this.animalTime=null;
      }
      if(!prev||prev.season!==season||prev.water!==water||prev.w!==w||prev.h!==h||prev.daylight!==daylight){
        this.weatherTime=null;
      }
      this.anim={x,ground,size,season,daylight,ratio,water,w,h};
      animals.hidden=!enabled||ground-size>h||water>=h;
      this.weather.resize(w,h,water,daylight,season,animals.hidden);
      land.hidden=!enabled||ground-h*.57*scale>h;
      if(land.hidden){
        this.raster=null;
        land.style.transform=land.style.height='';
        return;
      }
      this.paintBank(view,parallax,scale,moving);
      this.filter(view);
      if(animals.hidden)return;
      const width=size*1.92,height=size*1.26;
      if(animals.width!==Math.ceil(width*ratio)||animals.height!==Math.ceil(height*ratio)){
        animals.width=Math.ceil(width*ratio);animals.height=Math.ceil(height*ratio);
      }
      Object.assign(animals.style,{width:width+'px',height:height+'px',left:(x-size*.92)+'px',top:(ground-size*1.16)+'px'});
      this.a.setTransform(ratio,0,0,ratio,0,0);
    }
    paintBank(view,parallax,scale,moving){
      const {land,c,raster}=this;
      const {w,h,x,ground,size,season,daylight,water}=this.anim;
      const mobile=w<610,bankWidth=x+size*.92;
      const bright=daylight>.5;
      // The shore moves vertically with the water. During a gesture reuse
      // one overscanned frame, anchored at the wildlife's ground line.
      if(moving&&raster&&raster.w===w&&raster.h===h&&raster.season===season&&
         raster.bright===bright&&Math.abs(raster.parallax-parallax)<.18){
        const stretch=size/raster.size;
        const dy=ground-raster.ground*stretch;
        if(Math.abs(stretch-1)<.1&&dy+stretch*raster.bottom>=h&&
           (dy<=0||!this.bounds.some(b=>b[1]<0))){
          raster.dy=dy;
          raster.stretch=stretch;
          land.style.transform='translateY('+dy+'px) scaleY('+stretch+')';
          return;
        }
      }
      const bottom=moving?Math.ceil(h*1.23):h;
      const pixels=moving?min(w,1360):view.canvas.width;
      const ratio=pixels/w;
      const rows=moving?Math.ceil(bottom*ratio):view.canvas.height;
      this.raster={w,h,season,bright,parallax,ground,size,water,bottom,ratio,dy:0,stretch:1};
      land.style.transformOrigin='top left';
      land.style.transform='';
      land.style.height=moving?bottom+'px':'';
      this.tiles.clear();
      this.bounds.length=0;
      if(land.width!==pixels||land.height!==rows){
        land.width=pixels;land.height=rows;
      }
      c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,bottom+1);
      if(!this.trees)this.trees=Array.from({length:5},(_,i)=>evergreen(i*371+72,i>1));
      let rand=random(138);
      const base=daylight>.5?'#162a36':['#061519','#050e1b','#191219','#0b1827'][season];
      const stone=daylight>.5?'#395267':['#14302e','#132339','#4e3029','#426182'][season];
      const tree=(right,idx,tx,ty,tw,th)=>{
        const left=right?w-tx-tw:tx;
        if(ty>bottom+1||left+tw< -1||left>w+1)return;
        this.bounds.push([left-2,ty-2,left+tw+2,ty+th+2]);
        c.drawImage(this.trees[idx],tx,ty,tw,th);
      };
      const side=(right,width,foot)=>{
        c.save();if(right){c.translate(w,0);c.scale(-1,1)}
        const height=min(h*.58,w*.43)*scale;
        const line=i=>foot-4*size*max(0,.43-i)**2+(i>.96?(i-.96)*size*3:0);
        for(let i=0;i<22;i++){
          const idx=i<16?i%2:2+i%3;
          const v=rand()*(right?.64:.48);
          const a=i<16?height*(.12+.46*rand())*(1-v):height*(.26+.74*rand());
          const px=v*width-w*.033*parallax,py=line(v)+.13*a;
          const th=i<16?a:a*(1-v);
          tree(right,idx,px-th*.205,py-th,th*.41,th);
        }
        const treeHeight=height*(right?.9:1);
        tree(right,right?2:3,width*.126-treeHeight*.214,foot-treeHeight-size*.15,treeHeight*.412,treeHeight);
        // The highest grass and flowers sit less than 1.2 sizes above
        // the foot. When only treetops are visible skip all bank strokes.
        if(foot-size*1.2>bottom+6&&(!right||this.leftSeeds[season]!==undefined)){
          c.restore();
          return;
        }
        c.fillStyle=base;c.beginPath();c.moveTo(-8,bottom+10);
        for(let u=-.01;u<1.01;u+=.007)c.lineTo(width*u,line(u)+rand()*2);
        c.lineTo(width*1.08,foot+size*.28);c.lineTo(width*1.15,foot+size*.3);
        c.lineTo(width*1.23,foot+size*.58);c.lineTo(width*1.51,foot+size*.82);
        c.lineTo(width*1.8,bottom+300);c.lineTo(0,bottom+300);c.fill();
        for(let i=0;i<24;i++){
          const px=width*(.83+rand()*.62),py=foot+size*(.18+(px/width-1)*1.29+rand()*.14);
          const r=(.06+.18*rand())*size,dy=(.3+rand()*.32)*r;
          c.fillStyle=stone;c.beginPath();c.ellipse(px,py,r,dy,-.23+rand()*.4,0,2*PI);c.fill();
          c.fillStyle=base;c.beginPath();c.ellipse(px-1,py+2,r*1.07,dy,0,0,2*PI);c.fill();
        }
        this.weather.bank(c,width,foot,size,line,rand,right);
        c.lineWidth=.8;
        for(let i=0;i<360;i++){
          const v=rand(),sx=width*v,sy=line(v)+1.2;
          const len=(.03+rand()*.13)*size*(v>.48&&v<.9&&!right?.24:1);
          c.strokeStyle=rand()>.88?stone:base;
          c.beginPath();c.moveTo(sx,sy);c.quadraticCurveTo(sx,sy-len*.75,sx+(rand()-.53)*len,sy-len);c.stroke();
        }
        c.restore();
      };
      side(true,w*(mobile?.176:.15)+w*.019*parallax,ground+size*.18);
      // Seasonal flowers consume a variable number of random values.
      // Save the exact starting state so culling never moves the other bank.
      if(this.leftSeeds[season]===undefined)this.leftSeeds[season]=rand.state();
      else rand=random(this.leftSeeds[season]);
      side(false,bankWidth,ground);
    }
    // Recheck moving targets even when the shoreline itself is unchanged.
    // Only read tiles touched by an actual target. A tile is reused across
    // sky frames until layout() changes the backing pixels.
    filter(view,daylight){
      const {anim,land,tiles,bounds}=this;
      if(!anim||land.hidden)return;
      if(daylight!==undefined&&daylight!==anim.daylight){
        anim.daylight=this.weather.daylight=daylight;
        this.animalTime=this.weatherTime=null;
      }
      if(!view.targets.length)return;
      const {ratio,water,dy,stretch}=this.raster;
      view.targets=view.targets.filter(({x,y})=>{
        // Invert the display transform before testing cached tree pixels.
        y=(y-dy)/stretch;
        if(y<water-6&&!bounds.some(b=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]))return true;
        const px=Math.round(x*ratio),py=Math.round(y*ratio);
        if(px<0||py<0||px>=land.width||py>=land.height)return true;
        const left=px&~31,top=py&~31,key=top*land.width+left;
        let tile=tiles.get(key);
        if(!tile){
          if(tiles.size>=256)tiles.clear();
          tile=this.c.getImageData(left,top,32,32).data;
          tiles.set(key,tile);
        }
        return tile[((py-top)*32+px-left)*4+3]<128;
      });
    }
    animate(t){
      if(this.animals.hidden)return;
      const {size,season,daylight}=this.anim;
      if(this.animalTime!==t){
        this.a.clearRect(0,0,size*2,size*1.3);
        drawWildlife(this.a,.92*size,1.16*size,size,t,season,daylight);
        this.animalTime=t;
      }
      if(this.weatherTime!==t){
        this.weather.draw(t);
        this.weatherTime=t;
      }
    }
  }
  window.Shore=Shore;
})();
