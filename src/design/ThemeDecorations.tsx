import { useId } from "react";
import type { ThemeDecoration } from "./themes";
import "./decorations.css";

const stars = [
  [55,132,23,-14],[1380,179,34,19],[212,365,13,8],[1280,414,17,-9],
  [70,603,28,12],[1369,690,24,-20],[312,808,16,10],[1130,82,12,7],
  [714,165,11,-9],[593,705,12,17],[931,530,10,3],[1177,849,20,14],
];
const starPoints = Array.from({length:10},(_,i) => {
  const angle=i*Math.PI/5-Math.PI/2,r=i%2 ? .43 : 1;
  return Math.cos(angle)*r+","+Math.sin(angle)*r;
}).join(" ");
const flamePositions = [70,210,348,485,622,763,902,1042,1184,1326];
const embers = [[48,195],[129,686],[1390,160],[1327,612],[341,854],[1115,842],[552,879],[859,863]];

function Flames({hell,id}:{hell:boolean;id:string}) {
  return <svg className={"theme-flames"+(hell?" theme-flames--hell":"")} viewBox="0 0 1440 220" preserveAspectRatio="xMidYMax slice" focusable="false">
    <defs>
      <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
        <stop stopColor={hell?"#FFDE00":"#FFDC00"}/><stop offset=".48" stopColor={hell?"#D85B16":"#FFDC00"}/><stop offset="1" stopColor={hell?"#E50914":"#FFDC00"} stopOpacity=".08"/>
      </linearGradient>
    </defs>
    <g fill={"url(#"+id+")"}>
      {flamePositions.map((x,i)=><path key={x} transform={"translate("+x+" "+(i%3*11)+") scale("+(i%2?.8:1)+")"}
        d="M0 217C-23 201-29 177-13 155C-15 176-1 175 3 158C12 135 5 118 2 103C38 131 43 153 32 172C43 167 45 157 43 148C70 175 57 202 39 217Z"/>)}
    </g>
  </svg>;
}

function Horn({side}:{side:"left"|"right"}) {
  return <svg className={"theme-horn theme-horn--"+side} viewBox="0 0 100 260" focusable="false">
    <path d="M30 250C-9 205 4 130 27 94C42 69 40 30 26 8C85 51 103 100 81 144C64 179 56 215 64 248Z" fill="#FFDE00" stroke="#c98f0d" strokeWidth="1.4"/>
    <path d="M34 229C13 184 35 134 47 109C59 85 52 59 46 47C75 79 76 110 62 140C47 175 44 204 47 235Z" fill="#fff4a1" opacity=".62"/>
    <path d="m19 183 35 9m-38-37 43 12m-28-42 37 15" fill="none" stroke="#dcaa12" strokeWidth="2" opacity=".7"/>
  </svg>;
}

export default function ThemeDecorations({effect}:{effect:ThemeDecoration}) {
  const id=useId().replace(/:/g,"");
  if(effect==="none")return null;
  return <div className={"theme-decoration theme-decoration--"+effect} aria-hidden="true">
    {effect==="stars" && <svg className="theme-stars" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" focusable="false">
      <g fill="#EB0208">{stars.map(([x,y,size,angle])=><polygon key={x} points={starPoints} transform={"translate("+x+" "+y+") rotate("+angle+") scale("+size+")"}/>)}</g>
    </svg>}
    {effect==="flames" && <Flames hell={false} id={id+"fire"}/>}
    {effect==="sky" && <>
      <svg className="theme-clouds" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMin slice" focusable="false">
        <g fill="#ffffff">
          <g transform="translate(-70 164)"><ellipse cx="110" cy="20" rx="155" ry="35"/><ellipse cx="65" cy="0" rx="72" ry="51"/><ellipse cx="153" cy="-18" rx="64" ry="54"/><ellipse cx="213" cy="6" rx="71" ry="35"/></g>
          <g transform="translate(1200 284)"><ellipse cx="100" cy="20" rx="187" ry="37"/><ellipse cx="24" cy="0" rx="69" ry="43"/><ellipse cx="106" cy="-24" rx="83" ry="64"/><ellipse cx="207" cy="0" rx="72" ry="46"/></g>
          <g transform="translate(450 680)" opacity=".65"><ellipse cx="130" cy="20" rx="211" ry="35"/><ellipse cx="42" cy="0" rx="92" ry="49"/><ellipse cx="139" cy="-23" rx="73" ry="56"/><ellipse cx="223" cy="0" rx="76" ry="44"/></g>
          <g transform="translate(760 70)" opacity=".54"><ellipse cx="80" cy="20" rx="126" ry="24"/><ellipse cx="46" cy="0" rx="52" ry="37"/><ellipse cx="109" cy="2" rx="50" ry="34"/></g>
        </g>
      </svg>
      <Horn side="left"/><Horn side="right"/>
    </>}
    {effect==="inferno" && <>
      <svg className="theme-lava" viewBox="0 0 1440 900" preserveAspectRatio="none" focusable="false">
        <g fill="none" strokeLinecap="round">
          <path d="M0 162 56 219 31 272 81 326 48 383 85 445 34 523 57 594 12 679 43 749 0 823M1440 119 1387 190 1410 256 1364 328 1406 384 1371 460 1420 539 1387 628 1422 705 1384 789 1440 862" stroke="#E50914" strokeWidth="5" opacity=".29"/>
          <path d="M0 162 56 219 31 272 81 326 48 383 85 445 34 523 57 594 12 679 43 749 0 823M1440 119 1387 190 1410 256 1364 328 1406 384 1371 460 1420 539 1387 628 1422 705 1384 789 1440 862M48 383 110 401 141 462M1387 628 1332 654 1306 709M43 749 134 812 205 834" stroke="#D85B16" strokeWidth="1.7"/>
        </g>
        <g fill="#FFDE00">{embers.map(([x,y],i)=><circle key={x} cx={x} cy={y} r={i%2?2:3}/>)}</g>
      </svg>
      <Flames hell id={id+"inferno"}/>
    </>}
  </div>;
}
