import { useEffect, useMemo, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowCounterClockwise,
  ArrowRight,
  CaretLeft,
  CaretRight,
  ChartLineUp,
  Check,
  CirclesFour,
  ClipboardText,
  Command,
  Fan,
  Fire,
  Gauge,
  Link,
  MagnifyingGlass,
  MapPin,
  Pause,
  Play,
  ShieldCheck,
  SkipForward,
  Sparkle,
  Timer,
  UsersThree,
  Warning,
  Wrench,
  X,
} from "@phosphor-icons/react";
import {
  BENCHMARK_CASES,
  REPLAY_FRAMES,
  detectSingleSensor,
  evaluateActions,
  evaluateReplay,
  evaluateRisk,
  runBenchmark,
} from "./risk-engine.js";
import {
  createDecision,
  createIdempotencyKey,
  getAiSafetyBrief,
  getDecisions,
  getGuidance,
  getHealth,
  getReplay,
} from "./api.js";

gsap.registerPlugin(ScrollTrigger);

const BENCHMARK = runBenchmark();
const REPLAY_PROOF = evaluateReplay();

const COMMANDS = [
  { id: "overview", label: "Product overview", detail: "Why every permit needs a live safety case", icon: ShieldCheck },
  { id: "workbench", label: "Live workbench", detail: "Plant map, permit state, and risk evidence", icon: Gauge },
  { id: "evidence", label: "Evidence chain", detail: "How weak signals combine into one decision", icon: Link },
  { id: "actions", label: "Counterfactual actions", detail: "Compare the smallest safe interventions", icon: Wrench },
  { id: "proof", label: "Prototype benchmark", detail: "Ten labeled synthetic scenarios", icon: ChartLineUp },
  { id: "guidance", label: "Cited guidance", detail: "Read-only safety reference retrieval", icon: ClipboardText },
  { id: "ai-brief", label: "AI safety brief", detail: "DeepSeek explanation outside the decision path", icon: Sparkle },
  { id: "audit", label: "Decision record", detail: "Human-approved actions persisted by the API", icon: ShieldCheck },
];

const STATE_LABELS = {
  safe: "Safe",
  advisory: "Advisory",
  warning: "Warning",
  critical: "Critical",
  emergency: "Emergency",
};

const FACTOR_ICONS = {
  "anomalous-trend": ChartLineUp,
  "warning-band": Gauge,
  "rising-rate": ChartLineUp,
  "stale-gas-test": Timer,
  "ventilation-unavailable": Fan,
  "hot-work-gas": Fire,
  "confined-space-gas": UsersThree,
  "ventilation-trend-coupling": Link,
  "untrusted-evidence": Warning,
  "shift-handover": Timer,
  "exposed-workers": UsersThree,
  "compound-coupling": CirclesFour,
};

function Brand() {
  return (
    <a className="brand" href="#overview" aria-label="PROOFSAFE home">
      <span className="brand__mark" aria-hidden="true"><ShieldCheck size={20} weight="bold" /></span>
      <span>PROOFSAFE</span>
    </a>
  );
}

function StateBadge({ state, children }) {
  return <span className={`state-badge state-badge--${state}`}>{children ?? STATE_LABELS[state]}</span>;
}

function ApiStatus({ status }) {
  const labels = {
    connecting: "API connecting",
    online: "API connected",
    offline: "API unavailable",
  };
  return (
    <span className={`api-status api-status--${status}`} title={labels[status]}>
      <i aria-hidden="true" />
      <span>{labels[status]}</span>
    </span>
  );
}

function AppSkeleton() {
  return (
    <div className="skeleton" aria-label="Loading PROOFSAFE workbench" aria-busy="true">
      <div className="skeleton__nav skeleton-pulse" />
      <div className="skeleton__hero">
        <div className="skeleton__copy">
          <span className="skeleton__line skeleton__line--wide skeleton-pulse" />
          <span className="skeleton__line skeleton__line--medium skeleton-pulse" />
          <span className="skeleton__line skeleton__line--short skeleton-pulse" />
        </div>
        <div className="skeleton__visual skeleton-pulse" />
      </div>
      <span className="visually-hidden">Loading the plant layout and replay engine.</span>
    </div>
  );
}

function CommandPalette({ dialogRef, pageRef, triggerRef, onNavigate }) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return COMMANDS;
    return COMMANDS.filter((command) => `${command.label} ${command.detail}`.toLowerCase().includes(normalized));
  }, [query]);

  useEffect(() => setActiveIndex(0), [query]);

  function close() {
    if (dialogRef.current?.open) dialogRef.current.close();
    if (pageRef.current) pageRef.current.inert = false;
    triggerRef.current?.focus({ preventScroll: true });
  }

  function choose(command) {
    close();
    window.setTimeout(() => onNavigate(command.id), 0);
  }

  function handleKeys(event) {
    if (event.key === "ArrowDown" && filtered.length) {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % filtered.length);
    }
    if (event.key === "ArrowUp" && filtered.length) {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + filtered.length) % filtered.length);
    }
    if (event.key === "Enter" && filtered[activeIndex]) {
      event.preventDefault();
      choose(filtered[activeIndex]);
    }
  }

  return (
    <dialog
      className="command-dialog"
      ref={dialogRef}
      aria-labelledby="command-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClose={() => {
        if (pageRef.current) pageRef.current.inert = false;
        setQuery("");
      }}
      onKeyDown={handleKeys}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="command-dialog__panel">
        <div className="command-dialog__head">
          <div>
            <h2 id="command-title">Jump to a view</h2>
            <p>Search the working prototype.</p>
          </div>
          <button className="icon-button" type="button" onClick={close} aria-label="Close command palette">
            <X size={20} weight="bold" />
          </button>
        </div>
        <div className="field">
          <label htmlFor="command-search">Find a view</label>
          <div className="field__control">
            <MagnifyingGlass size={19} aria-hidden="true" />
            <input
              ref={inputRef}
              id="command-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Permit, evidence, actions"
              autoComplete="off"
            />
            <kbd>Esc</kbd>
          </div>
          <p className="field__helper">Use arrow keys to move and Enter to open.</p>
        </div>
        <div className="command-list" role="listbox" aria-label="Prototype views">
          {filtered.length ? filtered.map((command, index) => {
            const Icon = command.icon;
            return (
              <button
                className={`command-item${index === activeIndex ? " is-active" : ""}`}
                type="button"
                key={command.id}
                role="option"
                aria-selected={index === activeIndex}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(command)}
              >
                <Icon size={21} weight="regular" aria-hidden="true" />
                <span><strong>{command.label}</strong><small>{command.detail}</small></span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            );
          }) : (
            <div className="command-empty" role="status">
              <MagnifyingGlass size={24} aria-hidden="true" />
              <strong>No matching view</strong>
              <span>Try “permit,” “evidence,” or “actions.”</span>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}

function InlinePlantSignal() {
  return (
    <span className="inline-plant" aria-hidden="true">
      <svg viewBox="0 0 120 44" role="presentation">
        <path d="M8 31h24V13h24v18h24V8h32" />
        <circle cx="80" cy="8" r="4" />
      </svg>
    </span>
  );
}

function HeroSafetyCase({ frame, result, onRun, running, onInspect }) {
  const gas = frame.sensors[0];
  return (
    <aside className="hero-case" aria-label="Current live safety case">
      <div className="hero-case__head">
        <span>Live safety case</span>
        <StateBadge state={result.state} />
      </div>
      <div className="hero-case__score">
        <span className="hero-case__number">{result.riskScore}</span>
        <div>
          <strong>Risk index</strong>
          <small>Deterministic prototype score</small>
        </div>
      </div>
      <dl className="hero-case__facts">
        <div><dt>Permit</dt><dd>{frame.permit.id}</dd></div>
        <div><dt>Zone</dt><dd>{frame.permit.zone}</dd></div>
        <div><dt>Gas</dt><dd>{gas.value.toFixed(1)} ppm</dd></div>
        <div><dt>Evidence trust</dt><dd>{result.confidence}%</dd></div>
      </dl>
      <div className="hero-case__decision">
        <ShieldCheck size={20} weight="bold" aria-hidden="true" />
        <p>{result.factors[0]?.label ?? "Permit controls verified against live conditions."}</p>
      </div>
      <div className="hero-case__actions">
        <button className="button button--primary" type="button" onClick={onRun} disabled={running} data-state={running ? "loading" : "default"}>
          {running ? <><span className="spinner" aria-hidden="true" /> Running replay</> : <><Play size={18} weight="bold" /> Run replay</>}
        </button>
        <button className="button button--quiet" type="button" onClick={onInspect}>
          Inspect model <ArrowRight size={18} />
        </button>
      </div>
    </aside>
  );
}

function PlantMap({ frame, result }) {
  const showRoute = ["critical", "emergency"].includes(result.state);
  const workerCount = frame.workerCount;
  return (
    <figure className="plant-view proof-visual" aria-labelledby="plant-title plant-caption">
      <figcaption className="plant-view__head">
        <div>
          <h3 id="plant-title">Plant view</h3>
          <p id="plant-caption">Zone B-04 · synthetic steel-plant layout</p>
        </div>
        <span className="plant-view__time">{frame.time}</span>
      </figcaption>
      <svg className="plant-map" viewBox="0 0 820 460" role="img" aria-label={`Plant layout. Zone B-04 is ${STATE_LABELS[result.state].toLowerCase()} with ${workerCount} workers linked to the permit.`}>
        <path className="plant-map__road" d="M50 390H770M92 70V390M344 70V390M620 70V390" />
        <g className="plant-map__zone">
          <rect x="112" y="88" width="204" height="112" rx="6" />
          <text x="132" y="119">A-02</text>
          <text className="plant-map__sub" x="132" y="145">MATERIAL HANDLING</text>
        </g>
        <g className={`plant-map__zone plant-map__zone--active plant-map__zone--${result.state}`}>
          <rect x="370" y="88" width="224" height="190" rx="6" />
          <text x="392" y="120">B-04</text>
          <text className="plant-map__sub" x="392" y="147">HOT WORK AREA</text>
          <path className="plant-map__equipment" d="M405 238v-47h46v47M475 238v-78h72v78" />
        </g>
        <g className="plant-map__zone">
          <rect x="112" y="226" width="204" height="130" rx="6" />
          <text x="132" y="258">C-01</text>
          <text className="plant-map__sub" x="132" y="285">MUSTER POINT</text>
        </g>
        <g className="plant-map__zone">
          <rect x="650" y="88" width="120" height="268" rx="6" />
          <text x="671" y="120">D-07</text>
          <text className="plant-map__sub" x="671" y="147">UTILITIES</text>
        </g>
        {Array.from({ length: workerCount }, (_, index) => (
          <g className="plant-map__worker" key={index} transform={`translate(${410 + ((index % 3) * 46)} ${178 + (Math.floor(index / 3) * 42)})`}>
            <circle r="8" />
            <circle r="2.5" />
          </g>
        ))}
        <g className="plant-map__sensor" transform="translate(562 188)">
          <circle r="12" />
          <circle r="3" />
        </g>
        {showRoute && <path className="plant-map__route" d="M402 280C350 305 312 327 270 328H194" />}
      </svg>
      <div className="plant-view__legend" aria-label="Plant map legend">
        <span><i className="legend-dot legend-dot--zone" /> Permit zone</span>
        <span><i className="legend-dot legend-dot--worker" /> Linked worker</span>
        <span><i className="legend-dot legend-dot--sensor" /> Gas sensor</span>
      </div>
      <span className="annotation annotation--sensor"><MapPin size={16} /> CH4-B04-02</span>
      <span className="annotation annotation--permit"><ClipboardText size={16} /> PTW-2417</span>
    </figure>
  );
}

function PermitPanel({ frame, result }) {
  const baseline = detectSingleSensor(frame);
  const gas = frame.sensors[0];
  return (
    <aside className="permit-panel">
      <div className="permit-panel__head">
        <div><span>Permit {frame.permit.id}</span><h3>{frame.permit.type.replaceAll("_", " ")}</h3></div>
        <StateBadge state={frame.permit.status === "paused" ? "advisory" : result.state}>{frame.permit.status}</StateBadge>
      </div>
      <dl className="permit-panel__rows">
        <div><dt>Gas test age</dt><dd>{frame.permit.gasTestAgeMinutes} min</dd></div>
        <div><dt>Ventilation</dt><dd>{frame.equipment.ventilation.replaceAll("_", " ")}</dd></div>
        <div><dt>Workers linked</dt><dd>{frame.workerCount}</dd></div>
        <div><dt>Shift handover</dt><dd>{frame.shiftChangeMinutes} min</dd></div>
      </dl>
      <div className="sensor-readout">
        <div className="sensor-readout__top">
          <span>{gas.label}</span>
          <strong>{gas.value.toFixed(1)} <small>ppm</small></strong>
        </div>
        <meter min="0" max={gas.alarm} value={gas.value}>Gas level {gas.value} of alarm {gas.alarm}</meter>
        <div className="sensor-readout__scale"><span>0</span><span>Warning {gas.warning}</span><span>Alarm {gas.alarm}</span></div>
      </div>
      <div className={`baseline baseline--${baseline.triggered ? "alert" : "clear"}`}>
        {baseline.triggered ? <Warning size={20} weight="bold" /> : <Check size={20} weight="bold" />}
        <div><strong>Single-sensor baseline</strong><span>{baseline.reason}</span></div>
      </div>
    </aside>
  );
}

function RiskGraph({ result }) {
  const active = result.riskScore >= 65;
  return (
    <figure className="risk-graph" aria-labelledby="risk-graph-title">
      <figcaption><h3 id="risk-graph-title">Temporal risk graph</h3><p>Every edge is visible and reviewable.</p></figcaption>
      <div className={`risk-graph__flow${active ? " is-active" : ""}`}>
        <div className="risk-node"><Gauge size={22} /><span>Sensor trend</span><small>live evidence</small></div>
        <span className="risk-edge" aria-hidden="true" />
        <div className="risk-node"><ClipboardText size={22} /><span>Active permit</span><small>work context</small></div>
        <span className="risk-edge" aria-hidden="true" />
        <div className="risk-node"><Fan size={22} /><span>Barrier state</span><small>control health</small></div>
        <span className="risk-edge" aria-hidden="true" />
        <div className="risk-node risk-node--decision"><ShieldCheck size={22} /><span>{STATE_LABELS[result.state]}</span><small>{result.riskScore}/100</small></div>
      </div>
    </figure>
  );
}

function EvidenceList({ result }) {
  if (!result.factors.length) {
    return (
      <section className="evidence-list evidence-list--empty" aria-live="polite">
        <ShieldCheck size={28} weight="regular" aria-hidden="true" />
        <div><h3>No active risk chain</h3><p>Run the synthetic replay to introduce changing plant conditions.</p></div>
      </section>
    );
  }
  return (
    <section className="evidence-list" aria-labelledby="evidence-list-title" aria-live="polite">
      <div className="evidence-list__head"><h3 id="evidence-list-title">Why the safety case changed</h3><span>{result.factors.length} linked factors</span></div>
      <ol>
        {result.factors.slice(0, 5).map((factor) => {
          const Icon = FACTOR_ICONS[factor.id] ?? Link;
          return (
            <li key={factor.id}>
              <Icon size={20} weight="regular" aria-hidden="true" />
              <div><strong>{factor.label}</strong><span>{factor.detail}</span></div>
              <b>+{factor.points}</b>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function GuidancePanel({ query, onQueryChange, status, sources, disclaimer }) {
  return (
    <section className="guidance-section" id="guidance" aria-labelledby="guidance-title">
      <header className="guidance-section__heading">
        <div>
          <h2 id="guidance-title">Source every safety check.</h2>
          <p>Search the local, cited reference catalog. It informs a supervisor; it never authorises a plant action.</p>
        </div>
        <StateBadge state={status === "ready" ? "safe" : status === "error" ? "warning" : "advisory"}>
          {status === "ready" ? "Cited sources" : status === "error" ? "Unavailable" : "Retrieving"}
        </StateBadge>
      </header>
      <div className="guidance-search">
        <label htmlFor="guidance-query">Reference question</label>
        <div>
          <MagnifyingGlass size={19} aria-hidden="true" />
          <input
            id="guidance-query"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Hot work, gas, ventilation"
            autoComplete="off"
          />
        </div>
      </div>
      {status === "loading" && <div className="guidance-empty" role="status"><span className="spinner" /> Retrieving cited guidance.</div>}
      {status === "error" && <div className="guidance-empty" role="status"><Warning size={20} /> The guidance API is unavailable. The safety engine remains local and deterministic.</div>}
      {status === "ready" && (
        <ol className="guidance-list">
          {sources.map((source) => (
            <li key={source.id}>
              <div><span>{source.publisher}</span><h3>{source.title}</h3><p>{source.summary}</p></div>
              <a href={source.url} target="_blank" rel="noreferrer">Open source <ArrowRight size={17} /></a>
            </li>
          ))}
        </ol>
      )}
      <p className="guidance-disclaimer">{disclaimer}</p>
    </section>
  );
}

function AiSafetyBrief({ brief, status, onGenerate }) {
  const mode = brief?.mode;
  const badgeState = mode === "deepseek" ? "safe" : mode ? "advisory" : status === "error" ? "warning" : "advisory";
  const badgeLabel = mode === "deepseek"
    ? "DeepSeek grounded"
    : mode === "not_configured"
      ? "AI not configured"
      : mode === "deterministic_fallback"
        ? "Deterministic fallback"
        : status === "loading"
          ? "Generating"
          : "On demand";

  return (
    <section className="ai-brief-section" id="ai-brief" aria-labelledby="ai-brief-title">
      <header className="ai-brief-section__heading">
        <div>
          <h2 id="ai-brief-title">Use AI to explain — never to approve.</h2>
          <p>DeepSeek receives a bounded, server-generated evidence summary. It cannot change the risk score, cite arbitrary links, or trigger a plant action.</p>
        </div>
        <StateBadge state={badgeState}>{badgeLabel}</StateBadge>
      </header>
      <div className="ai-brief-section__control">
        <button className="button button--primary" type="button" onClick={onGenerate} disabled={status === "loading"}>
          {status === "loading" ? <><span className="spinner" /> Generating safety brief</> : <><Sparkle size={18} weight="bold" /> Generate AI safety brief</>}
        </button>
        <p>One explicit request per visible safety case. The deterministic workbench remains usable if the provider is unavailable.</p>
      </div>
      {status === "error" && <p className="inline-error" role="alert">The AI brief could not be retrieved. The deterministic safety case is unchanged.</p>}
      {brief && (
        <article className="ai-brief" aria-live="polite">
          <header>
            <div><span>{mode === "deepseek" ? `Model: ${brief.model}` : "Local deterministic explanation"}</span><h3>{mode === "deepseek" ? "Evidence-grounded safety brief" : "Safety brief without an external model"}</h3></div>
            <time dateTime={brief.generatedAt}>{new Date(brief.generatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
          </header>
          <p className="ai-brief__summary">{brief.summary}</p>
          <div className="ai-brief__grid">
            <div><h3>Immediate focus</h3><ol>{brief.immediateFocus.map((item) => <li key={item}>{item}</li>)}</ol></div>
            <div><h3>Decision boundary</h3><p>{brief.decisionBoundary}</p></div>
          </div>
          <div className="ai-brief__sources">
            <span>Cited source set</span>
            {brief.sources.map((source) => <a key={source.id} href={source.url} target="_blank" rel="noreferrer">{source.publisher} <ArrowRight size={15} /></a>)}
          </div>
          <p className="ai-brief__disclaimer">{brief.disclaimer}</p>
        </article>
      )}
    </section>
  );
}

function AuditTrail({ records, status }) {
  return (
    <section className="audit-section" id="audit" aria-labelledby="audit-title">
      <header className="audit-section__heading">
        <div><h2 id="audit-title">Human decisions, preserved.</h2><p>Each action is evaluated by the API before it enters the synthetic audit trail.</p></div>
        <ApiStatus status={status} />
      </header>
      {records.length ? (
        <ol className="audit-list" aria-live="polite">
          {records.map((record) => (
            <li key={record.id}>
              <div className="audit-list__meta"><span>{new Date(record.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span><span>{record.actor}</span></div>
              <div><strong>{record.action.label}</strong><p>{record.originalRisk.riskScore}/100 → {record.residualRisk.riskScore}/100</p></div>
              <StateBadge state={record.residualRisk.state}>{record.residualRisk.state}</StateBadge>
            </li>
          ))}
        </ol>
      ) : (
        <div className="audit-empty"><ShieldCheck size={24} aria-hidden="true" /><div><strong>No recorded decision yet</strong><p>Run the replay, select a counterfactual action, then record the supervisor decision.</p></div></div>
      )}
    </section>
  );
}

function ActionAccordion({ actions, activeId, onSelect, onApply, appliedAction, actionState }) {
  const active = actions.find((action) => action.id === activeId) ?? actions[0];
  const activePosition = Math.max(0, actions.findIndex((action) => action.id === active.id));
  const gridState = `active-${activePosition + 1}`;
  return (
    <div className={`action-accordion ${gridState}`}>
      {actions.map((action, index) => {
        const isActive = action.id === active.id;
        const isApplied = action.id === appliedAction;
        return (
          <article className={`action-slice${isActive ? " is-active" : ""}`} key={action.id}>
            <button
              className="action-slice__select"
              type="button"
              onClick={() => onSelect(action.id)}
              aria-expanded={isActive}
              aria-controls={`action-${action.id}`}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{action.label}</strong>
              <b>−{action.reduction}</b>
            </button>
            <div className="action-slice__body" id={`action-${action.id}`} aria-hidden={!isActive}>
              <p>{action.detail}</p>
              <dl>
                <div><dt>Projected risk</dt><dd>{action.residualRisk}/100</dd></div>
                <div><dt>Resulting state</dt><dd>{STATE_LABELS[action.resultingState]}</dd></div>
                <div><dt>Operational cost</dt><dd>{["Minimal", "Low", "Moderate", "High"][Math.max(0, action.cost - 1)]}</dd></div>
              </dl>
              <button
                className={`button button--action${actionState === "error" ? " is-error" : ""}`}
                type="button"
                onClick={() => onApply(action.id)}
                disabled={actionState === "loading" || Boolean(appliedAction)}
                data-state={isApplied ? "success" : actionState}
              >
                {actionState === "loading" && isActive ? <><span className="spinner" /> Checking action</> : isApplied ? <><Check size={18} weight="bold" /> Applied</> : appliedAction ? "Alternative decision locked" : <>Apply action <ArrowRight size={18} /></>}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function BenchmarkCarousel() {
  const [index, setIndex] = useState(0);
  const row = BENCHMARK.rows[index];
  const previous = () => setIndex((current) => (current - 1 + BENCHMARK.rows.length) % BENCHMARK.rows.length);
  const next = () => setIndex((current) => (current + 1) % BENCHMARK.rows.length);
  return (
    <section className="benchmark-carousel" aria-label="Synthetic benchmark cases">
      <div className="benchmark-carousel__head">
        <div><span>Case {index + 1} of {BENCHMARK.rows.length}</span><h3>{row.label}</h3></div>
        <div className="carousel-controls">
          <button className="icon-button" type="button" onClick={previous} aria-label="Previous benchmark case"><CaretLeft size={20} weight="bold" /></button>
          <button className="icon-button" type="button" onClick={next} aria-label="Next benchmark case"><CaretRight size={20} weight="bold" /></button>
        </div>
      </div>
      <div className="benchmark-carousel__body" aria-live="polite">
        <div className="expected-result"><span>Expected label</span><strong>{row.hazard ? "Hazard" : "Safe condition"}</strong></div>
        <div className={`detector-result detector-result--${row.engineDetected === row.hazard ? "correct" : "miss"}`}>
          <span>PROOFSAFE</span>
          <strong>{row.engineDetected ? "Risk detected" : "No critical risk"}</strong>
          <small>{row.engineDetected === row.hazard ? "Matches label" : "Misses label"}</small>
        </div>
        <div className={`detector-result detector-result--${row.baselineDetected === row.hazard ? "correct" : "miss"}`}>
          <span>Single-sensor baseline</span>
          <strong>{row.baselineDetected ? "Alarm triggered" : "No hard alarm"}</strong>
          <small>{row.baselineDetected === row.hazard ? "Matches label" : "Misses label"}</small>
        </div>
      </div>
      <div className="benchmark-carousel__dots" aria-hidden="true">
        {BENCHMARK.rows.map((item, dotIndex) => <i className={dotIndex === index ? "is-active" : ""} key={item.id} />)}
      </div>
    </section>
  );
}

function ReplayControls({ frames, frameIndex, running, complete, onRun, onPause, onNext, onReset }) {
  return (
    <aside className="replay-controls" aria-label="Synthetic scenario replay controls">
      <div className="replay-controls__status">
        <span className={`live-dot${running ? " is-running" : ""}`} aria-hidden="true" />
        <div><strong>{running ? "Replay running" : complete ? "Replay complete" : "Synthetic replay"}</strong><small>{frames[frameIndex].time} · {frames[frameIndex].label}</small></div>
      </div>
      <div className="replay-progress" aria-label={`Replay step ${frameIndex + 1} of ${frames.length}`}>
        {frames.map((frame, index) => <i className={index <= frameIndex ? "is-filled" : ""} key={frame.time} />)}
      </div>
      <div className="replay-controls__buttons">
        <button className="icon-button" type="button" onClick={onReset} aria-label="Reset replay"><ArrowCounterClockwise size={20} weight="bold" /></button>
        <button className="button button--primary" type="button" onClick={running ? onPause : onRun}>
          {running ? <><Pause size={18} weight="bold" /> Pause</> : <><Play size={18} weight="bold" /> {complete ? "Replay" : "Run"}</>}
        </button>
        <button className="icon-button" type="button" onClick={onNext} disabled={frameIndex === frames.length - 1} aria-label="Advance one replay step"><SkipForward size={20} weight="bold" /></button>
      </div>
    </aside>
  );
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [replayFrames, setReplayFrames] = useState(REPLAY_FRAMES);
  const [replayProof, setReplayProof] = useState(REPLAY_PROOF);
  const [frameIndex, setFrameIndex] = useState(0);
  const [running, setRunning] = useState(false);
  const [complete, setComplete] = useState(false);
  const [overrideSnapshot, setOverrideSnapshot] = useState(null);
  const [activeAction, setActiveAction] = useState("pause-permit");
  const [appliedAction, setAppliedAction] = useState(null);
  const [actionState, setActionState] = useState("idle");
  const [apiStatus, setApiStatus] = useState("connecting");
  const [auditRecords, setAuditRecords] = useState([]);
  const [guidanceQuery, setGuidanceQuery] = useState("hot work gas ventilation");
  const [guidanceSources, setGuidanceSources] = useState([]);
  const [guidanceStatus, setGuidanceStatus] = useState("loading");
  const [guidanceDisclaimer, setGuidanceDisclaimer] = useState("Cited reference material only. Confirm site-specific controls with the applicable regulator and approved plant SOPs.");
  const [aiBrief, setAiBrief] = useState(null);
  const [aiBriefStatus, setAiBriefStatus] = useState("idle");
  const rootRef = useRef(null);
  const pageRef = useRef(null);
  const dialogRef = useRef(null);
  const commandTriggerRef = useRef(null);
  const successTimerRef = useRef(null);
  const aiBriefRequestRef = useRef(null);

  const baseFrame = replayFrames[frameIndex] ?? REPLAY_FRAMES[0];
  const frame = overrideSnapshot ?? baseFrame;
  const result = useMemo(() => evaluateRisk(frame), [frame]);
  const actions = useMemo(() => evaluateActions(baseFrame), [baseFrame]);

  useEffect(() => {
    const timer = window.setTimeout(() => setBooting(false), 480);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function hydrateFromApi() {
      try {
        const [health, replay, decisions] = await Promise.all([
          getHealth(controller.signal),
          getReplay(controller.signal),
          getDecisions(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        if (health.status === "ok" && Array.isArray(replay.frames) && replay.frames.length) {
          setReplayFrames(replay.frames);
          setReplayProof(replay.proof);
        }
        setAuditRecords(decisions.records ?? []);
        setApiStatus("online");
      } catch {
        if (!controller.signal.aborted) setApiStatus("offline");
      }
    }
    void hydrateFromApi();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setGuidanceStatus("loading");
    getGuidance(guidanceQuery || "permit gas ventilation", controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setGuidanceSources(payload.sources ?? []);
        setGuidanceDisclaimer(payload.disclaimer ?? "Cited reference material only.");
        setGuidanceStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setGuidanceStatus("error");
      });
    return () => controller.abort();
  }, [guidanceQuery]);

  useEffect(() => {
    if (!running) return undefined;
    if (frameIndex >= replayFrames.length - 1) {
      setRunning(false);
      setComplete(true);
      return undefined;
    }
    const timer = window.setTimeout(() => setFrameIndex((index) => index + 1), 1450);
    return () => window.clearTimeout(timer);
  }, [running, frameIndex, replayFrames.length]);

  useEffect(() => {
    setOverrideSnapshot(null);
    setAppliedAction(null);
    setActionState("idle");
    const bestAction = evaluateActions(replayFrames[frameIndex] ?? REPLAY_FRAMES[0])[0];
    if (bestAction) setActiveAction(bestAction.id);
  }, [frameIndex, replayFrames]);

  useEffect(() => {
    aiBriefRequestRef.current?.abort();
    setAiBrief(null);
    setAiBriefStatus("idle");
  }, [frameIndex, overrideSnapshot]);

  useEffect(() => () => {
    window.clearTimeout(successTimerRef.current);
    aiBriefRequestRef.current?.abort();
  }, []);

  useEffect(() => {
    function handleCommandKey(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openCommandPalette();
      }
    }
    document.addEventListener("keydown", handleCommandKey);
    return () => document.removeEventListener("keydown", handleCommandKey);
  }, []);

  useGSAP(() => {
    if (booting || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const words = gsap.utils.toArray(".scroll-statement span");
    gsap.fromTo(words, { opacity: 0.12 }, {
      opacity: 1,
      stagger: 0.08,
      scrollTrigger: {
        trigger: ".scroll-statement",
        start: "top 78%",
        end: "bottom 38%",
        scrub: 0.7,
      },
    });
    gsap.utils.toArray(".proof-visual").forEach((visual) => {
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: visual,
          start: "top 90%",
          end: "bottom 12%",
          scrub: 0.8,
        },
      });
      timeline.fromTo(visual, { scale: 0.8, opacity: 0.2 }, { scale: 1, opacity: 1, duration: 0.72 })
        .to(visual, { opacity: 0.28, duration: 0.28 });
    });
  }, { scope: rootRef, dependencies: [booting], revertOnUpdate: true });

  function scrollTo(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openCommandPalette() {
    if (!dialogRef.current || dialogRef.current.open) return;
    if (pageRef.current) pageRef.current.inert = true;
    dialogRef.current.showModal();
    window.requestAnimationFrame(() => dialogRef.current?.querySelector("input")?.focus());
  }

  function runReplay() {
    if (complete || frameIndex >= replayFrames.length - 1) {
      setFrameIndex(0);
      setComplete(false);
    }
    setRunning(true);
  }

  function resetReplay() {
    setRunning(false);
    setComplete(false);
    setFrameIndex(0);
    setOverrideSnapshot(null);
    setAppliedAction(null);
    setActionState("idle");
  }

  function nextFrame() {
    setRunning(false);
    setFrameIndex((index) => Math.min(index + 1, replayFrames.length - 1));
    if (frameIndex >= replayFrames.length - 2) setComplete(true);
  }

  async function applyMitigation(actionId) {
    window.clearTimeout(successTimerRef.current);
    setActionState("loading");
    try {
      const response = await createDecision({ snapshot: baseFrame, actionId, actor: "Demo safety officer" }, createIdempotencyKey());
      setOverrideSnapshot(response.updatedSnapshot);
      setAppliedAction(actionId);
      setAuditRecords((records) => [response.record, ...records.filter((record) => record.id !== response.record.id)].slice(0, 8));
      setApiStatus("online");
      setActionState("success");
      successTimerRef.current = window.setTimeout(() => setActionState("idle"), 1600);
    } catch {
      setApiStatus("offline");
      setActionState("error");
    }
  }

  async function generateAiBrief() {
    aiBriefRequestRef.current?.abort();
    const controller = new AbortController();
    aiBriefRequestRef.current = controller;
    setAiBriefStatus("loading");
    try {
      const response = await getAiSafetyBrief(frame, controller.signal);
      if (aiBriefRequestRef.current !== controller) return;
      setAiBrief(response);
      setAiBriefStatus("ready");
      setApiStatus("online");
    } catch {
      if (controller.signal.aborted || aiBriefRequestRef.current !== controller) return;
      setAiBriefStatus("error");
    }
  }

  if (booting) return <AppSkeleton />;

  return (
    <div className="app" ref={rootRef}>
      <div ref={pageRef} data-page>
        <header className="nav-shell">
          <div className="nav-shell__inner">
            <Brand />
            <div className="nav-actions">
              <ApiStatus status={apiStatus} />
              <button className="command-trigger" type="button" ref={commandTriggerRef} onClick={openCommandPalette} aria-label="Jump to a view with command palette">
                <Command size={18} weight="regular" />
                <span>Jump to</span>
                <kbd>⌘K</kbd>
              </button>
              <button className="button button--primary nav-run" type="button" onClick={runReplay} disabled={running}>
                <Play size={17} weight="bold" /> Run replay
              </button>
            </div>
          </div>
        </header>

        <main>
          <section className="hero" id="overview">
            <div className="hero__copy">
              <h1>Every permit <InlinePlantSignal /> stays safe.</h1>
              <p className="hero__lede">PROOFSAFE revalidates hazardous work as plant conditions change. It checks the evidence itself, explains compound risk, and ranks the smallest safe intervention.</p>
              <div className="hero__actions">
                <button className="button button--primary" type="button" onClick={runReplay} disabled={running} data-state={running ? "loading" : "default"}>
                  {running ? <><span className="spinner" /> Running replay</> : <><Play size={18} weight="bold" /> Run synthetic replay</>}
                </button>
                <button className="button button--secondary" type="button" onClick={() => scrollTo("workbench")}>Open workbench <ArrowRight size={18} /></button>
              </div>
              <p className="hero__honesty">Prototype evidence: ten labeled synthetic scenarios. No claim is made about a real incident sequence.</p>
            </div>
            <HeroSafetyCase frame={frame} result={result} onRun={runReplay} running={running} onInspect={() => scrollTo("evidence")} />
          </section>

          <section className="workbench" id="workbench">
            <div className="workbench__layout">
              <header className="workbench__intro">
                <h2>Watch the permit change before the alarm does.</h2>
                <p>Advance the replay. Each sensor stays below its hard threshold until the final frame, while the permit, ventilation, shift, and worker context steadily weaken the safety case.</p>
                <div className="workbench__proof">
                  <Timer size={22} aria-hidden="true" />
                  <div><strong>{replayProof.leadTimeMinutes} min earlier</strong><span>Measured in this synthetic replay</span></div>
                </div>
              </header>
              <div className="workbench__screens">
                <div className="workbench-grid workbench-grid--primary">
                  <PlantMap frame={frame} result={result} />
                  <PermitPanel frame={frame} result={result} />
                </div>
                <div className="workbench-grid workbench-grid--secondary">
                  <RiskGraph result={result} />
                  <EvidenceList result={result} />
                </div>
              </div>
            </div>
          </section>

          <section className="evidence-band" id="evidence">
            <div className="evidence-band__inner">
              <div className="evidence-band__statement">
                <h2 className="scroll-statement">
                  {"Weak signals become one reviewable decision.".split(" ").map((word) => <span key={word}>{word} </span>)}
                </h2>
                <p>The LLM is not in the shutdown path. The prototype uses visible factors, explicit weights, sensor-trust checks, and human approval.</p>
              </div>
              <div className="evidence-spec proof-visual">
                <div className="evidence-spec__head"><span>Current evidence chain</span><StateBadge state={result.state} /></div>
                <dl>
                  <div><dt>Atmosphere anomaly</dt><dd>{result.anomalyScore}/100</dd><span>z-score + rate of change</span></div>
                  <div><dt>Evidence trust</dt><dd>{result.confidence}%</dd><span>freshness + calibration + quality</span></div>
                  <div><dt>Compound risk</dt><dd>{result.riskScore}/100</dd><span>{result.factors.length} linked factors</span></div>
                  <div><dt>Hard alarm</dt><dd>{result.singleSensorTriggered ? "Triggered" : "Clear"}</dd><span>single-sensor baseline</span></div>
                </dl>
              </div>
            </div>
          </section>

          <GuidancePanel
            query={guidanceQuery}
            onQueryChange={setGuidanceQuery}
            status={guidanceStatus}
            sources={guidanceSources}
            disclaimer={guidanceDisclaimer}
          />

          <AiSafetyBrief brief={aiBrief} status={aiBriefStatus} onGenerate={generateAiBrief} />

          <section className="actions-section" id="actions">
            <header className="section-heading">
              <div><h2>Choose the smallest safe action.</h2><p>Each option is run against the same snapshot. PROOFSAFE ranks risk reduction first, then operational cost.</p></div>
              <StateBadge state={result.state}>{result.riskScore}/100 now</StateBadge>
            </header>
            <ActionAccordion
              actions={actions}
              activeId={activeAction}
              onSelect={setActiveAction}
              onApply={applyMitigation}
              appliedAction={appliedAction}
              actionState={actionState}
            />
            {actionState === "error" && <p className="inline-error" role="alert">The action could not be evaluated. Reset the replay and try again.</p>}
          </section>

          <AuditTrail records={auditRecords} status={apiStatus} />

          <section className="proof-section" id="proof">
            <div className="proof-section__summary">
              <div><h2>Test the claim, not the pitch.</h2><p>This prototype benchmark is intentionally small and synthetic. Every result below is computed by the included engine, not typed into the interface.</p></div>
              <dl className="proof-metrics">
                <div><dt>Scenario set</dt><dd>n={BENCHMARK.sampleSize}</dd><span>{BENCHMARK.hazardCount} labeled hazards</span></div>
                <div><dt>PROOFSAFE recall</dt><dd>{BENCHMARK.engineRecall}%</dd><span>{BENCHMARK.engineFalseNegativeRate}% false-negative rate</span></div>
                <div><dt>Threshold recall</dt><dd>{BENCHMARK.baselineRecall}%</dd><span>{BENCHMARK.baselineFalseNegativeRate}% false-negative rate</span></div>
              </dl>
            </div>
            <BenchmarkCarousel />
          </section>

          <section className="final-action">
            <div><h2>Replay the decision in under a minute.</h2><p>Start safe, let the evidence diverge, then apply the recommended permit action.</p></div>
            <button className="button button--primary" type="button" onClick={() => { resetReplay(); window.setTimeout(runReplay, 0); scrollTo("workbench"); }}>
              Run from the start <ArrowRight size={18} />
            </button>
          </section>
        </main>

        <footer className="footer-statement">
          <p>Safety needs evidence, not confidence.</p>
          <div><Brand /><span>Hackathon prototype · Synthetic data · Human-controlled actions</span></div>
        </footer>
      </div>

      <ReplayControls
        frames={replayFrames}
        frameIndex={frameIndex}
        running={running}
        complete={complete}
        onRun={runReplay}
        onPause={() => setRunning(false)}
        onNext={nextFrame}
        onReset={resetReplay}
      />
      <CommandPalette dialogRef={dialogRef} pageRef={pageRef} triggerRef={commandTriggerRef} onNavigate={scrollTo} />
    </div>
  );
}
