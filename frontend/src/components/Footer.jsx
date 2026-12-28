import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Info } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Footer() {
  const { config } = useApp();

  return (
    <footer className="mt-16 border-t border-slate-200/80 bg-white/70 backdrop-blur-sm">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <p className="font-display font-bold text-slate-800">{config.siteName || 'Study Unlock'}</p>
            <p className="text-xs text-slate-500 mt-1 flex items-start gap-1.5 max-w-xl">
              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-indigo-500" />
              <span>
                Note: The 15-second countdown simulates task completion and does not verify follows, subscriptions, likes, or comments via third-party platform APIs.
              </span>
            </p>
          </div>

          <div className="flex items-center gap-4 text-sm font-medium text-slate-600">
            <Link to="/" className="hover:text-indigo-600 transition-colors">Home</Link>
            <Link to="/dashboard" className="hover:text-indigo-600 transition-colors">Categories</Link>
            <Link to="/admin" className="inline-flex items-center gap-1 hover:text-indigo-600 transition-colors">
              <ShieldCheck className="w-4 h-4" />
              <span>Admin</span>
            </Link>
          </div>
        </div>
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <span>&copy; {new Date().getFullYear()} {config.siteName || 'Study Unlock'}. All rights reserved.</span>
          <span>TNUSRB PC &bull; TNUSRB SI &bull; TNPSC Material Portal</span>
        </div>
      </div>
    </footer>
  );
}
