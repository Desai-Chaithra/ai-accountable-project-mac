import { NavLink, Outlet } from "react-router-dom";

import { longDate } from "../lib/format";

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d={path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const NAV = [
  {
    to: "/",
    label: "Dashboard",
    icon: "M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z",
    end: true,
  },
  {
    to: "/pipeline",
    label: "Pipeline",
    icon: "M4 5h5v14H4V5Zm7 0h5v9h-5V5Zm7 0h2v5h-2V5Z",
  },
  {
    to: "/organizations",
    label: "Organizations",
    icon: "M4 21V6l8-3 8 3v15M9 21v-5h6v5M8 9h1m6 0h1M8 12h1m6 0h1",
  },
  {
    to: "/contacts",
    label: "Contacts",
    icon: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9a8 8 0 0 1 16 0",
  },
  {
    to: "/deals",
    label: "Deals",
    icon: "M4 7h16v13H4V7Zm4-3h8v3M8 12h8",
  },
];

export function AppShell() {
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate(),
  ).padStart(2, "0")}`;

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            A
          </span>
          <span className="brand-name">Accountable</span>
        </div>
        <nav className="nav" aria-label="Main">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className="nav-link"
            >
              <Icon path={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <span>Today</span>
          <span className="date">{longDate(iso)}</span>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
