import { useEffect, useRef, useState } from "react";
import type { Effect } from "../../shared/control.mjs";

type Authorization = { ok: boolean; effect?: Effect; ticket?: string; message?: string };
type Props = {
  scope: "launch" | "unlock"; onClose: () => void; onComplete: (effect?: Effect) => void;
  authorize: (code: string, scope: "launch" | "unlock") => Promise<Authorization>;
  execute: (ticket: string) => Promise<Effect>; preview?: boolean;
};
function playTone(enabled: boolean, frequency: number, metal = false) {
  if (!enabled) return;
  try {
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = metal ? "triangle" : "sine";
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
    if (metal) oscillator.frequency.exponentialRampToValueAtTime(80, audio.currentTime + .25);
    gain.gain.setValueAtTime(.07, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .3);
    oscillator.connect(gain); gain.connect(audio.destination);
    oscillator.start(); oscillator.stop(audio.currentTime + .32);
    oscillator.onended = () => { void audio.close(); };
  } catch { /* Audio is optional and never blocks a command. */ }
}
export default function CodeConsole({ scope, onClose, onComplete, authorize, execute, preview }: Props) {
  const [code, setCode] = useState("");
  const [phase, setPhase] = useState<"idle" | "checking" | "armed" | "error">("idle");
  const [message, setMessage] = useState("");
  const [effect, setEffect] = useState<Effect | null>(null);
  const [count, setCount] = useState(3);
  const [sound, setSound] = useState(false);
  const generation = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const panel = useRef<HTMLDivElement>(null);
  const unlock = scope === "unlock";
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    input.current?.focus();
    const listener = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close.current(); }
      if (event.key === "Tab") {
        const elements = Array.from(panel.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled)") ?? []);
        if (!elements.length) return;
        const index = elements.indexOf(document.activeElement as HTMLElement);
        if (event.shiftKey && index <= 0) { event.preventDefault(); elements.at(-1)?.focus(); }
        if (!event.shiftKey && (index === elements.length - 1 || index === -1)) { event.preventDefault(); elements[0].focus(); }
      }
    };
    document.addEventListener("keydown", listener);
    return () => { generation.current++; clearTimeout(timer.current); document.removeEventListener("keydown", listener); };
  }, []);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!code.trim() || phase === "checking" || phase === "armed") return;
    const run = ++generation.current;
    setPhase("checking"); setMessage("VERIFICANDO AUTORIZAÇÃO");
    try {
      const result = await authorize(code, scope);
      if (run !== generation.current) return;
      if (!result.ok || !result.ticket || !result.effect) {
        setPhase("error"); setMessage(result.message || (unlock ? "ACESSO NEGADO" : "CÓDIGO INVÁLIDO"));
        playTone(sound, 100, true); input.current?.select(); return;
      }
      setEffect(result.effect); setPhase("armed"); setMessage("AUTORIZADO · TAMPA LIBERADA");
      let remaining = 3;
      setCount(remaining); playTone(sound, 500);
      const tick = async () => {
        if (run !== generation.current) return;
        remaining--;
        setCount(remaining);
        if (remaining > 0) { playTone(sound, 600 + (3 - remaining) * 120); timer.current = setTimeout(tick, 1000); return; }
        try {
          await execute(result.ticket!);
          if (run === generation.current) { playTone(sound, 180, true); onComplete(result.effect); }
        } catch {
          if (run === generation.current) { setPhase("error"); setEffect(null); setMessage("NÃO FOI POSSÍVEL EXECUTAR. TENTE NOVAMENTE."); }
        }
      };
      timer.current = setTimeout(tick, 1000);
    } catch (error) {
      if (run === generation.current) {
        setPhase("error");
        setMessage(error instanceof Error ? error.message : "SERVIDOR INDISPONÍVEL");
      }
    }
  };
  return (
    <section className="control-overlay" role="dialog" aria-modal="true" aria-label={unlock ? "Controle de acesso" : "Painel de lançamento"}>
      <div className="tactical-radar" aria-hidden="true" />
      <div className={"launch-panel " + phase + (effect === "graduate" ? " golden-code" : "")} ref={panel}>
        <span className="panel-screw top-left" /><span className="panel-screw top-right" />
        <span className="panel-screw bottom-left" /><span className="panel-screw bottom-right" />
        <div className="console-topline"><span>CEAM / CONTROLE CENTRAL</span><button type="button" className="console-close" onClick={onClose} aria-label="Fechar painel">×</button></div>
        <div className="console-leds" aria-label={phase === "armed" ? "Autorizado" : "Em espera"}>
          <i /><i /><i /><span>{phase === "armed" ? "SISTEMA ARMADO" : "CONEXÃO RESTRITA"}</span>
        </div>
        <p className="console-eyebrow">{unlock ? "PROTOCOLO DE REABERTURA" : "PROTOCOLO DE TRANSIÇÃO"}</p>
        <h2>{unlock ? <>Controle de<br /><em>acesso.</em></> : <>Painel de<br /><em>lançamento.</em></>}</h2>
        <p className="console-description">{unlock ? "Identifique-se para liberar o acesso." : "O próximo capítulo começa com uma decisão."}</p>
        <form onSubmit={submit}>
          <div className="code-bay">
            <div className="safety-cover" aria-hidden="true"><span>⚠ AUTORIZAÇÃO NECESSÁRIA</span></div>
            <label htmlFor="control-code">CÓDIGO DE AUTORIZAÇÃO</label>
            <div className="digital-input"><span aria-hidden="true">›</span><input ref={input} id="control-code" type="password" autoComplete="off" spellCheck={false} maxLength={64} value={code} disabled={phase === "armed" || phase === "checking"} onChange={e => { setCode(e.target.value); if (phase === "error") { setPhase("idle"); setMessage(""); } }} placeholder="• • • •" aria-describedby="code-status" /></div>
            {effect === "graduate" && <span className="authorized-year">2027</span>}
          </div>
          <div className="console-status" id="code-status" role="status" aria-live="polite">{message || "AGUARDANDO CÓDIGO"}</div>
          <button className="launch-button" disabled={!code.trim() || phase === "armed" || phase === "checking"} type="submit">
            <span className="button-target" aria-hidden="true">⊕</span>
            {phase === "armed" ? <>LANÇAR EM <strong>{count}</strong></> : phase === "checking" ? "VERIFICANDO…" : unlock ? "AUTORIZAR ACESSO" : "ARMAR / LANÇAR"}
          </button>
        </form>
        <div className="console-footer"><label><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} /> Sons {sound ? "ligados" : "desligados"}</label><span>ESC PARA SAIR</span></div>
        {preview && <p className="preview-label">MODO DE TESTE · nenhum comando afeta o site público</p>}
      </div>
    </section>
  );
}

