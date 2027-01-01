import React from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Layers,
  PlaySquare,
  Users,
  Megaphone,
  FolderOpen,
  Settings,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Upload,
  Eye,
  EyeOff,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  FileText,
  Calendar,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  AdminSection,
  AnnouncementItem,
  AppRoute,
  CourseItem,
  EconomicEventItem,
  LessonSummary,
  ResourceItem,
  SiteSettingsMap,
  TestimonialItem,
} from '../lib/types.ts';
import { formatBytes, formatRelativeDate } from '../lib/validation.ts';

interface OverviewData {
  stats: {
    totalStudents: number;
    totalCourses: number;
    publishedCourses: number;
    totalLessons: number;
    activeEnrollments: number;
    unreadMessages: number;
  };
  recentStudents: {
    id: number;
    email: string;
    fullName: string;
    status: string;
    createdAt: string;
    lastLoginAt: string;
  }[];
  recentLessons: {
    id: number;
    title: string;
    courseId: number;
    courseTitle: string;
    isPublished: boolean;
    updatedAt: string;
  }[];
  courseActivity: {
    id: number;
    title: string;
    isPublished: boolean;
    enrollments: number;
    lessons: number;
  }[];
}

interface StudentAdminItem {
  id: number;
  email: string;
  fullName: string;
  role: string;
  status: 'active' | 'suspended';
  createdAt: string;
  lastLoginAt: string;
  enrolledCount: number;
  completedLessonsCount: number;
  enrolledCourses: { courseId: number; title: string; progressPercent: number }[];
}

interface ContactMessageItem {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'resolved';
  createdAt: string;
}

export const AdminDashboard: React.FC<{
  initialSection?: AdminSection;
  onNavigate: (route: AppRoute) => void;
  onSignOut: () => void;
  onRefreshCatalog: () => void;
}> = ({ initialSection = 'overview', onNavigate, onSignOut, onRefreshCatalog }) => {
  const [section, setSection] = React.useState<AdminSection>(initialSection);
  const [notice, setNotice] = React.useState('');
  const [error, setError] = React.useState('');

  // Shared core state
  const [overview, setOverview] = React.useState<OverviewData | null>(null);
  const [courses, setCourses] = React.useState<CourseItem[]>([]);
  const [students, setStudents] = React.useState<StudentAdminItem[]>([]);
  const [announcements, setAnnouncements] = React.useState<AnnouncementItem[]>([]);
  const [testimonials, setTestimonials] = React.useState<TestimonialItem[]>([]);
  const [messages, setMessages] = React.useState<ContactMessageItem[]>([]);
  const [media, setMedia] = React.useState<ResourceItem[]>([]);
  const [calendarEvents, setCalendarEvents] = React.useState<EconomicEventItem[]>([]);
  const [settings, setSettings] = React.useState<Partial<SiteSettingsMap>>({});
  const [loading, setLoading] = React.useState(false);

  const flashNotice = (msg: string) => {
    setError('');
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3500);
  };

  const loadOverview = React.useCallback(async () => {
    const res = await authFetch('/api/admin/overview');
    if (res.ok) setOverview(await res.json());
  }, []);

  const loadCourses = React.useCallback(async () => {
    const res = await authFetch('/api/admin/courses');
    if (res.ok) {
      const data = await res.json();
      setCourses(data.courses || []);
    }
  }, []);

  const loadStudents = React.useCallback(async (q = '') => {
    const res = await authFetch(`/api/admin/students?q=${encodeURIComponent(q)}`);
    if (res.ok) {
      const data = await res.json();
      setStudents(data.students || []);
    }
  }, []);

  const loadAnnouncementsBundle = React.useCallback(async () => {
    const [aRes, tRes, mRes] = await Promise.all([
      authFetch('/api/admin/announcements'),
      authFetch('/api/admin/testimonials'),
      authFetch('/api/admin/messages'),
    ]);
    if (aRes.ok) setAnnouncements((await aRes.json()).announcements || []);
    if (tRes.ok) setTestimonials((await tRes.json()).testimonials || []);
    if (mRes.ok) setMessages((await mRes.json()).messages || []);
  }, []);

  const loadMedia = React.useCallback(async () => {
    const res = await authFetch('/api/admin/media');
    if (res.ok) setMedia((await res.json()).resources || []);
  }, []);

  const loadSettingsBundle = React.useCallback(async () => {
    const [sRes, cRes] = await Promise.all([
      authFetch('/api/admin/settings'),
      fetch('/api/economic-calendar'),
    ]);
    if (sRes.ok) setSettings((await sRes.json()).settings || {});
    if (cRes.ok) setCalendarEvents((await cRes.json()).events || []);
  }, []);

  React.useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      setError('');
      try {
        await Promise.all([
          loadOverview(),
          loadCourses(),
          loadStudents(),
          loadAnnouncementsBundle(),
          loadMedia(),
          loadSettingsBundle(),
        ]);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load admin data.');
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [
    loadOverview,
    loadCourses,
    loadStudents,
    loadAnnouncementsBundle,
    loadMedia,
    loadSettingsBundle,
  ]);

  // --- Shared Upload Helper ---
  const uploadFile = async (
    file: File,
    meta: { courseId?: number | null; moduleId?: number | null; lessonId?: number | null; fileType?: string; title?: string },
  ): Promise<ResourceItem> => {
    const fd = new FormData();
    fd.append('file', file);
    if (meta.courseId) fd.append('courseId', String(meta.courseId));
    if (meta.moduleId) fd.append('moduleId', String(meta.moduleId));
    if (meta.lessonId) fd.append('lessonId', String(meta.lessonId));
    if (meta.fileType) fd.append('fileType', meta.fileType);
    if (meta.title) fd.append('title', meta.title);

    const res = await authFetch('/api/admin/upload', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed.');
    await loadMedia();
    return data.resource;
  };

  // ==================== COURSE FORM STATE ====================
  const [editingCourse, setEditingCourse] = React.useState<Partial<CourseItem> | null>(null);
  const [courseUploading, setCourseUploading] = React.useState(false);

  const saveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse?.title?.trim()) return;
    setError('');
    try {
      const isNew = !editingCourse.id;
      const res = await authFetch(
        isNew ? '/api/admin/courses' : `/api/admin/courses/${editingCourse.id}`,
        {
          method: isNew ? 'POST' : 'PATCH',
          body: JSON.stringify({
            title: editingCourse.title,
            subtitle: editingCourse.subtitle || '',
            description: editingCourse.description || '',
            category: editingCourse.category || 'Forex Trading',
            level: editingCourse.level || 'All Levels',
            thumbnailUrl: editingCourse.thumbnailUrl || '',
            isPublished: Boolean(editingCourse.isPublished),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save course.');
      setEditingCourse(null);
      await Promise.all([loadCourses(), loadOverview()]);
      onRefreshCatalog();
      flashNotice(isNew ? 'Course created.' : 'Course updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const deleteCourse = async (id: number) => {
    setError('');
    try {
      const res = await authFetch(`/api/admin/courses/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not delete course.');
      await Promise.all([loadCourses(), loadOverview()]);
      onRefreshCatalog();
      flashNotice('Course deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const reorderCourses = async (index: number, dir: -1 | 1) => {
    const next = [...courses];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setCourses(next);
    await authFetch('/api/admin/courses/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds: next.map((c) => c.id) }),
    });
    onRefreshCatalog();
  };

  // ==================== MODULE STATE ====================
  const [selectedCourseId, setSelectedCourseId] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (!selectedCourseId && courses.length > 0) setSelectedCourseId(courses[0].id);
  }, [courses, selectedCourseId]);

  const [editingModule, setEditingModule] = React.useState<{
    id?: number;
    courseId: number;
    moduleNumber: string;
    title: string;
    description: string;
  } | null>(null);

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || courses[0] || null;

  const saveModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingModule?.title.trim()) return;
    setError('');
    try {
      const isNew = !editingModule.id;
      const res = await authFetch(
        isNew ? '/api/admin/modules' : `/api/admin/modules/${editingModule.id}`,
        {
          method: isNew ? 'POST' : 'PATCH',
          body: JSON.stringify(editingModule),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save module.');
      setEditingModule(null);
      await loadCourses();
      onRefreshCatalog();
      flashNotice(isNew ? 'Module added.' : 'Module updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const deleteModule = async (id: number) => {
    const res = await authFetch(`/api/admin/modules/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await Promise.all([loadCourses(), loadOverview()]);
      onRefreshCatalog();
      flashNotice('Module removed.');
    }
  };

  const reorderModules = async (courseId: number, idx: number, dir: -1 | 1) => {
    const c = courses.find((x) => x.id === courseId);
    if (!c?.modules) return;
    const next = [...c.modules];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    await authFetch('/api/admin/modules/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds: next.map((m) => m.id) }),
    });
    await loadCourses();
    onRefreshCatalog();
  };

  // ==================== LESSON STATE ====================
  const [selectedModuleFilter, setSelectedModuleFilter] = React.useState<number | 'all'>('all');
  const [editingLesson, setEditingLesson] = React.useState<(Partial<LessonSummary> & { resources?: ResourceItem[] }) | null>(null);
  const [lessonUploading, setLessonUploading] = React.useState(false);

  const openLessonEditor = async (lessonId: number) => {
    setError('');
    const res = await authFetch(`/api/admin/lessons/${lessonId}`);
    if (res.ok) {
      const data = await res.json();
      setEditingLesson(data.lesson);
    }
  };

  const saveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLesson?.title?.trim() || !editingLesson.moduleId || !editingLesson.courseId) {
      setError('Please select a course, module, and enter a lesson title.');
      return;
    }
    setError('');
    try {
      const isNew = !editingLesson.id;
      const res = await authFetch(
        isNew ? '/api/admin/lessons' : `/api/admin/lessons/${editingLesson.id}`,
        {
          method: isNew ? 'POST' : 'PATCH',
          body: JSON.stringify({
            courseId: editingLesson.courseId,
            moduleId: editingLesson.moduleId,
            title: editingLesson.title,
            summary: editingLesson.summary || '',
            content: editingLesson.content || '',
            videoType: editingLesson.videoType || 'none',
            videoUrl: editingLesson.videoUrl || '',
            durationLabel: editingLesson.durationLabel || '',
            isPublished: Boolean(editingLesson.isPublished),
            isFreePreview: Boolean(editingLesson.isFreePreview),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save lesson.');
      await Promise.all([loadCourses(), loadOverview()]);
      onRefreshCatalog();
      if (isNew) {
        setEditingLesson({ ...data.lesson, resources: [] });
        flashNotice('Lesson created. You can now attach PDFs, videos, or chart screenshots.');
      } else {
        setEditingLesson(null);
        flashNotice('Lesson updated.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const deleteLesson = async (id: number) => {
    const res = await authFetch(`/api/admin/lessons/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await Promise.all([loadCourses(), loadOverview(), loadMedia()]);
      onRefreshCatalog();
      flashNotice('Lesson deleted.');
    }
  };

  const reorderLessons = async (modLessons: LessonSummary[], idx: number, dir: -1 | 1) => {
    const next = [...modLessons];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    await authFetch('/api/admin/lessons/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds: next.map((l) => l.id) }),
    });
    await loadCourses();
    onRefreshCatalog();
  };

  // ==================== STUDENTS STATE ====================
  const [studentQuery, setStudentQuery] = React.useState('');
  const [selectedStudent, setSelectedStudent] = React.useState<StudentAdminItem | null>(null);

  const toggleStudentStatus = async (student: StudentAdminItem) => {
    const nextStatus = student.status === 'active' ? 'suspended' : 'active';
    const res = await authFetch(`/api/admin/students/${student.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not update status.');
      return;
    }
    await loadStudents(studentQuery);
    if (selectedStudent?.id === student.id) {
      setSelectedStudent({ ...selectedStudent, status: nextStatus });
    }
    flashNotice(`Account ${nextStatus === 'suspended' ? 'suspended' : 'reactivated'}.`);
  };

  const manageEnrollment = async (userId: number, courseId: number, action: 'grant' | 'revoke') => {
    const res = await authFetch(`/api/admin/students/${userId}/enrollment`, {
      method: 'POST',
      body: JSON.stringify({ courseId, action }),
    });
    if (res.ok) {
      await loadStudents(studentQuery);
      await loadOverview();
      flashNotice(action === 'grant' ? 'Course access granted.' : 'Course access revoked.');
    }
  };

  // ==================== ANNOUNCEMENTS / TESTIMONIALS / INBOX STATE ====================
  const [annTab, setAnnTab] = React.useState<'announcements' | 'testimonials' | 'inbox'>('announcements');
  const [editingAnn, setEditingAnn] = React.useState<Partial<AnnouncementItem> | null>(null);
  const [newTestimonial, setNewTestimonial] = React.useState({
    studentName: '',
    roleOrLocation: '',
    quote: '',
  });

  const saveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAnn?.title?.trim() || !editingAnn?.body?.trim()) return;
    const isNew = !editingAnn.id;
    const res = await authFetch(
      isNew ? '/api/admin/announcements' : `/api/admin/announcements/${editingAnn.id}`,
      {
        method: isNew ? 'POST' : 'PATCH',
        body: JSON.stringify({
          title: editingAnn.title,
          body: editingAnn.body,
          priority: editingAnn.priority || 'normal',
          isPublished: editingAnn.isPublished ?? true,
        }),
      },
    );
    if (res.ok) {
      setEditingAnn(null);
      await loadAnnouncementsBundle();
      flashNotice(isNew ? 'Announcement published.' : 'Announcement updated.');
    }
  };

  const addTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/testimonials', {
      method: 'POST',
      body: JSON.stringify(newTestimonial),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not add testimonial.');
      return;
    }
    setNewTestimonial({ studentName: '', roleOrLocation: '', quote: '' });
    await loadAnnouncementsBundle();
    onRefreshCatalog();
    flashNotice('Verified testimonial added.');
  };

  // ==================== SETTINGS & ECONOMIC CALENDAR STATE ====================
  const [settingsTab, setSettingsTab] = React.useState<'general' | 'calendar'>('general');
  const [newEvent, setNewEvent] = React.useState({
    currency: 'USD',
    title: '',
    impact: 'high' as 'high' | 'medium' | 'low',
    eventDate: new Date().toISOString().slice(0, 10),
    eventTimeUtc: '13:30',
    previousValue: '',
    forecastValue: '',
    actualValue: '',
    notes: '',
  });

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      onRefreshCatalog();
      flashNotice('Academy settings saved.');
    }
  };

  const addEconomicEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/economic-calendar', {
      method: 'POST',
      body: JSON.stringify(newEvent),
    });
    if (res.ok) {
      setNewEvent({ ...newEvent, title: '', previousValue: '', forecastValue: '', actualValue: '', notes: '' });
      await loadSettingsBundle();
      flashNotice('Economic event added.');
    }
  };

  const sidebarItems: { id: AdminSection; label: string; icon: React.ElementType }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'courses', label: 'Courses', icon: BookOpen },
    { id: 'modules', label: 'Modules', icon: Layers },
    { id: 'lessons', label: 'Lessons', icon: PlaySquare },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
    { id: 'media', label: 'Media Library', icon: FolderOpen },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  // Media upload state
  const [mediaFileTitle, setMediaFileTitle] = React.useState('');
  const [mediaCourseId, setMediaCourseId] = React.useState<string>('');
  const [mediaUploading, setMediaUploading] = React.useState(false);

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col lg:flex-row bg-[#0B0C0E]">
      {/* Sidebar */}
      <aside className="w-full lg:w-[250px] shrink-0 bg-[#0E1014] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col justify-between p-4 lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)]">
        <div className="space-y-4">
          <div className="px-3 pt-1">
            <p className="text-[11px] font-semibold tracking-wider text-[#C8A96A]">
              Administrator Console
            </p>
            <p className="text-xs text-[#6E7582] mt-0.5">CYF FX Academy CMS</p>
          </div>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
            {sidebarItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === item.id
                    ? 'bg-[#C8A96A] text-[#0B0C0E] font-semibold'
                    : 'text-[#A1A7B3] hover:bg-white/[0.04] hover:text-[#F3F4F6]'
                }`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="hidden lg:block pt-4 border-t border-white/[0.08] space-y-1">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'home' })}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#A1A7B3] hover:text-[#F3F4F6] rounded-md cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            View Live Website
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#FCA5A5] hover:bg-[#3B181C]/40 rounded-md cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Panel */}
      <main className="flex-1 min-w-0 p-6 lg:p-10 space-y-8 max-w-[1200px]">
        {notice && (
          <div className="flex items-center gap-2.5 p-3.5 text-xs text-[#6EE7B7] bg-[#0F2C22]/80 border border-[#34D399]/30 rounded-md">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="flex items-center justify-between gap-2.5 p-3.5 text-xs text-[#FCA5A5] bg-[#3B181C]/80 border border-[#F87171]/30 rounded-md">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={() => setError('')} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {loading && !overview ? (
          <div className="py-20 text-center text-sm text-[#8B92A0]">
            Loading administrator workspace...
          </div>
        ) : null}

        {/* ==================== 1. OVERVIEW ==================== */}
        {section === 'overview' && overview && (
          <div className="space-y-8">
            <header className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-[#F3F4F6]">Academy Overview</h1>
              <p className="text-sm text-[#8B92A0]">
                Live metrics pulled directly from your CYF FX PostgreSQL database.
              </p>
            </header>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Registered Students', value: overview.stats.totalStudents },
                { label: 'Published Courses', value: `${overview.stats.publishedCourses} / ${overview.stats.totalCourses}` },
                { label: 'Total Lessons', value: overview.stats.totalLessons },
                { label: 'Active Enrollments', value: overview.stats.activeEnrollments },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-[#111317] border border-white/[0.08] rounded-lg p-5">
                  <p className="text-xs text-[#8B92A0]">{kpi.label}</p>
                  <p className="font-mono text-2xl font-semibold text-[#F3F4F6] tabular-nums mt-1">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Course Activity Chart */}
            <section className="bg-[#111317] border border-white/[0.08] rounded-lg p-6 space-y-5">
              <h2 className="text-base font-semibold text-[#F3F4F6]">Course Activity</h2>
              {overview.courseActivity.length === 0 ? (
                <p className="text-sm text-[#8B92A0]">No courses created yet.</p>
              ) : (
                <div className="space-y-4">
                  {overview.courseActivity.map((c) => {
                    const maxVal = Math.max(
                      ...overview.courseActivity.map((x) => Math.max(x.lessons, x.enrollments)),
                      1,
                    );
                    return (
                      <div key={c.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#F3F4F6]">
                            {c.title}{' '}
                            <span className="text-[#6E7582]">
                              ({c.isPublished ? 'Published' : 'Draft'})
                            </span>
                          </span>
                          <span className="font-mono text-[#A1A7B3] tabular-nums">
                            {c.lessons} lessons · {c.enrollments} enrollments
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="h-2 bg-[#0B0C0E] rounded overflow-hidden">
                            <div
                              style={{ width: `${(c.lessons / maxVal) * 100}%` }}
                              className="h-full bg-[#C8A96A]"
                            />
                          </div>
                          <div className="h-2 bg-[#0B0C0E] rounded overflow-hidden">
                            <div
                              style={{ width: `${(c.enrollments / maxVal) * 100}%` }}
                              className="h-full bg-[#34D399]"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-[#111317] border border-white/[0.08] rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-white/[0.07] font-semibold text-sm text-[#F3F4F6]">
                  Recently Registered Students
                </div>
                {overview.recentStudents.length === 0 ? (
                  <p className="p-6 text-xs text-[#8B92A0]">No student registrations recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-white/[0.05] text-xs">
                    {overview.recentStudents.map((s) => (
                      <li key={s.id} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-[#F3F4F6] truncate">
                            {s.fullName || s.email}
                          </p>
                          <p className="text-[#8B92A0] truncate">{s.email}</p>
                        </div>
                        <span className="font-mono text-[#6E7582] shrink-0">
                          {formatRelativeDate(s.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="bg-[#111317] border border-white/[0.08] rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-white/[0.07] font-semibold text-sm text-[#F3F4F6]">
                  Recently Updated Lessons
                </div>
                <ul className="divide-y divide-white/[0.05] text-xs">
                  {overview.recentLessons.map((l) => (
                    <li key={l.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-[#F3F4F6] truncate">{l.title}</p>
                        <p className="text-[#8B92A0] truncate">{l.courseTitle}</p>
                      </div>
                      <span className={l.isPublished ? 'text-[#34D399]' : 'text-[#FCD34D]'}>
                        {l.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        )}

        {/* ==================== 2. COURSES ==================== */}
        {section === 'courses' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-[#F3F4F6]">Course Management</h1>
                <p className="text-sm text-[#8B92A0]">
                  Create, edit, publish, reorder, and delete CYF FX courses.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setEditingCourse({
                    title: '',
                    subtitle: '',
                    description: '',
                    category: 'Forex Trading',
                    level: 'All Levels',
                    thumbnailUrl: '',
                    isPublished: false,
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] rounded-md cursor-pointer"
              >
                <Plus className="w-4 h-4" /> New Course
              </button>
            </div>

            {editingCourse && (
              <form
                onSubmit={saveCourse}
                className="bg-[#111317] border border-white/[0.12] rounded-lg p-6 space-y-4"
              >
                <h2 className="text-base font-semibold text-[#F3F4F6]">
                  {editingCourse.id ? 'Edit Course' : 'Create Course'}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <input
                    type="text"
                    required
                    placeholder="Course Title"
                    value={editingCourse.title || ''}
                    onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })}
                    className="px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                  <input
                    type="text"
                    placeholder="Short Subtitle"
                    value={editingCourse.subtitle || ''}
                    onChange={(e) => setEditingCourse({ ...editingCourse, subtitle: e.target.value })}
                    className="px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                  <input
                    type="text"
                    placeholder="Category (e.g. Masterclass)"
                    value={editingCourse.category || ''}
                    onChange={(e) => setEditingCourse({ ...editingCourse, category: e.target.value })}
                    className="px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                  <input
                    type="text"
                    placeholder="Level (e.g. Beginner to Advanced)"
                    value={editingCourse.level || ''}
                    onChange={(e) => setEditingCourse({ ...editingCourse, level: e.target.value })}
                    className="px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                </div>
                <textarea
                  rows={3}
                  placeholder="Full course description..."
                  value={editingCourse.description || ''}
                  onChange={(e) => setEditingCourse({ ...editingCourse, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                />
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#1B1F27] border border-white/[0.12] rounded-md cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#C8A96A]" />
                    <span>{courseUploading ? 'Uploading...' : 'Upload Thumbnail'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setCourseUploading(true);
                        try {
                          const r = await uploadFile(file, {
                            courseId: editingCourse.id ?? null,
                            fileType: 'thumbnail',
                            title: `${editingCourse.title || 'Course'} thumbnail`,
                          });
                          setEditingCourse({ ...editingCourse, thumbnailUrl: r.publicUrl });
                          flashNotice('Thumbnail uploaded.');
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Upload failed.');
                        } finally {
                          setCourseUploading(false);
                        }
                      }}
                    />
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-[#E5E7EB] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingCourse.isPublished)}
                      onChange={(e) =>
                        setEditingCourse({ ...editingCourse, isPublished: e.target.checked })
                      }
                    />
                    Publish immediately
                  </label>
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingCourse(null)}
                    className="px-4 py-2 text-xs text-[#A1A7B3] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
                  >
                    Save Course
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg bg-[#111317]">
              {courses.map((c, idx) => (
                <div
                  key={c.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-sm font-semibold text-[#F3F4F6]">{c.title}</h3>
                      <span
                        className={`text-[11px] font-medium ${
                          c.isPublished ? 'text-[#34D399]' : 'text-[#FCD34D]'
                        }`}
                      >
                        {c.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <p className="text-xs text-[#8B92A0] tabular-nums">
                      {c.category} · {c.level} · {c.moduleCount ?? 0} modules · {c.lessonCount ?? 0}{' '}
                      lessons
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => reorderCourses(idx, -1)}
                      aria-label="Move up"
                      className="p-2 text-[#8B92A0] hover:text-[#F3F4F6] cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => reorderCourses(idx, 1)}
                      aria-label="Move down"
                      className="p-2 text-[#8B92A0] hover:text-[#F3F4F6] cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/admin/courses/${c.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ isPublished: !c.isPublished }),
                        });
                        await loadCourses();
                        onRefreshCatalog();
                      }}
                      title={c.isPublished ? 'Unpublish' : 'Publish'}
                      className="p-2 text-[#A1A7B3] hover:text-[#C8A96A] cursor-pointer"
                    >
                      {c.isPublished ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCourse(c)}
                      className="p-2 text-[#A1A7B3] hover:text-[#F3F4F6] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCourse(c.id)}
                      className="p-2 text-[#A1A7B3] hover:text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== 3. MODULES ==================== */}
        {section === 'modules' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-[#F3F4F6]">Module Management</h1>
                <p className="text-sm text-[#8B92A0]">
                  Add, rename, reorder, and delete curriculum modules.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <select
                  value={selectedCourse?.id || ''}
                  onChange={(e) => setSelectedCourseId(Number(e.target.value))}
                  className="px-3 py-2 text-xs bg-[#111317] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                {selectedCourse && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingModule({
                        courseId: selectedCourse.id,
                        moduleNumber: String((selectedCourse.modules?.length || 0) + 1).padStart(
                          2,
                          '0',
                        ),
                        title: '',
                        description: '',
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Module
                  </button>
                )}
              </div>
            </div>

            {editingModule && (
              <form
                onSubmit={saveModule}
                className="bg-[#111317] border border-white/[0.12] rounded-lg p-6 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <input
                    type="text"
                    placeholder="Number (01)"
                    value={editingModule.moduleNumber}
                    onChange={(e) =>
                      setEditingModule({ ...editingModule, moduleNumber: e.target.value })
                    }
                    className="px-3 py-2 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Module Name"
                    value={editingModule.title}
                    onChange={(e) =>
                      setEditingModule({ ...editingModule, title: e.target.value })
                    }
                    className="sm:col-span-3 px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Module description..."
                  value={editingModule.description}
                  onChange={(e) =>
                    setEditingModule({ ...editingModule, description: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                />
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingModule(null)}
                    className="px-4 py-2 text-xs text-[#A1A7B3] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
                  >
                    Save Module
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg bg-[#111317]">
              {(selectedCourse?.modules || []).map((mod, idx) => (
                <div key={mod.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-[#C8A96A]">Module {mod.moduleNumber}</p>
                    <h3 className="text-sm font-semibold text-[#F3F4F6]">{mod.title}</h3>
                    <p className="text-xs text-[#8B92A0] mt-0.5 tabular-nums">
                      {mod.lessons.length} lesson{mod.lessons.length === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => reorderModules(selectedCourse!.id, idx, -1)}
                      className="p-2 text-[#8B92A0] hover:text-[#F3F4F6] cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => reorderModules(selectedCourse!.id, idx, 1)}
                      className="p-2 text-[#8B92A0] hover:text-[#F3F4F6] cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingModule({
                          id: mod.id,
                          courseId: mod.courseId,
                          moduleNumber: mod.moduleNumber,
                          title: mod.title,
                          description: mod.description,
                        })
                      }
                      className="p-2 text-[#A1A7B3] hover:text-[#F3F4F6] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteModule(mod.id)}
                      className="p-2 text-[#A1A7B3] hover:text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== 4. LESSONS ==================== */}
        {section === 'lessons' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-[#F3F4F6]">Lesson Management</h1>
                <p className="text-sm text-[#8B92A0]">
                  Upload videos, attach PDFs/chart screenshots, move between modules, and publish drafts.
                </p>
              </div>
              {selectedCourse && selectedCourse.modules && selectedCourse.modules.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setEditingLesson({
                      courseId: selectedCourse.id,
                      moduleId:
                        typeof selectedModuleFilter === 'number'
                          ? selectedModuleFilter
                          : selectedCourse.modules![0].id,
                      title: '',
                      summary: '',
                      content: '',
                      videoType: 'youtube',
                      videoUrl: '',
                      durationLabel: '15 min',
                      isPublished: false,
                      isFreePreview: false,
                      resources: [],
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> New Lesson
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <select
                value={selectedCourse?.id || ''}
                onChange={(e) => {
                  setSelectedCourseId(Number(e.target.value));
                  setSelectedModuleFilter('all');
                }}
                className="px-3 py-2 text-xs bg-[#111317] border border-white/[0.12] rounded-md text-[#F3F4F6]"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <select
                value={selectedModuleFilter}
                onChange={(e) =>
                  setSelectedModuleFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="px-3 py-2 text-xs bg-[#111317] border border-white/[0.12] rounded-md text-[#F3F4F6]"
              >
                <option value="all">All Modules</option>
                {(selectedCourse?.modules || []).map((m) => (
                  <option key={m.id} value={m.id}>
                    Module {m.moduleNumber} — {m.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Full Lesson Editor */}
            {editingLesson && (
              <form
                onSubmit={saveLesson}
                className="bg-[#111317] border border-[#C8A96A]/40 rounded-lg p-6 space-y-5"
              >
                <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                  <h2 className="text-base font-semibold text-[#F3F4F6]">
                    {editingLesson.id ? 'Edit Lesson' : 'Create Lesson'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingLesson(null)}
                    className="text-xs text-[#8B92A0] hover:text-[#F3F4F6] cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2 space-y-1">
                    <label className="text-xs text-[#A1A7B3]">Lesson Title</label>
                    <input
                      type="text"
                      required
                      value={editingLesson.title || ''}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, title: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#A1A7B3]">Duration</label>
                    <input
                      type="text"
                      placeholder="18 min"
                      value={editingLesson.durationLabel || ''}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, durationLabel: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-[#A1A7B3]">Assigned Module</label>
                    <select
                      value={editingLesson.moduleId || ''}
                      onChange={(e) => {
                        const modId = Number(e.target.value);
                        const parentCourse = courses.find((c) =>
                          c.modules?.some((m) => m.id === modId),
                        );
                        setEditingLesson({
                          ...editingLesson,
                          moduleId: modId,
                          courseId: parentCourse?.id || editingLesson.courseId,
                        });
                      }}
                      className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    >
                      {courses.flatMap((c) =>
                        (c.modules || []).map((m) => (
                          <option key={m.id} value={m.id}>
                            {c.title} · Mod {m.moduleNumber}: {m.title}
                          </option>
                        )),
                      )}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#A1A7B3]">Video Source</label>
                    <select
                      value={editingLesson.videoType || 'none'}
                      onChange={(e) =>
                        setEditingLesson({
                          ...editingLesson,
                          videoType: e.target.value as 'youtube' | 'vimeo' | 'upload' | 'none',
                        })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    >
                      <option value="none">Written Only (No Video)</option>
                      <option value="youtube">YouTube Link</option>
                      <option value="vimeo">Vimeo Link</option>
                      <option value="upload">Uploaded Video File</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#A1A7B3]">Video URL / File</label>
                    <input
                      type="text"
                      placeholder="https://youtube.com/watch?v=..."
                      value={editingLesson.videoUrl || ''}
                      onChange={(e) =>
                        setEditingLesson({ ...editingLesson, videoUrl: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                  </div>
                </div>

                {/* Upload direct video/PDF/images when lesson exists */}
                {editingLesson.id && (
                  <div className="p-4 bg-[#0B0C0E] border border-white/[0.08] rounded-md space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B1F27] border border-white/[0.12] rounded cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#C8A96A]" />
                        <span>{lessonUploading ? 'Uploading...' : 'Upload Video (MP4/WebM)'}</span>
                        <input
                          type="file"
                          accept="video/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            setLessonUploading(true);
                            try {
                              const r = await uploadFile(f, {
                                courseId: editingLesson.courseId,
                                moduleId: editingLesson.moduleId,
                                lessonId: editingLesson.id,
                                fileType: 'video',
                              });
                              setEditingLesson({
                                ...editingLesson,
                                videoType: 'upload',
                                videoUrl: r.publicUrl,
                              });
                              flashNotice('Video uploaded. Click Save Lesson to apply.');
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Upload failed.');
                            } finally {
                              setLessonUploading(false);
                            }
                          }}
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B1F27] border border-white/[0.12] rounded cursor-pointer">
                        <FileText className="w-3.5 h-3.5 text-[#C8A96A]" />
                        <span>Attach PDF / Chart Image</span>
                        <input
                          type="file"
                          accept="application/pdf,image/*,.docx,.xlsx,.csv,.txt"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            setLessonUploading(true);
                            try {
                              const r = await uploadFile(f, {
                                courseId: editingLesson.courseId,
                                moduleId: editingLesson.moduleId,
                                lessonId: editingLesson.id,
                              });
                              setEditingLesson({
                                ...editingLesson,
                                resources: [...(editingLesson.resources || []), r],
                              });
                              flashNotice('Resource attached to lesson.');
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Upload failed.');
                            } finally {
                              setLessonUploading(false);
                            }
                          }}
                        />
                      </label>
                    </div>
                    {(editingLesson.resources || []).length > 0 && (
                      <ul className="divide-y divide-white/[0.06] text-xs">
                        {(editingLesson.resources || []).map((r) => (
                          <li key={r.id} className="py-2 flex items-center justify-between gap-2">
                            <span className="truncate text-[#C5CBD6]">
                              {r.title} ({r.fileType} · {formatBytes(r.sizeBytes)})
                            </span>
                            <button
                              type="button"
                              onClick={async () => {
                                await authFetch(`/api/admin/media/${r.id}`, { method: 'DELETE' });
                                setEditingLesson({
                                  ...editingLesson,
                                  resources: (editingLesson.resources || []).filter(
                                    (x) => x.id !== r.id,
                                  ),
                                });
                                await loadMedia();
                              }}
                              className="text-[#FCA5A5] hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <input
                  type="text"
                  placeholder="Short one-line lesson summary"
                  value={editingLesson.summary || ''}
                  onChange={(e) => setEditingLesson({ ...editingLesson, summary: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                />
                <textarea
                  rows={8}
                  placeholder="Written explanation (supports ## headings, **bold**, and - bullet points)..."
                  value={editingLesson.content || ''}
                  onChange={(e) => setEditingLesson({ ...editingLesson, content: e.target.value })}
                  className="w-full px-3 py-2.5 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                />
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-5 text-xs text-[#E5E7EB]">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingLesson.isPublished)}
                        onChange={(e) =>
                          setEditingLesson({ ...editingLesson, isPublished: e.target.checked })
                        }
                      />
                      Published (uncheck to save as Draft)
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingLesson.isFreePreview)}
                        onChange={(e) =>
                          setEditingLesson({ ...editingLesson, isFreePreview: e.target.checked })
                        }
                      />
                      Free preview
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
                  >
                    {editingLesson.id ? 'Save Changes' : 'Create Lesson'}
                  </button>
                </div>
              </form>
            )}

            {/* Lessons List grouped by module */}
            <div className="space-y-4">
              {(selectedCourse?.modules || [])
                .filter((m) => selectedModuleFilter === 'all' || m.id === selectedModuleFilter)
                .map((mod) => (
                  <div
                    key={mod.id}
                    className="bg-[#111317] border border-white/[0.08] rounded-lg overflow-hidden"
                  >
                    <div className="px-5 py-3 bg-[#15181E] border-b border-white/[0.06] flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#F3F4F6]">
                        Module {mod.moduleNumber} — {mod.title}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingLesson({
                            courseId: mod.courseId,
                            moduleId: mod.id,
                            title: '',
                            summary: '',
                            content: '',
                            videoType: 'youtube',
                            videoUrl: '',
                            durationLabel: '15 min',
                            isPublished: false,
                            isFreePreview: false,
                            resources: [],
                          })
                        }
                        className="text-xs text-[#C8A96A] hover:underline cursor-pointer"
                      >
                        + Add Lesson
                      </button>
                    </div>
                    <ul className="divide-y divide-white/[0.05]">
                      {mod.lessons.map((l, idx) => (
                        <li
                          key={l.id}
                          className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="text-[#F3F4F6] font-medium truncate">{l.title}</p>
                            <p className="text-xs text-[#8B92A0]">
                              <span className={l.isPublished ? 'text-[#34D399]' : 'text-[#FCD34D]'}>
                                {l.isPublished ? 'Published' : 'Draft'}
                              </span>
                              {l.durationLabel ? ` · ${l.durationLabel}` : ''}
                              {l.videoType !== 'none' ? ` · ${l.videoType}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => reorderLessons(mod.lessons, idx, -1)}
                              className="p-1.5 text-[#8B92A0] hover:text-[#F3F4F6] cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => reorderLessons(mod.lessons, idx, 1)}
                              className="p-1.5 text-[#8B92A0] hover:text-[#F3F4F6] cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openLessonEditor(l.id)}
                              className="p-1.5 text-[#A1A7B3] hover:text-[#F3F4F6] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteLesson(l.id)}
                              className="p-1.5 text-[#A1A7B3] hover:text-[#FCA5A5] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* ==================== 5. STUDENTS ==================== */}
        {section === 'students' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-[#F3F4F6]">Student Management</h1>
                <p className="text-sm text-[#8B92A0]">
                  Search registered members, monitor progress, and manage course access.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#6E7582] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  placeholder="Search by name or email..."
                  value={studentQuery}
                  onChange={(e) => {
                    setStudentQuery(e.target.value);
                    loadStudents(e.target.value);
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#111317] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                />
              </div>
            </div>

            <div className="bg-[#111317] border border-white/[0.08] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/[0.07] text-[11px] font-semibold text-[#6E7582]">
                    <th className="py-3 px-5">Student</th>
                    <th className="py-3 px-3">Role</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Enrolled</th>
                    <th className="py-3 px-3 text-right">Done</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {students.map((st) => (
                    <tr key={st.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-5">
                        <p className="font-medium text-[#F3F4F6] text-xs">
                          {st.fullName || 'Unnamed user'}
                        </p>
                        <p className="text-xs text-[#8B92A0]">{st.email}</p>
                      </td>
                      <td className="py-3.5 px-3 text-xs capitalize text-[#C5CBD6]">{st.role}</td>
                      <td className="py-3.5 px-3 text-xs">
                        <span
                          className={
                            st.status === 'active' ? 'text-[#34D399]' : 'text-[#FCA5A5]'
                          }
                        >
                          {st.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums text-[#E5E7EB]">
                        {st.enrolledCount}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums text-[#E5E7EB]">
                        {st.completedLessonsCount}
                      </td>
                      <td className="py-3.5 px-5 text-right space-x-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(st)}
                          className="text-xs text-[#C8A96A] hover:underline cursor-pointer"
                        >
                          Manage
                        </button>
                        {st.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => toggleStudentStatus(st)}
                            className="text-xs text-[#FCA5A5] hover:underline cursor-pointer"
                          >
                            {st.status === 'active' ? 'Suspend' : 'Reactivate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedStudent && (
              <div className="bg-[#111317] border border-[#C8A96A]/40 rounded-lg p-6 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-[#F3F4F6]">
                      {selectedStudent.fullName || selectedStudent.email}
                    </h2>
                    <p className="text-xs text-[#8B92A0]">
                      Joined {formatRelativeDate(selectedStudent.createdAt)} · Last active{' '}
                      {formatRelativeDate(selectedStudent.lastLoginAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedStudent(null)}
                    className="text-xs text-[#8B92A0] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-medium text-[#A1A7B3]">Course Access Controls</p>
                  {courses.map((c) => {
                    const activeEnr = selectedStudent.enrolledCourses.find(
                      (ec) => ec.courseId === c.id,
                    );
                    return (
                      <div
                        key={c.id}
                        className="flex items-center justify-between py-2 border-b border-white/[0.05] text-xs"
                      >
                        <div>
                          <span className="text-[#F3F4F6] font-medium">{c.title}</span>
                          {activeEnr && (
                            <span className="ml-2 font-mono text-[#C8A96A]">
                              {activeEnr.progressPercent}% complete
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            manageEnrollment(
                              selectedStudent.id,
                              c.id,
                              activeEnr ? 'revoke' : 'grant',
                            )
                          }
                          className={`px-3 py-1 rounded text-xs cursor-pointer ${
                            activeEnr
                              ? 'text-[#FCA5A5] border border-[#F87171]/30'
                              : 'text-[#34D399] border border-[#34D399]/30'
                          }`}
                        >
                          {activeEnr ? 'Revoke' : 'Grant Access'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== 6. ANNOUNCEMENTS / TESTIMONIALS / INBOX ==================== */}
        {section === 'announcements' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-2xl font-bold text-[#F3F4F6]">Communications</h1>
              <div className="flex items-center gap-1 p-1 bg-[#111317] border border-white/[0.08] rounded-md">
                {(
                  [
                    { id: 'announcements', label: 'Announcements' },
                    { id: 'testimonials', label: 'Testimonials' },
                    { id: 'inbox', label: `Inbox (${messages.filter((m) => m.status === 'new').length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setAnnTab(t.id)}
                    className={`px-3 py-1.5 text-xs rounded cursor-pointer ${
                      annTab === t.id
                        ? 'bg-[#C8A96A] text-[#0B0C0E] font-semibold'
                        : 'text-[#A1A7B3]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {annTab === 'announcements' && (
              <div className="space-y-5">
                <button
                  type="button"
                  onClick={() =>
                    setEditingAnn({ title: '', body: '', priority: 'normal', isPublished: true })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> New Announcement
                </button>
                {editingAnn && (
                  <form
                    onSubmit={saveAnnouncement}
                    className="bg-[#111317] border border-white/[0.12] rounded-lg p-6 space-y-4"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Announcement title"
                      value={editingAnn.title || ''}
                      onChange={(e) => setEditingAnn({ ...editingAnn, title: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                    <textarea
                      rows={4}
                      required
                      placeholder="Message visible to all logged-in students..."
                      value={editingAnn.body || ''}
                      onChange={(e) => setEditingAnn({ ...editingAnn, body: e.target.value })}
                      className="w-full px-3.5 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <select
                        value={editingAnn.priority || 'normal'}
                        onChange={(e) =>
                          setEditingAnn({
                            ...editingAnn,
                            priority: e.target.value as 'normal' | 'important',
                          })
                        }
                        className="px-3 py-2 text-xs bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                      >
                        <option value="normal">Normal priority</option>
                        <option value="important">Important update</option>
                      </select>
                      <button
                        type="submit"
                        className="px-5 py-2 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
                      >
                        Publish
                      </button>
                    </div>
                  </form>
                )}
                <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg bg-[#111317]">
                  {announcements.map((a) => (
                    <div key={a.id} className="p-5 flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-[#F3F4F6]">{a.title}</h3>
                        <p className="text-xs text-[#A1A7B3] leading-relaxed">{a.body}</p>
                        <p className="text-[11px] font-mono text-[#6E7582]">
                          {formatRelativeDate(a.createdAt)} · {a.priority}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/admin/announcements/${a.id}`, { method: 'DELETE' });
                          await loadAnnouncementsBundle();
                        }}
                        className="p-1.5 text-[#8B92A0] hover:text-[#FCA5A5] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {annTab === 'testimonials' && (
              <div className="space-y-6">
                <form
                  onSubmit={addTestimonial}
                  className="bg-[#111317] border border-white/[0.1] rounded-lg p-6 space-y-4"
                >
                  <p className="text-xs text-[#8B92A0]">
                    Only genuine student testimonials you add here appear on the public CYF FX landing page.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      required
                      placeholder="Student Name"
                      value={newTestimonial.studentName}
                      onChange={(e) =>
                        setNewTestimonial({ ...newTestimonial, studentName: e.target.value })
                      }
                      className="px-3.5 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                    <input
                      type="text"
                      placeholder="Location or Role (optional)"
                      value={newTestimonial.roleOrLocation}
                      onChange={(e) =>
                        setNewTestimonial({ ...newTestimonial, roleOrLocation: e.target.value })
                      }
                      className="px-3.5 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                  </div>
                  <textarea
                    rows={3}
                    required
                    minLength={10}
                    placeholder="Verified testimonial quote..."
                    value={newTestimonial.quote}
                    onChange={(e) =>
                      setNewTestimonial({ ...newTestimonial, quote: e.target.value })
                    }
                    className="w-full px-3.5 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
                  >
                    Add Testimonial
                  </button>
                </form>
                <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg bg-[#111317]">
                  {testimonials.length === 0 ? (
                    <p className="p-6 text-xs text-[#8B92A0]">
                      No testimonials added yet. The testimonials section stays hidden on the landing page until you add genuine feedback.
                    </p>
                  ) : (
                    testimonials.map((t) => (
                      <div key={t.id} className="p-5 flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <p className="text-sm text-[#F3F4F6]">“{t.quote}”</p>
                          <p className="text-xs text-[#8B92A0]">
                            — {t.studentName} {t.roleOrLocation ? `(${t.roleOrLocation})` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await authFetch(`/api/admin/testimonials/${t.id}`, {
                              method: 'DELETE',
                            });
                            await loadAnnouncementsBundle();
                            onRefreshCatalog();
                          }}
                          className="p-1.5 text-[#8B92A0] hover:text-[#FCA5A5] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {annTab === 'inbox' && (
              <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg bg-[#111317]">
                {messages.length === 0 ? (
                  <p className="p-8 text-xs text-[#8B92A0] text-center">No contact inquiries yet.</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="p-5 space-y-2">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-[#F3F4F6]">{m.subject}</p>
                          <p className="text-xs text-[#C8A96A]">
                            {m.name} ({m.email}) · {formatRelativeDate(m.createdAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await authFetch(`/api/admin/messages/${m.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ status: 'resolved' }),
                              });
                              await loadAnnouncementsBundle();
                            }}
                            className="text-xs text-[#34D399] hover:underline cursor-pointer"
                          >
                            {m.status === 'resolved' ? 'Resolved' : 'Mark Resolved'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await authFetch(`/api/admin/messages/${m.id}`, { method: 'DELETE' });
                              await loadAnnouncementsBundle();
                            }}
                            className="p-1 text-[#8B92A0] hover:text-[#FCA5A5] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#C5CBD6] leading-relaxed">{m.message}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* ==================== 7. MEDIA LIBRARY ==================== */}
        {section === 'media' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-[#F3F4F6]">Media Library</h1>
              <p className="text-sm text-[#8B92A0]">
                Upload and manage course thumbnails, videos, lesson PDFs, and chart screenshots.
              </p>
            </div>

            <div className="bg-[#111317] border border-white/[0.08] rounded-lg p-5 flex flex-wrap items-center gap-3">
              <input
                type="text"
                placeholder="Asset label (optional)"
                value={mediaFileTitle}
                onChange={(e) => setMediaFileTitle(e.target.value)}
                className="px-3 py-2 text-xs bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
              />
              <select
                value={mediaCourseId}
                onChange={(e) => setMediaCourseId(e.target.value)}
                className="px-3 py-2 text-xs bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
              >
                <option value="">General Library</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{mediaUploading ? 'Uploading...' : 'Upload File'}</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setMediaUploading(true);
                    try {
                      await uploadFile(f, {
                        courseId: mediaCourseId ? Number(mediaCourseId) : null,
                        title: mediaFileTitle || f.name,
                      });
                      setMediaFileTitle('');
                      flashNotice('File uploaded to Media Library.');
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Upload failed.');
                    } finally {
                      setMediaUploading(false);
                    }
                  }}
                />
              </label>
            </div>

            <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg bg-[#111317]">
              {media.length === 0 ? (
                <p className="p-8 text-xs text-center text-[#8B92A0]">
                  No uploaded files yet. Upload videos, PDFs, or chart screenshots above.
                </p>
              ) : (
                media.map((r) => (
                  <div key={r.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F3F4F6] truncate">{r.title}</p>
                      <p className="font-mono text-xs text-[#8B92A0]">
                        {r.fileType.toUpperCase()} · {formatBytes(r.sizeBytes)} ·{' '}
                        {formatRelativeDate(r.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <a
                        href={r.publicUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[#C8A96A] hover:underline"
                      >
                        Open
                      </a>
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/admin/media/${r.id}`, { method: 'DELETE' });
                          await loadMedia();
                          flashNotice('File removed.');
                        }}
                        className="p-1.5 text-[#8B92A0] hover:text-[#FCA5A5] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ==================== 8. SETTINGS & ECONOMIC CALENDAR ==================== */}
        {section === 'settings' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-2xl font-bold text-[#F3F4F6]">Academy Settings</h1>
              <div className="flex items-center gap-1 p-1 bg-[#111317] border border-white/[0.08] rounded-md">
                <button
                  type="button"
                  onClick={() => setSettingsTab('general')}
                  className={`px-3 py-1.5 text-xs rounded cursor-pointer ${
                    settingsTab === 'general'
                      ? 'bg-[#C8A96A] text-[#0B0C0E] font-semibold'
                      : 'text-[#A1A7B3]'
                  }`}
                >
                  General &amp; Legal
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsTab('calendar')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded cursor-pointer ${
                    settingsTab === 'calendar'
                      ? 'bg-[#C8A96A] text-[#0B0C0E] font-semibold'
                      : 'text-[#A1A7B3]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Economic Calendar
                </button>
              </div>
            </div>

            {settingsTab === 'general' && (
              <form
                onSubmit={saveSettings}
                className="bg-[#111317] border border-white/[0.08] rounded-lg p-6 space-y-5 max-w-3xl"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-[#A1A7B3]">Contact Email</label>
                    <input
                      type="email"
                      value={settings.contactEmail || ''}
                      onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#A1A7B3]">Location Line</label>
                    <input
                      type="text"
                      value={settings.contactLocation || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, contactLocation: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#A1A7B3]">Hero Programme Description</label>
                  <textarea
                    rows={3}
                    value={settings.heroDescription || ''}
                    onChange={(e) => setSettings({ ...settings, heroDescription: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#A1A7B3]">Trading Risk Disclaimer</label>
                  <textarea
                    rows={4}
                    value={settings.riskDisclaimer || ''}
                    onChange={(e) => setSettings({ ...settings, riskDisclaimer: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    placeholder="Instagram URL"
                    value={settings.instagramUrl || ''}
                    onChange={(e) => setSettings({ ...settings, instagramUrl: e.target.value })}
                    className="px-3 py-2 text-xs bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                  <input
                    type="text"
                    placeholder="YouTube URL"
                    value={settings.youtubeUrl || ''}
                    onChange={(e) => setSettings({ ...settings, youtubeUrl: e.target.value })}
                    className="px-3 py-2 text-xs bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                  <input
                    type="text"
                    placeholder="Telegram URL"
                    value={settings.telegramUrl || ''}
                    onChange={(e) => setSettings({ ...settings, telegramUrl: e.target.value })}
                    className="px-3 py-2 text-xs bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                  <input
                    type="text"
                    placeholder="X / Twitter URL"
                    value={settings.twitterUrl || ''}
                    onChange={(e) => setSettings({ ...settings, twitterUrl: e.target.value })}
                    className="px-3 py-2 text-xs bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-[#E5E7EB] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.autoEnrollEnabled !== 'false'}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        autoEnrollEnabled: e.target.checked ? 'true' : 'false',
                      })
                    }
                  />
                  Allow students to self-enroll in published courses
                </label>
                <div>
                  <button
                    type="submit"
                    className="px-6 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
                  >
                    Save Settings
                  </button>
                </div>
              </form>
            )}

            {settingsTab === 'calendar' && (
              <div className="space-y-6">
                <form
                  onSubmit={addEconomicEvent}
                  className="bg-[#111317] border border-white/[0.08] rounded-lg p-6 space-y-4"
                >
                  <h2 className="text-sm font-semibold text-[#F3F4F6]">Add Economic Event</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      value={newEvent.currency}
                      onChange={(e) => setNewEvent({ ...newEvent, currency: e.target.value })}
                      className="px-3 py-2 text-xs font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    >
                      {['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'NZD'].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="Event title (e.g. US CPI m/m)"
                      value={newEvent.title}
                      onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                      className="sm:col-span-2 px-3 py-2 text-xs bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                    <select
                      value={newEvent.impact}
                      onChange={(e) =>
                        setNewEvent({
                          ...newEvent,
                          impact: e.target.value as 'high' | 'medium' | 'low',
                        })
                      }
                      className="px-3 py-2 text-xs bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    >
                      <option value="high">High Impact</option>
                      <option value="medium">Medium Impact</option>
                      <option value="low">Low Impact</option>
                    </select>
                    <input
                      type="date"
                      required
                      value={newEvent.eventDate}
                      onChange={(e) => setNewEvent({ ...newEvent, eventDate: e.target.value })}
                      className="px-3 py-2 text-xs font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                    <input
                      type="text"
                      placeholder="UTC Time (13:30)"
                      value={newEvent.eventTimeUtc}
                      onChange={(e) => setNewEvent({ ...newEvent, eventTimeUtc: e.target.value })}
                      className="px-3 py-2 text-xs font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                    <input
                      type="text"
                      placeholder="Previous (2.6%)"
                      value={newEvent.previousValue}
                      onChange={(e) => setNewEvent({ ...newEvent, previousValue: e.target.value })}
                      className="px-3 py-2 text-xs font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                    <input
                      type="text"
                      placeholder="Forecast (2.4%)"
                      value={newEvent.forecastValue}
                      onChange={(e) => setNewEvent({ ...newEvent, forecastValue: e.target.value })}
                      className="px-3 py-2 text-xs font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                    <input
                      type="text"
                      placeholder="Actual (optional)"
                      value={newEvent.actualValue}
                      onChange={(e) => setNewEvent({ ...newEvent, actualValue: e.target.value })}
                      className="px-3 py-2 text-xs font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
                  >
                    Add Event
                  </button>
                </form>

                <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg bg-[#111317]">
                  {calendarEvents.map((ev) => (
                    <div key={ev.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
                      <div className="min-w-0">
                        <span className="font-mono text-[#C8A96A] mr-2">{ev.currency}</span>
                        <span className="text-[#F3F4F6] font-medium">{ev.title}</span>
                        <span className="text-[#6E7582] ml-2 font-mono">
                          {ev.eventDate} {ev.eventTimeUtc} UTC · Prev {ev.previousValue || '—'} / Fcast {ev.forecastValue || '—'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/admin/economic-calendar/${ev.id}`, {
                            method: 'DELETE',
                          });
                          await loadSettingsBundle();
                        }}
                        className="p-1.5 text-[#8B92A0] hover:text-[#FCA5A5] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
