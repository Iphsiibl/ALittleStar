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
    let active='Moon';
    function render(){
      const {bodies,place,date,time,sun}=api.state();
      $('#atlas-place').textContent=place+' · '+date+' '+time+' 地方平太阳时';
      const s=bodies.find(o=>o.id===active);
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
