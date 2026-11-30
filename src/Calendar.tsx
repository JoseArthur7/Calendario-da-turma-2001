import { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo, type CSSProperties } from "react";
import { calendarMonths, openingMonthIndex, MONTH_NAMES as ALL_MONTH_NAMES } from "../shared/control.mjs";
import { useCalendarControl } from "./control/SiteControl";
import { MONTH_MESSAGES, FAREWELL } from "./control/content";
import { toast } from "sonner";
import { useDesignPreview } from "./design/DesignPreview";
import Icon from "./design/Icon";
import ThemePicker from "./design/ThemePicker";
import ThemeDecorations from "./design/ThemeDecorations";
import "./design/carnival-pink.css";
import { THEMES, GOLD_THEME_INDEX, GOLD_DARK_THEME_INDEX, resolveThemeIndex, themeVariables, type Theme } from "./design/themes";

const SHEET_ID = "1YGSZ7rJkSkhyb0OFkMVxRht-4L6tXlgDN3vRELJuzIo";
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv`;
const BOARDS_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=quadros`;

const MONTH_NAMES: Record<number, string> = Object.fromEntries(ALL_MONTH_NAMES.map((name, i) => [i + 1, name]));

const DAY_NAMES = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const PROFESSORS = [
  { name: "Marcia",             email: "marma.jual@gmail.com" },
  { name: "Kacielly",          email: "kaciellylima@gmail.com" },
  { name: "Rodrigo Geografia",  email: "RodrigoGeo2014@gmail.com" },
  { name: "Rodrigo Literatura", email: "rodmartins1922@gmail.com" },
  { name: "Christian",         email: "christian.gomes.1993@gmail.com" },
  { name: "Tatiana",           email: "tatiana.besada@gmail.com" },
  { name: "Limarcos",          email: "limarcos.ferreira@gmail.com" },
  { name: "Diego",             email: "bottinodiego@gmail.com" },
  { name: "Maycon",             email: "mcialdinesoares@gmail.com" },
  { name: "Ronaldo",             email: "ronaldofg1@gmail.com" },
  { name: "Arthur Historia",             email: "arthurevar@gmail.com" },
  { name: "Email da Escola",              email: "contato.ceam@gmail.com" },
];

const OWNER_PASSWORD = "jose";

// ─── Themes ───────────────────────────────────────────────────────────────────





// ─── Types ────────────────────────────────────────────────────────────────────

type Assignment = { id: string; title: string; description: string; image?: string };
type DayKey = string; // "year-month-day"
type SheetData = Record<DayKey, Assignment[]>;
type ColorData = Record<DayKey, string>;

function dayKey(year: number, month: number, day: number) {
  return `${year}-${month}-${day}`;
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month - 1, 1).getDay();
}

// ─── Board Photo type ────────────────────────────────────────────────────────

type BoardPhoto = {
  year: number;
  month: number;
  link: string;
  descricao: string;
  tipo: "quadro" | "pdf";
  professor: string;
};

function parseBoardsCSV(csv: string): BoardPhoto[] {
  const lines = csv.trim().split("\n");
  const photos: BoardPhoto[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const cols: string[] = [];
    let cur = "";
    let inQuote = false;
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch === '"') { inQuote = !inQuote; }
      else if (ch === "," && !inQuote) { cols.push(cur.trim()); cur = ""; }
      else { cur += ch; }
    }
    cols.push(cur.trim());
    const year  = parseInt(cols[0]);
    const month = parseInt(cols[1]);
    const link  = (cols[2] ?? "").replace(/^"|"$/g, "").trim();
    const descricao = (cols[3] ?? "").replace(/^"|"$/g, "").trim();
    // Colunas 4/5 (notificar/notificado) são usadas só pelo Apps Script.
    // tipo/professor ficam nas colunas 6 e 7 (G e H da aba "quadros").
    const tipoRaw = (cols[6] ?? "").replace(/^"|"$/g, "").trim().toLowerCase();
    const tipo: "quadro" | "pdf" = tipoRaw === "pdf" ? "pdf" : "quadro";
    const professor = (cols[7] ?? "").replace(/^"|"$/g, "").trim();
    if (!year || !month || !link) continue;
    photos.push({ year, month, link, descricao, tipo, professor });
  }
  return photos;
}

// ─── Color name → hex ────────────────────────────────────────────────────────

const DAY_COLORS = [
  { names: ["white", "branco"], value: "#ffffff" },
  { names: ["red", "vermelho"], value: "#fecaca" },
  { names: ["orange", "laranja"], value: "#fed7aa" },
  { names: ["yellow", "amarelo"], value: "#fef08a" },
  { names: ["green", "verde"], value: "#bbf7d0" },
  { names: ["blue", "azul"], value: "#bfdbfe" },
  { names: ["purple", "roxo"], value: "#e9d5ff" },
  { names: ["pink", "rosa"], value: "#fbcfe8" },
  { names: ["teal", "turquesa"], value: "#99f6e4" },
  { names: ["gray", "grey", "cinza"], value: "#e5e7eb" },
];

function resolveColor(raw: string): string | undefined {
  const key = raw.trim().toLowerCase();
  if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(key)) return key;
  return DAY_COLORS.find(({ names }) => names.includes(key))?.value;
}

// ─── CSV Parser ───────────────────────────────────────────────────────────────

function parseCSV(csv: string): { sheetData: SheetData; sheetColors: ColorData } {
  const lines = csv.trim().split("\n");
  const sheetData: SheetData = {};
  const sheetColors: ColorData = {};

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const cols: string[] = [];
    let cur = "";
    let inQuote = false;
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch === '"') { inQuote = !inQuote; }
      else if (ch === "," && !inQuote) { cols.push(cur.trim()); cur = ""; }
      else { cur += ch; }
    }
    cols.push(cur.trim());

    const year  = parseInt(cols[0]);
    const month = parseInt(cols[1]);
    const day   = parseInt(cols[2]);
    const title       = (cols[3] ?? "").replace(/^"|"$/g, "").trim();
    const description = (cols[4] ?? "").replace(/^"|"$/g, "").trim();
    const colorRaw    = (cols[5] ?? "").replace(/^"|"$/g, "").trim();
    // Colunas 6/7 (notificar/notificado) são usadas só pelo Apps Script.
    // A imagem fica na coluna 8 (I da planilha).
    const image       = (cols[8] ?? "").replace(/^"|"$/g, "").trim();

    if (!year || !month || !day) continue;

    const key = dayKey(year, month, day);

    // color (one per day — last non-empty wins)
    if (colorRaw) {
      const hex = resolveColor(colorRaw);
      if (hex) sheetColors[key] = hex;
    }

    // assignment (skip if no title)
    if (title) {
      if (!sheetData[key]) sheetData[key] = [];
      sheetData[key].push({ id: `${key}-${sheetData[key].length}`, title, description, image: image || undefined });
    }
  }
  return { sheetData, sheetColors };
}

// ─── Main Calendar ────────────────────────────────────────────────────────────

export default function Calendar() {
  const design = useDesignPreview();
  const { year2027, openLauncher } = useCalendarControl();
  const MONTHS = useMemo(() => calendarMonths(year2027 ? 2027 : 2026), [year2027]);
  const initialMonthIndex = useMemo(() => openingMonthIndex(MONTHS), [MONTHS]);
  const [currentMonthIndex, setCurrentMonthIndex] = useState(initialMonthIndex);
  const [themeIdx, setThemeIdx] = useState(() => {
    try { return resolveThemeIndex(localStorage.getItem("ceam_theme")); } catch { return 0; }
  });
  // Each year remembers its own appearance; 2027 starts in gold.
  const [theme2027Idx, setTheme2027Idx] = useState(() => {
    try { return resolveThemeIndex(localStorage.getItem("ceam_theme_2027"), GOLD_THEME_INDEX); } catch { return GOLD_THEME_INDEX; }
  });
  const activeThemeIdx = year2027 ? theme2027Idx : themeIdx;
  // Keep the original visual available for comparison, including its gold year palette.
  const theme = design.enabled ? THEMES[activeThemeIdx] : year2027
    ? THEMES[THEMES[themeIdx].dark ? GOLD_DARK_THEME_INDEX : GOLD_THEME_INDEX]
    : THEMES[themeIdx];
  const selectTheme = (index: number) => {
    if (year2027 && design.enabled) {
      setTheme2027Idx(index);
      try { localStorage.setItem("ceam_theme_2027", String(index)); } catch { /* storage disabled */ }
    } else {
      setThemeIdx(index);
      try { localStorage.setItem("ceam_theme", String(index)); } catch { /* storage disabled */ }
    }
  };
  const cycleTheme = () => {
    const next = year2027 ? (theme.dark ? 0 : 5) : (themeIdx + 1) % 7;
    selectTheme(next);
  };

  // Liga/desliga o modo escuro do Tailwind (classe "dark" na raiz do documento)
  // sempre que o tema selecionado mudar.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme.dark);
  }, [theme.dark]);

  const [selectedDay, setSelectedDay] = useState<{ year: number; month: number; day: number } | null>(null);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [showOwnerLogin, setShowOwnerLogin] = useState(false);
  const [ownerPasswordInput, setOwnerPasswordInput] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [showEmails, setShowEmails] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [showBoards, setShowBoards] = useState(false);

  // Google Sheets data
  const [sheetData, setSheetData] = useState<SheetData>({});
  const [boardsData, setBoardsData] = useState<BoardPhoto[]>([]);
  const [sheetColors, setSheetColors] = useState<ColorData>({});
  const [loading, setLoading] = useState(true);

  const scrollRef = useRef<HTMLDivElement>(null);
  const initialMonthTabRef = useRef<HTMLButtonElement>(null);
  const activeMonthRef = useRef(initialMonthIndex);

  // Fetch Google Sheets data
  const fetchSheetData = useCallback(async () => {
    if (design.available && !design.examples) { setSheetData({}); setSheetColors({}); setLoading(false); return; }
    try {
      const res = await fetch(SHEET_URL);
      const csv = await res.text();
      const { sheetData: sd, sheetColors: sc } = parseCSV(csv);
      const prefix = (year2027 ? "2027" : "2026") + "-";
      setSheetData(Object.fromEntries(Object.entries(sd).filter(([key]) => key.startsWith(prefix))));
      setSheetColors(Object.fromEntries(Object.entries(sc).filter(([key]) => key.startsWith(prefix))));
    } catch (e) {
      toast.error("Erro ao carregar dados da planilha.");
    } finally {
      setLoading(false);
    }
  }, [year2027, design.available, design.examples]);

  const fetchBoardsData = useCallback(async () => {
    if (design.available && !design.examples) { setBoardsData([]); return; }
    try {
      const res = await fetch(BOARDS_URL);
      const csv = await res.text();
      setBoardsData(parseBoardsCSV(csv).filter(photo => photo.year === (year2027 ? 2027 : 2026)));
    } catch (e) {
      // Silently fail for boards
    }
  }, [year2027, design.available, design.examples]);

  useEffect(() => {
    fetchSheetData();
    fetchBoardsData();
    // auto-refresh every 60s
    const interval = setInterval(() => { fetchSheetData(); fetchBoardsData(); }, 60000);
    return () => clearInterval(interval);
  }, [fetchSheetData, fetchBoardsData]);

  useLayoutEffect(() => {
    const calendar = scrollRef.current;
    setCurrentMonthIndex(initialMonthIndex);
    activeMonthRef.current = initialMonthIndex;
    setSelectedDay(null);
    setSelectedAssignment(null);
    setShowBoards(false);
    setShowSchedule(false);
    setShowEmails(false);
    if (calendar) {
      const first = calendar.children[0] as HTMLElement | undefined;
      const month = calendar.children[initialMonthIndex] as HTMLElement | undefined;
      calendar.scrollLeft = (month?.offsetLeft ?? 0) - (first?.offsetLeft ?? 0);
    }
    initialMonthTabRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [initialMonthIndex, year2027]);

  useEffect(() => {
    const calendar = scrollRef.current;
    if (!calendar) return;
    let previousWidth = calendar.clientWidth;
    const observer = new ResizeObserver(() => {
      if (Math.abs(previousWidth - calendar.clientWidth) < 1) return;
      previousWidth = calendar.clientWidth;
      const first = calendar.children[0] as HTMLElement | undefined;
      const month = calendar.children[activeMonthRef.current] as HTMLElement | undefined;
      if (first && month) calendar.scrollLeft = month.offsetLeft - first.offsetLeft;
    });
    observer.observe(calendar);
    return () => observer.disconnect();
  }, [year2027]);

  useLayoutEffect(() => {
    const calendar = scrollRef.current;
    if (!calendar || !design.enabled) { if (calendar) calendar.style.height = ""; return; }
    const month = calendar.children[currentMonthIndex] as HTMLElement | undefined;
    if (!month) return;
    const update = () => { calendar.style.height = month.getBoundingClientRect().height + "px"; };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(month);
    return () => { observer.disconnect(); calendar.style.height = ""; };
  }, [design.enabled, currentMonthIndex, year2027]);

  const handleScroll = () => {
    const calendar = scrollRef.current;
    if (!calendar?.clientWidth) return;
    const idx = Math.max(0, Math.min(MONTHS.length - 1, Math.round(calendar.scrollLeft / calendar.clientWidth)));
    activeMonthRef.current = idx;
    setCurrentMonthIndex(idx);
  };

  const scrollToMonth = (idx: number) => {
    const calendar = scrollRef.current;
    if (!calendar) return;
    const first = calendar.children[0] as HTMLElement;
    const month = calendar.children[idx] as HTMLElement;
    if (!first || !month) return;
    activeMonthRef.current = idx;
    calendar.scrollTo({ left: month.offsetLeft - first.offsetLeft, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setCurrentMonthIndex(idx);
  };



  const handleOwnerLogin = () => {
    if (ownerPasswordInput === OWNER_PASSWORD) {
      setIsOwner(true);
      setEditMode(true);
      setShowOwnerLogin(false);
      setOwnerPasswordInput("");
      toast.success("Modo de edição ativado!");
    } else {
      toast.error("Senha incorreta.");
    }
  };



  return (
    <div className={"calendar-theme relative min-h-screen flex flex-col"+(design.enabled?" ceam-redesign":"")} data-theme={theme.name} style={{
      background: year2027 ? "var(--ceam-page)" : theme.bg,
      colorScheme: design.enabled ? (theme.dark ? "dark" : "light") : undefined,
      ...(design.enabled ? themeVariables(theme) : {}),
      ...(!year2027 && !design.enabled ? { "--ceam-accent": theme.from, "--ceam-accent-end": theme.to, "--ceam-heading": theme.dark ? theme.from : theme.to, "--ceam-page": theme.bg } : {}),
    } as CSSProperties}>
      {design.enabled && <ThemeDecorations effect={theme.decoration}/>}
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-indigo-100 dark:border-gray-800 shadow-sm px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button type="button" onClick={openLauncher} aria-label="Abrir painel de lançamento" className={`secret-launch-button w-8 h-8 shrink-0 rounded-xl bg-gradient-to-br ${theme.header} flex items-center justify-center text-white text-sm shadow-md`}>
            {design.enabled ? <Icon name="calendar" size={22}/> : <span aria-hidden="true">📅</span>}
          </button>
          <div>
            <h1 className="text-base font-bold text-gray-900 dark:text-gray-100 leading-tight">Calendário CEAM</h1>
            <p className="text-xs text-gray-400 dark:text-gray-500 leading-tight">Trabalhos · {year2027 ? 2027 : 2026}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {design.enabled ? <ThemePicker themes={THEMES} selected={activeThemeIdx} onSelect={selectTheme}/> : (
          <button
            onClick={cycleTheme}
            className="topbar-icon px-2 py-1.5 rounded-xl text-sm transition-all hover:scale-110"
            title={`Tema: ${theme.name}`}
            style={{ filter: "drop-shadow(0 0 4px rgba(0,0,0,0.15))" }}
          >
            {design.enabled ? <Icon name="theme"/> : "🎨"}
          </button>
          )}
          <button
            onClick={fetchSheetData}
            className="topbar-icon px-2 py-1.5 rounded-xl text-sm text-gray-400 dark:text-gray-500 hover:bg-white/60 dark:hover:bg-gray-800/60 transition-all"
            title="Atualizar dados"
          >
            {design.enabled ? <Icon name="refresh"/> : "🔄"}
          </button>
          <button
            onClick={() => setShowBoards(true)}
            className={`resource-action resource-action--primary hidden sm:block px-3 py-1.5 rounded-xl text-sm font-semibold bg-gradient-to-r ${theme.dot} text-white transition-all shadow-sm hover:shadow-md`}
          >
            {design.enabled ? <><Icon name="images"/><span>Quadros e PDFs</span></> : "🖼️ Quadros e PDFs"}
          </button>
          <button
            onClick={() => setShowSchedule(true)}
            className="resource-action hidden sm:block px-3 py-1.5 rounded-xl text-sm font-semibold bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all shadow-sm hover:shadow-md"
          >
            {design.enabled ? <><Icon name="clock"/><span>Horários</span></> : "🕐 Horários"}
          </button>
          <button
            onClick={() => setShowEmails(true)}
            className={`resource-action px-3 py-1.5 rounded-xl text-sm font-semibold bg-gradient-to-r ${theme.badge} text-white transition-all shadow-sm hover:shadow-md`}
          >
            {design.enabled ? <><Icon name="mail"/><span>Emails</span></> : "📧 Emails"}
          </button>
          {isOwner && (
            <button
              onClick={() => setEditMode(!editMode)}
              className={`px-3 py-1.5 rounded-xl text-sm font-semibold transition-all shadow-sm ${editMode ? "bg-indigo-600 text-white hover:bg-indigo-700" : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"}`}
            >
              {editMode ? "✏️ Editando" : "👁 Ver"}
            </button>
          )}
          {isOwner && (
            <button
              onClick={() => { setIsOwner(false); setEditMode(false); }}
              className="px-3 py-1.5 rounded-xl text-sm bg-red-50 dark:bg-red-950 text-red-400 hover:bg-red-100 dark:hover:bg-red-900 transition-colors"
            ><span className="theme-label">Sair</span></button>
          )}
        </div>
      </header>

      {design.enabled && <>
        <section className="design-intro">
          <div className="design-intro-copy">
            <span>CEAM · NOSSO ANO, NOSSA HISTÓRIA</span>
            <h2>{year2027 ? "Um novo capítulo começa aqui." : "Cada dia, uma nova possibilidade."}</h2>
            <p>Trabalhos, materiais e encontros. Seu ano organizado em um só lugar.</p>
          </div>
          <div className="design-year-stamp"><Icon name="book" size={23}/><div><span>Ano letivo</span><strong>{year2027 ? "2027" : "2026"}</strong></div></div>
        </section>
        <nav className="design-quick-resources" aria-label="Recursos da turma">
          <button onClick={()=>setShowBoards(true)}><Icon name="images"/><span className="theme-label">Materiais</span></button>
          <button onClick={()=>setShowSchedule(true)}><Icon name="clock"/><span className="theme-label">Horários</span></button>
          <button onClick={()=>setShowEmails(true)}><Icon name="mail"/><span className="theme-label">Emails</span></button>
        </nav>
      </>}

      {/* Month tabs */}
      <div className="month-tabs bg-white/60 dark:bg-gray-900/60 backdrop-blur-sm border-b border-indigo-50 dark:border-gray-800 px-4 py-2.5 flex gap-2 overflow-x-auto hide-scrollbar" role="tablist" aria-label="Meses do calendário">
        {MONTHS.map((m, i) => (
          <button
            key={m.month}
            role="tab"
            aria-selected={currentMonthIndex === i}
            ref={i === initialMonthIndex ? initialMonthTabRef : undefined}
            onClick={() => scrollToMonth(i)}
            className={`px-4 py-1.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-all ${
              currentMonthIndex === i
                ? `bg-gradient-to-r ${theme.tab} text-white shadow-md`
                : "bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-indigo-50 dark:hover:bg-gray-700 hover:text-indigo-600 dark:hover:text-indigo-300 border border-gray-100 dark:border-gray-700"
            }`}
          >
            <span className="theme-label">{m.name}</span>
          </button>
        ))}

      </div>

      {/* Loading bar */}
      {loading && (
        <div className="h-0.5 bg-indigo-100 dark:bg-gray-800 overflow-hidden">
          <div className={`h-full bg-gradient-to-r ${theme.dot} animate-pulse w-full`} />
        </div>
      )}

      {/* Calendar scroll container */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="calendar-pager flex-1 flex overflow-x-auto snap-x snap-mandatory"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {MONTHS.map((m, index) => (
          <MonthView
            key={`${m.year}-${m.month}`}
            year={m.year}
            month={m.month}
            monthName={m.name}
            onPrevious={index > 0 ? () => scrollToMonth(index - 1) : undefined}
            onNext={index < MONTHS.length - 1 ? () => scrollToMonth(index + 1) : undefined}
            sheetData={sheetData}
            colorData={sheetColors}
            theme={theme}
            onDayClick={(day) => {
              setSelectedDay({ year: m.year, month: m.month, day });
              setSelectedAssignment(null);
            }}

          />
        ))}
      </div>



      {/* Lanche Coletivo */}
      <div className="snack-footer flex justify-center px-4 py-5 sm:py-6">
        <a
          href="/lanche-coletivo.html"
          className={`snack-link inline-flex min-h-[56px] w-full max-w-xs items-center justify-center gap-2 rounded-2xl bg-gradient-to-r ${theme.badge} px-6 py-4 text-base font-bold text-white shadow-md transition-all hover:shadow-lg active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 sm:max-w-sm`}
        >
          {design.enabled ? <>
            <span className="design-snack-symbol"><Icon name="food"/></span>
            <span className="design-snack-copy"><strong>Lanche coletivo</strong><span>Mais um motivo para reunir a turma.</span></span>
          </> : <><span aria-hidden="true">🥪</span>Lanche Coletivo</>}
        </a>
      </div>

      {/* Mobile boards button */}
      <div className="boards-mobile sm:hidden px-4 pt-3 pb-1 bg-white/60 dark:bg-gray-900/60 backdrop-blur-sm border-t border-gray-100 dark:border-gray-800">
        <button
          onClick={() => setShowBoards(true)}
          className={`w-full py-3 rounded-2xl text-sm font-bold bg-gradient-to-r ${theme.dot} text-white active:scale-95 transition-all shadow-sm flex items-center justify-center gap-2`}
        ><span className="theme-label">🖼️ Ver Quadros e PDFs</span></button>
      </div>

      {/* Mobile schedule button — shown below calendar on small screens */}
      <div className="schedule-mobile sm:hidden px-4 py-3 bg-white/60 dark:bg-gray-900/60 backdrop-blur-sm">
        <button
          onClick={() => setShowSchedule(true)}
          className="w-full py-3 rounded-2xl text-sm font-bold bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 active:scale-95 transition-all shadow-sm flex items-center justify-center gap-2"
        ><span className="theme-label">🕐 Ver Horários das Aulas</span></button>
      </div>

      {/* Day detail modal */}
      {selectedDay && (
        <DayModal
          year={selectedDay.year}
          month={selectedDay.month}
          day={selectedDay.day}
          sheetData={sheetData}
          theme={theme}
          onClose={() => { setSelectedDay(null); setSelectedAssignment(null); }}
          selectedAssignment={selectedAssignment}
          onSelectAssignment={setSelectedAssignment}
          onBackFromAssignment={() => setSelectedAssignment(null)}
        />
      )}



      {/* Emails modal */}
      {showEmails && <EmailsModal theme={theme} onClose={() => setShowEmails(false)} />}

      {/* Boards modal */}
      {showBoards && <BoardsModal theme={theme} photos={boardsData} year={year2027 ? 2027 : 2026} month={MONTHS[currentMonthIndex]?.month ?? 1} onClose={() => setShowBoards(false)} />}

      {/* Schedule modal */}
      {showSchedule && <ScheduleModal theme={theme} onClose={() => setShowSchedule(false)} />}

      {/* Owner login modal */}
      {showOwnerLogin && (
        <Modal onClose={() => { setShowOwnerLogin(false); setOwnerPasswordInput(""); }}>
          <h2 className="text-lg font-bold mb-4 text-gray-800 dark:text-gray-100">Modo Edição</h2>
          <input
            type="password"
            placeholder="Senha"
            value={ownerPasswordInput}
            onChange={(e) => setOwnerPasswordInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleOwnerLogin()}
            className="w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100 dark:placeholder-gray-500 rounded-lg px-3 py-2 mb-3 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            autoFocus
          />
          <button
            onClick={handleOwnerLogin}
            className="w-full bg-indigo-600 text-white py-2 rounded-lg font-medium hover:bg-indigo-700"
          ><span className="theme-label">Entrar</span></button>
        </Modal>
      )}
    </div>
  );
}

// ─── Month View ───────────────────────────────────────────────────────────────

function MonthView({
  year, month, monthName, sheetData, colorData, theme, onDayClick, onPrevious, onNext,
}: {
  year: number; month: number; monthName: string;
  sheetData: SheetData;
  colorData: ColorData;
  theme: Theme;
  onDayClick: (day: number) => void;
  onPrevious?: () => void; onNext?: () => void;
}) {
  const design = useDesignPreview();
  const activityCount = Object.entries(sheetData).filter(([key])=>key.startsWith(year+"-"+month+"-")).reduce((total,[,items])=>total+items.length,0);
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() + 1 === month;

  return (
    <div className="month-view w-full max-w-full min-w-0 flex-none snap-start flex flex-col p-4" aria-label={`${monthName} de ${year}`}>
      <div className="month-heading mb-5 text-center">
        {design.enabled && <button className="design-month-prev" onClick={onPrevious} disabled={!onPrevious} aria-label="Mês anterior"><span className="theme-label">Anterior</span></button>}
        <h2 className={`text-3xl font-extrabold bg-gradient-to-r ${theme.text} bg-clip-text text-transparent`}>
          {monthName}
        </h2>
        {design.enabled ? <div className="design-month-meta"><span><span className="theme-label">{year}</span></span><span>{activityCount ? activityCount+" atividade"+(activityCount===1?"":"s") : "Seu mês, novas possibilidades"}</span></div>
          : <p className="text-sm text-gray-400 dark:text-gray-500 font-medium">{year}</p>}
        {year === 2027 && <p className="month-message">{MONTH_MESSAGES[month]}</p>}
        {design.enabled && <button className="design-month-next" onClick={onNext} disabled={!onNext} aria-label="Próximo mês"><span className="theme-label">Próximo</span></button>}
      </div>
      <div className="weekday-strip grid grid-cols-7 mb-2 bg-white/60 dark:bg-gray-900/40 rounded-xl px-1 py-1 border border-indigo-50 dark:border-gray-800">
        {DAY_NAMES.map((d) => (
          <div key={d} className="text-center text-xs font-bold text-gray-400 dark:text-gray-500 py-1"><span className="theme-label">{d}</span></div>
        ))}
      </div>
      <div className="calendar-day-grid grid grid-cols-7 gap-1.5">
        {cells.map((day, i) => {
          if (!day) return <div className="calendar-empty" key={`empty-${i}`} aria-hidden="true"/>;
          const key = dayKey(year, month, day);
          const assignments = sheetData[key] ?? [];
          const hasAssignments = assignments.length > 0;
          const bgColor = colorData[key] && colorData[key] !== "#ffffff" ? colorData[key] : undefined;
          const isToday = isCurrentMonth && today.getDate() === day;

          return (
            <button
              key={day}
              data-day-parity={day % 2 ? "odd" : "even"}
              data-weekend={i % 7 === 0 || i % 7 === 6}
              data-has-color={!!bgColor}
              data-today={isToday}
              aria-label={`${day} de ${monthName} de ${year}${hasAssignments ? `, ${assignments.length} atividade(s)` : ""}`}
              onClick={() => onDayClick(day)}
              className={`
                day-cell relative aspect-square flex flex-col items-center justify-start pt-1.5 rounded-xl text-sm font-medium
                transition-all duration-200 hover:scale-105 active:scale-95
                ${isToday ? `ring-2 ${theme.ring} today-pulse` : ""}
                ${bgColor ? "border border-white/60 dark:border-gray-900/60" : "bg-white/80 dark:bg-gray-800/80 hover:bg-white dark:hover:bg-gray-800 border border-indigo-50 dark:border-gray-700 hover:border-indigo-200 dark:hover:border-indigo-600"}
                shadow-sm
              `}
              style={bgColor ? { backgroundColor: bgColor } : {}}
            >
              <span className={`day-number text-xs font-bold ${bgColor ? "text-gray-700" : "text-gray-700 dark:text-gray-200"}`}>
                <span className="theme-label">{day}</span>
              </span>
              {hasAssignments && (design.enabled ?
                <div className="design-event-preview">
                  <i className="design-event-dot" aria-hidden="true"/>
                  <p>{assignments[0].title}</p>
                  {assignments.length > 1 && <span>+{assignments.length - 1}<span className="design-event-more-label"> atividade{assignments.length > 2 ? "s" : ""}</span></span>}
                </div> :
                <div className="flex flex-wrap justify-center gap-0.5 mt-1">
                  {assignments.slice(0, 3).map((_, idx) => (
                    <div key={idx} className={`w-1.5 h-1.5 rounded-full bg-gradient-to-br ${theme.dot}`} />
                  ))}
                </div>
              )}

            </button>
          );
        })}
      </div>
      {year === 2027 && month === 12 && <article className="farewell-card">
        <span>CEAM · TURMA DE 2027</span>
        <h3>Até aqui, juntos.</h3>
        {FAREWELL.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      </article>}
    </div>
  );
}

// ─── Day Modal ────────────────────────────────────────────────────────────────

function DayModal({
  year, month, day, sheetData, theme, onClose, selectedAssignment, onSelectAssignment, onBackFromAssignment,
}: {
  year: number; month: number; day: number;
  sheetData: SheetData;
  theme: Theme;
  onClose: () => void;
  selectedAssignment: Assignment | null;
  onSelectAssignment: (a: Assignment) => void;
  onBackFromAssignment: () => void;
}) {
  const monthName = MONTH_NAMES[month] ?? "";
  const assignments = sheetData[dayKey(year, month, day)] ?? [];

  return (
    <div className="ceam-modal-overlay fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="ceam-dialog bg-white dark:bg-gray-800 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[80vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`ceam-dialog-head bg-gradient-to-r ${theme.header} px-5 py-5 flex items-center justify-between`}>
          {selectedAssignment ? (
            <button onClick={onBackFromAssignment} className="text-white/90 font-semibold flex items-center gap-1 hover:text-white transition-colors"><span className="theme-label">← Voltar</span></button>
          ) : (
            <div>
              <h3 className="text-xl font-bold text-white">{day} de {monthName}</h3>
              <p className="text-white/60 text-sm">{year}</p>
            </div>
          )}
          <button aria-label="Fechar" onClick={onClose} className="text-white/70 hover:text-white text-xl w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"><span className="theme-label">✕</span></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {selectedAssignment ? (
            <AssignmentDetail assignment={selectedAssignment} theme={theme} />
          ) : (
            <AssignmentList assignments={assignments} theme={theme} onSelect={onSelectAssignment} />
          )}
        </div>
      </div>
    </div>
  );
}

function AssignmentList({ assignments, theme, onSelect }: { assignments: Assignment[]; theme: Theme; onSelect: (a: Assignment) => void }) {
  if (assignments.length === 0) {
    return (
      <div className="text-center py-12 text-gray-400 dark:text-gray-500">
        <div className="text-5xl mb-3">📭</div>
        <p className="text-sm font-medium">Nenhuma atividade nesse dia</p>
        <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">Aproveite a folga! 🎉</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-gray-400 dark:text-gray-500 uppercase font-bold mb-2 tracking-wider">Atividades</p>
      {assignments.map((a, idx) => (
        <button
          key={a.id}
          onClick={() => onSelect(a)}
          className="w-full text-left px-4 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-gray-700 dark:to-gray-700/70 hover:from-indigo-100 hover:to-purple-100 dark:hover:from-gray-700 dark:hover:to-gray-600 border border-indigo-100 dark:border-gray-600 transition-all flex items-center justify-between group shadow-sm hover:shadow"
        >
          <div className="flex items-center gap-3">
            <div className={`w-7 h-7 rounded-xl bg-gradient-to-br ${theme.dot} flex items-center justify-center text-white text-xs font-bold shadow-sm`}>
              <span className="theme-label">{idx + 1}</span>
            </div>
            <span className="font-semibold text-gray-800 dark:text-gray-100">{a.title}</span>
            {a.image && <span title="Tem foto" className="text-xs">📷</span>}
          </div>
          <span className="text-indigo-400 dark:text-indigo-300 group-hover:translate-x-1 transition-transform text-lg">→</span>
        </button>
      ))}
    </div>
  );
}

function AssignmentDetail({ assignment, theme }: { assignment: Assignment; theme: Theme }) {
  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <div className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${theme.dot} flex items-center justify-center text-white text-lg shadow-md`}>
          📝
        </div>
        <h4 className="text-xl font-bold text-gray-800 dark:text-gray-100">{assignment.title}</h4>
      </div>
      {assignment.image && (
        <a href={assignment.image} target="_blank" rel="noopener noreferrer" className="block mb-4">
          <img
            src={assignment.image}
            alt={assignment.title}
            loading="lazy"
            className="w-full max-h-64 object-cover rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
        </a>
      )}
      <div className="assignment-description bg-indigo-50 dark:bg-gray-700/60 rounded-2xl p-4 border border-indigo-100 dark:border-gray-600">
        <p className="assignment-description-label text-xs text-indigo-400 dark:text-indigo-300 uppercase font-bold mb-2 tracking-wider">Descrição</p>
        <div className="assignment-description-body prose prose-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
          {assignment.description || <span className="text-gray-400 dark:text-gray-500 italic">Sem descrição.</span>}
        </div>
      </div>
    </div>
  );
}

// ─── Emails Modal ─────────────────────────────────────────────────────────────

function EmailsModal({ theme, onClose }: { theme: Theme; onClose: () => void }) {
  return (
    <div className="ceam-modal-overlay fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="ceam-dialog bg-white dark:bg-gray-800 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`ceam-dialog-head bg-gradient-to-r ${theme.emailHeader} px-5 py-5 flex items-center justify-between`}>
          <div>
            <h3 className="text-xl font-bold text-white">Emails dos Professores</h3>
            <p className="text-white/70 text-sm">Clique para enviar uma mensagem</p>
          </div>
          <button aria-label="Fechar" onClick={onClose} className="text-white/70 hover:text-white text-xl w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"><span className="theme-label">✕</span></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-2.5">
          {PROFESSORS.map((p) => (
            <a
              key={p.email}
              href={`mailto:${p.email}`}
              className="flex items-center gap-3 p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-700/60 border border-gray-100 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all shadow-sm hover:shadow group"
            >
              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${theme.dot} flex items-center justify-center text-white font-bold text-sm shadow-sm shrink-0`}>
                <span className="theme-label">{p.name[0]}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-800 dark:text-gray-100 text-sm">{p.name}</p>
                <p className="text-gray-500 dark:text-gray-400 text-xs truncate">{p.email}</p>
              </div>
              <span className="text-gray-300 dark:text-gray-500 group-hover:translate-x-1 transition-transform text-lg">→</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Generic Modal ────────────────────────────────────────────────────────────

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4" onClick={onClose}>
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

// ─── Schedule Modal ───────────────────────────────────────────────────────────

const SCHEDULE = [
  {
    time: "08:00 - 08:50",
    seg: { subject: "Química",           teacher: "Thiago",         color: "bg-cyan-100 text-cyan-800 border-cyan-200" },
    ter: { subject: "Espanhol",          teacher: "Ronaldo",        color: "bg-orange-100 text-orange-800 border-orange-200" },
    qua: { subject: "Biologia",          teacher: "Christian",      color: "bg-green-100 text-green-800 border-green-200" },
    qui: { subject: "Biologia",          teacher: "Christian",      color: "bg-green-100 text-green-800 border-green-200" },
    sex: { subject: "Língua Portuguesa", teacher: "Márcia",         color: "bg-rose-100 text-rose-800 border-rose-200" },
  },
  {
    time: "08:50 - 09:40",
    seg: { subject: "MAT II",            teacher: "Kacielly",       color: "bg-blue-100 text-blue-800 border-blue-200" },
    ter: { subject: "MAT I",             teacher: "Maycon",         color: "bg-blue-100 text-blue-800 border-blue-200" },
    qua: { subject: "Língua Portuguesa", teacher: "Márcia",         color: "bg-rose-100 text-rose-800 border-rose-200" },
    qui: { subject: "MAT I",             teacher: "Maycon",         color: "bg-blue-100 text-blue-800 border-blue-200" },
    sex: { subject: "Literatura",        teacher: "Rodrigo Martins",color: "bg-purple-100 text-purple-800 border-purple-200" },
  },
  {
    time: "09:40 - 10:30",
    seg: { subject: "Redação",           teacher: "Ronaldo",        color: "bg-amber-100 text-amber-800 border-amber-200" },
    ter: { subject: "Sociologia",        teacher: "Jeff",           color: "bg-teal-100 text-teal-800 border-teal-200" },
    qua: { subject: "Química",           teacher: "Thiago",         color: "bg-cyan-100 text-cyan-800 border-cyan-200" },
    qui: { subject: "Língua Inglesa",    teacher: "Vanessa",        color: "bg-indigo-100 text-indigo-800 border-indigo-200" },
    sex: { subject: "IF. MAT",           teacher: "Kacielly",       color: "bg-blue-100 text-blue-800 border-blue-200" },
  },
  { time: "10:30 - 10:50", recreio: true },
  {
    time: "10:50 - 11:40",
    seg: { subject: "Física",            teacher: "Limarcos",       color: "bg-violet-100 text-violet-800 border-violet-200" },
    ter: { subject: "Geografia",         teacher: "Rodrigo",        color: "bg-lime-100 text-lime-800 border-lime-200" },
    qua: { subject: "História",          teacher: "Arthur",         color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
    qui: { subject: "História",          teacher: "Arthur",         color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
    sex: { subject: "Língua Inglesa",    teacher: "Vanessa",        color: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  },
  {
    time: "11:40 - 12:30",
    seg: { subject: "Física",            teacher: "Limarcos",       color: "bg-violet-100 text-violet-800 border-violet-200" },
    ter: { subject: "Ed. Física",        teacher: "Diego",          color: "bg-pink-100 text-pink-800 border-pink-200" },
    qua: { subject: "Projeto de Vida",   teacher: "Tatiana",        color: "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200" },
    qui: { subject: "Biologia",          teacher: "Christian",      color: "bg-green-100 text-green-800 border-green-200" },
    sex: { subject: "IF. Língua Port.",  teacher: "Márcia",         color: "bg-rose-100 text-rose-800 border-rose-200" },
  },
  {
    time: "12:30 - 13:20",
    seg: { subject: "MAT II",            teacher: "Kacielly",       color: "bg-blue-100 text-blue-800 border-blue-200" },
    ter: { subject: "Filosofia",         teacher: "Jeff",           color: "bg-slate-100 text-slate-800 border-slate-200" },
    qua: { subject: "Redação",           teacher: "Ronaldo",        color: "bg-amber-100 text-amber-800 border-amber-200" },
    qui: { subject: "MAT I",             teacher: "Maycon",         color: "bg-blue-100 text-blue-800 border-blue-200" },
    sex: { subject: "Geografia",         teacher: "Rodrigo",        color: "bg-lime-100 text-lime-800 border-lime-200" },
  },
];

const DAYS = ["seg", "ter", "qua", "qui", "sex"] as const;
const DAY_LABELS: Record<typeof DAYS[number], string> = {
  seg: "Segunda", ter: "Terça", qua: "Quarta", qui: "Quinta", sex: "Sexta",
};

type SlotData = { subject: string; teacher: string; color: string };
type ScheduleRow = { time: string; recreio?: boolean } & Partial<Record<typeof DAYS[number], SlotData>>;

function ScheduleModal({ theme, onClose }: { theme: Theme; onClose: () => void }) {
  return (
    <div
      className="ceam-modal-overlay fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="ceam-dialog bg-white dark:bg-gray-800 w-full sm:max-w-5xl rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        style={{ maxHeight: "90vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`ceam-dialog-head bg-gradient-to-r ${theme.header} px-5 py-5 flex items-center justify-between shrink-0`}>
          <div>
            <h3 className="text-xl font-bold text-white">🕐 Horários das Aulas</h3>
            <p className="text-white/60 text-sm">Grade semanal · CEAM 2026</p>
          </div>
          <button aria-label="Fechar"
            onClick={onClose}
            className="text-white/70 hover:text-white text-xl w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
          ><span className="theme-label">✕</span></button>
        </div>

        {/* Table — desktop */}
        <div className="hidden sm:block overflow-auto flex-1">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-700">
                <th className="px-4 py-3 text-left font-bold text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wider w-32">Horário</th>
                {DAYS.map((d) => (
                  <th key={d} className="px-4 py-3 text-center font-bold text-gray-700 dark:text-gray-200 text-xs uppercase tracking-wider">
                    {DAY_LABELS[d]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(SCHEDULE as ScheduleRow[]).map((row, i) => (
                <tr key={i} className={`border-b border-gray-100 dark:border-gray-700 ${row.recreio ? "bg-gray-50 dark:bg-gray-900/60" : "hover:bg-gray-50/60 dark:hover:bg-gray-700/40"}`}>
                  <td className="px-4 py-3 font-semibold text-gray-500 dark:text-gray-400 text-xs whitespace-nowrap">{row.time}</td>
                  {row.recreio ? (
                    <td colSpan={5} className="px-4 py-3 text-center font-bold text-gray-400 dark:text-gray-500 text-xs uppercase tracking-widest">
                      — Recreio —
                    </td>
                  ) : (
                    DAYS.map((d) => {
                      const slot = row[d] as SlotData | undefined;
                      return (
                        <td key={d} className="px-3 py-2.5">
                          {slot && (
                            <div className={`rounded-xl px-3 py-2 border ${slot.color} text-center`}>
                              <p className="font-semibold text-xs leading-tight">{slot.subject}</p>
                              <p className="text-xs opacity-70 leading-tight mt-0.5">{slot.teacher}</p>
                            </div>
                          )}
                        </td>
                      );
                    })
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Cards — mobile */}
        <div className="sm:hidden overflow-y-auto flex-1 px-4 py-4 flex flex-col gap-4">
          {DAYS.map((d) => (
            <div key={d}>
              <h4 className="font-bold text-gray-700 dark:text-gray-200 text-sm mb-2 uppercase tracking-wider">{DAY_LABELS[d]}</h4>
              <div className="flex flex-col gap-2">
                {(SCHEDULE as ScheduleRow[]).map((row, i) => {
                  if (row.recreio) return (
                    <div key={i} className="bg-gray-50 dark:bg-gray-900/60 rounded-xl px-3 py-2 text-center text-xs text-gray-400 dark:text-gray-500 font-semibold border border-gray-100 dark:border-gray-700">
                      {row.time} · Recreio
                    </div>
                  );
                  const slot = row[d] as SlotData | undefined;
                  if (!slot) return null;
                  return (
                    <div key={i} className={`rounded-xl px-3 py-2.5 border ${slot.color} flex items-center justify-between`}>
                      <div>
                        <p className="font-semibold text-xs">{slot.subject}</p>
                        <p className="text-xs opacity-70">{slot.teacher}</p>
                      </div>
                      <span className="text-xs opacity-60 whitespace-nowrap ml-2">{row.time}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Boards Modal ─────────────────────────────────────────────────────────────

const MONTH_NAMES_FULL: Record<number, string> = {
  1: "Janeiro", 2: "Fevereiro", 3: "Março", 4: "Abril",
  5: "Maio", 6: "Junho", 7: "Julho", 8: "Agosto",
  9: "Setembro", 10: "Outubro", 11: "Novembro", 12: "Dezembro",
};

function BoardsModal({ theme, photos, onClose, year, month }: { theme: Theme; photos: BoardPhoto[]; onClose: () => void; year?:number;month?:number }) {
  const today = new Date();
  const currentMonth = month ?? today.getMonth() + 1;
  const currentYear = year ?? today.getFullYear();

  const [activeTab, setActiveTab] = useState<"fotos" | "pdfs">("fotos");
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [lightbox, setLightbox] = useState<BoardPhoto | null>(null);

  const quadros = photos.filter((p) => p.tipo !== "pdf");
  const pdfs = photos.filter((p) => p.tipo === "pdf");
  const items = activeTab === "fotos" ? quadros : pdfs;

  // Get unique months that have itens na aba ativa
  const availableMonths = Array.from(
    new Set(items.map((p) => `${p.year}-${p.month}`))
  ).map((key) => {
    const [y, m] = key.split("-").map(Number);
    return { year: y, month: m };
  }).sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month);

  const filtered = items.filter((p) => p.month === selectedMonth && p.year === selectedYear);

  return (
    <>
      <div
        className="ceam-modal-overlay fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          className="ceam-dialog bg-white dark:bg-gray-800 w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          style={{ maxHeight: "90vh" }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className={`ceam-dialog-head bg-gradient-to-r ${theme.header} px-5 py-5 flex items-center justify-between shrink-0`}>
            <div>
              <h3 className="text-xl font-bold text-white">🖼️ Quadros e PDFs</h3>
              <p className="text-white/70 text-sm">Organizados por mês</p>
            </div>
            <button aria-label="Fechar"
              onClick={onClose}
              className="text-white/70 hover:text-white text-xl w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
            ><span className="theme-label">✕</span></button>
          </div>

          {/* Fotos / PDFs tabs */}
          <div className="flex gap-2 px-4 pt-3 shrink-0">
            <button
              onClick={() => { setActiveTab("fotos"); setSelectedMonth(currentMonth); setSelectedYear(currentYear); }}
              className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all ${
                activeTab === "fotos"
                  ? `bg-gradient-to-r ${theme.tab} text-white shadow-md`
                  : "bg-gray-100 dark:bg-gray-900/60 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
              }`}
            ><span className="theme-label">🖼️ Fotos</span></button>
            <button
              onClick={() => { setActiveTab("pdfs"); setSelectedMonth(currentMonth); setSelectedYear(currentYear); }}
              className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all ${
                activeTab === "pdfs"
                  ? `bg-gradient-to-r ${theme.tab} text-white shadow-md`
                  : "bg-gray-100 dark:bg-gray-900/60 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
              }`}
            ><span className="theme-label">📄 PDFs</span></button>
          </div>

          {/* Month tabs */}
          {availableMonths.length > 0 && (
            <div className="flex gap-2 px-4 py-3 overflow-x-auto border-b border-gray-100 dark:border-gray-700 shrink-0 hide-scrollbar">
              {availableMonths.map((m) => (
                <button
                  key={`${m.year}-${m.month}`}
                  onClick={() => { setSelectedMonth(m.month); setSelectedYear(m.year); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    selectedMonth === m.month && selectedYear === m.year
                      ? "bg-gray-800 dark:bg-gray-600 text-white shadow-md"
                      : "bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700"
                  }`}
                >
                  <span className="theme-label">{MONTH_NAMES_FULL[m.month]} {m.year}</span>
                </button>
              ))}
            </div>
          )}

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4">
            {items.length === 0 && (
              <div className="text-center py-16 text-gray-400 dark:text-gray-500">
                <div className="text-5xl mb-3">{activeTab === "fotos" ? "🖼️" : "📄"}</div>
                <p className="text-sm font-medium">
                  {activeTab === "fotos" ? "Nenhuma foto ainda" : "Nenhum PDF ainda"}
                </p>
                <p className="text-xs text-gray-300 dark:text-gray-600 mt-1">
                  Adicione na aba "quadros" da planilha, marcando tipo = "{activeTab === "fotos" ? "quadro" : "pdf"}"
                </p>
              </div>
            )}
            {items.length > 0 && filtered.length === 0 && (
              <div className="text-center py-16 text-gray-400 dark:text-gray-500">
                <div className="text-5xl mb-3">📅</div>
                <p className="text-sm font-medium">
                  {activeTab === "fotos" ? "Sem fotos" : "Sem PDFs"} em {MONTH_NAMES_FULL[selectedMonth]}
                </p>
              </div>
            )}

            {/* Fotos grid */}
            {activeTab === "fotos" && filtered.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filtered.map((photo, i) => (
                  <button
                    key={i}
                    onClick={() => setLightbox(photo)}
                    className="group relative aspect-square rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all hover:scale-105 active:scale-95 bg-gray-100 dark:bg-gray-900"
                  >
                    <img
                      src={photo.link}
                      alt={photo.descricao || `Quadro ${i + 1}`}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    {photo.descricao && (
                      <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-xs px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {photo.descricao}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}

            {/* PDFs list */}
            {activeTab === "pdfs" && filtered.length > 0 && (
              <div className="flex flex-col gap-2.5">
                {filtered.map((pdf, i) => (
                  <a
                    key={i}
                    href={pdf.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-700/60 border border-gray-100 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all shadow-sm hover:shadow group"
                  >
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${theme.dot} flex items-center justify-center text-white text-lg shadow-sm shrink-0`}>
                      📄
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-800 dark:text-gray-100 text-sm truncate">
                        {pdf.descricao || "PDF sem título"}
                      </p>
                      {pdf.professor && (
                        <p className="text-gray-500 dark:text-gray-400 text-xs truncate">{pdf.professor}</p>
                      )}
                    </div>
                    <span className="text-gray-300 dark:text-gray-500 group-hover:translate-x-1 transition-transform text-lg">→</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox (só fotos) */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightbox(null)}
        >
          <div className="relative max-w-3xl w-full" onClick={(e) => e.stopPropagation()}>
            <img
              src={lightbox.link}
              alt={lightbox.descricao}
              className="w-full rounded-2xl shadow-2xl max-h-[80vh] object-contain"
            />
            {lightbox.descricao && (
              <p className="text-white text-center mt-3 text-sm">{lightbox.descricao}</p>
            )}
            <div className="flex gap-3 justify-center mt-4">
              <a
                href={lightbox.link}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-white text-gray-800 rounded-xl text-sm font-semibold hover:bg-gray-100 transition-colors"
                onClick={(e) => e.stopPropagation()}
              >
                ⬇️ Baixar
              </a>
              <button
                onClick={() => setLightbox(null)}
                className="px-4 py-2 bg-white/20 text-white rounded-xl text-sm font-semibold hover:bg-white/30 transition-colors"
              ><span className="theme-label">Fechar</span></button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

