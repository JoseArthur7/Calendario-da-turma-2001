import { createContext, useContext, useState, type ReactNode } from "react";
import { IS_DESIGN_PREVIEW } from "../control/environment";
import "./proposal.css";

const DesignContext=createContext({
  available:false,enabled:false,allowNewDesign:true,examples:false,
  setEnabled:(_value:boolean)=>{},setExamples:(_value:boolean)=>{},
});
export function DesignPreviewProvider({children}:{children:ReactNode}) {
  const [allowNewDesign,setEnabled]=useState(true);
  const [examples,setExamples]=useState(IS_DESIGN_PREVIEW);
  return <DesignContext.Provider value={{available:IS_DESIGN_PREVIEW,enabled:false,allowNewDesign,examples,setEnabled,setExamples}}>
    {children}
  </DesignContext.Provider>;
}
// SiteControl changes this year only at the reconstruction point of the animation.
// One calendar stays mounted; 2026 always keeps the original layout.
export function DesignYearProvider({year2027,children}:{year2027:boolean;children:ReactNode}) {
  const design=useContext(DesignContext);
  return <DesignContext.Provider value={{...design,enabled:year2027 && design.allowNewDesign}}>
    {children}
  </DesignContext.Provider>;
}
export const useDesignPreview=()=>useContext(DesignContext);

