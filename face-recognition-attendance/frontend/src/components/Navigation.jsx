import { BarChart3, Camera, Moon, Sparkles, Sun, Users } from "lucide-react";
import { Button } from "./ui/Button";

const tabs = [
  { id: "capture", label: "Register", icon: Camera },
  { id: "attendance", label: "Attendance", icon: Users },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
];

export default function Navigation({ activeTab, onTabChange, theme, onToggleTheme }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/80 backdrop-blur-lg dark:border-slate-800 dark:bg-slate-950/80">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white shadow-lg shadow-indigo-500/20">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="text-lg font-semibold tracking-tight">FacePilot</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Attendance intelligence</p>
          </div>
        </div>

        <nav className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-900 md:flex">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={[
                "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all",
                activeTab === id
                  ? "bg-slate-900 text-white shadow-sm dark:bg-slate-50 dark:text-slate-900"
                  : "text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-50",
              ].join(" ")}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>

        <Button variant="outline" size="icon" onClick={onToggleTheme} aria-label="Toggle theme">
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  );
}
