import { Route, Routes } from "react-router-dom";

import { AppShell } from "./components/AppShell";
import { NotFound } from "./pages/NotFound";
import { ContactDetail } from "./pages/ContactDetail";
import { Contacts } from "./pages/Contacts";
import { Dashboard } from "./pages/Dashboard";
import { DealDetail } from "./pages/DealDetail";
import { Deals } from "./pages/Deals";
import { OrganizationDetail } from "./pages/OrganizationDetail";
import { Organizations } from "./pages/Organizations";
import { Pipeline } from "./pages/Pipeline";

/** The route table from spec 3.6. */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Dashboard />} />
        <Route path="pipeline" element={<Pipeline />} />
        <Route path="organizations" element={<Organizations />} />
        <Route path="organizations/:id" element={<OrganizationDetail />} />
        <Route path="contacts" element={<Contacts />} />
        <Route path="contacts/:id" element={<ContactDetail />} />
        <Route path="deals" element={<Deals />} />
        <Route path="deals/:id" element={<DealDetail />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
