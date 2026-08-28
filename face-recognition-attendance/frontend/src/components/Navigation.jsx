import React, { useState } from "react";
import {
  LayoutDashboard,
  UserPlus,
  Users,
  GraduationCap,
  ScanFace,
  BarChart3,
  Settings,
  Sun,
  Moon,
  ShieldCheck,
  ChevronDown,
  UserCheck,
} from "lucide-react";
import { Button } from "./ui/Button";
import { useProfessorAuth } from "./auth/ClerkAuthProvider";
import { UserButton, SignedIn, SignedOut, SignInButton } from "@clerk/clerk-react";

export default function Navigation({ activeTab, onTabChange, theme, onToggleTheme }) {
  const auth = useProfessorAuth();
  const [showProfMenu, setShowProfMenu] = useState(false);

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "registration", label: "Enroll Student", icon: UserPlus },
    { id: "students", label: "Students", icon: Users },
    { id: "classes", label: "Classes", icon: GraduationCap },
    { id: "attendance", label: "Attendance", icon: ScanFace },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <div
          className="flex cursor-pointer items-center gap-3"
          onClick={() => onTabChange("dashboard")}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-400 text-white shadow-md shadow-indigo-500/25">
            <ScanFace className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 bg-clip-text text-transparent dark:from-indigo-400 dark:to-cyan-300">
                VisionMark
              </span>
              <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300">
                PRO
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              Professor Attendance Platform
            </p>
          </div>
        </div>

        {/* Primary Navigation */}
        <nav className="hidden lg:flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/70 p-1 dark:border-slate-800 dark:bg-slate-900/70">
          {navItems.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
                    : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-3">
          {/* Theme Toggle */}
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9 rounded-xl border-slate-200 dark:border-slate-800"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-600" />
            )}
          </Button>

          {/* Professor Profile */}
          {auth.isClerkActive ? (
            <div>
              <SignedIn>
                <UserButton afterSignOutUrl="/" />
              </SignedIn>
              <SignedOut>
                <SignInButton mode="modal">
                  <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white">
                    Sign In
                  </Button>
                </SignInButton>
              </SignedOut>
            </div>
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowProfMenu(!showProfMenu)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-850"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 font-bold text-white shadow-sm">
                  {auth.name.charAt(0)}
                </div>
                <div className="hidden sm:block">
                  <p className="font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                    {auth.name}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Faculty Account
                  </p>
                </div>
                <ChevronDown className="h-3 w-3 text-slate-400" />
              </button>

              {showProfMenu && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900 z-50">
                  <div className="mb-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                    <p className="font-semibold text-xs text-slate-900 dark:text-slate-100">
                      {auth.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {auth.email}
                    </p>
                  </div>

                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
                    Switch Faculty Tenant (Dev Mode)
                  </p>
                  <div className="space-y-1">
                    {[
                      { id: "prof_harkirat_1", name: "Dr. Harkirat Singh", email: "harkirat@university.edu" },
                      { id: "prof_sharma_2", name: "Prof. Ananya Sharma", email: "ananya.s@university.edu" },
                      { id: "prof_gupta_3", name: "Dr. Rajesh Gupta", email: "r.gupta@university.edu" },
                    ].map((profOption) => (
                      <button
                        key={profOption.id}
                        type="button"
                        onClick={() => {
                          auth.setDevUser?.({
                            userId: profOption.id,
                            name: profOption.name,
                            email: profOption.email,
                            avatarUrl: null,
                          });
                          setShowProfMenu(false);
                          window.location.reload();
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs ${
                          auth.userId === profOption.id
                            ? "bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                            : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        }`}
                      >
                        <span>{profOption.name}</span>
                        {auth.userId === profOption.id && (
                          <UserCheck className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </button>
                    ))}
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-2 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="h-3 w-3 text-emerald-500" />
                      Isolated Tenant
                    </span>
                    <button
                      type="button"
                      onClick={() => onTabChange("settings")}
                      className="text-indigo-600 hover:underline dark:text-indigo-400 font-medium"
                    >
                      Settings
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="flex lg:hidden overflow-x-auto border-t border-slate-200/80 px-3 py-1.5 gap-1 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/80">
        {navItems.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                isActive
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
