import type { CSSProperties } from "react";
type Name="calendar"|"theme"|"refresh"|"images"|"clock"|"mail"|"book"|"food"|"spark"|"file";
const paths:Record<Name,React.ReactNode>={
  calendar:<><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4M17 3v4M3 10h18M8 14h2M14 14h2M8 17h2"/></>,
  theme:<><path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.5-3.3 1.6 1.6 0 0 1 1.2-2.7H18a3 3 0 0 0 3-3 9 9 0 0 0-9-9Z"/><circle cx="7.5" cy="10" r=".8"/><circle cx="10.5" cy="6.7" r=".8"/><circle cx="15" cy="7.5" r=".8"/><circle cx="6.8" cy="14.5" r=".8"/></>,
  refresh:<><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1"/></>,
  images:<><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.5"/><path d="m3 16 5-5 4 4 3-3 6 6"/></>,
  clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  mail:<><rect x="3" y="5" width="18" height="14" rx="4"/><path d="m4 7 8 6 8-6"/></>,
  book:<><path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Z"/><path d="M12 5v15"/></>,
  food:<><path d="M5 11a7 7 0 0 1 14 0M4 15h16M5 18h14l-1 3H6l-1-3ZM4 12h16v3H4zM8 7h.01M12 5h.01M16 7h.01"/></>,
  spark:<><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/></>,
  file:<><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></>,
};
export default function Icon({name,size=19,style}:{name:Name;size?:number;style?:CSSProperties}) {
  return <svg className="design-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>{paths[name]}</svg>;
}

