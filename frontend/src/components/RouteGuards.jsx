import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAdmin } from '../context/AdminContext';
import { useToast } from './ToastProvider';

function FullPageSpinner({ label = 'Loading...' }) {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-slate-600">
      <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      <p className="text-sm font-semibold">{label}</p>
    </div>
  );
}

export function MainGateGuard({ children }) {
  const { bootLoaded, mainGateCompleted } = useApp();
  const toast = useToast();

  useEffect(() => {
    if (bootLoaded && !mainGateCompleted) {
      toast.warning('Please complete all 3 Home Page steps to unlock the Dashboard.');
    }
  }, [bootLoaded, mainGateCompleted, toast]);

  if (!bootLoaded) {
    return <FullPageSpinner label="Checking unlock progress..." />;
  }

  if (!mainGateCompleted) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export function AdminGuard({ children }) {
  const { admin, checkingAuth } = useAdmin();

  if (checkingAuth) {
    return <FullPageSpinner label="Verifying admin session..." />;
  }

  if (!admin) {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}
