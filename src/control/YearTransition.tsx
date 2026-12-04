import { useEffect, useRef, type CSSProperties } from "react";
import { cardFragments, crackNetwork, fallPosition, polygonClip, randomSource, stripFragments, YEAR_TIMING } from "./cinematicGeometry";
import { createIntroTimeline, REDUCED_INTRO_DURATION } from "./introTimeline";
import "./year-transition.css";

const CRACKS = crackNetwork();
const SVG = "http://www.w3.org/2000/svg";
const SOURCE_SELECTOR = "header, .design-intro, .design-quick-resources, .month-tabs, .month-view .month-heading, .month-view .weekday-strip, .month-view .day-cell";
type Particle = { x:number; y:number; vx:number; vy:number; born:number; life:number; size:number; angle:number; spin:number; gold:boolean };
type Snapshot = { element:HTMLElement; bounds:DOMRect; template:HTMLElement; palette:Record<string,string>; redesigned:boolean; themeName:string };

export default function YearTransition({onStart,onRebuild,onDone}:{onStart:()=>void;onRebuild:()=>void;onDone:()=>void}) {
  const transition=useRef<HTMLDivElement>(null);
  const layer=useRef<HTMLDivElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const callbacks=useRef({onStart,onRebuild,onDone});
  callbacks.current={onStart,onRebuild,onDone};
  useEffect(()=>{
    const app=document.querySelector<HTMLElement>(".calendar-surface");
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const animations:Animation[]=[];
    const particles:Particle[]=[];
    const small=innerWidth<650;
    const random=randomSource(2027+innerWidth);
    const maximumParticles=small?54:100;
    const origin={x:innerWidth*.51,y:innerHeight*.455};
    let stopped=false;
    const timeline=createIntroTimeline({
      // These browser methods require Window as their receiver. Passing the raw
      // methods to timeline options makes Chromium throw "Illegal invocation".
      request:callback=>window.requestAnimationFrame(callback),
      cancel:frame=>window.cancelAnimationFrame(frame),now:()=>performance.now(),
      isVisible:()=>document.visibilityState!=="hidden",
      onStart:()=>{ transition.current?.classList.add("intro-playing"); callbacks.current.onStart(); },
      onFrame:elapsed=>{ if(!reduced.matches)draw(elapsed); },
      onPause:()=>{ transition.current?.classList.add("intro-paused"); animations.forEach(animation=>animation.pause()); },
      onResume:()=>{ transition.current?.classList.remove("intro-paused"); animations.forEach(animation=>animation.play()); },
    });
    const later=(callback:()=>void,time:number)=>timeline.at(time,callback);
    const resizeCanvas=()=>{
      if(!canvas.current)return;
      const ratio=Math.min(devicePixelRatio||1,small?1.25:1.5);
      canvas.current.width=Math.round(innerWidth*ratio);
      canvas.current.height=Math.round(innerHeight*ratio);
      canvas.current.getContext("2d")?.scale(ratio,ratio);
    };
    const visible=()=>Array.from(app?.querySelectorAll<HTMLElement>(SOURCE_SELECTOR)??[])
      .filter(element=>{
        const b=element.getBoundingClientRect();
        const clip=element.closest(".calendar-pager")?.getBoundingClientRect();
        const left=Math.max(0,clip?.left??0),right=Math.min(innerWidth,clip?.right??innerWidth);
        const top=Math.max(0,clip?.top??0),bottom=Math.min(innerHeight,clip?.bottom??innerHeight);
        return b.width>0 && b.height>0 && b.bottom>top && b.top<bottom && b.right>left+.5 && b.left<right-.5;
      }).slice(0,small?23:31);
    const capture=():Snapshot[]=>{
      const theme=app?.querySelector<HTMLElement>(".calendar-theme");
      const palette:Record<string,string>={};
      const redesigned=!!theme?.classList.contains("ceam-redesign");
      if(theme){
        const style=getComputedStyle(theme);
        for(const key of ["--ceam-accent","--ceam-accent-end","--ceam-heading","--ceam-soft","--ceam-border","--ceam-page","--ceam-glow","--ceam-on-accent","--ceam-secondary","--ceam-tertiary",
          "--palette-bg","--palette-panel","--palette-text","--palette-muted","--palette-line","--palette-soft","--palette-shadow"])
          palette[key]=style.getPropertyValue(key);
      }
      return visible().map(element=>{
        const bounds=element.getBoundingClientRect();
        const style=getComputedStyle(element);
        const template=element.cloneNode(true) as HTMLElement;
        template.removeAttribute("id");
        template.querySelectorAll("[id]").forEach(child=>child.removeAttribute("id"));
        Object.assign(template.style,{
          position:"absolute",inset:"0",margin:"0",width:bounds.width+"px",height:bounds.height+"px",
          minWidth:"0",maxWidth:"none",visibility:"visible",transform:"none",animation:"none",
          backgroundColor:style.backgroundColor,backgroundImage:style.backgroundImage,
          borderColor:style.borderColor,borderRadius:style.borderRadius,color:style.color,
          boxShadow:style.boxShadow,fontFamily:style.fontFamily,
        });
        return {element,bounds,template,palette,redesigned,themeName:theme?.dataset.theme??""};
      });
    };
    const spawnDust=(bounds:DOMRect,born:number,count=3)=>{
      for(let i=0;i<count && particles.length<maximumParticles;i++) particles.push({
        x:bounds.left+random()*bounds.width,y:bounds.top+random()*bounds.height,
        vx:(random()-.5)*190,vy:-30-random()*135,born:born+random()*250,
        life:900+random()*1250,size:1+random()*3.2,angle:random()*6.28,spin:(random()-.5)*6,gold:random()>.25,
      });
    };
    const makeFragments=(snapshot:Snapshot,index:number,rebuilding:boolean)=>{
      if(!layer.current)return;
      const {bounds,template,palette}=snapshot;
      const wide=bounds.width>bounds.height*3;
      const polygons=wide?stripFragments(small?3:5,index+17):small?stripFragments(2,index+83):cardFragments(index+83);
      const distance=Math.hypot(bounds.left+bounds.width/2-origin.x,bounds.top+bounds.height/2-origin.y);
      polygons.forEach((polygon,part)=>{
        const face=document.createElement("div");
        face.className="fracture-piece calendar-theme"+(snapshot.redesigned?" ceam-redesign":"")+(rebuilding?" assembling":"");
        if(snapshot.themeName)face.dataset.theme=snapshot.themeName;
        face.setAttribute("aria-hidden","true");
        Object.assign(face.style,{
          left:bounds.left+"px",top:bounds.top+"px",width:bounds.width+"px",height:bounds.height+"px",
          clipPath:polygonClip(polygon),
        });
        // CSS custom properties must use setProperty; style[key] does not apply them.
        for(const [key,value] of Object.entries(palette))face.style.setProperty(key,value);
        face.append(template.cloneNode(true));
        const outline=document.createElementNS(SVG,"svg");
        outline.setAttribute("viewBox","0 0 100 100");
        outline.setAttribute("preserveAspectRatio","none");
        outline.classList.add("shard-outline");
        const edge=document.createElementNS(SVG,"polygon");
        edge.setAttribute("points",polygon.map(point=>point.join(",")).join(" "));
        edge.setAttribute("vector-effect","non-scaling-stroke");
        outline.append(edge);face.append(outline);
        layer.current!.append(face);
        const spin=(random()-.5)*(rebuilding?48:115);
        const dx=(bounds.left+bounds.width/2-origin.x)*.25+(random()-.5)*180;
        if(rebuilding){
          const dy=100+random()*130+(bounds.top-origin.y)*.1;
          const rotation=(part%2?1:-1)*(12+random()*25);
          animations.push(face.animate([
            {transform:`translate3d(${dx*1.5}px,${dy}px,120px) rotateX(${spin}deg) rotateZ(${rotation}deg) scale(.84)`,opacity:0},
            {transform:"translate3d(0,-3px,0) rotateX(0) rotateZ(0) scale(1.008)",opacity:1,offset:.84},
            {transform:"translate3d(0,0,0) rotateX(0) rotateZ(0) scale(1)",opacity:1},
          ],{duration:1040,delay:Math.min(330,distance*.28)+part*32,easing:"cubic-bezier(.16,1,.3,1)",fill:"both"}));
        } else {
          const vy=-65-random()*100;
          const gravity=innerHeight+240+random()*200;
          const frames:Keyframe[]=Array.from({length:13},(_,n)=>{
            const t=n/12;
            const point=fallPosition(t,dx,vy,gravity);
            return {offset:t,transform:`translate3d(${point.x}px,${point.y}px,${t*110}px) rotateX(${spin*t*.75}deg) rotateY(${spin*t*.4}deg) rotateZ(${spin*t}deg) scale(${1-t*.14})`,
              opacity:t<.62?1:Math.max(0,(1-t)/.38)};
          });
          animations.push(face.animate(frames,{duration:1460+random()*250,delay:Math.min(260,distance*.2)+part*35,easing:"linear",fill:"both"}));
        }
      });
      spawnDust(bounds,rebuilding?YEAR_TIMING.assemble+250:YEAR_TIMING.split+180,rebuilding?2:3);
    };
    const draw=(elapsed:number)=>{
      const context=canvas.current?.getContext("2d");
      if(!context||stopped)return;
      context.clearRect(0,0,innerWidth,innerHeight);
      // One soft shockwave; no rapid flashing or expensive per-particle blur.
      const wave=(elapsed-1250)/850;
      if(wave>0&&wave<1){
        context.beginPath();context.arc(origin.x,origin.y,wave*Math.max(innerWidth,innerHeight)*.9,0,Math.PI*2);
        context.strokeStyle=`rgba(242,203,116,${(1-wave)*.32})`;context.lineWidth=2+wave*3;context.stroke();
      }
      for(const particle of particles){
        const age=elapsed-particle.born;
        if(age<0||age>particle.life)continue;
        const t=age/1000,progress=age/particle.life;
        const x=particle.x+particle.vx*t;
        const y=particle.y+particle.vy*t+95*t*t;
        context.save();context.translate(x,y);context.rotate(particle.angle+particle.spin*t);
        context.globalAlpha=Math.sin(Math.PI*progress)*(particle.gold?.8:.32);
        context.fillStyle=particle.gold?"#f1cf80":"#6e5537";
        if(particle.size<2)context.fillRect(-.7,-particle.size*2,1.4,particle.size*5);
        else {context.beginPath();context.moveTo(0,-particle.size);context.lineTo(particle.size,particle.size);context.lineTo(-particle.size*.7,particle.size*.6);context.closePath();context.fill();}
        context.restore();
      }
    };
    if(layer.current)layer.current.inert=true;
    if(reduced.matches){
      later(()=>callbacks.current.onRebuild(),0);
      later(()=>callbacks.current.onDone(),REDUCED_INTRO_DURATION);
    } else {
      resizeCanvas();
      for(let i=0;i<(small?12:20);i++)particles.push({
        x:origin.x+(random()-.5)*70,y:origin.y+(random()-.5)*70,vx:(random()-.5)*140,vy:-50-random()*120,
        born:650+random()*700,life:1100+random()*600,size:1+random()*2,angle:random()*6.28,spin:random()*3,gold:true,
      });
      later(()=>{
        if(app)animations.push(app.animate([
          {transform:"translate(0,0)"},{transform:"translate(-1px,.5px)"},{transform:"translate(2px,-1px)"},
          {transform:"translate(-2px,1px)"},{transform:"translate(1px,0)"},{transform:"translate(0,0)"},
        ],{duration:480,easing:"ease-in-out"}));
      },750);
      later(()=>{
        const snapshots=capture();
        snapshots.forEach((snapshot,index)=>makeFragments(snapshot,index,false));
        app?.setAttribute("data-cinematic","true");
      },YEAR_TIMING.split);
      later(()=>{
        window.scrollTo({top:0,left:0,behavior:"instant"});
        callbacks.current.onRebuild();
      },YEAR_TIMING.rebuild);
      later(()=>{
        layer.current?.replaceChildren();
        const remaining=particles.filter(particle=>particle.born+particle.life>YEAR_TIMING.assemble);
        particles.splice(0,particles.length,...remaining);
        capture().forEach((snapshot,index)=>makeFragments(snapshot,index,true));
      },YEAR_TIMING.assemble);
      later(()=>{
        app?.removeAttribute("data-cinematic");
        layer.current?.replaceChildren();
      },YEAR_TIMING.settle);
      later(()=>callbacks.current.onDone(),YEAR_TIMING.end);
    }
    // Mobile browser bars and standalone app startup can resize the viewport.
    // Adapt the canvas; never count that as a completed introduction.
    const visibility=()=>timeline.visibilityChanged();
    window.addEventListener("resize",resizeCanvas);
    document.addEventListener("visibilitychange",visibility);
    timeline.start();
    return ()=>{
      stopped=true;timeline.dispose();
      animations.forEach(animation=>animation.cancel());
      app?.removeAttribute("data-cinematic");layer.current?.replaceChildren();
      window.removeEventListener("resize",resizeCanvas);
      document.removeEventListener("visibilitychange",visibility);
    };
  },[]);
  return <div className="year-transition detailed" ref={transition} role="status" aria-live="polite" style={{"--year-duration":YEAR_TIMING.end+"ms"} as CSSProperties}>
    <div className="collapse-halo" aria-hidden="true" />
    <div className="old-year-echo" aria-hidden="true">2026</div>
    <svg className="gold-cracks" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
      <g className="crack-shadow">{CRACKS.map((crack,index)=><path key={index} d={crack.path} pathLength={1} style={{"--crack-delay":crack.delay+"s",strokeWidth:crack.width+3} as CSSProperties}/>)}</g>
      <g className="crack-light">{CRACKS.map((crack,index)=><path key={index} d={crack.path} pathLength={1} style={{"--crack-delay":crack.delay+"s",strokeWidth:crack.width} as CSSProperties}/>)}</g>
    </svg>
    <div className="falling-pieces" ref={layer} aria-hidden="true" />
    <canvas className="fracture-particles" ref={canvas} aria-hidden="true" />
    <div className="year-reveal"><span>UM NOVO COMEÇO</span><strong>2027</strong><h2>Bem-vindos ao<br/>terceiro ano!</h2><i/></div>
  </div>;
}

