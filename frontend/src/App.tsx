import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Activity, Boxes, Scale, GraduationCap, History as HistoryIcon, LayoutDashboard, LogOut, Menu, X, Zap } from "lucide-react";
import ConnectionScreen from "./pages/ConnectionScreen";
import Dashboard from "./pages/Dashboard";
import History from "./pages/History";
import ModelDetails from "./pages/ModelDetails";
import Insights from "./pages/Insights";
import PredictionForm from "./components/PredictionForm";
import { errorMessage, getHealth } from "./services/api";
import type { Connection } from "./types";

const routes = {
  overview: { title: "Overview", icon: LayoutDashboard, hash: "#/" },
  prediction: { title: "New prediction", icon: Zap, hash: "#/prediction" },
  history: { title: "Prediction history", icon: HistoryIcon, hash: "#/history" },
  model: { title: "Model details", icon: Boxes, hash: "#/model" },
  insights: { title: "Responsible AI", icon: Scale, hash: "#/insights" },
};
type Route = keyof typeof routes;
const routeNames: Route[] = ["overview", "prediction", "history", "model", "insights"];

function currentRoute(): Route {
  return routeNames.find((route) => routes[route].hash === window.location.hash) ?? "overview";
}

function subscribeToRoute(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export default function App() {
  const [connection, setConnection] = useState<Connection | null>(null);
  return connection
    ? <Workspace connection={connection} onDisconnect={() => setConnection(null)} />
    : <ConnectionScreen onConnect={setConnection} />;
}

function Workspace({ connection, onDisconnect }: { connection: Connection; onDisconnect: () => void }) {
  const route = useSyncExternalStore(subscribeToRoute, currentRoute);
  const [menuOpen, setMenuOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  // Track removals so a displayed result never claims to be saved after deletion.
  const [deleted, setDeleted] = useState<{ ids: ReadonlySet<number>; clearedThrough: number }>({ ids: new Set(), clearedThrough: 0 });
  const [latestSaved, setLatestSaved] = useState(0);
  const [health, setHealth] = useState({ checked: new Date(), error: "", pending: false });
  const check = useRef<AbortController | null>(null);
  const main = useRef<HTMLElement>(null);
  const menu = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.title = `${routes[route].title} | ScholarOps`;
    main.current?.focus();
  }, [route]);

  useEffect(() => () => check.current?.abort(), []);

  async function refreshHealth() {
    if (check.current) return;
    const controller = new AbortController();
    check.current = controller;
    setHealth((previous) => ({ ...previous, pending: true }));
    try {
      await getHealth(controller.signal);
      if (!controller.signal.aborted) setHealth({ checked: new Date(), error: "", pending: false });
    } catch (error) {
      if (!controller.signal.aborted) setHealth({ checked: new Date(), error: errorMessage(error), pending: false });
    } finally {
      check.current = null;
    }
  }

  function closeMenu() {
    setMenuOpen(false);
    menu.current?.focus();
  }

  return (
    <div className="workspace">
      <a className="skip-link" href="#workspace-main" onClick={(event) => {
        event.preventDefault();
        main.current?.focus();
      }}>Skip to content</a>
      <aside className="sidebar" data-open={menuOpen} onKeyDown={(event) => {
        if (event.key === "Escape" && menuOpen) closeMenu();
      }}>
        <div className="sidebar-brand">
          <Brand />
          <button ref={menu} type="button" className="icon-button menu-toggle" aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen} aria-controls="workspace-navigation" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        <div id="workspace-navigation" className="sidebar-body">
          <nav aria-label="Workspace">
            <p className="eyebrow mb-3 px-3">Workspace</p>
            {routeNames.map((id) => {
              const item = routes[id];
              return (
                <a key={id} href={item.hash} className="nav-item" aria-current={route === id ? "page" : undefined}
                  onClick={() => {
                    setMenuOpen(false);
                    if (route === id) main.current?.focus();
                  }}>
                  <item.icon size={17} aria-hidden="true" />{item.title}
                </a>
              );
            })}
          </nav>
          <div className="sidebar-footer">
            <div className="flex items-center gap-2 text-sm"><Activity size={16} className="text-primary" aria-hidden="true" /> Local API session</div>
            <button type="button" className="nav-item mt-2 w-full" onClick={onDisconnect}><LogOut size={16} aria-hidden="true" />Disconnect</button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="topbar">
          <span className="flex min-w-0 items-center gap-2 text-sm"><span className="hidden text-muted-foreground sm:inline">Workspace /</span> {routes[route].title}</span>
          <span className={health.error ? "status-pill text-warning" : "status-pill text-success"}>
            <span className="status-dot" aria-hidden="true" />{health.error ? "Readiness check failed" : "Session connected"}
          </span>
        </header>
        <main ref={main} id="workspace-main" tabIndex={-1} className="workspace-main">
          {route === "overview" && <Dashboard connection={connection} revision={revision} health={health} refreshHealth={refreshHealth} />}
          <div hidden={route !== "prediction"}>
            <PredictionForm apiKey={connection.apiKey} features={connection.metadata.features}
              onSaved={(prediction) => {
                setLatestSaved(prediction.id);
                setRevision((previous) => previous + 1);
              }}
              isDeleted={(id) => deleted.ids.has(id) || id <= deleted.clearedThrough} />
          </div>
          {route === "history" && <History key={revision} apiKey={connection.apiKey} onDeleted={(removed) => setDeleted((previous) => removed === "all"
            ? { ...previous, clearedThrough: Math.max(previous.clearedThrough, latestSaved) }
            : { ...previous, ids: new Set(previous.ids).add(removed) })} />}
          {route === "model" && <ModelDetails model={connection.model} />}
          {route === "insights" && <Insights apiKey={connection.apiKey} />}
        </main>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon"><GraduationCap size={22} aria-hidden="true" /></span>
      <div><span className="block font-bold tracking-tight">ScholarOps</span><span className="block text-xs text-muted-foreground">Student Performance MLOps</span></div>
    </div>
  );
}
