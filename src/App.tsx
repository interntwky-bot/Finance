import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { AuthProvider } from "@/store/AuthContext";
import { FinanceProvider } from "@/store/FinanceContext";
import { UIProvider } from "@/store/UIContext";
import { ThemeProvider } from "@/store/ThemeContext";
import { PeriodProvider } from "@/store/PeriodContext";
import Dashboard from "@/pages/Dashboard";
import Transactions from "@/pages/Transactions";
import Reports from "@/pages/Reports";
import ClientReports from "@/pages/ClientReports";
import Settings from "@/pages/Settings";
import CostComparison from "@/pages/CostComparison";
import Payments from "@/pages/Payments";
import Clients from "@/pages/Clients";
import ClientDetail from "@/pages/ClientDetail";
import Guide from "@/pages/Guide";

export default function App() {
  return (
    <ThemeProvider>
    <AuthProvider>
      <FinanceProvider>
      <UIProvider>
      <PeriodProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="transactions" element={<Transactions />} />
              <Route path="payments" element={<Payments />} />
              <Route path="clients" element={<Clients />} />
              <Route path="clients/:id" element={<ClientDetail />} />
              <Route path="reports" element={<Reports />} />
              <Route path="reports/clients" element={<ClientReports />} />
              <Route path="settings" element={<Settings />} />
              <Route path="guide" element={<Guide />} />
              <Route path="cost-comparison" element={<CostComparison />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </PeriodProvider>
      </UIProvider>
      </FinanceProvider>
    </AuthProvider>
    </ThemeProvider>
  );
}
