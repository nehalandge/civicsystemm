import React from 'react';
import { useCivic } from '../context/CivicContext';

interface UnauthorizedStateProps {
  requiredDescription: string;
}

export const UnauthorizedState: React.FC<UnauthorizedStateProps> = ({ requiredDescription }) => {
  const { navigate, currentUser } = useCivic();

  return (
    <main className="flex-1 w-full max-w-3xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xl flex flex-col items-start justify-center gap-gutter-md">
      <article className="w-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-headline-lg text-light-error" aria-hidden="true">
            lock
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Access restricted
          </h1>
        </div>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Your current role ({currentUser ? currentUser.role : 'guest'}) does not have permission to access {requiredDescription}. Access is enforced by role and ward/department scope.
        </p>
        <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
          <button
            type="button"
            onClick={() => navigate(currentUser?.role === 'citizen' ? 'citizen-dashboard' : 'landing')}
            className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container whitespace-nowrap"
          >
            Return to safe home
          </button>
          <button
            type="button"
            onClick={() => navigate('auth')}
            className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low whitespace-nowrap"
          >
            Switch account
          </button>
        </div>
      </article>
    </main>
  );
};
