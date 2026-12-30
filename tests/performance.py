"""Run with Python, Playwright and its Chromium browser. No web server needed."""
from argparse import ArgumentParser
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


HOOK = """
Object.defineProperty(window,'SkyView',{
  set(View){
    this.instrumentedView=class extends View {
      constructor(...args){super(...args);window.view=this}
    }
  },
  get(){return this.instrumentedView}
});
"""
INSTRUMENT = """
() => {
  window.stats={};
  function wrap(obj,name){
    const fn=obj[name];
    obj[name]=function(...args){
      const t=performance.now();
      const result=fn.apply(this,args);
      (stats[name]??=[]).push(performance.now()-t);
      return result;
    };
  }
  for(const [obj,name] of [
    [view,'draw'],[view,'skyBackground'],[view.lake,'update'],
    [view.lake,'water'],[view.lake.shore,'layout'],[window,'drawRidges']
  ]) wrap(obj,name);
}
"""
SCENE = """
async ([mode,n])=>{
  const next=()=>new Promise(r=>requestAnimationFrame(r));
  const canvas=view.canvas;
  const target=view.targets.find(t=>t.s.id==='Moon') || view.targets[0];
  const step=i=>{
    const common={pointerType:'mouse',pointerId:1};
    if(mode==='pan'){
      canvas.dispatchEvent(new PointerEvent('pointermove',{...common,buttons:1,
        clientX:640+150*Math.sin(i*.12),clientY:360+32*Math.sin(i*.17)}));
    }else if(mode==='wheel'){
      canvas.dispatchEvent(new WheelEvent('wheel',{
        clientX:640,clientY:360,deltaY:(i%20<10?-1:1)*17,cancelable:true}));
    }else if(mode==='hover'){
      canvas.dispatchEvent(new PointerEvent(i%2?'pointerleave':'pointermove',
        {...common,clientX:target.x,clientY:target.y}));
    }else if(mode==='season'){
      document.querySelectorAll('[data-season]')[(i+2)%4].click();
    }
  };
  const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
  const round=v=>Math.round(v*10)/10;
  const p95=a=>a.slice().sort((a,b)=>a-b)[Math.ceil(a.length*.95)-1];
  const delta=[],input=[];
  let prev=await next();
  window.stats={};
  for(let i=0;i<n;i++){
    const start=performance.now();
    step(i);
    input.push(performance.now()-start);
    const now=await next();
    delta.push(now-prev);
    prev=now;
  }
  if(mode==='hover'&&(!target||!document.querySelector('#hover-name').textContent))throw Error('no hover');
  if((mode==='pan'||mode==='wheel')&&!(stats.draw?.length>=n*.9))throw Error('no camera movement');
  const timings={};
  for(const [name,values] of Object.entries({...stats,input})){
    timings[name]=[values.length,round(avg(values)),round(p95(values))];
  }
  return {mode,frames:n,rafHz:round(1000/avg(delta)),frameP95ms:round(p95(delta)),
    over33ms:delta.filter(x=>x>33.5).length,timings};
}
"""


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--frames", type=int, default=80)
    parser.add_argument("--dpr", type=float, default=1)
    args = parser.parse_args()
    url = (args.root / "index.html").resolve().as_uri()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        print("Chromium", browser.version, "1280x720 DPR", args.dpr,
              "timings = [calls, mean ms, p95 ms]", flush=True)
        errors = []
        for mode in ("hover", "pan", "wheel", "season", "play", "idle"):
            page = browser.new_page(viewport={"width": 1280, "height": 720},
                                    device_scale_factor=args.dpr)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.add_init_script(HOOK)
            page.goto(url)
            page.wait_for_function("!!window.view?.texture && (!view.scene || view.scene.hd)")
            page.wait_for_timeout(400)
            page.evaluate(INSTRUMENT)
            if mode == "pan":
                page.mouse.move(640, 360)
                page.mouse.down()
            if mode == "play":
                page.locator("#play").click()
            length = {"hover": 24, "season": 8, "play": 120}.get(mode, args.frames)
            result = page.evaluate(SCENE, [mode, length])
            print(json.dumps(result), flush=True)
            if mode == "pan":
                page.mouse.up()
            if mode == "play":
                page.locator("#play").click()
            if mode in ("pan", "wheel", "season", "play"):
                page.wait_for_function("""!view.scene || (view.scene.hd && !view.lake.props.moving &&
                    view.scene.frame===view.frame && view.scene.az===view.az && view.scene.zoom===view.zoom)""")
            if mode == "hover" and page.locator(".reticle").count():
                assert "draw" not in result["timings"], "hover forced a full sky redraw"
            page.close()
            assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
