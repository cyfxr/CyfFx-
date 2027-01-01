import React from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Clock,
  Settings,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  AnnouncementItem,
  AppRoute,
  CourseItem,
  ResourceItem,
  UserProfile,
} from '../lib/types.ts';
import { formatBytes, formatRelativeDate } from '../lib/validation.ts';
import { EconomicCalendarWidget } from './EconomicCalendarWidget.tsx';
import { ImageWithFallback } from './ImageWithFallback.tsx';
import { TradeJournal } from './TradeJournal.tsx';

interface DashboardData {
  enrolledCourses: (CourseItem & { nextLessonId: number | null; nextLessonTitle: string | null })[];
  recentLessons: {
    id: number;
    courseId: number;
    courseTitle: string;
    moduleNumber: string;
    moduleTitle: string;
    title: string;
    durationLabel: string;
    completed: boolean;
    createdAt: string;
  }[];
  announcements: AnnouncementItem[];
  unreadCount: number;
  resources: ResourceItem[];
  learningHistory: {
    lessonId: number;
    courseId: number;
    lessonTitle: string;
    courseTitle: string;
    completed: boolean;
    updatedAt: string;
  }[];
}

export const StudentDashboard: React.FC<{
  user: UserProfile;
  initialTab?: 'overview' | 'journal' | 'calendar' | 'resources';
  onNavigate: (route: AppRoute) => void;
}> = ({ user, initialTab = 'overview', onNavigate }) => {
  const [tab, setTab] = React.useState<'overview' | 'journal' | 'calendar' | 'resources'>(
    initialTab,
  );
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch('/api/me/dashboard');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Unable to load dashboard.');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load student dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const markAllRead = async () => {
    try {
      await authFetch('/api/me/notifications/read', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      await loadDashboard();
    } catch {
      // ignore non-fatal
    }
  };

  const firstCourse = data?.enrolledCourses[0];

  return (
    <main className="max-w-[1280px] mx-auto px-6 py-12 space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-white/[0.08]">
        <div className="space-y-1.5">
          <p className="text-xs font-medium tracking-wider text-[#C8A96A]">Student Portal</p>
          <h1 className="text-3xl font-bold tracking-tight text-[#F3F4F6]">
            Welcome back, {user.fullName?.split(' ')[0] || user.email.split('@')[0]}
          </h1>
          <p className="text-sm text-[#8B92A0]">
            {data
              ? `${data.enrolledCourses.length} enrolled course${data.enrolledCourses.length === 1 ? '' : 's'} · ${data.unreadCount} unread announcement${data.unreadCount === 1 ? '' : 's'}`
              : 'Loading your academy progress...'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {firstCourse && firstCourse.nextLessonId && (
            <button
              type="button"
              onClick={() =>
                onNavigate({
                  page: 'learn',
                  courseId: firstCourse.id,
                  lessonId: firstCourse.nextLessonId!,
                })
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Continue Learning</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate({ page: 'profile' })}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#E5E7EB] bg-[#15181E] border border-white/[0.1] hover:border-white/[0.25] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            Profile
          </button>
        </div>
      </header>

      {/* Workspace Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#111317] border border-white/[0.08] rounded-lg overflow-x-auto w-fit max-w-full">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'journal', label: 'Trade Journal' },
            { id: 'calendar', label: 'Economic Calendar' },
            { id: 'resources', label: 'Resources & History' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id
                ? 'bg-[#C8A96A] text-[#0B0C0E] font-semibold'
                : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="text-sm text-[#FCA5A5] bg-[#3B181C]/60 border border-[#F87171]/30 p-4 rounded-md">
          {error}
        </p>
      )}

      {/* TAB: TRADE JOURNAL */}
      {tab === 'journal' && <TradeJournal />}

      {/* TAB: ECONOMIC CALENDAR */}
      {tab === 'calendar' && (
        <div className="space-y-6">
          <EconomicCalendarWidget />
        </div>
      )}

      {/* TAB: RESOURCES & HISTORY */}
      {tab === 'resources' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <section className="lg:col-span-7 bg-[#111317] border border-white/[0.08] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-white/[0.07]">
              <h2 className="text-base font-semibold text-[#F3F4F6]">Downloadable Resources</h2>
              <p className="text-xs text-[#8B92A0]">
                PDFs, workbooks, and chart screenshots uploaded for your enrolled courses
              </p>
            </div>
            {!data || data.resources.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#8B92A0]">
                No downloadable attachments have been uploaded to your enrolled courses yet.
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.06]">
                {data.resources.map((res) => (
                  <li key={res.id} className="px-6 py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="w-4 h-4 text-[#C8A96A] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F3F4F6] truncate">{res.title}</p>
                        <p className="text-xs text-[#8B92A0] font-mono tabular-nums">
                          {res.fileType.toUpperCase()} · {formatBytes(res.sizeBytes)}
                        </p>
                      </div>
                    </div>
                    <a
                      href={`${res.publicUrl}?download=1`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#C8A96A] border border-[#C8A96A]/40 rounded-md hover:bg-[#C8A96A]/10 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="lg:col-span-5 bg-[#111317] border border-white/[0.08] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-white/[0.07]">
              <h2 className="text-base font-semibold text-[#F3F4F6]">Learning History</h2>
              <p className="text-xs text-[#8B92A0]">Recently viewed and completed lessons</p>
            </div>
            {!data || data.learningHistory.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#8B92A0]">
                Start watching a lesson to build your learning history.
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.06]">
                {data.learningHistory.map((item) => (
                  <li key={`${item.lessonId}-${item.updatedAt}`}>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          page: 'learn',
                          courseId: item.courseId,
                          lessonId: item.lessonId,
                        })
                      }
                      className="w-full px-6 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F3F4F6] truncate">
                          {item.lessonTitle}
                        </p>
                        <p className="text-xs text-[#8B92A0] truncate">{item.courseTitle}</p>
                      </div>
                      <span className="text-[11px] font-mono text-[#8B92A0] shrink-0">
                        {item.completed ? (
                          <span className="text-[#34D399]">Done</span>
                        ) : (
                          formatRelativeDate(item.updatedAt)
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-10">
          {/* Enrolled Courses */}
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#F3F4F6]">Enrolled Courses</h2>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'courses' })}
                className="text-xs font-medium text-[#C8A96A] hover:underline cursor-pointer"
              >
                Browse catalog
              </button>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2].map((i) => (
                  <div key={i} className="h-64 bg-white/[0.04] rounded-lg animate-pulse" />
                ))}
              </div>
            ) : !data || data.enrolledCourses.length === 0 ? (
              <div className="bg-[#111317] border border-white/[0.08] rounded-lg p-12 text-center space-y-4">
                <BookOpen className="w-8 h-8 text-[#C8A96A] mx-auto" strokeWidth={1.5} />
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-[#F3F4F6]">
                    You are not enrolled in any courses yet.
                  </h3>
                  <p className="text-sm text-[#8B92A0]">
                    Explore the CYF FX Trading Masterclass curriculum to begin learning.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'courses' })}
                  className="px-6 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
                >
                  Explore Courses
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {data.enrolledCourses.map((c) => (
                  <div
                    key={c.id}
                    className="bg-[#111317] border border-white/[0.08] rounded-lg overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <ImageWithFallback
                        src={c.thumbnailUrl}
                        alt={c.title}
                        aspectClassName="aspect-[16/9]"
                        fallbackTitle={c.title}
                      />
                      <div className="p-5 space-y-3">
                        <p className="text-xs text-[#8B92A0]">
                          {c.moduleCount ?? 0} modules · {c.lessonCount ?? 0} lessons
                        </p>
                        <h3 className="text-base font-semibold text-[#F3F4F6]">{c.title}</h3>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs tabular-nums">
                            <span className="text-[#8B92A0]">
                              {c.completedCount ?? 0}/{c.lessonCount ?? 0} completed
                            </span>
                            <span className="font-mono text-[#C8A96A]">{c.progressPercent ?? 0}%</span>
                          </div>
                          <div className="h-1.5 bg-[#0B0C0E] rounded-full overflow-hidden">
                            <div
                              style={{ width: `${c.progressPercent ?? 0}%` }}
                              className="h-full bg-[#C8A96A]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="px-5 pb-5">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({
                            page: 'learn',
                            courseId: c.id,
                            lessonId: c.nextLessonId ?? undefined,
                          })
                        }
                        className="w-full py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] rounded-md transition-colors cursor-pointer"
                      >
                        {c.completedCount ? 'Continue Learning' : 'Start Masterclass'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Compact Interactive Economic Calendar Widget */}
          <EconomicCalendarWidget compact onOpenFullPage={() => setTab('calendar')} />

          {/* Announcements + Recent Lessons Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <section className="lg:col-span-6 bg-[#111317] border border-white/[0.08] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#C8A96A]" />
                  <h2 className="text-base font-semibold text-[#F3F4F6]">Announcements</h2>
                </div>
                {data && data.unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="text-xs text-[#C8A96A] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              {!data || data.announcements.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#8B92A0]">
                  No academy announcements yet.
                </div>
              ) : (
                <ul className="divide-y divide-white/[0.06]">
                  {data.announcements.slice(0, 5).map((a) => (
                    <li key={a.id} className="px-6 py-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#F3F4F6]">
                          {a.title}
                        </h3>
                        <span className="text-[11px] font-mono text-[#6E7582] shrink-0">
                          {formatRelativeDate(a.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#A1A7B3]">{a.body}</p>
                      {a.priority === 'important' && (
                        <p className="text-[11px] font-medium text-[#C8A96A]">Important update</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="lg:col-span-6 bg-[#111317] border border-white/[0.08] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-white/[0.07] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#C8A96A]" />
                <h2 className="text-base font-semibold text-[#F3F4F6]">Recently Uploaded Lessons</h2>
              </div>
              {!data || data.recentLessons.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#8B92A0]">
                  Enroll in a course to view recently updated lessons.
                </div>
              ) : (
                <ul className="divide-y divide-white/[0.06]">
                  {data.recentLessons.map((l) => (
                    <li key={l.id}>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({ page: 'learn', courseId: l.courseId, lessonId: l.id })
                        }
                        className="w-full px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs text-[#C8A96A]">
                            Module {l.moduleNumber} · {l.courseTitle}
                          </p>
                          <p className="text-sm font-medium text-[#F3F4F6] truncate">{l.title}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-xs font-mono text-[#8B92A0]">
                          {l.completed && <CheckCircle2 className="w-4 h-4 text-[#34D399]" />}
                          <span>{l.durationLabel || 'Lesson'}</span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </main>
  );
};
