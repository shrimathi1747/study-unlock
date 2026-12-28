import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { isFirebaseConfigured } from '../firebase/config';

export function FirebaseNoticeBanner() {
  if (isFirebaseConfigured) return null;

  return (
    <div className="mx-auto max-w-2xl px-3 sm:px-5 pt-4">
      <div className="flex items-start gap-3 rounded-2xl bg-amber-50 border border-amber-300 p-3.5 text-xs sm:text-sm text-amber-900">
        <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
        <p>
          <strong>Firebase setup needed:</strong> Add your Firebase project keys to{' '}
          <code className="font-mono bg-amber-100 px-1.5 py-0.5 rounded">frontend/.env</code>{' '}
          (see <code className="font-mono bg-amber-100 px-1.5 py-0.5 rounded">FIREBASE_SETUP.md</code>) to enable sign-up, live visitor count, video/PDF uploads, and admin login.
        </p>
      </div>
    </div>
  );
}
