export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import { LoginContent } from './LoginContent';

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface-base flex items-center justify-center">
          <div className="w-5 h-5 rounded-full animate-spin border-2 border-surface-500 border-t-primary-400" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
