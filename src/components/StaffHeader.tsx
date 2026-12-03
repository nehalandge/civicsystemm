import React, { useState } from 'react';
import { useCivic } from '../context/CivicContext';
import { RouteView, UserRole } from '../types/civic';

const STAFF_PERSONAS: { role: UserRole; label: string; name: string; initials: string }[] = [
  { role: 'admin', label: 'Triage Admin', name: 'Ananya Kulkarni', initials: 'AK' },
  { role: 'department_officer', label: 'Dept Officer (Drainage)', name: 'Prashant Joshi', initials: 'PJ' },
  { role: 'field_worker', label: 'Field Worker (Ward 14)', name: 'Rajesh Meshram', initials: 'RM' },
  { role: 'operations_lead', label: 'Operations Lead', name: 'Meera Deshpande', initials: 'MD' },
  { role: 'auditor', label: 'Auditor (Read-Only)', name: 'Auditor', initials: 'AU' },
];

export const StaffHeader: React.FC = () => {
  const { route, navigate, currentUser, switchPersona, signOut, resetPilotDemoData } = useCivic();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems: { route: RouteView; label: string }[] = [
    { route: 'admin-triage', label: 'Intake queue' },
    { route: 'department-queue', label: 'Departments' },
    { route: 'operations', label: 'Operations' },
    { route: 'audit-log', label: 'Audit log' },
  ];

  const activePersonaLabel =
    STAFF_PERSONAS.find((p) => p.role === currentUser?.role)?.label.split(' ')[0] || 'Staff';

  const handleSelectPersona = (role: UserRole) => {
    switchPersona(role);
    setMenuOpen(false);
    if (role === 'admin') navigate('admin-triage');
    else if (role === 'department_officer' || role === 'field_worker') navigate('department-queue');
    else if (role === 'operations_lead') navigate('operations');
    else if (role === 'auditor') navigate('audit-log');
  };

  return (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant sticky top-0 z-20">
      <div className="max-w-5xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-lg">
          <button
            type="button"
            onClick={() => navigate('admin-triage')}
            className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded text-left"
          >
            <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary inline-flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                account_balance
              </span>
            </span>
            <span className="flex flex-col">
              <span className="font-title text-title-md text-light-on-surface leading-none whitespace-nowrap">
                Nagpur Civic
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                Municipal Triage · Pilot
              </span>
            </span>
          </button>

          <nav aria-label="Staff navigation" className="flex items-center gap-gutter-xs overflow-x-auto">
            {navItems.map((item) => {
              const active = route === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-gutter-sm py-gutter-xs rounded font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change ${
                    active
                      ? 'bg-light-surface-variant text-light-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-gutter-sm relative">
          <button
            type="button"
            onClick={() => {
              switchPersona('citizen');
              navigate('landing');
            }}
            className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface font-label text-label-sm whitespace-nowrap shrink-0"
          >
            Citizen portal
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={currentUser ? `${currentUser.name} account menu` : 'Staff account menu'}
            aria-expanded={menuOpen}
            className="inline-flex items-center gap-gutter-xs pl-gutter-xs pr-gutter-sm py-1 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary shrink-0 whitespace-nowrap"
            title={currentUser ? `${currentUser.name} (${currentUser.role})` : 'Switch staff role'}
          >
            <span className="w-6 h-6 rounded-full bg-light-primary-container text-light-on-primary-container inline-flex items-center justify-center text-[11px]">
              {currentUser?.initials || 'ST'}
            </span>
            <span className="hidden sm:inline">{activePersonaLabel}</span>
            <span className="material-symbols-outlined text-body-md text-light-on-surface-variant" aria-hidden="true">
              expand_more
            </span>
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-gutter-xs w-64 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-sm flex flex-col gap-gutter-xs z-30 shadow-sm">
              <div className="px-gutter-sm py-gutter-xs border-b border-light-outline-variant">
                <p className="font-label text-label-sm text-light-on-surface">
                  {currentUser?.name || 'Not signed in'}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Active role: {currentUser?.role || 'guest'}
                </p>
              </div>
              <p className="px-gutter-sm pt-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                Switch pilot staff role
              </p>
              {STAFF_PERSONAS.map((p) => (
                <button
                  key={p.role}
                  type="button"
                  onClick={() => handleSelectPersona(p.role)}
                  className={`w-full text-left px-gutter-sm py-gutter-xs rounded font-body text-body-sm flex items-center justify-between gap-gutter-sm ${
                    currentUser?.role === p.role
                      ? 'bg-light-surface-variant text-light-primary font-medium'
                      : 'text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  <span>{p.name}</span>
                  <span className="text-light-on-surface-variant">{p.label.split(' ')[0]}</span>
                </button>
              ))}
              <div className="border-t border-light-outline-variant pt-gutter-xs mt-gutter-xs flex items-center justify-between px-gutter-sm">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    signOut();
                  }}
                  className="font-label text-label-sm text-light-error hover:underline"
                >
                  Sign out
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    resetPilotDemoData();
                  }}
                  className="font-label text-label-sm text-light-on-surface-variant hover:underline"
                >
                  Reset demo
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="font-label text-label-sm text-light-on-surface-variant hover:underline"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
