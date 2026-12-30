(() => {
  'use strict';
  const root=document.getElementById('als-sky'), $=s=>root.querySelector(s);
  const ui={canvas:$('#firmament'),card:$('#star-card'),tip:$('#hover-name'),map:$('#map-dialog'),
    time:$('#time-dialog'),catalog:$('#list-dialog'),play:$('#play'),day:$('#daylight')};
  const sky=new SkyView(ui.canvas,()=>{if(!queued)paint()});
  sky.lake=new Lakeside($('#lakeside'));
  const keys=[...root.querySelectorAll('[data-season]')];
  const reticles=root.querySelectorAll('.reticle');
  const direction=$('#direction'), elevation=$('#elevation');
  function label(element,text){
    if(element.textContent!==text)element.textContent=text;
  }
  const pad=n=>String(n).padStart(2,'0');
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const compass=deg=>['北','东北','东','东南','南','西南','西','西北'][Math.round(deg/45)%8];
  const angles=(az,alt)=>compass(az)+' '+(Math.round(az)%360)+'° · 高度 '+Math.round(alt)+'°';
  const location={lat:39.9,lon:116.4,name:'北京'};
  const coordinates=()=>Math.abs(location.lat).toFixed(1)+(location.lat<0?'°S ':'°N ')+
    Math.abs(location.lon).toFixed(1)+(location.lon<0?'°W':'°E');
  const year=clamp(new Date().getFullYear(),1901,2099);
  let instant=Astro.solarToUtc(year+'-07-21',21,location.lon);
  let playing=false,animation=0,queued=0,finishTimer=0,season,previousStep=0,quietTimer;
  const localTime=()=>Astro.utcToSolar(instant,location.lon);
  const formatHour=h=>pad(Math.floor(h))+':'+pad(Math.floor(h*60+1e-6)%60);
  const localSeason=m=>(Math.floor(m/3)+3+(location.lat<0?2:0))%4;
  const seasonDates=['05-01','07-21','10-24','02-01'];
  const atlas=mountAtlas({
    stop,compass,center:id=>focusObject(sky.objects.find(s=>s.id===id)),
    at:ms=>{instant=ms;refresh()},
    state:()=>({ms:instant,...location,place:location.name||coordinates(),
      date:localTime().date,time:formatHour(localTime().hour),bodies:sky.bodies,sun:sky.frame.sun.alt})
  });

  function remember(){
    const privateContent={...location,instant,az:sky.az,alt:sky.alt,zoom:sky.zoom,
      lines:sky.lines,focus:sky.focus,sameUtc:$('#same-utc').checked,scenic:sky.lake.enabled};
    const modelContent={place:location.name||coordinates(),localSolarTime:localTime(),
      object:sky.objects.find(s=>s.id===sky.focus)?.note[0]||null};
    window.openai?.setWidgetState?.({modelContent,privateContent})?.catch(()=>{});
  }
  function restore(state){
    const p=state?.privateContent;
    if(!p||![p.instant,p.lat,p.lon,p.az,p.alt,p.zoom].every(Number.isFinite)||
      Math.abs(p.lat)>90||Math.abs(p.lon)>180||Math.abs(p.instant)>5e12)return false;
    Object.assign(location,{lat:p.lat,lon:p.lon,name:String(p.name||'').slice(0,12)});
    Object.assign(sky,{az:(p.az%360+360)%360,alt:clamp(p.alt,0,90),zoom:clamp(p.zoom,.83,7),
      lines:p.lines!==false,focus:p.focus??null});
    $('#same-utc').checked=!!p.sameUtc;instant=p.instant;
    sky.lake.enabled=p.scenic!==false;
    return true;
  }
  function setTime(){
    sky.setFrame(Astro.frame(instant,location.lat,location.lon),Solar.positions(instant,location.lat,location.lon));
    const {date,hour}=localTime(),m=Number(date.slice(5,7));
    season=localSeason(m);
    sky.lake.season=season;
    $('#scenic').setAttribute('aria-pressed',String(sky.lake.enabled));
    keys.forEach((button,i)=>button.setAttribute('aria-pressed',String(season===i)));
    label($('#place span'),location.name||coordinates());
    $('#place').title='选择观测地点 · '+coordinates();
    $('#clock span').textContent=m+'月'+Number(date.slice(8))+'日 '+formatHour(hour);
    $('#clock').title=date+' '+formatHour(hour)+' · 地方平太阳时';
    $('#clock').setAttribute('aria-label','调整观测时间，'+$('#clock').title);
    $('#lines').setAttribute('aria-pressed',String(sky.lines));
    const sun=sky.frame.sun.alt;
    ui.day.hidden=sun< -6;
    label(ui.day,sun>=0?'当地为白天 · 仍展示星位供参考':'当地为晨昏 · 星图忽略天光遮掩');
    atlas.update();
  }
  // Keep selection out of the expensive sky and reflection passes.
  function mark(){
    reticles.forEach((el,i)=>{
      const id=i?sky.hover:sky.focus;
      const t=id!==null&&(!i||id!==sky.focus)&&sky.targets.find(t=>t.s.id===id);
      el.hidden=!t;
      if(!t)return;
      const r=Math.max(15,(t.r||0)+4);
      el.style.width=el.style.height=2*r+'px';
      el.style.transform='translate('+(t.x-r)+'px,'+(t.y-r)+'px)';
    });
  }
  let pendingHover;
  function paint(quick=false,moving=false){
    if(!quick){
      cancelAnimationFrame(queued);queued=0;clearTimeout(finishTimer);
    }
    sky.draw(quick,moving);
    mark();
    label(direction,compass(sky.az)+' '+Math.round(sky.az)%360+'°');
    label(elevation,'仰角 '+Math.round(sky.alt)+'°');
    if(pendingHover&&!queued){
      const point=pendingHover;
      pendingHover=null;hover(...point);
    }
  }
  function schedule(){
    clearTimeout(finishTimer);
    if(!queued)queued=requestAnimationFrame(()=>{
      queued=0;paint(true,true);
      finishTimer=setTimeout(()=>paint(),140);
    });
  }
  function hover(x,y){
    if(x===null)pendingHover=null;
    else if(queued){pendingHover=[x,y];return}
    const target=x===null||playing||sky.immersive?null:sky.hit(x,y);
    const id=target?.s.id??null;
    if(sky.hover===id)return;
    sky.hover=id;ui.tip.hidden=!target;ui.canvas.style.cursor=target?'pointer':'';
    if(target){
      ui.tip.textContent=target.s.note[0];
      const width=ui.tip.offsetWidth;
      const gap=Math.max(22,(target.r||0)+9);
      const left=target.x+gap+width<sky.w?target.x+gap:target.x-width-gap;
      ui.tip.style.left=clamp(left,4,sky.w-width-4)+'px';
      ui.tip.style.top=clamp(target.y-15,4,sky.h-35)+'px';
    }
    mark();
  }
  function info(s){
    pendingHover=null;
    sky.focus=s?.id??null;ui.card.hidden=!s;ui.tip.hidden=true;sky.hover=null;
    mark();
    if(!s)return;
    const [cn,en,area,story]=s.note;
    $('#object-name').textContent=cn;$('#latin').textContent=en;
    $('#taxonomy').textContent=s.solar?(s.phaseName?s.phaseName+' · 照亮 '+(s.lit*100).toFixed(1)+'%':'太阳系 · '+area):
      s.id===-31?'螺旋星系 · 仙女座方向':'恒星 · '+area+' · 银河系';
    $('#story').textContent=story;
    $('#bearing').textContent=compass(s.az)+' '+(Math.round(s.az)%360)+'°';
    $('#height').textContent='高度 '+s.alt.toFixed(1)+'°';
    $('#mag').textContent='视星等 '+s.mag.toFixed(2);
    drawPortrait($('#medallion'),s);
  }
  function aim(){
    if(sky.lake.enabled){
      const moon=sky.objects.find(s=>s.id==='Moon');
      sky.az=moon?(moon.az+(sky.w<600?10:19))%360:location.lat<0?40:235;
      sky.alt=sky.w<600?13:11;
      sky.zoom=1;
      if(moon&&moon.alt>44){
        sky.zoom=.84;
        const headroom=Math.atan(sky.h*.35/sky.lens)*360/Math.PI;
        sky.alt=Math.max(sky.alt,moon.alt-headroom);
      }
      return;
    }
    const month=Number(localTime().date.slice(5,7));
    const guide=[[5340,5056,4534],[7001,7924,7557],[15,8775,8781,39,-31],[2491,2943,2061]];
    const ids=guide[(Math.floor(month/3)+3)%4];
    let choices=sky.objects.filter(s=>ids.includes(s.id)&&s.alt>5);
    if(choices.length<2){
      choices=sky.objects.filter(s=>s.alt>16&&s.alt<70).slice(0,1);
    }
    const sum=key=>choices.reduce((n,s)=>n+s[key],0);
    sky.az=choices.length?(Math.atan2(sum('east'),sum('north'))*180/Math.PI+360)%360:180;
    sky.alt=choices.length?clamp(sum('alt')/choices.length-8,24,46):36;
    sky.zoom=1;
  }
  function refresh(recenter=false){
    stop(false); info(null);setTime();
    if(recenter)aim();
    paint(); remember();
  }
  function stop(redraw=true){
    if(!playing)return;
    playing=false;cancelAnimationFrame(animation);setPlayButton();
    if(redraw){paint();remember()}
  }
  function setPlayButton(){
    ui.play.setAttribute('aria-pressed',String(playing));
    ui.play.title=playing?'暂停四季轮转':'播放四季轮转';
    ui.play.setAttribute('aria-label',ui.play.title);
    ui.play.querySelector('use').setAttribute('href',playing?'#i-pause':'#i-play');
  }
  function advance(t){
    if(!playing)return;
    // Advance whole solar days so the viewing hour stays fixed.
    if(t-previousStep>=84&&!document.hidden){
      previousStep=t;instant+=86400000;
      if(localTime().date>'2099-12-31')instant=Astro.solarToUtc('1901-01-01',localTime().hour,location.lon);
      setTime();paint(true);
    }
    animation=requestAnimationFrame(advance);
  }
  ui.play.onclick=()=>{
    if(playing){stop();return}
    clearTimeout(finishTimer);
    info(null);playing=true;setPlayButton();previousStep=performance.now();advance(previousStep);
  };
  keys.forEach((b,i)=>b.onclick=()=>{
    const {date,hour}=localTime();
    const md=seasonDates[(i+(location.lat<0?2:0))%4];
    instant=Astro.solarToUtc(date.slice(0,5)+md,hour,location.lon);
    refresh(true);
  });
  $('#home').onclick=()=>refresh(true);
  function reveal(){
    if(!sky.immersive)return;
    clearTimeout(quietTimer);
    $('#quiet').classList.remove('idle');
    quietTimer=setTimeout(()=>$('#quiet').classList.add('idle'),2500);
  }
  function immersive(on){
    info(null);sky.immersive=on;
    root.classList.toggle('immersed',on);
    $('#quiet').hidden=!on;
    $('#freeze').hidden=!sky.lake.enabled||sky.lake.motion.matches;
    if(on)reveal();
    else{clearTimeout(quietTimer);$('#immerse').focus({preventScroll:true})}
    paint();remember();
  }
  function freeze(){
    sky.lake.frozen=!sky.lake.frozen;
    $('#freeze').textContent=sky.lake.frozen?'继续风景':'暂停风景';
    $('#freeze').blur();reveal();paint();
  }
  $('#immerse').onclick=()=>immersive(true);
  $('#back').onclick=()=>immersive(false);
  $('#freeze').onclick=freeze;
  root.addEventListener('pointermove',reveal);
  root.addEventListener('pointerdown',reveal);
  $('#scenic').onclick=()=>{
    stop(false);sky.lake.enabled=!sky.lake.enabled;
    $('#scenic').setAttribute('aria-pressed',String(sky.lake.enabled));
    if(sky.lake.enabled){aim();info(null)}
    paint();remember();
  };
  $('#lines').onclick=()=>{
    sky.lines=!sky.lines;$('#lines').setAttribute('aria-pressed',String(sky.lines));paint();remember();
  };
  $('#star-card .close').onclick=()=>{info(null);remember()};
  root.querySelectorAll('dialog').forEach(dialog=>{
    dialog.querySelector('.close').onclick=()=>dialog.close();
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
    });
  });
  window.addEventListener('keydown',e=>{
    if($('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
    if(e.key.toLowerCase()==='i'&&!e.repeat){immersive(!sky.immersive);return}
    if(sky.immersive&&e.key==='Escape'){immersive(false);return}
    if(sky.immersive&&e.code==='Space'&&!e.repeat&&!$('#freeze').hidden&&!e.target.closest?.('button')){
      e.preventDefault();freeze();return;
    }
    if(e.key==='Escape'){
      stop();info(null);remember();
    }
  });
  function travel(lat,lon,name=''){
    const {date,hour}=localTime();
    if(!$('#same-utc').checked)instant=Astro.solarToUtc(date,hour,lon);
    Object.assign(location,{lat,lon,name});
    ui.map.close();refresh();
  }
  const mapUpdate=mountWorld($('#world'),travel);
  const coords=$('#coords').elements;
  $('#place').onclick=()=>{
    stop();coords.lat.value=location.lat;coords.lon.value=location.lon;
    ui.map.showModal();mapUpdate(location.lat,location.lon);
  };
  $('#coords').onsubmit=e=>{
    e.preventDefault();travel(coords.lat.valueAsNumber,coords.lon.valueAsNumber);
  };
  const fields=$('#moment').elements;
  $('#clock').onclick=()=>{
    stop();const {date,hour}=localTime();
    fields.date.value=date;fields.hour.value=formatHour(hour);ui.time.showModal();
  };
  $('#now').onclick=()=>{instant=Date.now();ui.time.close();refresh()};
  $('#moment').onsubmit=e=>{
    e.preventDefault();const [h,m]=fields.hour.value.split(':').map(Number);
    instant=Astro.solarToUtc(fields.date.value,h+m/60,location.lon);ui.time.close();refresh();
  };
  function focusObject(s){
    if(!s)return;
    sky.az=s.az;sky.alt=s.alt;sky.zoom=s.id==='Moon'?2.5:1.5;
    info(s);paint();remember();
  }
  $('#find').onclick=()=>{
    stop();
    const list=$('#catalog');list.replaceChildren();
    for(const s of [...sky.objects].sort((a,b)=>Number(!!b.solar)-Number(!!a.solar)||b.alt-a.alt)){
      const button=document.createElement('button'),marker=document.createElement('i');
      marker.style.color=s.color;
      const name=document.createElement('span'),position=document.createElement('small');
      name.textContent=s.note[0]+(s.solar?' · '+(s.phaseName||'行星'):'');position.textContent=angles(s.az,s.alt);
      button.append(marker,name,position);list.append(button);
      button.onclick=()=>{
        ui.catalog.close();
        focusObject(s);
      };
    }
    ui.catalog.showModal();list.scrollTop=0;
  };
  bindSkyControls(ui.canvas,{
    pan(dx,dy){sky.pan(dx,dy);schedule()},
    zoom(factor,x,y){
      const prev=sky.zoom;
      sky.zoomAt(factor,x,y);
      if(sky.zoom!==prev)schedule();
    },
    hover, stop, save:remember,
    pick(x,y){
      if(sky.immersive){immersive(false);return}
      if(queued)paint();
      info(sky.hit(x,y)?.s);
    },
    reset(){refresh(true)}
  });
  function load(state){
    const saved=restore(state);setTime();
    if(!saved)aim();
    info(sky.objects.find(s=>s.id===sky.focus));paint();
  }
  load(window.openai?.widgetState);
  window.addEventListener('openai:set_globals',e=>{
    if(e.detail?.globals?.widgetState)load(e.detail.globals.widgetState);
  });
  new ResizeObserver(()=>{
    if(sky.w!==ui.canvas.clientWidth||sky.h!==ui.canvas.clientHeight){
      sky.resize();hover(null,null);paint();
    }
  }).observe(root);
})();
