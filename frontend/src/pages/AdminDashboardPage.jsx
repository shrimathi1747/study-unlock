import React, { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Users,
  Eye,
  Link2,
  FileUp,
  Video,
  LogOut,
  Save,
  Trash2,
  Loader2,
  Download,
  RefreshCw,
  ExternalLink,
  Search,
} from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useToast } from '../components/ToastProvider';
import {
  EXAMS,
  MATERIAL_SLOTS,
  createEmptyConfig,
  isValidSafeUrl,
} from '../lib/constants';
import {
  deleteStorageUrl,
  fetchAdminRegistrations,
  fetchPublicConfig,
  fetchVisitorCount,
  savePublicConfig,
  uploadExplainerVideo,
  uploadMaterialPdf,
} from '../firebase/services';

const TABS = [
  { id: 'overview', label: 'Visitors & Numbers', Icon: Users },
  { id: 'links', label: 'Video & Links', Icon: Link2 },
  { id: 'pdfs', label: 'Upload PDFs', Icon: FileUp },
];

export function AdminDashboardPage() {
  const { adminUser, loading: authLoading, logout } = useAdminAuth();
  const toast = useToast();

  const [tab, setTab] = useState('overview');
  const [loadingData, setLoadingData] = useState(true);
  const [visitorCount, setVisitorCount] = useState(0);
  const [registrations, setRegistrations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [config, setConfig] = useState(createEmptyConfig);
  const [savingLinks, setSavingLinks] = useState(false);

  const [videoProgress, setVideoProgress] = useState(null);
  const [selectedExam, setSelectedExam] = useState('tnusrb-pc');
  const [pdfProgress, setPdfProgress] = useState({});

  const loadAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [count, regs, cfg] = await Promise.all([
        fetchVisitorCount(),
        fetchAdminRegistrations(),
        fetchPublicConfig(),
      ]);
      setVisitorCount(count ?? 0);
      setRegistrations(regs || []);
      setConfig(cfg);
    } catch (err) {
      toast.error(err.message || 'Failed to load admin data.');
    } finally {
      setLoadingData(false);
    }
  }, [toast]);

  useEffect(() => {
    if (adminUser) loadAll();
  }, [adminUser, loadAll]);

  if (authLoading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!adminUser) {
    return <Navigate to="/admin/login" replace />;
  }

  const filteredNumbers = registrations.filter((r) =>
    String(r.phone || r.id || '').includes(searchQuery.trim())
  );

  const exportCsv = () => {
    const rows = [
      ['Mobile Number', 'Page 1 Completed', 'Registered At'],
      ...registrations.map((r) => [
        r.phone || r.id,
        r.page1Completed ? 'Yes' : 'No',
        r.createdAt?.toDate ? r.createdAt.toDate().toISOString() : '',
      ]),
    ];
    const csv = rows.map((row) => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `registered-numbers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveLinks = async (e) => {
    e.preventDefault();
    const urlsToCheck = [
      config.instagramUrl,
      config.youtubeUrl,
      config.telegramUrl,
      config.supportUrl,
      ...EXAMS.flatMap((ex) => [
        config.exams?.[ex.id]?.commentUrl,
        config.exams?.[ex.id]?.likeUrl,
      ]),
    ];

    if (urlsToCheck.some((u) => !isValidSafeUrl(u))) {
      toast.error('Please enter valid https:// or http:// URLs for all links.');
      return;
    }

    setSavingLinks(true);
    try {
      const saved = await savePublicConfig(config);
      setConfig(saved);
      toast.success('All links saved successfully.');
    } catch (err) {
      toast.error(err.message || 'Failed to save links.');
    } finally {
      setSavingLinks(false);
    }
  };

  const handleVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      toast.error('Please choose a valid video file (MP4/WebM).');
      return;
    }

    const oldUrl = config.videoUrl;
    setVideoProgress(0);
    try {
      const uploaded = await uploadExplainerVideo(file, (pct) => setVideoProgress(pct));
      const next = { ...config, videoUrl: uploaded.url, videoName: uploaded.name };
      await savePublicConfig(next);
      setConfig(next);
      if (oldUrl && oldUrl !== uploaded.url) {
        await deleteStorageUrl(oldUrl);
      }
      toast.success('Explainer video uploaded!');
    } catch (err) {
      toast.error(err.message || 'Video upload failed.');
    } finally {
      setVideoProgress(null);
    }
  };

  const handleRemoveVideo = async () => {
    const oldUrl = config.videoUrl;
    try {
      const next = { ...config, videoUrl: '', videoName: '' };
      await savePublicConfig(next);
      setConfig(next);
      if (oldUrl) await deleteStorageUrl(oldUrl);
      toast.success('Video removed.');
    } catch (err) {
      toast.error(err.message || 'Could not remove video.');
    }
  };

  const handlePdfUpload = async (examId, slotKey, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf') {
      toast.error('Please select a PDF file.');
      return;
    }

    const progressKey = `${examId}-${slotKey}`;
    const oldUrl = config.materials?.[examId]?.[`${slotKey}Url`];
    setPdfProgress((p) => ({ ...p, [progressKey]: 0 }));

    try {
      const uploaded = await uploadMaterialPdf(examId, slotKey, file, (pct) => {
        setPdfProgress((p) => ({ ...p, [progressKey]: pct }));
      });
      const next = {
        ...config,
        materials: {
          ...config.materials,
          [examId]: {
            ...config.materials[examId],
            [`${slotKey}Url`]: uploaded.url,
            [`${slotKey}Name`]: uploaded.name,
          },
        },
      };
      await savePublicConfig(next);
      setConfig(next);
      if (oldUrl && oldUrl !== uploaded.url) {
        await deleteStorageUrl(oldUrl);
      }
      toast.success(`${uploaded.name} uploaded!`);
    } catch (err) {
      toast.error(err.message || 'PDF upload failed.');
    } finally {
      setPdfProgress((p) => {
        const copy = { ...p };
        delete copy[progressKey];
        return copy;
      });
    }
  };

  const handleRemovePdf = async (examId, slotKey) => {
    const oldUrl = config.materials?.[examId]?.[`${slotKey}Url`];
    try {
      const next = {
        ...config,
        materials: {
          ...config.materials,
          [examId]: {
            ...config.materials[examId],
            [`${slotKey}Url`]: '',
            [`${slotKey}Name`]: '',
          },
        },
      };
      await savePublicConfig(next);
      setConfig(next);
      if (oldUrl) await deleteStorageUrl(oldUrl);
      toast.success('PDF removed.');
    } catch (err) {
      toast.error(err.message || 'Failed to remove PDF.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-3 sm:px-5 py-5 space-y-5">
      {/* Top Bar */}
      <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Admin Panel
          </p>
          <h2 className="font-display text-2xl font-extrabold text-slate-900">
            Manage Content &amp; Users
          </h2>
          <p className="text-xs text-slate-500">{adminUser.email}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition-all cursor-pointer ${
              tab === id
                ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-md'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {loadingData ? (
        <div className="flex items-center justify-center gap-3 rounded-3xl bg-white border border-slate-200 p-12 text-slate-600">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
          <span className="text-sm font-semibold">Loading admin data...</span>
        </div>
      ) : tab === 'overview' ? (
        <div className="space-y-5">
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white">
                <Eye className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Total Visits
                </p>
                <p className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
                  {visitorCount.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Registered Numbers
                </p>
                <p className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
                  {registrations.length.toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          {/* Registered Numbers Table */}
          <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search mobile number..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={registrations.length === 0}
                onClick={exportCsv}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-4">#</th>
                    <th className="py-2.5 pr-4">Mobile Number</th>
                    <th className="py-2.5 px-3">Steps Done</th>
                    <th className="py-2.5 pl-3">Registered At</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredNumbers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400">
                        No registered numbers found.
                      </td>
                    </tr>
                  ) : (
                    filteredNumbers.map((r, idx) => (
                      <tr key={r.id} className="border-b border-slate-100">
                        <td className="py-2.5 pr-4 text-slate-400 tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 pr-4 font-bold text-slate-900 tabular-nums">
                          {r.phone || r.id}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              r.page1Completed
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {r.page1Completed ? 'Completed' : 'In Progress'}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-xs text-slate-500">
                          {r.createdAt?.toDate ? r.createdAt.toDate().toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : tab === 'links' ? (
        <div className="space-y-5">
          {/* Explainer Video Upload */}
          <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5">
              <Video className="w-5 h-5 text-indigo-600" />
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                Page 1 Explainer Video
              </h3>
            </div>

            {config.videoUrl && (
              <div className="space-y-2">
                <div className="aspect-video w-full max-w-md rounded-2xl overflow-hidden bg-slate-950">
                  <video src={config.videoUrl} controls className="w-full h-full object-cover" />
                </div>
                <p className="text-xs text-slate-500 truncate">{config.videoName || config.videoUrl}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:brightness-110 cursor-pointer">
                <FileUp className="w-4 h-4" />
                <span>{config.videoUrl ? 'Replace Video' : 'Upload Video'}</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleVideoUpload}
                  className="hidden"
                />
              </label>

              {config.videoUrl && (
                <button
                  type="button"
                  onClick={handleRemoveVideo}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            {videoProgress !== null && (
              <div className="space-y-1">
                <p className="text-xs font-bold text-indigo-700 tabular-nums">
                  Uploading video: {videoProgress}%
                </p>
                <div className="h-2 rounded-full bg-indigo-100 overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 transition-all"
                    style={{ width: `${videoProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* All Social & Reel Links */}
          <form onSubmit={handleSaveLinks} className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              Social, Support &amp; Instagram Reel Links
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <UrlInput
                label="Support Button Link"
                placeholder="https://wa.me/91... or https://t.me/..."
                value={config.supportUrl}
                onChange={(v) => setConfig({ ...config, supportUrl: v })}
              />
              <UrlInput
                label="Instagram Profile Link (Step 1)"
                placeholder="https://instagram.com/..."
                value={config.instagramUrl}
                onChange={(v) => setConfig({ ...config, instagramUrl: v })}
              />
              <UrlInput
                label="YouTube Channel Link (Step 2)"
                placeholder="https://youtube.com/@..."
                value={config.youtubeUrl}
                onChange={(v) => setConfig({ ...config, youtubeUrl: v })}
              />
              <UrlInput
                label="Telegram Channel Link (Step 3)"
                placeholder="https://t.me/..."
                value={config.telegramUrl}
                onChange={(v) => setConfig({ ...config, telegramUrl: v })}
              />
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-4">
              <h4 className="font-display text-sm font-extrabold uppercase tracking-wider text-indigo-700">
                Page 2 — Instagram Reel Links per Exam
              </h4>

              {EXAMS.map((exam) => (
                <div
                  key={exam.id}
                  className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3"
                >
                  <p className="font-display font-extrabold text-slate-900">{exam.title}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <UrlInput
                      label="Comment Reel Link"
                      placeholder="https://instagram.com/reel/..."
                      value={config.exams?.[exam.id]?.commentUrl || ''}
                      onChange={(v) =>
                        setConfig({
                          ...config,
                          exams: {
                            ...config.exams,
                            [exam.id]: { ...config.exams[exam.id], commentUrl: v },
                          },
                        })
                      }
                    />
                    <UrlInput
                      label="Like Reel Link"
                      placeholder="https://instagram.com/reel/..."
                      value={config.exams?.[exam.id]?.likeUrl || ''}
                      onChange={(v) =>
                        setConfig({
                          ...config,
                          exams: {
                            ...config.exams,
                            [exam.id]: { ...config.exams[exam.id], likeUrl: v },
                          },
                        })
                      }
                    />
                  </div>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={savingLinks}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:brightness-110 disabled:opacity-60 cursor-pointer"
            >
              {savingLinks ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save All Links</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Exam Selector */}
          <div className="flex flex-wrap gap-2">
            {EXAMS.map((exam) => (
              <button
                key={exam.id}
                type="button"
                onClick={() => setSelectedExam(exam.id)}
                className={`rounded-xl px-4 py-2 text-sm font-bold cursor-pointer ${
                  selectedExam === exam.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {exam.title}
              </button>
            ))}
          </div>

          {/* PDF Upload Slots */}
          <div className="space-y-4">
            {MATERIAL_SLOTS.map((slot) => {
              const examMats = config.materials?.[selectedExam] || {};
              const url = examMats[`${slot.key}Url`] || '';
              const name = examMats[`${slot.key}Name`] || '';
              const pKey = `${selectedExam}-${slot.key}`;
              const pct = pdfProgress[pKey];

              return (
                <div
                  key={slot.key}
                  className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-extrabold text-slate-900">
                        {slot.label}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {name || 'No PDF uploaded yet'}
                      </p>
                    </div>
                    {url && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
                      >
                        Preview PDF <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:brightness-110 cursor-pointer">
                      <FileUp className="w-4 h-4" />
                      <span>{url ? 'Replace PDF' : 'Upload PDF'}</span>
                      <input
                        type="file"
                        accept="application/pdf"
                        onChange={(e) => handlePdfUpload(selectedExam, slot.key, e)}
                        className="hidden"
                      />
                    </label>

                    {url && (
                      <button
                        type="button"
                        onClick={() => handleRemovePdf(selectedExam, slot.key)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Delete PDF</span>
                      </button>
                    )}
                  </div>

                  {pct !== undefined && (
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-indigo-700 tabular-nums">
                        Uploading PDF: {pct}%
                      </p>
                      <div className="h-2 rounded-full bg-indigo-100 overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function UrlInput({ label, value, onChange, placeholder }) {
  return (
    <div>
      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
        {label}
      </label>
      <input
        type="url"
        value={value || ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
      />
    </div>
  );
}
