import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import SiteControl, { useCalendarControl } from "./control/SiteControl";
import { IS_TEST_MODE } from "./control/environment";
function loadScript(src: string) {
  return new Promise<void>((resolve,reject) => {
    const script=document.createElement("script"); script.src=src;
    script.onload=()=>resolve(); script.onerror=()=>reject(new Error("Conexão indisponível"));
    document.head.append(script);
  });
}
let initialized = false;
function Snack() {
  const surface=useRef<HTMLDivElement>(null);
  const {year2027}=useCalendarControl();
  useEffect(()=>{
    const template=document.getElementById("snack-content") as HTMLTemplateElement | null;
    if (!template || !surface.current) return;
    // Move original nodes to preserve the existing page and its event listeners.
    surface.current.append(template.content);
    if (IS_TEST_MODE) {
      const status=document.getElementById("connection");
      if(status) status.textContent="Ambiente de teste: reservas e sugestões estão desativadas.";
      surface.current.querySelectorAll<HTMLButtonElement | HTMLInputElement>("form input, form button, #admin-open").forEach(input => input.disabled = true);
      return;
    }
    if (!initialized) {
      initialized=true;
      void (async()=>{
        if (!window.LANCHE_CONFIG) await loadScript("/lanche-coletivo-config.js");
        await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2");
        await loadScript("/lanche-coletivo.js");
      })().catch(()=>{
        const status=document.getElementById("connection");
        if(status) status.textContent="Não foi possível conectar. Atualize a página para tentar novamente.";
      });
    }
  },[]);
  useEffect(()=>{
    const classNumber=year2027?"3001":"2001";
    // Update labels in place, preserving the existing reservation form listeners.
    surface.current?.querySelectorAll<HTMLElement>("[data-class-number]").forEach(label=>{
      label.textContent=classNumber;
    });
    document.title=`Lanche Coletivo · Turma ${classNumber}`;
  },[year2027]);
  return <div className="snack-surface" ref={surface} />;
}
// The same gate protects direct visits to the existing snack URL.
createRoot(document.getElementById("snack-root")!).render(<SiteControl><Snack /></SiteControl>);

