import React, { useState, useEffect } from "react";
import { ClerkAuthWrapper } from "./components/auth/ClerkAuthProvider";
import Navigation from "./components/Navigation";
import DashboardTab from "./components/dashboard/DashboardTab";
import RegistrationWizard from "./components/registration/RegistrationWizard";
import StudentsTab from "./components/students/StudentsTab";
import ClassesTab from "./components/classes/ClassesTab";
import AttendanceTab from "./components/attendance/AttendanceTab";
import AnalyticsTab from "./components/analytics/AnalyticsTab";
import SettingsTab from "./components/settings/SettingsTab";

function MainApp() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [theme, setTheme] = useState(() => localStorage.getItem("visionmark-theme") || "dark");
  const [selectedClassForAttendance, setSelectedClassForAttendance] = useState(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("visionmark-theme", theme);
  }, [theme]);

  const handleStartAttendanceWithClass = (cls) => {
    setSelectedClassForAttendance(cls);
    setActiveTab("attendance");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100 font-sans selection:bg-indigo-500 selection:text-white">
      <Navigation
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
        }}
        theme={theme}
        onToggleTheme={() => setTheme((curr) => (curr === "dark" ? "light" : "dark"))}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === "dashboard" && (
          <DashboardTab
            onNavigate={(tab) => setActiveTab(tab)}
            onStartAttendanceWithClass={handleStartAttendanceWithClass}
          />
        )}

        {activeTab === "registration" && (
          <RegistrationWizard
            onComplete={() => setActiveTab("students")}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === "students" && (
          <StudentsTab
            onNavigateToRegister={() => setActiveTab("registration")}
          />
        )}

        {activeTab === "classes" && (
          <ClassesTab
            onStartAttendanceWithClass={handleStartAttendanceWithClass}
            onNavigateToRegister={() => setActiveTab("registration")}
          />
        )}

        {activeTab === "attendance" && (
          <AttendanceTab
            selectedClassPreset={selectedClassForAttendance}
            onClearPreset={() => setSelectedClassForAttendance(null)}
            onAttendanceMarked={() => {}}
          />
        )}

        {activeTab === "analytics" && (
          <AnalyticsTab />
        )}

        {activeTab === "settings" && (
          <SettingsTab />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ClerkAuthWrapper>
      <MainApp />
    </ClerkAuthWrapper>
  );
}
