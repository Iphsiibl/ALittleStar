(() => {
  'use strict';

  // 165 × 100 drawing space. Hooves and paws stay on the y = 100 baseline.
  // Only fixed contours are cached. The neck and chest flex with each breath.
  const contours = new Map();
  const { sin, cos, PI } = Math;
  const ease = x => {
    const u = Math.max(0, Math.min(1,x));
    return u*u*(3-2*u);
  };
  function pulse(t, start, rise, hold, fall) {
    return ease((t-start)/rise) * (1-ease((t-start-rise-hold)/fall));
  }
  function path(shape) {
    if(typeof shape !== 'string')return shape;
    if(!contours.has(shape))contours.set(shape,new Path2D(shape));
    return contours.get(shape);
  }
  function color(dark,light,t) {
    const ch = shift => {
      const a=(dark>>shift)&255,b=(light>>shift)&255;
      return Math.round(a+(b-a)*t);
    };
    return 'rgb('+ch(16)+','+ch(8)+','+ch(0)+')';
  }

  window.drawWildlife = function drawWildlife(c,x,groundY,size,t=0,season=1,daylight=0) {
    if(!(size>0))return;
    const sun = ease(daylight);
    const ink=color(0x080f1e,0x211f2b,sun);
    const far=color(0x0c1526,0x302939,sun);
    const leg=color(0x111c2e,0x45363c,sun);
    const fur=color(0x1d2d43,0x785442,sun);
    const pale=color(0xb8bbbc,0xf4debc,sun);
    const gold=['#efc399','#ffcc93','#ffb478','#f3d3ad'][season]||'#f8c597';
    const small=size<74;
    const rhythm=t%19;
    // Two short pauses to look down at the water, separated by alert poses.
    const look=pulse(rhythm,4.3,1.55,.85,1.3)+.52*pulse(rhythm,13,.95,.45,.82);
    const breathe=.37*sin(t*2.62)+.095*sin(t*1.27);
    const flick=pulse(t%9.7,2.1,.12,.024,.23)-.27*pulse(t%9.7,2.46,.10,0,.16);
    const blink=pulse(t%6.9,3.13,.075,.035,.116);
    c.save();
    c.setLineDash([]);
    c.translate(x,groundY);
    c.scale(size/100,size/100);
    c.translate(-71.5,-100);
    c.lineCap='round'; c.lineJoin='round';
    const alpha=c.globalAlpha;
    function fill(shape,paint,opacity=1) {
      c.globalAlpha=alpha*opacity; c.fillStyle=paint;
      c.fill(path(shape));
    }
    function line(shape,paint,width,opacity=1) {
      c.globalAlpha=alpha*opacity;c.strokeStyle=paint;c.lineWidth=width;
      c.stroke(path(shape));
    }
    function oval(x,y,rx,ry,angle,paint,opacity=1) {
      c.globalAlpha=alpha*opacity;c.fillStyle=paint;
      c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,PI*2); c.fill();
    }
    function wash(x,y,a,b,...stops) {
      const g=c.createLinearGradient(x,y,a,b);
      for(const [offset,paint] of stops)g.addColorStop(offset,paint);
      return g;
    }
    function pivot(x,y,a) {
      c.translate(x,y);c.rotate(a);c.translate(-x,-y);
    }

    // A crouching rabbit, folded haunches, feet planted beneath the chest.
    c.save();
    const twitch=pulse(t%8.6,1.75,.14,.22,.47);
    const sniff=pulse(t%7.4,3.65,.55,.9,.5);
    const tilt=.03*sin(t*2.2)-.16*sniff;
    fill('M15 99Q19 95 21 94L26 94L27 98Q31 97 31 99.8L19 100Z',far);
    fill('M8 96C.6 97 1.4 90 4 88Q5.5 87 8 89Q11 91 8 96Z',fur);
    line('M2.5 91Q3.4 87 7.4 88.9',pale,.9,.62);
    fill('M7 97C3 91 8 82 15 81C18 80 21 82 23 78L29 84Q28 90 26 92L25 97Q29 97.2 29 99L26 100L21 100L20 97Q16 98 15 98Q20 97 20 99.8L11 100Q8 100 7 97Z',
      wash(12,81,19,100,[0,fur],[.51,leg],[1,ink]));
    line('M6.4 91C7.3 85 11 81 16 81Q19 81 21.5 80',gold,.84,.46);
    fill('M9 97C4 90 12 84 16 88Q20.4 93 14 97L19.8 98.9L9.2 99.5Z',wash(15,86,12,99,[0,fur],[1,ink]),.7);
    line('M8.6 94C7 90 12 85 15 87Q19 88 17.4 93',pale,.55,.23);
    line('M16 97Q18 96 19.6 94',ink,.9);
    c.save();
    pivot(23,84,tilt);
    c.translate(0,-sniff*.8);
    c.save();
    pivot(24,78,.12*twitch+.07*sniff);
    fill('M23 79C20.5 74.4 22.4 61 24.8 62C27.4 63 26.5 74.7 25.2 78Z',far);
    line('M23.2 64.5Q24.5 59.7 25.6 63.9L26.1 69',gold,.67,.5);
    c.restore();
    c.save();
    pivot(22.6,78,-.29*twitch+.026*sin(t*2.2));
    fill('M21.1 79C18.3 75.2 13.7 61 16.8 62.2C20 63.6 23.7 72 23.7 78Z',fur);
    fill('M21.5 76.6Q16.4 67 16.9 64.7Q20.2 67.3 22.7 76Z',gold,.38);
    line('M19 75C16.9 69 14.5 61.8 16.8 62.2Q18.3 62.6 19.6 65.1',gold,.75,.62);
    c.restore();
    fill('M19.5 84Q18.8 79 21.8 76.6C26.5 73.8 30.2 76.7 31.6 80.7Q35.7 84.8 30.2 85.9Q28.6 87 25.4 86.5L24 89Q20.8 89 19.5 84Z',
      wash(25,75,24,89,[0,fur],[.65,leg],[1,far]));
    line('M24.4 75.5Q29 74.6 31.4 80.1L32.7 82',gold,.77,.61);
    line('M31.6 85.2Q29 87 26.9 86.3',pale,.87,.45);
    line('M26 86.7Q26.5 88.2 25.7 89.8',pale,.65,.32);
    oval(28,80.3,1.05,1.18,0,ink);
    oval(28.35,79.88,.53,.48,0,gold,.94);
    oval(32.87,82.7+.22*sniff*sin(t*20),.82,.52,-.33,ink);
    c.restore();
    c.restore();

    // Fawn, far legs. The hock steps back behind the hind knee.
    fill('M55 49C63 50 68 57 69 64Q69 67 62.5 75Q61 77 62.3 81L65.8 93.3Q66.7 94 66.7 96L68 98L64.2 99L62.8 96L62.4 93.6L57.6 81Q56.3 78.2 57.3 76.4L60.2 67L52 58Z',far);
    fill('M63.2 96Q67 95.5 69.5 99L69.5 99.9L63.4 99.9Z',ink);
    fill('M90.8 52Q100 51 98.4 62L93.2 75.3Q92.5 78 91 79L87.6 93.7L88 96.3L85 98L83.8 95.4L84.2 92.3L86.6 78Q86.3 76 87.6 73.8L89.5 63.2Z',far);
    fill('M84.6 96.2Q87 95.4 88.3 96.5L91 98.9L90.8 100L84.2 100Z',ink);
    line('M61.9 80.5L65.6 93.3M92.5 76L88 93',gold,.54,.28);

    // White underside of the short tail.
    c.save();
    pivot(49,43,-.23*flick+.025*sin(t*2.13));
    fill('M51 44C46 41 40 43 35 34Q34 43 40 47Q37.3 46.4 37 46C38.9 49 42.5 50 48 49Z',leg);
    fill('M45 46Q39 44 35 36C34.8 40.7 38.6 46.7 42 47.7L39 47Q42 49.4 45.7 49Z',pale,.72);
    line('M35.1 34.5Q39 40.7 45 40.8',gold,.9,.6);
    line('M35 35Q33.7 47 43.3 49',pale,.53,.31);
    c.restore();

    const headX=116.5+15.6*look+.32*sin(t*.84);
    const headY=20.7+20.4*look+.52*sin(t*1.95)-breathe;
    const headA=.94*look+.023*sin(t*1.44);
    const hx=(u,v)=>headX+u*cos(headA)-v*sin(headA);
    const hy=(u,v)=>headY+u*sin(headA)+v*cos(headA);
    const body=new Path2D();
    body.moveTo(43,48);
    body.bezierCurveTo(43,37,53,34,66,36.7-breathe);
    body.bezierCurveTo(76,38.4-breathe,82,38.2-breathe,90,37.4-breathe);
    body.bezierCurveTo(101,36.6-breathe,102+13*look,27+2*look,hx(-5.9,-4.1),hy(-5.9,-4.1));
    const back=new Path2D(body);
    body.lineTo(hx(4,4),hy(4,4));
    const throat=new Path2D();
    throat.moveTo(hx(4,4),hy(4,4));
    function lowerNeck(p) {
      p.bezierCurveTo(111+10*look,35+16*look,112+1.2*look,50,107,59+breathe);
      p.quadraticCurveTo(105,64+breathe,99,65);
    }
    lowerNeck(body);lowerNeck(throat);
    body.bezierCurveTo(82,67+breathe,74,59+breathe,63,60);
    body.bezierCurveTo(55.7,60.9,44,63,43,48);
    const coat=wash(77,34,73,65,[0,fur],[.36,leg],[.77,leg],[1,far]);
    fill(body,coat);
    fill('M64 59Q71 57 83 61T101 63.2Q94 66 84 64Q70 59.5 64 60Z',pale,.17);
    line(back,gold,small?1.46:.97,.57);
    line(throat,gold,small?1.18:.9,.49);

    // Near legs include shoulder, elbow, pastern and split hoof.
    fill('M43 47Q42 54 46.5 60.4Q49.8 65.2 48 69.3L43.5 77Q42.1 78.6 43.1 81L41 93Q39.3 94 40.9 97.2L44.6 97Q44.4 95 44.4 93.7L47.2 81.8Q47.7 79.2 49.2 78L57 68.3Q60 65.5 59.4 62.2Q62.3 58 65 52L61 45Z',
      wash(52,44,48,71,[0,leg],[.6,leg],[1,far]));
    fill('M40.5 96Q43.5 95.2 45.3 97L47.2 99L46.7 100L40.6 100Z',ink);
    line('M43.1 47.8Q42.4 54 46.5 60.4Q49.8 65.2 48 69.3L43.5 77Q42.1 78.6 43.1 81L41 93',gold,.66,.33);
    line('M60 58Q60.4 63.4 56 67.4L49 77',ink,.58,.58);
    fill('M94.6 51.5Q93.2 57.5 97.4 66L100.9 75.2Q100.4 77.3 101.6 79.2L103.4 92.9Q102.8 95.3 104.1 97.1L107.5 96.8L106.8 93.5L106.1 79Q106.7 76.5 105.3 74.1L105 62Q108.4 56.2 105.7 49Z',
      wash(102,47,100,86,[0,leg],[.47,leg],[1,far]));
    fill('M103.8 96L107.3 95.8Q110.3 97.8 110.6 99.5L110.2 100L104.1 100Z',ink);
    line('M105.7 60.8Q104.6 63.1 105.3 74.1Q106.7 76.5 106.1 79L106.9 92.8M107.4 96.2L110 99',gold,.72,.46);
    line('M92.3 47Q96.9 45.8 100.1 48.1M97.4 66L101 76',ink,.76,.44);
    line('M105.7 39Q103 45 105.4 50.3',pale,.64,.24);
    // Irregular rows of fawn spots fading into the winter coat.
    const spots=[[49,41,1.23],[55,39,1],[60.6,40.2,1.2],[68,40.55,.9],[73.3,41.1,1],
      [78.3,41.3,.96],[83.6,40.7,.77],[90.2,41.2,.81],[48,47,1.02],[53.4,44,1.54],
      [59.3,45.5,1.14],[64,43.7,.87],[70.3,46.9,1.28],[76,45.2,1],[81,46.7,1.23],
      [87.3,44.6,.98],[51.4,50.4,.88],[56.6,48.8,1.03],[63.5,49.8,1.19],[72.7,51.4,.73],[77.7,50.6,.87]];
    const strength=[.68,.62,.43,.16][season]||.5;
    for(const [u,v,r] of spots)oval(u,v-breathe*.68,r*(small?1.2:1),r*.76,-.26,pale,strength*r*.86);

    // Tilt the skull about its joint while the upper neck stays attached.
    c.save();
    c.translate(headX,headY);
    c.rotate(headA);
    c.translate(-116.5,-20.7);
    c.save();
    pivot(119,16,.12*flick+.19*look+.044*sin(1.23*t));
    fill('M116.5 17.1C115.6 9.8 119 4 124.9 .5C126.6 6.7 124.7 12 120 16.4Z',far);
    fill('M118.7 13C118.9 9.7 121.4 5.9 124 2.6Q123.6 8.2 118.7 13Z',gold,.26);
    line('M116.9 12.6C117.5 7 120.7 3 124.9 .5Q126.6 7.2 122.9 12.4',gold,.81,.69);
    c.restore();
    fill('M109 20C110 14 114 12.2 119.5 12.3Q125.8 12.3 129 18.6Q131.9 22.8 138.1 24.1Q140 25 138.1 28Q136.2 30.7 131.7 30L125.3 29.2Q120 31.7 115.6 28.6Q110 25 109 20Z',
      wash(126,12,120,31,[0,fur],[.53,leg],[1,far]));
    fill('M116 24C121 28.7 122 26.1 127.3 26.8Q131 27.3 134.1 27.3L137.9 27.2Q136.4 30 131.8 30L125 29.2Q118.1 31.7 116 24Z',pale,.31);
    line('M116 12.7Q124.4 10.4 129 18.7Q132.3 22.8 138 24.1',gold,small?1.17:.82,.8);
    line('M137 29.1Q133.8 30.6 125.4 29.1',pale,.8,.57);
    line('M130.8 27Q134 28.4 136.8 27.3',ink,.68,.88);
    fill('M134 23.2Q140 23.2 138.7 26Q138.2 27.6 136.4 27L134 25Z',ink);
    line('M135.7 23.5L138 24.1',pale,.68,.52);
    oval(123,19.6,2.45,1.75,.12,pale,.19);
    oval(123.4,19.65,2.08,1.55*(1-blink)+.18,.14,ink);
    oval(123.9,19.85,1.3,.99,.08,gold,(1-blink)*.21);
    oval(124.06,19.11,small ? .94 : .63,.64,0,gold,(1-blink)*.98);
    line('M120.2 16.9Q122.8 15.5 125.2 17.1',gold,.74,.52);
    c.save();
    pivot(113.6,16.8,-.51*flick-.23*look-.027*sin(t*2.05));
    fill('M114.3 17.9C106 18.3 100.4 13.5 97.5 3C105.8 4.3 112.6 7.4 115.6 15.5Z',fur);
    fill('M112.4 16Q103.2 14.9 99.6 5.1Q109.4 8.2 112.4 16Z',ink);
    fill('M111.3 14.4L102 7.3Q105 12.8 111.3 14.4Z',gold,.26);
    line('M103.8 14.4Q99.9 11.7 97.5 3Q108 4.3 112.4 10',gold,.88,.74);
    c.restore();
    c.restore();
    c.restore();
  };
})();
