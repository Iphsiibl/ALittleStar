(() => {
  'use strict';
  const A=window.Astronomy, rad=Math.PI/180;
  const bodies=[
    ['Mercury','水星','#e6d4c2','离太阳最近的行星。从地球看，它总在太阳附近，常在日出前或日落后短暂露面。'],
    ['Venus','金星','#ffedc3','浓密的云层反射阳光，令金星十分明亮。和月亮一样，它也会呈现盈亏变化。'],
    ['Mars','火星','#ff9b73','表面的氧化铁让火星呈现橙红色。它靠近地球时，亮度会明显增加。'],
    ['Jupiter','木星','#ffe2b9','太阳系最大的行星。用小型望远镜，可以看到它旁边几颗不断移动的伽利略卫星。'],
    ['Saturn','土星','#f5d499','土星环由无数冰粒和岩石碎屑组成。用望远镜可以看到环的倾斜角度随年份改变。'],
    ['Uranus','天王星','#a8eff1','这颗冰巨星的自转轴几乎躺在公转轨道面上。通常需要双筒镜或望远镜才能认出它。'],
    ['Neptune','海王星','#86afff','离太阳最远的大行星，绕太阳一周约需 165 年。它很暗，需要望远镜观测。'],
    ['Moon','月球','#fff3d1','月球围绕地球公转，我们看到的向阳面大小随之改变，形成月相。']
  ];
  const phaseNames=['新月','蛾眉月','上弦月','盈凸月','满月','亏凸月','下弦月','残月'];
  function phaseName(angle){
    // Reserve the four principal names for a small interval around the event.
    const q=Math.round(angle/90);
    return phaseNames[Math.abs(angle-90*q)<6?(q*2)%8:2*Math.floor(angle/90)+1];
  }
  // Apparent topocentric positions, equator/equinox of date. No refraction:
  // the plotted horizon is the same geometric horizon used by the star layer.
  function direction(id,time,observer){
    const eq=A.Equator(id,time,observer,true,true);
    const {azimuth:az,altitude:alt}=A.Horizon(time,observer,eq.ra,eq.dec);
    const r=Math.cos(alt*rad);
    return {az,alt,dist:eq.dist,east:r*Math.sin(az*rad),north:r*Math.cos(az*rad),up:Math.sin(alt*rad)};
  }
  function positions(ms,lat,lon,only=null){
    const time=A.MakeTime(new Date(ms)),observer=new A.Observer(lat,lon,0);
    const sun=direction('Sun',time,observer);
    return bodies.filter(([id])=>!only||id===only).map(([id,cn,color,description])=>{
      const moon=id==='Moon', phase=moon?A.MoonPhase(time):null;
      const light=A.Illumination(id,time);
      return {id,solar:true,sun,color,note:[cn,id,moon?'地球的卫星':'行星',description],
        ...direction(id,time,observer),mag:light.mag,lit:light.phase_fraction,phase,
        phaseName:moon?phaseName(phase):null};
    });
  }
  // Direction of the sun in a tangent plane, rightward then downward
  // with the observer's zenith at the top of the disc.
  function brightLimb(s){
    const a=(s.sun.az-s.az)*rad,p=s.alt*rad,b=s.sun.alt*rad;
    return Math.atan2(Math.sin(p)*Math.cos(b)*Math.cos(a)-Math.cos(p)*Math.sin(b),
                      Math.cos(b)*Math.sin(a));
  }
  window.Solar={positions,direction,phaseName,brightLimb};
})();
