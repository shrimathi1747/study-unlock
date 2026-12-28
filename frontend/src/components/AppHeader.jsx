import React from 'react';
import { Link } from 'react-router-dom';
import { Headphones } from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { SITE_HEADER_TAMIL, formatExternalUrl } from '../lib/constants';
import { useToast } from './ToastProvider';

export function AppHeader() {
  const { config } = useSession();
  const toast = useToast();
  const supportHref = formatExternalUrl(config.supportUrl);

  const handleSupportClick = (e) => {
    if (!supportHref) {
      e.preventDefault();
      toast.info('Support link has not been configured by the admin yet.');
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-2xl px-3 sm:px-5 h-15 flex items-center justify-between gap-2.5">
        <Link to="/" className="min-w-0 flex-1">
          <h1 className="font-tamil text-[13px] sm:text-base font-extrabold text-indigo-800 leading-tight truncate">
            {SITE_HEADER_TAMIL}
          </h1>
        </Link>

        <a
          href={supportHref || '#support'}
          target={supportHref ? '_blank' : undefined}
          rel={supportHref ? 'noopener noreferrer' : undefined}
          onClick={handleSupportClick}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-indigo-500/25 hover:brightness-110 active:scale-[0.97] transition-all"
        >
          <Headphones className="w-3.5 h-3.5" />
          <span>Support</span>
        </a>
      </div>
    </header>
  );
}
