import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useSiteControl } from "./useSiteControl";
import { useSandboxControl } from "./useSandboxControl";
import { IS_TEST_MODE } from "./environment";
import CodeConsole from "./CodeConsole";
import { SteelBars, YearTransition, type AnimationKind } from "./Transitions";
import { readLocal, writeLocal, graduationWasSeen, rememberGraduation } from "./storage";
import { pendingControlAnimation, createSteelAnimationDeadline } from "../../shared/control.mjs";
import "./control.css";
import { DesignYearProvider, useDesignPreview } from "../design/DesignPreview";
import AppIdentity from "../pwa/AppIdentity";

const ControlContext = createContext({ year2027: false, openLauncher: () => {} });
export const useCalendarControl = () => useContext(ControlContext);
export default function SiteControl({ children }: { children: ReactNode }) {
  return IS_TEST_MODE ? <SandboxSiteControl>{children}</SandboxSiteControl> : <RemoteSiteControl>{children}</RemoteSiteControl>;
}
function SandboxSiteControl({ children }: { children: ReactNode }) {
  const control = useSandboxControl();
  return <ControlShell control={control} testing>{children}</ControlShell>;
}
function RemoteSiteControl({ children }: { children: ReactNode }) {
  const control = useSiteControl();
  return <ControlShell control={control}>{children}</ControlShell>;
}
function ControlShell({ children, control, testing = false }: {
  children: ReactNode;
  control: ReturnType<typeof useSiteControl> & { reset?: () => void; showYear?: (year: 2026 | 2027) => void };
  testing?: boolean;
}) {
  const design = useDesignPreview();
  const [launcher, setLauncher] = useState(false);
  const [unlockForm, setUnlockForm] = useState(false);
  const [animation, setAnimation] = useState<AnimationKind | null>(null);
  const [rebuilt, setRebuilt] = useState(false);
  const [preview, setPreview] = useState(false);
  const [previewLocked, setPreviewLocked] = useState(false);
  const [previewYear, setPreviewYear] = useState(false);
  const surface = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const testSeen = useRef<Record<string, number>>({});
  const steelDeadline = useRef<ReturnType<typeof createSteelAnimationDeadline> | null>(null);
  if (!steelDeadline.current) steelDeadline.current = createSteelAnimationDeadline();
  const seen = (key: string) => testing ? testSeen.current[key] ?? 0 : readLocal<number>("ceam_seen_" + key, 0);
  const graduationSeen = testing ? seen("graduate") > 0 : graduationWasSeen();
  const { state, ready } = control;
  const realLocked = ready && state.locked && !state.ownerAllowed;
  const locked = preview ? previewLocked : realLocked;
  const debug = !testing && new URLSearchParams(window.location.search).get("debug") === "1" && !realLocked;
  const blocking = locked || launcher || unlockForm || !!animation || !ready;
  const graduationPending = ready && !realLocked && state.year2027 &&
    !rebuilt && (animation === "graduate" || (!graduationSeen && state.graduationRevision > seen("graduate")));
  const year2027 = preview ? previewYear : state.year2027 && !graduationPending;

  useEffect(() => {
    if (!ready || animation || launcher || unlockForm || preview) return;
    const next = pendingControlAnimation(state, { locked: realLocked, testing, seen, graduationSeen });
    if (next === "graduate") {
      // The transition records playback after its first visible paint.
      setRebuilt(false);
    }
    if (next) setAnimation(next);
  }, [ready, state, realLocked, animation, launcher, unlockForm, preview, testing, graduationSeen]);

  const finishAnimation = useCallback(() => {
    if (!preview && animation) {
      const revision = animation === "graduate" ? state.graduationRevision : animation === "lock" ? state.lockRevision : state.unlockRevision;
      if (testing) testSeen.current[animation] = revision;
      else if (animation === "graduate") rememberGraduation(revision);
      else writeLocal("ceam_seen_" + animation, revision);
    }
    setAnimation(null);
  }, [preview, animation, state, testing]);
  useEffect(() => {
    steelDeadline.current!.update(animation, finishAnimation, matchMedia("(prefers-reduced-motion: reduce)").matches);
  });
  useEffect(() => () => steelDeadline.current!.dispose(), []);

  // A global lock takes priority over an open calendar modal or launcher.
  useEffect(() => {
    if (realLocked && !preview) {
      setLauncher(false);
      if (animation === "graduate") { setAnimation(null); setRebuilt(false); }
    }
    if (!realLocked) setUnlockForm(false);
  }, [realLocked, preview, animation]);
  useEffect(() => {
    if (surface.current) surface.current.inert = blocking;
    if (blocking) surface.current?.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach(dialog => dialog.close());
    const previousOverflow = document.body.style.overflow;
    if (blocking) document.body.style.overflow = "hidden";
    if (blocking) previousFocus.current = document.activeElement as HTMLElement;
    else if (previousFocus.current?.isConnected) previousFocus.current.focus({ preventScroll: true });
    return () => { document.body.style.overflow = previousOverflow; };
  }, [blocking, ready]);
  useEffect(() => {
    if (!locked || unlockForm) return;
    const logo = document.querySelector<HTMLButtonElement>(".lock-logo-button");
    logo?.focus({ preventScroll: true });
    const keyboard = (event: KeyboardEvent) => {
      // Discourage casual inspection; browser developer tools cannot be secured by JavaScript.
      if (event.key === "F12" || ((event.ctrlKey || event.metaKey) && ["u", "s"].includes(event.key.toLowerCase())) ||
          ((event.ctrlKey || event.metaKey) && event.shiftKey && ["i", "j", "c"].includes(event.key.toLowerCase()))) event.preventDefault();
      if (event.key === "Tab") {
        event.preventDefault();
        const controls = [logo, ...document.querySelectorAll<HTMLButtonElement>(".sandbox-notice button")].filter(Boolean) as HTMLButtonElement[];
        const index = controls.indexOf(document.activeElement as HTMLButtonElement);
        controls[(index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus();
      }
    };
    document.addEventListener("keydown", keyboard);
    return () => document.removeEventListener("keydown", keyboard);
  }, [locked, unlockForm]);

  const openLauncher = () => { if (!locked && !animation) setLauncher(true); };
  const previewEffect = (kind: AnimationKind) => {
    setLauncher(false); setUnlockForm(false); setPreview(true);
    setPreviewLocked(kind === "lock"); setPreviewYear(kind === "graduate" ? false : state.year2027);
    setRebuilt(false); setAnimation(kind);
  };
  const closePreview = () => { setAnimation(null); setPreview(false); setPreviewLocked(false); setLauncher(false); };
  const resetTest = () => {
    design.setEnabled(true);
    setLauncher(false); setUnlockForm(false); setAnimation(null);
    setPreview(false); setPreviewLocked(false); setPreviewYear(false); setRebuilt(false);
    testSeen.current = {};
    control.reset?.();
  };
  const authorize = debug
    ? async () => ({ ok: false, message: "Para testar códigos, abra a versão local com npm run test:site." })
    : control.authorize;
  return <ControlContext.Provider value={{ year2027, openLauncher }}>
    <AppIdentity year2027={year2027} enabled={ready && !testing && !preview} />
    {!ready && <div className="control-loading" role="status"><span className="loading-calendar">📅</span><strong>Calendário CEAM</strong><p>Conectando ao calendário…</p><i /></div>}
    {ready && <div className={"calendar-surface " + (year2027 ? "year-gold" : "")} ref={surface} aria-hidden={blocking || undefined}><DesignYearProvider year2027={year2027}>{children}</DesignYearProvider></div>}
    {ready && !control.online && !locked && <div className="control-offline" role="status">Sem conexão com o controle · usando o último estado salvo</div>}
    {locked && <section className={"site-lock " + (animation === "lock" ? "arriving" : "")} role="dialog" aria-modal={!unlockForm || undefined} aria-hidden={unlockForm || undefined} aria-labelledby="lock-message" onContextMenu={event => event.preventDefault()}>
      <SteelBars animate={animation === "lock"} />
      <div className="lock-message-card">
        <span className="lock-eyebrow">CEAM / SERVIÇOS SUSPENSOS</span>
        <span className="locked-label"><i /> ACESSO BLOQUEADO</span>
        <h2 id="lock-message">José não é representante,<br />então não vão ter acesso<br />aos serviços dele.</h2>
        <button className="lock-logo-button" onClick={() => setUnlockForm(true)} aria-label="Abrir campo de código para desbloquear">
          <img src="/ceam-lock-logo.png" alt="Palhaço preto e vermelho com chapéu de estrelas, pena, corvo e varinha" draggable={false} onError={e => { e.currentTarget.style.display = "none"; e.currentTarget.parentElement?.classList.add("logo-unavailable"); }} />
          <span className="logo-fallback" aria-hidden="true">CEAM</span>
        </button>
        <p className="lock-hint">Toque no símbolo para se identificar.</p>
        {!control.online && <p className="lock-connection">Sem conexão · o desbloqueio precisa do servidor.</p>}
      </div>
    </section>}
    {(testing || preview) && animation === "unlock" && <div className="unlock-transition" role="status" aria-label="Acesso liberado"><SteelBars opening animate /><span>ACESSO LIBERADO</span></div>}
    {animation === "graduate" && <YearTransition onStart={() => {
      if (preview) return;
      if (testing) testSeen.current.graduate = state.graduationRevision;
      else rememberGraduation(state.graduationRevision);
    }} onRebuild={() => { design.setEnabled(true); setRebuilt(true); if (preview) setPreviewYear(true); }} onDone={finishAnimation} />}
    {launcher && <CodeConsole scope="launch" onClose={() => setLauncher(false)} onComplete={() => setLauncher(false)} authorize={authorize} execute={control.execute} preview={preview || testing} />}
    {unlockForm && locked && <CodeConsole scope="unlock" onClose={() => setUnlockForm(false)} onComplete={effect => { setUnlockForm(false); if (effect === "owner" && (testing || preview)) setAnimation("unlock"); }} authorize={authorize} execute={control.execute} preview={preview || testing} />}
    {testing && <aside className={"sandbox-notice"+(design.available?" design-review-bar":"")} aria-label="Ambiente de teste">
      <div><strong>{design.available?"PRÉVIA VISUAL":"AMBIENTE DE TESTE"}</strong><span>{design.available?"Dados fictícios · site público intacto.":"Nada aqui altera o site público."}</span></div>
      {design.available && <>
        {year2027 && <div className="design-compare-switch" aria-label="Comparar visuais">
          <button type="button" aria-pressed={!design.allowNewDesign} onClick={()=>design.setEnabled(false)}>Atual</button>
          <button type="button" aria-pressed={design.allowNewDesign} onClick={()=>design.setEnabled(true)}>Proposta</button>
        </div>}
        <button type="button" className="review-secondary" aria-pressed={design.examples} onClick={()=>design.setExamples(!design.examples)}>{design.examples?"Sem exemplos":"Com exemplos"}</button>
        <button type="button" className="review-secondary" onClick={()=>{design.setEnabled(true);control.showYear?.(state.year2027?2026:2027);}}>Ver {state.year2027?"2026":"2027"}</button>
      </>}
      <button type="button" onClick={()=>{resetTest();if(design.available)setLauncher(true);}}>{design.available?"Testar códigos":"Reiniciar teste"}</button>
    </aside>}
    {debug && <aside className="debug-controls" aria-label="Prévia de animações">
      <span>DEBUG · PRÉVIA LOCAL</span>
      <button onClick={() => { setPreview(true); setLauncher(true); }}>Painel</button>
      <button onClick={() => previewEffect("graduate")}>2027</button>
      <button onClick={() => previewEffect("lock")}>Trancar</button>
      <button onClick={() => previewEffect("unlock")}>Abrir</button>
      {preview && <button onClick={closePreview}>Sair da prévia</button>}
    </aside>}
  </ControlContext.Provider>;
}

