import React from 'react';
import { CivicProvider, useCivic } from './context/CivicContext';
import { PublicLanding } from './pages/PublicLanding';
import { AuthSignIn } from './pages/AuthSignIn';
import { CitizenDashboard } from './pages/CitizenDashboard';
import { ReportIssue } from './pages/ReportIssue';
import { CaseDetail } from './pages/CaseDetail';
import { AdminTriageQueue } from './pages/AdminTriageQueue';
import { DepartmentQueue } from './pages/DepartmentQueue';
import { OperationsDashboard } from './pages/OperationsDashboard';
import { AuditLogViewer } from './pages/AuditLogViewer';

const AppRouter: React.FC = () => {
  const { route } = useCivic();

  switch (route) {
    case 'auth':
      return <AuthSignIn />;
    case 'citizen-dashboard':
      return <CitizenDashboard />;
    case 'report-issue':
      return <ReportIssue />;
    case 'case-detail':
      return <CaseDetail />;
    case 'admin-triage':
      return <AdminTriageQueue />;
    case 'department-queue':
      return <DepartmentQueue />;
    case 'operations':
      return <OperationsDashboard />;
    case 'audit-log':
      return <AuditLogViewer />;
    case 'landing':
    default:
      return <PublicLanding />;
  }
};

export default function App() {
  return (
    <CivicProvider>
      <AppRouter />
    </CivicProvider>
  );
}
