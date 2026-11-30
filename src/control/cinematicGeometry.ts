export type Point = [number, number];
export type Crack = { path: string; delay: number; width: number };
export const YEAR_TIMING = { split: 1450, rebuild: 3800, assemble: 4150, settle: 5850, end: 7800 } as const;
export function randomSource(seed: number) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let next = Math.imul(value ^ value >>> 15, 1 | value);
    next ^= next + Math.imul(next ^ next >>> 7, 61 | next);
    return ((next ^ next >>> 14) >>> 0) / 4294967296;
  };
}
const clamp = (value: number, min = 0, max = 1000) => Math.max(min, Math.min(max, value));
const interpolate = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const pathOf = (points: Point[]) => points.map((p, i) => (i ? "L" : "M") + p.map(v => Math.round(v * 10) / 10).join(" ")).join(" ");
export function crackNetwork(seed = 2027): Crack[] {
  const random = randomSource(seed);
  const origin: Point = [510, 455];
  const ends: Point[] = [[0,80],[330,0],[860,0],[1000,300],[1000,850],[730,1000],[260,1000],[0,670]];
  const cracks: Crack[] = [];
  ends.forEach((end,index) => {
    const points: Point[] = [origin];
    for (let step = 1; step <= 8; step++) {
      const point = interpolate(origin,end,step/8);
      points.push(step === 8 ? end : [clamp(point[0] + (random()-.5)*42),clamp(point[1] + (random()-.5)*42)]);
    }
    cracks.push({path:pathOf(points),delay:index*.045,width:1.8+random()*.8});
    for (const step of [3,5,7]) {
      const start = points[step];
      const direction = index * Math.PI/4 + (random()-.5)*1.5;
      const branch: Point[] = [start];
      for(let j=1;j<=3;j++) branch.push([
        clamp(start[0] + Math.cos(direction)*j*35+(random()-.5)*18),
        clamp(start[1] + Math.sin(direction)*j*35+(random()-.5)*18),
      ]);
      cracks.push({path:pathOf(branch),delay:.28+step*.065+index*.03,width:.45+random()*.8});
    }
  });
  return cracks;
}
// Four complementary polygons share the same jagged seams; no gaps or duplicate faces.
export function cardFragments(seed: number): Point[][] {
  const random = randomSource(seed);
  const center: Point = [43+random()*14,42+random()*16];
  const corners: Point[] = [[0,0],[100,0],[100,100],[0,100]];
  const spokes = corners.map(corner => {
    const one=interpolate(corner,center,.43), two=interpolate(corner,center,.75);
    return [corner,[clamp(one[0]+(random()-.5)*7,0,100),clamp(one[1]+(random()-.5)*7,0,100)] as Point,
      [clamp(two[0]+(random()-.5)*6,0,100),clamp(two[1]+(random()-.5)*6,0,100)] as Point,center];
  });
  return corners.map((corner,index) => {
    const next=(index+1)%4;
    return [corner,corners[next],spokes[next][1],spokes[next][2],center,spokes[index][2],spokes[index][1]];
  });
}
export function stripFragments(count: number, seed: number): Point[][] {
  const random=randomSource(seed);
  const seams: Point[][]=Array.from({length:count+1},(_,i)=>{
    const x=i/count*100;
    return [[x,0],[i===0||i===count?x:x+(random()-.5)*3,32],
      [i===0||i===count?x:x+(random()-.5)*3,71],[x,100]];
  });
  return Array.from({length:count},(_,i)=>[...seams[i],...seams[i+1].slice().reverse()]);
}
export function fallPosition(progress: number, velocityX: number, velocityY: number, gravity: number) {
  return {x:velocityX*progress,y:velocityY*progress+gravity*progress*progress};
}
export function polygonClip(points: Point[]) {
  return "polygon(" + points.map(point=>point.map(n=>n.toFixed(2)+"%").join(" ")).join(",") + ")";
}

