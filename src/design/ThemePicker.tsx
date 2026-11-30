import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import Icon from "./Icon";
import type { Theme } from "./themes";

export default function ThemePicker({ themes, selected, onSelect }: {
  themes: Theme[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const theme = themes[selected];

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return <div className="theme-picker" ref={wrapper}>
    <button ref={trigger} type="button" className="theme-picker-trigger"
      aria-label={"Escolher tema. Tema atual: " + theme.label}
      aria-expanded={open} aria-controls={open ? id : undefined}
      title={"Escolher tema: " + theme.label} onClick={() => setOpen(!open)}>
      <Icon name="theme"/><span>{theme.label}</span>
    </button>
    {open && <section id={id} className="theme-picker-panel" aria-label="Escolher tema">
      <div className="theme-picker-heading"><strong>Aparência</strong><span>Seu calendário, suas cores.</span></div>
      <div className="theme-picker-options" role="group" aria-label="Temas disponíveis">
        {themes.map((option, index) => <button key={option.name} type="button"
          className="theme-picker-option" aria-pressed={selected === index}
          onClick={() => { onSelect(index); setOpen(false); trigger.current?.focus({ preventScroll: true }); }}>
          <span className="theme-picker-swatch" aria-hidden="true" style={{
            "--swatch-bg":option.bg, "--swatch-panel":option.panel,
            "--swatch-ink":option.heading, "--swatch-accent":option.accent,
            "--swatch-on-accent":option.onAccent,
            "--swatch-signature":"linear-gradient(100deg,"+option.signature.map((color,i)=>color+" "+(i/option.signature.length*100)+"% "+((i+1)/option.signature.length*100)+"%").join(",")+")",
          } as CSSProperties}><i/><b/><span className="theme-picker-signature"/><em>{selected === index ? "✓" : ""}</em></span>
          <span>{option.label}</span>
        </button>)}
      </div>
    </section>}
  </div>;
}
