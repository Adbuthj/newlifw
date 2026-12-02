import { Suspense } from 'react';
import LoginInner from './LoginInner';

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gradient-to-br from-brand-50 to-warm-100 flex items-center justify-center">
          <div className="text-brand-500 text-lg">Loading…</div>
        </div>
      }
    >
      <LoginInner />
    </Suspense>
  );
}
