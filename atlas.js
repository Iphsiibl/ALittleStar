(() => {
  'use strict';
  function disc(canvas,s){
    const c=canvas.getContext('2d'),half=canvas.width/2;
    c.clearRect(0,0,canvas.width,canvas.height);
    drawBodyDisc(c,half,half,half*(s.id==='Saturn'?.45:.92),s,Solar.brightLimb(s));
  }
  window.mountAtlas=function(api){
    const $=q=>document.querySelector('#als-sky '+q);
    const dialog=$('#atlas'),list=$('#atlas-planets'),center=$('#center-body');
    let active='Moon',mode='system';
    const day=86400000, pad=n=>String(n).padStart(2,'0');
    const inRange=date=>date>='1901-01-01'&&date<='2099-12-31';
    function renderCalendar(moon){
      const {ms,date,lat,lon}=api.state();
      disc($('#phase-disc'),moon);
      $('#phase-title').textContent=moon.phaseName;
      $('#phase-ratio').textContent='亮面占比 '+(moon.lit*100).toFixed(1)+'%';
      $('#phase-distance').textContent='距你约 '+(moon.dist*14959.78707).toFixed(1)+' 万公里';
      const days=$('#phase-days');
      days.replaceChildren();
      for(let i=-3;i<=3;i++){
        const t=ms+i*day,local=Astro.utcToSolar(t,lon);
        const item=document.createElement('button'),icon=document.createElement('canvas');
        const s=i===0?moon:Solar.positions(t,lat,lon,'Moon')[0];
        item.type='button';item.disabled=!inRange(local.date);
        item.setAttribute('aria-pressed',String(i===0));
        item.setAttribute('aria-label',local.date+' '+s.phaseName);
        icon.width=icon.height=96;disc(icon,s);
        item.append(icon,local.date.slice(8));days.append(item);
        item.onclick=()=>api.at(t);
      }
      for(const [selector,n] of [['#before-week',-7],['#after-week',7]]){
        const b=$(selector),t=ms+n*day;
        b.disabled=!inRange(Astro.utcToSolar(t,lon).date);b.onclick=()=>api.at(t);
      }
      const quarters=$('#quarters');quarters.replaceChildren();
      let event=Astronomy.SearchMoonQuarter(new Date(Astro.solarToUtc(date,0,lon)));
      for(let i=0;i<4;i++,event=Astronomy.NextMoonQuarter(event)){
        const t=event.time.date.getTime(),local=Astro.utcToSolar(t+30000,lon);
        const item=document.createElement('button'),label=document.createElement('span');
        const minute=Math.floor(local.hour*60);
        item.type='button';item.disabled=!inRange(local.date);
        label.textContent=local.date.slice(5).replace('-','/')+' '+pad(Math.floor(minute/60))+':'+pad(minute%60);
        item.append(Solar.phaseName(event.quarter*90),label);quarters.append(item);
        item.onclick=()=>api.at(Astro.solarToUtc(local.date,minute/60,lon));
      }
    }
    const selector=$('#plan-object');
    const clock=hour=>pad(Math.floor(hour))+':'+pad(Math.floor(hour*60+1e-6)%60);
    const chart=$('#altitude'),slider=$('#track-time'),pick=$('#visit-picked');
    let samples=[],hourAt;
    function drawTrack(){
      if(!dialog.open||mode!=='plan'||!samples.length)return;
      const n=slider.valueAsNumber,{ms,alt,sun}=samples[n];
      hourAt=drawAltitude(chart,samples,12,12+n/4);
      const {date,lon}=api.state(),local=Astro.utcToSolar(ms,lon);
      const status=alt<0?'地平线下':sun>=0?'白天':sun>=-6?'晨昏':'夜间';
      const reading=(date===local.date?'当日 ':'次日 ')+clock(local.hour)+' · '+alt.toFixed(1)+'° · '+status;
      $('#track-reading').textContent=reading;slider.setAttribute('aria-valuetext',reading);
      pick.disabled=alt<0||!inRange(local.date);
      pick.onclick=()=>{dialog.close();api.at(ms);api.center(active)};
    }
    function scrub(e){
      if(!hourAt)return;
      slider.value=Math.round(4*hourAt(e));drawTrack();
    }
    chart.onpointerdown=e=>{chart.setPointerCapture(e.pointerId);scrub(e)};
    chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId))scrub(e)};
    slider.oninput=drawTrack;
    new ResizeObserver(drawTrack).observe(chart);
    function renderPlan(){
      const {date,lat,lon}=api.state();
      selector.value=active;
      const events=Planner.day(active,date,lat,lon);
      for(const [name,t] of Object.entries(events)){
        const local=t===null?null:Astro.utcToSolar(t+30000,lon);
        $('#'+name).textContent=local?(local.date===date?clock(local.hour):'24:00'):'—';
      }
      const start=Astro.solarToUtc(date,12,lon);
      samples=Planner.track(active,start,lat,lon);
      const best=Planner.best(active,start,lat,lon,samples);
      slider.value=best?samples.indexOf(best):36;
      drawTrack();
      const when=best&&Astro.utcToSolar(best.ms,lon);
      const visit=$('#visit-best');
      visit.hidden=!best||!inRange(when.date);
      $('#best-result').textContent=best?(date===when.date?'当日 ':'次日 ')+clock(when.hour)+
        ' · 高度 '+best.alt.toFixed(1)+'°':'这段时间内无合适时刻';
      visit.onclick=()=>{dialog.close();api.at(best.ms);api.center(active)};
    }
    function render(){
      $('#atlas-title').setAttribute('aria-pressed',String(mode==='system'));
      $('#phase-tab').setAttribute('aria-pressed',String(mode==='calendar'));
      $('#plan-tab').setAttribute('aria-pressed',String(mode==='plan'));
      $('#phase-calendar').hidden=mode!=='calendar';$('#system-view').hidden=mode!=='system';
      $('#plan-view').hidden=mode!=='plan';
      $('.atlas-end').hidden=mode==='plan';
      const {bodies,place,date,time,sun}=api.state();
      $('#atlas-place').textContent=place+' · '+date+' '+time+' 地方平太阳时';
      const s=bodies.find(o=>o.id===active);
      if(mode==='calendar')renderCalendar(s);
      if(mode==='plan')renderPlan();
      for(const button of list.children){
        const item=bodies.find(o=>o.id===button.dataset.id);
        disc(button.querySelector('canvas'),item);
        const status=button.querySelector('small');
        status.className=item.alt<0?'down':'';
        status.textContent=item.alt<0?'地平线下':Math.round(item.alt)+'°';
        button.setAttribute('aria-pressed',String(item===s));
      }
      disc($('#disc'),s);
      $('#disc-name').textContent=s.note[0];$('#disc-en').textContent=s.id;
      $('#disc-phase').textContent=(s.phaseName||'行星')+' · 照亮 '+(s.lit*100).toFixed(1)+'%';
      $('#disc-pos').textContent=api.compass(s.az)+' '+(Math.round(s.az)%360)+'° · 高度 '+s.alt.toFixed(1)+'°';
      $('#disc-note').textContent=s.note[3];
      $('#disc-state').textContent=s.alt<0?'当前位于地平线下':sun>=0?'白天，星位供参考':'视星等 '+s.mag.toFixed(2);
      center.disabled=s.alt<0;
    }
    $('#phase-tab').onclick=()=>{mode='calendar';active='Moon';render()};
    $('#atlas-title').onclick=()=>{mode='system';render()};
    $('#plan-tab').onclick=()=>{mode='plan';render()};
    selector.onchange=()=>{active=selector.value;render()};
    function update(){
      const {bodies}=api.state(),moon=bodies.find(b=>b.id==='Moon');
      disc($('#solar-open canvas'),moon);
      $('#phase-preview').textContent=moon.phaseName+' · '+Math.round(moon.lit*100)+'%';
      if(dialog.open)render();
    }
    $('#solar-open').onclick=()=>{
      api.stop();
      if(!list.children.length){
        const {bodies}=api.state();
        for(const s of [bodies.find(o=>o.id==='Moon'),...bodies.filter(o=>o.id!=='Moon')]){
          selector.add(new Option(s.note[0]+'   '+s.id,s.id));
          const button=document.createElement('button'),icon=document.createElement('canvas');
          icon.width=icon.height=100; icon.setAttribute('aria-hidden','true');
          button.type='button';button.dataset.id=s.id;
          button.append(icon,s.note[0],document.createElement('small'));list.append(button);
          button.onclick=()=>{active=s.id;render()};
        }
      }
      dialog.showModal();render();dialog.scrollTop=0;
    };
    center.onclick=()=>{dialog.close();api.center(active)};
    return {update};
  };
})();
