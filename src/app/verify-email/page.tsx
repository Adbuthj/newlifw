import { Suspense } from 'react';
import VerifyEmailInner from './VerifyEmailInner';

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-brand-50 px-4">
          <div className="card max-w-md w-full text-center space-y-5">
            <div className="text-4xl">⏳</div>
            <p className="text-gray-600">Loading…</p>
          </div>
        </div>
      }
    >
      <VerifyEmailInner />
    </Suspense>
  );
}
