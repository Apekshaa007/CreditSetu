import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth.jsx';
import { AppStateProvider } from './hooks/useAppState.jsx';
import ProtectedRoute from './components/auth/ProtectedRoute.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import LandingAuthPage from './pages/LandingAuthPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import OnboardingPage from './pages/OnboardingPage.jsx';
import BusinessProfilePage from './pages/BusinessProfilePage.jsx';
import FinancialRecordsPage from './pages/FinancialRecordsPage.jsx';
import CreditReadinessPage from './pages/CreditReadinessPage.jsx';
import EmiCalculatorPage from './pages/EmiCalculatorPage.jsx';
import SchemesPage from './pages/SchemesPage.jsx';
import ConsentPage from './pages/ConsentPage.jsx';
import HowItWorksPage from './pages/HowItWorksPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingAuthPage />} />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="onboarding" element={<OnboardingPage />} />
        <Route path="profile" element={<BusinessProfilePage />} />
        <Route path="financials" element={<FinancialRecordsPage />} />
        <Route path="readiness" element={<CreditReadinessPage />} />
        <Route path="emi-calculator" element={<EmiCalculatorPage />} />
        <Route path="schemes" element={<SchemesPage />} />
        <Route path="consent" element={<ConsentPage />} />
        <Route path="how-it-works" element={<HowItWorksPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppStateProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AppStateProvider>
    </AuthProvider>
  );
}
