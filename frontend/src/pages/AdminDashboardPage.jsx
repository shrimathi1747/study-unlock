import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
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
  MessageCircle,
  Send,
  CheckCheck,
  CheckCircle2,
  Home,
  Plus,
  Megaphone,
  BookOpen,
  Layers,
} from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useToast } from '../components/ToastProvider';
import {
  VIDEO_QUALITY_OPTIONS,
  createEmptyConfig,
  createItemId,
  getCourseAccent,
  getVideoEmbedInfo,
  isValidSafeUrl,
  slugifyId,
} from '../lib/constants';
import {
  deleteStorageUrl,
  deleteSupportThread,
  fetchAdminRegistrations,
  fetchPublicConfig,
  fetchVisitorCount,
  markSupportThreadRead,
  savePublicConfig,
  sendAdminSupportReply,
  subscribeAllSupportThreads,
  subscribeSupportMessages,
  updateSupportThreadStatus,
  uploadExplainerVideo,
  uploadMaterialPdf,
} from '../firebase/services';

const TABS = [
  { id: 'overview', label: 'Visitors & Numbers', Icon: Users },
  { id: 'support', label: 'Support Messages', Icon: MessageCircle },
  { id: 'links', label: 'Video, Ticker & Links', Icon: Link2 },
  { id: 'courses', label: 'Courses & Materials', Icon: Layers },
];

function formatTime(ts) {
  if (!ts) return '';
  try {
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function AdminDashboardPage() {
  const { adminUser, loading: authLoading, logout } = useAdminAuth();
  const toast = useToast();

  const [tab, setTab] = useState('overview');
  const [loadingData, setLoadingData] = useState(true);
  const [visitorCount, setVisitorCount] = useState(0);
  const [registrations, setRegistrations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [config, setConfig] = useState(createEmptyConfig);
  const [savingConfig, setSavingConfig] = useState(false);

  const [videoProgress, setVideoProgress] = useState(null);
  const [showQualityInputs, setShowQualityInputs] = useState(false);

  // Courses & Materials builder state
  const [selectedCourseId, setSelectedCourseId] = useState('tnusrb-pc');
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [newCourse, setNewCourse] = useState({
    title: '',
    subtitle: '',
    commentUrl: '',
    likeUrl: '',
  });
  const [showAddSection, setShowAddSection] = useState(false);
  const [newSection, setNewSection] = useState({ label: '', description: '' });
  const [pdfProgress, setPdfProgress] = useState({});

  // Support chat state
  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [threadMessages, setThreadMessages] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [supportRuleError, setSupportRuleError] = useState('');
  const chatBottomRef = useRef(null);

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
      if (cfg.courses?.length > 0) {
        setSelectedCourseId((prev) =>
          cfg.courses.some((c) => c.id === prev) ? prev : cfg.courses[0].id
        );
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load admin data.');
    } finally {
      setLoadingData(false);
    }
  }, [toast]);

  useEffect(() => {
    if (adminUser) loadAll();
  }, [adminUser, loadAll]);

  useEffect(() => {
    if (!adminUser) return undefined;
    const unsub = subscribeAllSupportThreads(
      (list) => {
        setSupportRuleError('');
        setThreads(list);
      },
      (err) => {
        if (err?.code === 'permission-denied') {
          setSupportRuleError(
            'Publish the updated firestore.rules in Firebase Console → Firestore Database → Rules to enable Support Messages.'
          );
        }
      }
    );
    return unsub;
  }, [adminUser]);

  useEffect(() => {
    if (!adminUser || !activeThreadId) {
      setThreadMessages([]);
      return undefined;
    }
    const unsub = subscribeSupportMessages(activeThreadId, (msgs) => {
      setThreadMessages(msgs);
    });
    markSupportThreadRead(activeThreadId);
    return unsub;
  }, [adminUser, activeThreadId]);

  useEffect(() => {
    if (tab === 'support') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [tab, threadMessages.length]);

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

  const unreadSupportCount = threads.filter((t) => t.unreadByAdmin).length;
  const activeThread = threads.find((t) => t.id === activeThreadId) || null;
  const activeCourse = config.courses.find((c) => c.id === selectedCourseId) || config.courses[0];
  const activeSections = activeCourse ? config.sections?.[activeCourse.id] || [] : [];

  const filteredNumbers = registrations.filter((r) =>
    String(r.phone || r.id || '').includes(searchQuery.trim())
  );

  const persistConfig = async (nextConfig, successMsg = 'Saved successfully.') => {
    setSavingConfig(true);
    try {
      const saved = await savePublicConfig(nextConfig);
      setConfig(saved);
      toast.success(successMsg);
      return saved;
    } catch (err) {
      toast.error(err.message || 'Failed to save changes.');
      return null;
    } finally {
      setSavingConfig(false);
    }
  };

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

  // ==========================================
  // Save Video, Marquee, Social & Course Links
  // ==========================================
  const handleSaveLinks = async (e) => {
    e.preventDefault();
    const urlsToCheck = [
      config.videoUrl,
      ...Object.values(config.videoQualities || {}),
      config.instagramUrl,
      config.youtubeUrl,
      config.telegramUrl,
      ...config.courses.flatMap((c) => [
        config.exams?.[c.id]?.commentUrl,
        config.exams?.[c.id]?.likeUrl,
      ]),
    ];

    if (urlsToCheck.some((u) => !isValidSafeUrl(u))) {
      toast.error('Please enter valid https:// or http:// URLs for all links.');
      return;
    }

    await persistConfig(config, 'Video, ticker & all links saved!');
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
    const next = { ...config, videoUrl: '', videoName: '' };
    const saved = await persistConfig(next, 'Video removed.');
    if (saved && oldUrl) await deleteStorageUrl(oldUrl);
  };

  // ==========================================
  // Announcement Marquee Handlers
  // ==========================================
  const handleAddAnnouncement = () => {
    setConfig((prev) => ({
      ...prev,
      announcements: [
        ...(prev.announcements || []),
        { id: createItemId('ann'), tag: 'IMPORTANT', text: '' },
      ],
    }));
  };

  const updateAnnouncement = (id, field, value) => {
    setConfig((prev) => ({
      ...prev,
      announcements: (prev.announcements || []).map((a) =>
        a.id === id ? { ...a, [field]: value } : a
      ),
    }));
  };

  const removeAnnouncement = (id) => {
    setConfig((prev) => ({
      ...prev,
      announcements: (prev.announcements || []).filter((a) => a.id !== id),
    }));
  };

  // ==========================================
  // 1. Add / Delete Course (e.g., TNSCB)
  // ==========================================
  const handleAddCourse = async (e) => {
    e.preventDefault();
    const title = newCourse.title.trim();
    if (!title) {
      toast.error('Please enter a course name (e.g. TNSCB).');
      return;
    }
    if (!isValidSafeUrl(newCourse.commentUrl) || !isValidSafeUrl(newCourse.likeUrl)) {
      toast.error('Comment and Like links must be valid https:// URLs.');
      return;
    }

    let id = slugifyId(title, 'course');
    if (config.courses.some((c) => c.id === id)) {
      id = `${id}-${Date.now().toString(36).slice(-3)}`;
    }
    const palette = getCourseAccent(config.courses.length);

    const addedCourse = {
      id,
      title,
      subtitle: newCourse.subtitle.trim() || 'Exam Preparation',
      description: `Study materials, books, and daily sheets for ${title}.`,
      accent: palette.gradient,
      softBg: palette.softBg,
    };

    const defaultSecs = [
      { key: 'schoolBook', label: 'School Book', description: 'Textbook and study PDFs.' },
      { key: 'daySheet', label: 'Day Sheet', description: 'Daily revision sheet and quick notes.' },
      { key: 'extraMaterial', label: 'Extra Material', description: 'Model papers & bonus materials.' },
    ];

    const next = {
      ...config,
      courses: [...config.courses, addedCourse],
      exams: {
        ...config.exams,
        [id]: {
          commentUrl: newCourse.commentUrl.trim(),
          likeUrl: newCourse.likeUrl.trim(),
        },
      },
      sections: {
        ...config.sections,
        [id]: defaultSecs,
      },
      materials: {
        ...config.materials,
        [id]: {
          schoolBook: [],
          daySheet: [],
          extraMaterial: [],
        },
      },
    };

    const saved = await persistConfig(next, `Course "${title}" added! It is now live on the user page.`);
    if (saved) {
      setSelectedCourseId(id);
      setNewCourse({ title: '', subtitle: '', commentUrl: '', likeUrl: '' });
      setShowAddCourse(false);
    }
  };

  const handleDeleteCourse = async (courseId) => {
    if (config.courses.length <= 1) {
      toast.warning('At least one course must remain.');
      return;
    }
    const target = config.courses.find((c) => c.id === courseId);
    const nextCourses = config.courses.filter((c) => c.id !== courseId);
    const nextExams = { ...config.exams };
    const nextSections = { ...config.sections };
    const nextMaterials = { ...config.materials };
    delete nextExams[courseId];
    delete nextSections[courseId];
    delete nextMaterials[courseId];

    const saved = await persistConfig(
      {
        ...config,
        courses: nextCourses,
        exams: nextExams,
        sections: nextSections,
        materials: nextMaterials,
      },
      `Removed course "${target?.title || courseId}".`
    );
    if (saved) {
      setSelectedCourseId(nextCourses[0]?.id || 'tnusrb-pc');
    }
  };

  // ==========================================
  // 2. Add / Delete Material Section inside a Course
  // ==========================================
  const handleAddSection = async (e) => {
    e.preventDefault();
    if (!activeCourse) return;
    const label = newSection.label.trim();
    if (!label) {
      toast.error('Please enter a section name (e.g., School Book, Mock Test).');
      return;
    }

    const existingSecs = config.sections?.[activeCourse.id] || [];
    let key = slugifyId(label, 'section').replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
    if (existingSecs.some((s) => s.key === key)) {
      key = `${key}${Date.now().toString(36).slice(-3)}`;
    }

    const next = {
      ...config,
      sections: {
        ...config.sections,
        [activeCourse.id]: [
          ...existingSecs,
          {
            key,
            label,
            description: newSection.description.trim() || `${label} PDFs & Google Drive links.`,
          },
        ],
      },
      materials: {
        ...config.materials,
        [activeCourse.id]: {
          ...(config.materials?.[activeCourse.id] || {}),
          [key]: [],
        },
      },
    };

    const saved = await persistConfig(next, `Section "${label}" added to ${activeCourse.title}!`);
    if (saved) {
      setNewSection({ label: '', description: '' });
      setShowAddSection(false);
    }
  };

  const handleDeleteSection = async (courseId, sectionKey) => {
    const existingSecs = config.sections?.[courseId] || [];
    if (existingSecs.length <= 1) {
      toast.warning('Keep at least one section in the course.');
      return;
    }
    const target = existingSecs.find((s) => s.key === sectionKey);
    const nextCourseMats = { ...(config.materials?.[courseId] || {}) };
    delete nextCourseMats[sectionKey];

    const next = {
      ...config,
      sections: {
        ...config.sections,
        [courseId]: existingSecs.filter((s) => s.key !== sectionKey),
      },
      materials: {
        ...config.materials,
        [courseId]: nextCourseMats,
      },
    };

    await persistConfig(next, `Removed section "${target?.label || sectionKey}".`);
  };

  // ==========================================
  // 3. Multiple Book / Link Items inside ANY Section
  // ==========================================
  const handleAddBookItem = (courseId, sectionKey) => {
    setConfig((prev) => {
      const currentList = prev.materials?.[courseId]?.[sectionKey] || [];
      return {
        ...prev,
        materials: {
          ...prev.materials,
          [courseId]: {
            ...(prev.materials?.[courseId] || {}),
            [sectionKey]: [
              ...currentList,
              { id: createItemId('bk'), name: '', url: '' },
            ],
          },
        },
      };
    });
  };

  const handleUpdateBookItem = (courseId, sectionKey, itemId, field, value) => {
    setConfig((prev) => {
      const currentList = prev.materials?.[courseId]?.[sectionKey] || [];
      return {
        ...prev,
        materials: {
          ...prev.materials,
          [courseId]: {
            ...(prev.materials?.[courseId] || {}),
            [sectionKey]: currentList.map((it) =>
              it.id === itemId ? { ...it, [field]: value } : it
            ),
          },
        },
      };
    });
  };

  const handleRemoveBookItem = async (courseId, sectionKey, item) => {
    const currentList = config.materials?.[courseId]?.[sectionKey] || [];
    const next = {
      ...config,
      materials: {
        ...config.materials,
        [courseId]: {
          ...(config.materials?.[courseId] || {}),
          [sectionKey]: currentList.filter((it) => it.id !== item.id),
        },
      },
    };
    const saved = await persistConfig(next, 'Book link removed.');
    if (saved && item.url) await deleteStorageUrl(item.url);
  };

  const handleSaveCourseMaterials = async () => {
    if (!activeCourse) return;
    const courseMats = config.materials?.[activeCourse.id] || {};
    for (const sec of activeSections) {
      const items = courseMats[sec.key] || [];
      if (items.some((it) => !isValidSafeUrl(it.url))) {
        toast.error(`Please enter valid https:// links inside "${sec.label}".`);
        return;
      }
    }
    await persistConfig(config, `${activeCourse.title} materials saved!`);
  };

  const handleUploadPdfToSection = async (courseId, sectionKey, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf') {
      toast.error('Please select a PDF file.');
      return;
    }

    const progressKey = `${courseId}-${sectionKey}`;
    setPdfProgress((p) => ({ ...p, [progressKey]: 0 }));
    try {
      const uploaded = await uploadMaterialPdf(courseId, sectionKey, file, (pct) => {
        setPdfProgress((p) => ({ ...p, [progressKey]: pct }));
      });
      const currentList = config.materials?.[courseId]?.[sectionKey] || [];
      const next = {
        ...config,
        materials: {
          ...config.materials,
          [courseId]: {
            ...(config.materials?.[courseId] || {}),
            [sectionKey]: [
              ...currentList,
              { id: createItemId('pdf'), name: uploaded.name, url: uploaded.url },
            ],
          },
        },
      };
      await savePublicConfig(next);
      setConfig(next);
      toast.success(`Uploaded "${uploaded.name}"!`);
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

  // ==========================================
  // Support Chat Actions
  // ==========================================
  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!activeThreadId || !replyText.trim()) return;
    setSendingReply(true);
    try {
      await sendAdminSupportReply(activeThreadId, replyText);
      setReplyText('');
    } catch (err) {
      toast.error(err.message || 'Failed to send reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleToggleThreadStatus = async (thread) => {
    const nextStatus = thread.status === 'resolved' ? 'open' : 'resolved';
    try {
      await updateSupportThreadStatus(thread.id, nextStatus);
      toast.success(`Marked as ${nextStatus}.`);
    } catch (err) {
      toast.error(err.message || 'Could not update status.');
    }
  };

  const handleDeleteThread = async (threadId) => {
    try {
      await deleteSupportThread(threadId);
      if (activeThreadId === threadId) setActiveThreadId(null);
      toast.success('Chat thread deleted.');
    } catch (err) {
      toast.error(err.message || 'Could not delete thread.');
    }
  };

  const videoPreview = getVideoEmbedInfo(config.videoUrl);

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

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:brightness-110 transition-all"
          >
            <Home className="w-4 h-4" />
            <span>User Page</span>
          </Link>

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
            {id === 'support' && unreadSupportCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-extrabold text-white">
                {unreadSupportCount}
              </span>
            )}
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

            <button
              type="button"
              onClick={() => setTab('support')}
              className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm flex items-center gap-3.5 text-left hover:border-emerald-300 transition-colors cursor-pointer"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
                <MessageCircle className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Support Queries
                </p>
                <p className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
                  {threads.length}
                  {unreadSupportCount > 0 && (
                    <span className="ml-2 text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                      {unreadSupportCount} new
                    </span>
                  )}
                </p>
              </div>
            </button>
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
      ) : tab === 'support' ? (
        <div className="space-y-3">
          {supportRuleError && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs sm:text-sm font-semibold text-amber-900">
              {supportRuleError}
            </div>
          )}

          <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm grid grid-cols-1 md:grid-cols-12 min-h-[520px] max-h-[680px]">
            <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col max-h-[260px] md:max-h-none">
              <div className="px-4 py-3 bg-emerald-700 text-white font-display font-extrabold text-sm flex items-center justify-between">
                <span>User Queries ({threads.length})</span>
                {unreadSupportCount > 0 && (
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px]">
                    {unreadSupportCount} unread
                  </span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                {threads.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No support queries yet. Messages sent from the Support button appear here live.
                  </div>
                ) : (
                  threads.map((t) => {
                    const selected = t.id === activeThreadId;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveThreadId(t.id)}
                        className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                          selected ? 'bg-emerald-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-sm text-slate-900 truncate">
                            {t.userName || t.phone || `User ${t.id.slice(0, 6)}`}
                          </p>
                          {t.unreadByAdmin && (
                            <span className="shrink-0 h-2.5 w-2.5 rounded-full bg-emerald-500 mt-1.5" />
                          )}
                        </div>
                        {t.phone && (
                          <p className="text-[11px] font-semibold text-indigo-600 tabular-nums">
                            {t.phone}
                          </p>
                        )}
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {t.lastSender === 'admin' ? 'You: ' : ''}
                          {t.lastMessage}
                        </p>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-[10px] text-slate-400">{formatTime(t.updatedAt)}</span>
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              t.status === 'resolved' ? 'text-slate-400' : 'text-emerald-600'
                            }`}
                          >
                            {t.status}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="md:col-span-7 flex flex-col bg-[#efeae2]">
              {!activeThread ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500">
                  <MessageCircle className="w-10 h-10 text-emerald-600/70 mb-2" />
                  <p className="text-sm font-bold text-slate-700">Select a query to read &amp; reply</p>
                </div>
              ) : (
                <>
                  <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display font-extrabold text-sm text-slate-900 truncate">
                        {activeThread.userName || activeThread.phone || `User ${activeThread.id.slice(0, 6)}`}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {activeThread.phone || 'No mobile number provided'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleThreadStatus(activeThread)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                          activeThread.status === 'resolved'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{activeThread.status === 'resolved' ? 'Reopen' : 'Resolve'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteThread(activeThread.id)}
                        title="Delete chat"
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
                    {threadMessages.map((msg) => {
                      const isAdminMsg = msg.sender === 'admin';
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isAdminMsg ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[82%] rounded-2xl px-3.5 py-2 shadow-xs ${
                              isAdminMsg
                                ? 'bg-[#d9fdd3] text-slate-900 rounded-tr-xs'
                                : 'bg-white text-slate-900 rounded-tl-xs border border-slate-200/70'
                            }`}
                          >
                            <p className="text-sm whitespace-pre-wrap break-words leading-snug">
                              {msg.text}
                            </p>
                            <div
                              className={`mt-1 flex items-center gap-1 text-[10px] text-slate-500 ${
                                isAdminMsg ? 'justify-end' : 'justify-start'
                              }`}
                            >
                              <span>{formatTime(msg.createdAt)}</span>
                              {isAdminMsg && <CheckCheck className="w-3.5 h-3.5 text-sky-500" />}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={chatBottomRef} />
                  </div>

                  <form
                    onSubmit={handleSendReply}
                    className="flex items-end gap-2 bg-[#f0f2f5] px-3 py-2.5 border-t border-slate-200"
                  >
                    <textarea
                      rows={1}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendReply(e);
                        }
                      }}
                      placeholder="Type reply to user..."
                      className="flex-1 resize-none rounded-2xl bg-white border border-slate-200 px-4 py-2 text-sm focus:border-emerald-500 focus:outline-none max-h-24"
                    />
                    <button
                      type="submit"
                      disabled={sendingReply || !replyText.trim()}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      {sendingReply ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      ) : tab === 'links' ? (
        <form onSubmit={handleSaveLinks} className="space-y-5">
          {/* Running Horizontal Scroll Ticker Editor (Above Video) */}
          <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Megaphone className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className="font-display text-lg font-extrabold text-slate-900">
                    Running Scroll Banner (Above Video)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Show important topics, syllabus updates, and upcoming exam dates.
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.marqueeEnabled !== false}
                  onChange={(e) => setConfig({ ...config, marqueeEnabled: e.target.checked })}
                  className="h-4 w-4 rounded accent-indigo-600"
                />
                <span>Show Banner</span>
              </label>
            </div>

            <div className="space-y-2.5">
              {(config.announcements || []).map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 rounded-2xl bg-slate-50 border border-slate-200 p-3 items-center"
                >
                  <input
                    type="text"
                    maxLength={24}
                    placeholder="Tag (e.g. EXAM DATE)"
                    value={item.tag || ''}
                    onChange={(e) => updateAnnouncement(item.id, 'tag', e.target.value)}
                    className="sm:col-span-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold uppercase"
                  />
                  <input
                    type="text"
                    maxLength={240}
                    placeholder="Important topic, syllabus update, or exam date..."
                    value={item.text || ''}
                    onChange={(e) => updateAnnouncement(item.id, 'text', e.target.value)}
                    className="sm:col-span-8 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => removeAnnouncement(item.id)}
                    className="sm:col-span-1 inline-flex items-center justify-center rounded-xl bg-rose-50 border border-rose-200 p-2 text-rose-600 hover:bg-rose-100 cursor-pointer"
                    title="Delete item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAddAnnouncement}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Scrolling Update</span>
            </button>
          </div>

          {/* Explainer Video: YouTube, Google Drive, Google Photos, MP4 + Quality URLs */}
          <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5">
              <Video className="w-5 h-5 text-indigo-600" />
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900">
                  Page 1 Explainer Video (YouTube, Drive, Google Photos, or MP4)
                </h3>
                <p className="text-xs text-slate-500">
                  YouTube, Google Drive &amp; MP4 play inline. Google Photos share links open directly on Google Photos.
                </p>
              </div>
            </div>

            <UrlInput
              label="Video Link"
              placeholder="YouTube, Google Drive (/file/d/...), Google Photos, or direct .mp4 URL"
              value={config.videoUrl}
              onChange={(v) => setConfig({ ...config, videoUrl: v, videoName: '' })}
            />

            {videoPreview.type !== 'none' && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 font-bold text-indigo-700">
                  Detected: {videoPreview.type.toUpperCase()}
                </span>
                {videoPreview.type === 'google-photos' && (
                  <span className="text-amber-700 font-medium">
                    Google Photos blocks iframe embedding, so users will get a clean &ldquo;Play Video&rdquo; button.
                  </span>
                )}
              </div>
            )}

            {/* Optional per-resolution MP4 sources for Auto/144p-720p switching */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowQualityInputs((s) => !s)}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 underline underline-offset-4 cursor-pointer"
              >
                {showQualityInputs
                  ? 'Hide Optional MP4 Quality Links (144p–720p)'
                  : 'Optional: Add Separate MP4 Quality Links (144p–720p)'}
              </button>

              {showQualityInputs && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-slate-50 border border-slate-200 p-4">
                  {VIDEO_QUALITY_OPTIONS.filter((o) => o.key !== 'auto').map((opt) => (
                    <UrlInput
                      key={opt.key}
                      label={`${opt.label} MP4 URL`}
                      placeholder={`https://.../video-${opt.key}.mp4`}
                      value={config.videoQualities?.[opt.key] || ''}
                      onChange={(v) =>
                        setConfig({
                          ...config,
                          videoQualities: {
                            ...config.videoQualities,
                            [opt.key]: v,
                          },
                        })
                      }
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:brightness-110 cursor-pointer">
                <FileUp className="w-4 h-4" />
                <span>{config.videoUrl ? 'Or Upload New Video' : 'Or Upload Video File'}</span>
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

          {/* Social & Per-Course Comment/Like Links */}
          <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              Social &amp; Per-Course Task Links
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <UrlInput
                label="Instagram Profile (Step 1)"
                placeholder="https://instagram.com/..."
                value={config.instagramUrl}
                onChange={(v) => setConfig({ ...config, instagramUrl: v })}
              />
              <UrlInput
                label="YouTube Channel (Step 2)"
                placeholder="https://youtube.com/@..."
                value={config.youtubeUrl}
                onChange={(v) => setConfig({ ...config, youtubeUrl: v })}
              />
              <UrlInput
                label="Telegram Channel (Step 3)"
                placeholder="https://t.me/..."
                value={config.telegramUrl}
                onChange={(v) => setConfig({ ...config, telegramUrl: v })}
              />
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-4">
              <h4 className="font-display text-sm font-extrabold uppercase tracking-wider text-indigo-700">
                Page 2 — Sequential Comment &amp; Like Links (All Courses)
              </h4>

              {config.courses.map((course) => (
                <div
                  key={course.id}
                  className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3"
                >
                  <p className="font-display font-extrabold text-slate-900">
                    {course.title}{' '}
                    <span className="text-xs font-medium text-slate-500">({course.subtitle})</span>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <UrlInput
                      label="1. Comment Link"
                      placeholder="https://instagram.com/reel/..."
                      value={config.exams?.[course.id]?.commentUrl || ''}
                      onChange={(v) =>
                        setConfig({
                          ...config,
                          exams: {
                            ...config.exams,
                            [course.id]: { ...config.exams?.[course.id], commentUrl: v },
                          },
                        })
                      }
                    />
                    <UrlInput
                      label="2. Like Link"
                      placeholder="https://instagram.com/reel/..."
                      value={config.exams?.[course.id]?.likeUrl || ''}
                      onChange={(v) =>
                        setConfig({
                          ...config,
                          exams: {
                            ...config.exams,
                            [course.id]: { ...config.exams?.[course.id], likeUrl: v },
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
              disabled={savingConfig}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:brightness-110 disabled:opacity-60 cursor-pointer"
            >
              {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save All Changes</span>
            </button>
          </div>
        </form>
      ) : (
        /* TAB 4: Dynamic Courses (+), Dynamic Sections (+), and Multiple Books/Links (+) */
        <div className="space-y-5">
          {/* LEVEL 1: Courses List + "+" Add Course Button */}
          <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900">
                  1. Courses (e.g., TNUSRB PC, TNUSRB SI, TNPSC, TNSCB)
                </h3>
                <p className="text-xs text-slate-500">
                  New courses automatically appear on the user page with Comment → Like → Open.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddCourse((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm hover:brightness-110 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Course</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {config.courses.map((course) => (
                <div key={course.id} className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(course.id)}
                    className={`rounded-xl px-4 py-2 text-sm font-bold cursor-pointer transition-all ${
                      selectedCourseId === course.id
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {course.title}
                  </button>
                  {config.courses.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCourse(course.id)}
                      title={`Delete ${course.title}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {showAddCourse && (
              <form
                onSubmit={handleAddCourse}
                className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-4 space-y-3"
              >
                <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                  Add New Course
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Course Name (e.g., TNSCB)"
                    value={newCourse.title}
                    onChange={(e) => setNewCourse((p) => ({ ...p, title: e.target.value }))}
                    className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 text-sm font-semibold"
                  />
                  <input
                    type="text"
                    placeholder="Subtitle (e.g., Co-operative Bank Exam)"
                    value={newCourse.subtitle}
                    onChange={(e) => setNewCourse((p) => ({ ...p, subtitle: e.target.value }))}
                    className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="url"
                    placeholder="1. Comment Link (optional)"
                    value={newCourse.commentUrl}
                    onChange={(e) => setNewCourse((p) => ({ ...p, commentUrl: e.target.value }))}
                    className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="url"
                    placeholder="2. Like Link (optional)"
                    value={newCourse.likeUrl}
                    onChange={(e) => setNewCourse((p) => ({ ...p, likeUrl: e.target.value }))}
                    className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Course</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddCourse(false)}
                    className="rounded-xl bg-white border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* LEVEL 2: Sections inside Selected Course + "+" Add Section Button */}
          {activeCourse && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 px-4 py-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                    2. Sections for {activeCourse.title}
                  </p>
                  <p className="text-xs text-slate-600">
                    Add sections (School Book, Day Sheet, Mock Test, etc.) and add multiple book links inside each.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddSection((s) => !s)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Section</span>
                  </button>

                  <button
                    type="button"
                    disabled={savingConfig}
                    onClick={handleSaveCourseMaterials}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                  >
                    {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>Save All Books</span>
                  </button>
                </div>
              </div>

              {showAddSection && (
                <form
                  onSubmit={handleAddSection}
                  className="rounded-2xl bg-white border border-indigo-200 p-4 space-y-3 shadow-sm"
                >
                  <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                    Add New Section to {activeCourse.title}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Section Name (e.g., Previous Year Papers)"
                      value={newSection.label}
                      onChange={(e) => setNewSection((p) => ({ ...p, label: e.target.value }))}
                      className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold"
                    />
                    <input
                      type="text"
                      placeholder="Short description (optional)"
                      value={newSection.description}
                      onChange={(e) => setNewSection((p) => ({ ...p, description: e.target.value }))}
                      className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={savingConfig}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Create Section</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddSection(false)}
                      className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* LEVEL 3: Multiple Books / Links inside EVERY Section */}
              {activeSections.map((section) => {
                const items = config.materials?.[activeCourse.id]?.[section.key] || [];
                const pKey = `${activeCourse.id}-${section.key}`;
                const pct = pdfProgress[pKey];

                return (
                  <div
                    key={section.key}
                    className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2.5">
                        <BookOpen className="w-5 h-5 text-indigo-600" />
                        <div>
                          <h4 className="font-display text-lg font-extrabold text-slate-900">
                            {section.label}
                          </h4>
                          <p className="text-xs text-slate-500">{section.description}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAddBookItem(activeCourse.id, section.key)}
                          className="inline-flex items-center gap-1 rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-extrabold text-blue-700 hover:bg-blue-100 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Book / Link</span>
                        </button>

                        <label className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-xs font-extrabold text-indigo-700 hover:bg-indigo-100 cursor-pointer">
                          <FileUp className="w-3.5 h-3.5" />
                          <span>Upload PDF</span>
                          <input
                            type="file"
                            accept="application/pdf"
                            onChange={(e) => handleUploadPdfToSection(activeCourse.id, section.key, e)}
                            className="hidden"
                          />
                        </label>

                        {activeSections.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSection(activeCourse.id, section.key)}
                            title={`Delete ${section.label}`}
                            className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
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

                    {items.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center">
                        <p className="text-xs text-slate-500">
                          No books/links yet. Click <strong>&ldquo;+ Add Book / Link&rdquo;</strong> to add Google Drive links or upload PDFs.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {items.map((item, idx) => (
                          <div
                            key={item.id}
                            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 rounded-2xl bg-slate-50 border border-slate-200 p-3 items-center"
                          >
                            <input
                              type="text"
                              placeholder={`Book / File Name #${idx + 1}`}
                              value={item.name || ''}
                              onChange={(e) =>
                                handleUpdateBookItem(activeCourse.id, section.key, item.id, 'name', e.target.value)
                              }
                              className="sm:col-span-4 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
                            />
                            <input
                              type="url"
                              placeholder="https://drive.google.com/file/d/.../view"
                              value={item.url || ''}
                              onChange={(e) =>
                                handleUpdateBookItem(activeCourse.id, section.key, item.id, 'url', e.target.value)
                              }
                              className="sm:col-span-6 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                            />
                            <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                              {item.url && (
                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Open link"
                                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-indigo-600 hover:bg-indigo-50"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveBookItem(activeCourse.id, section.key, item)}
                                title="Remove book link"
                                className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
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
