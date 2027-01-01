import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Download,
  FileText,
  Menu,
  X,
  Play,
  Lock,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { AppRoute, CourseItem, LessonSummary, UserProfile } from '../lib/types.ts';
import { formatBytes, parseVideoEmbedUrl } from '../lib/validation.ts';
import { SafeMarkdown } from './SafeMarkdown.tsx';

interface MasterclassPlayerProps {
  courseId: number;
  initialLessonId?: number;
  user: UserProfile | null;
  onNavigate: (route: AppRoute) => void;
}

export const MasterclassPlayer: React.FC<MasterclassPlayerProps> = ({
  courseId,
  initialLessonId,
  user,
  onNavigate,
}) => {
  const [course, setCourse] = React.useState<CourseItem | null>(null);
  const [activeLessonId, setActiveLessonId] = React.useState<number | null>(
    initialLessonId ?? null,
  );
  const [lessonDetail, setLessonDetail] = React.useState<LessonSummary | null>(null);
  const [loadingCourse, setLoadingCourse] = React.useState(true);
  const [loadingLesson, setLoadingLesson] = React.useState(false);
  const [error, setError] = React.useState('');
  const [lessonError, setLessonError] = React.useState('');
  const [toggling, setToggling] = React.useState(false);
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [lightboxUrl, setLightboxUrl] = React.useState<string | null>(null);
  const lastSavedPosRef = React.useRef<number>(0);

  const flatLessons = React.useMemo(() => {
    const list: (LessonSummary & { moduleNumber: string; moduleTitle: string })[] = [];
    for (const mod of course?.modules || []) {
      for (const l of mod.lessons) {
        list.push({ ...l, moduleNumber: mod.moduleNumber, moduleTitle: mod.title });
      }
    }
    return list;
  }, [course]);

  const loadCourse = React.useCallback(async () => {
    setLoadingCourse(true);
    setError('');
    try {
      const res = user
        ? await authFetch(`/api/public/courses/${courseId}`)
        : await fetch(`/api/public/courses/${courseId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load course.');
      setCourse(data.course);

      if (!activeLessonId) {
        const firstAccessible = data.course.modules
          ?.flatMap((m: { lessons: LessonSummary[] }) => m.lessons)
          .find((l: LessonSummary) => data.course.isEnrolled || l.isFreePreview);
        if (firstAccessible) {
          setActiveLessonId(firstAccessible.id);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load masterclass.');
    } finally {
      setLoadingCourse(false);
    }
  }, [courseId, user, activeLessonId]);

  React.useEffect(() => {
    loadCourse();
  }, [loadCourse]);

  React.useEffect(() => {
    if (initialLessonId) {
      setActiveLessonId(initialLessonId);
    }
  }, [initialLessonId]);

  React.useEffect(() => {
    if (!activeLessonId) return;
    let active = true;
    const fetchLesson = async () => {
      setLoadingLesson(true);
      setLessonError('');
      try {
        const res = user
          ? await authFetch(`/api/me/lessons/${activeLessonId}`)
          : await fetch(`/api/me/lessons/${activeLessonId}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to unlock lesson.');
        if (active) setLessonDetail(data.lesson);
      } catch (err) {
        if (active) {
          setLessonDetail(null);
          setLessonError(err instanceof Error ? err.message : 'Lesson unavailable.');
        }
      } finally {
        if (active) setLoadingLesson(false);
      }
    };
    fetchLesson();
    return () => {
      active = false;
    };
  }, [activeLessonId, user]);

  const activeIdx = flatLessons.findIndex((l) => l.id === activeLessonId);
  const prevLesson = activeIdx > 0 ? flatLessons[activeIdx - 1] : null;
  const nextLesson = activeIdx >= 0 && activeIdx < flatLessons.length - 1 ? flatLessons[activeIdx + 1] : null;

  const toggleCompleted = async () => {
    if (!lessonDetail || !user) {
      onNavigate({ page: 'auth', mode: 'login' });
      return;
    }
    const nextState = !lessonDetail.completed;
    setToggling(true);
    try {
      const res = await authFetch('/api/me/progress', {
        method: 'POST',
        body: JSON.stringify({ lessonId: lessonDetail.id, completed: nextState }),
      });
      if (!res.ok) return;
      setLessonDetail({ ...lessonDetail, completed: nextState });
      await loadCourse();
    } finally {
      setToggling(false);
    }
  };

  const handleVideoTimeUpdate = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    if (!user || !lessonDetail) return;
    const currentSec = Math.floor(e.currentTarget.currentTime);
    if (Math.abs(currentSec - lastSavedPosRef.current) >= 15) {
      lastSavedPosRef.current = currentSec;
      authFetch('/api/me/progress', {
        method: 'POST',
        body: JSON.stringify({ lessonId: lessonDetail.id, lastPositionSeconds: currentSec }),
      }).catch(() => {});
    }
  };

  const embedInfo = lessonDetail
    ? parseVideoEmbedUrl(lessonDetail.videoType, lessonDetail.videoUrl)
    : { kind: 'none' as const, embedUrl: null };

  const attachedImages = (lessonDetail?.resources || []).filter((r) => r.fileType === 'image');
  const attachedFiles = (lessonDetail?.resources || []).filter(
    (r) => r.fileType === 'pdf' || r.fileType === 'document',
  );

  if (loadingCourse && !course) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-[#8B92A0]">
        Loading masterclass classroom...
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center space-y-4">
        <p className="text-sm text-[#FCA5A5]">{error || 'Course unavailable.'}</p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'courses' })}
          className="px-5 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
        >
          Back to Courses
        </button>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0E1014]">
      <div className="p-5 border-b border-white/[0.08] space-y-3">
        <button
          type="button"
          onClick={() => onNavigate(user ? { page: 'dashboard' } : { page: 'course', courseId })}
          className="inline-flex items-center gap-1.5 text-xs text-[#A1A7B3] hover:text-[#F3F4F6] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {user ? 'Back to Dashboard' : 'Course Overview'}
        </button>
        <h2 className="text-sm font-semibold text-[#F3F4F6] leading-snug">{course.title}</h2>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#A1A7B3]">
            <span>
              {course.completedCount ?? 0}/{course.lessonCount ?? 0} lessons
            </span>
            <span className="text-[#C8A96A]">{course.progressPercent ?? 0}%</span>
          </div>
          <div className="h-1.5 bg-[#1B1F27] rounded-full overflow-hidden">
            <div
              style={{ width: `${course.progressPercent ?? 0}%` }}
              className="h-full bg-[#C8A96A]"
            />
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
        {(course.modules || []).map((mod) => {
          const modDone = mod.lessons.filter((l) => l.completed).length;
          return (
            <div key={mod.id} className="py-3">
              <div className="px-5 pb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] text-[#C8A96A]">Module {mod.moduleNumber}</p>
                  <p className="text-xs font-semibold text-[#E5E7EB] leading-snug">{mod.title}</p>
                </div>
                <span className="font-mono text-[10px] text-[#6E7582] tabular-nums shrink-0 mt-1">
                  {modDone}/{mod.lessons.length}
                </span>
              </div>
              <ul>
                {mod.lessons.map((l) => {
                  const isActive = l.id === activeLessonId;
                  const unlocked = course.isEnrolled || l.isFreePreview;
                  return (
                    <li key={l.id}>
                      <button
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          setActiveLessonId(l.id);
                          setSidebarOpen(false);
                        }}
                        className={`w-full px-5 py-2.5 flex items-start gap-2.5 text-left text-xs transition-colors ${
                          isActive
                            ? 'bg-[#C8A96A]/12 text-[#F3F4F6]'
                            : unlocked
                              ? 'text-[#A1A7B3] hover:bg-white/[0.03] hover:text-[#F3F4F6] cursor-pointer'
                              : 'text-[#6E7582] opacity-70 cursor-not-allowed'
                        }`}
                      >
                        {l.completed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399] mt-0.5 shrink-0" />
                        ) : !unlocked ? (
                          <Lock className="w-3.5 h-3.5 text-[#6E7582] mt-0.5 shrink-0" />
                        ) : (
                          <Circle
                            className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                              isActive ? 'text-[#C8A96A]' : 'text-[#6E7582]'
                            }`}
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="leading-snug">{l.title}</div>
                          {l.durationLabel && (
                            <div className="font-mono text-[10px] text-[#6E7582] mt-0.5">
                              {l.durationLabel}
                            </div>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col lg:flex-row bg-[#0B0C0E]">
      {/* Mobile Sidebar Bar */}
      <div className="lg:hidden flex items-center justify-between px-5 py-3 bg-[#111317] border-b border-white/[0.08]">
        <button
          type="button"
          onClick={() => setSidebarOpen((p) => !p)}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#F3F4F6]"
        >
          {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          <span>Curriculum ({course.progressPercent ?? 0}%)</span>
        </button>
        <span className="text-xs text-[#C8A96A] truncate max-w-[180px]">
          {lessonDetail?.title || course.title}
        </span>
      </div>

      {/* Sidebar Desktop + Mobile Drawer */}
      <aside
        className={`${
          sidebarOpen ? 'block' : 'hidden'
        } lg:block w-full lg:w-[320px] xl:w-[340px] shrink-0 lg:border-r border-white/[0.08] lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)]`}
      >
        {sidebarContent}
      </aside>

      {/* Main Lesson Content */}
      <main className="flex-1 min-w-0 px-6 py-8 lg:px-12 lg:py-10 space-y-8 max-w-[980px]">
        {loadingLesson ? (
          <div className="space-y-4">
            <div className="aspect-video w-full bg-white/[0.04] rounded-lg animate-pulse" />
            <div className="h-8 w-2/3 bg-white/[0.05] rounded animate-pulse" />
          </div>
        ) : lessonError ? (
          <div className="bg-[#111317] border border-white/[0.08] rounded-lg p-10 text-center space-y-4">
            <Lock className="w-7 h-7 text-[#C8A96A] mx-auto" />
            <p className="text-sm text-[#E5E7EB]">{lessonError}</p>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'course', courseId })}
              className="px-5 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
            >
              View Enrollment Options
            </button>
          </div>
        ) : !lessonDetail ? (
          <div className="p-10 text-center text-sm text-[#8B92A0]">
            Select a lesson from the curriculum sidebar to begin.
          </div>
        ) : (
          <>
            {/* Video Player */}
            {embedInfo.kind === 'youtube' || embedInfo.kind === 'vimeo' ? (
              <div className="aspect-video w-full rounded-lg overflow-hidden border border-white/[0.1] bg-black">
                <iframe
                  src={embedInfo.embedUrl!}
                  title={lessonDetail.title}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : embedInfo.kind === 'upload' ? (
              <div className="aspect-video w-full rounded-lg overflow-hidden border border-white/[0.1] bg-black">
                <video
                  src={embedInfo.embedUrl!}
                  controls
                  onTimeUpdate={handleVideoTimeUpdate}
                  className="w-full h-full"
                />
              </div>
            ) : (
              <div className="rounded-lg border border-white/[0.08] bg-[#111317] px-6 py-8 flex items-center gap-4">
                <div className="w-10 h-10 rounded-md bg-[#1B1F27] flex items-center justify-center shrink-0">
                  <Play className="w-4 h-4 text-[#C8A96A]" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-[#F3F4F6]">Written Briefing Lesson</p>
                  <p className="text-xs text-[#8B92A0]">
                    No video stream is attached to this lesson yet. Administrators can attach a
                    YouTube/Vimeo link or upload a video anytime.
                  </p>
                </div>
              </div>
            )}

            {/* Header & Mark Complete */}
            <header className="pb-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2">
                {activeIdx >= 0 && (
                  <p className="font-mono text-xs text-[#C8A96A]">
                    Module {flatLessons[activeIdx].moduleNumber} ·{' '}
                    {flatLessons[activeIdx].moduleTitle}
                    {lessonDetail.durationLabel ? ` · ${lessonDetail.durationLabel}` : ''}
                  </p>
                )}
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F4F6]">
                  {lessonDetail.title}
                </h1>
                {lessonDetail.summary && (
                  <p className="text-sm leading-relaxed text-[#A1A7B3] max-w-2xl">
                    {lessonDetail.summary}
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={toggling}
                onClick={toggleCompleted}
                className={`inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lessonDetail.completed
                    ? 'bg-[#0F2C22] text-[#34D399] border border-[#34D399]/40'
                    : 'bg-[#C8A96A] text-[#0B0C0E] hover:bg-[#D9BC7E]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{lessonDetail.completed ? 'Completed' : 'Mark as Completed'}</span>
              </button>
            </header>

            {/* Written Lesson Content */}
            <article className="py-2">
              <SafeMarkdown content={lessonDetail.content || ''} />
            </article>

            {/* Chart Screenshots */}
            {attachedImages.length > 0 && (
              <section className="space-y-4 pt-6 border-t border-white/[0.08]">
                <h2 className="text-base font-semibold text-[#F3F4F6]">
                  Chart Screenshots &amp; Visual References
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {attachedImages.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setLightboxUrl(img.publicUrl)}
                      className="text-left group rounded-lg overflow-hidden border border-white/[0.08] bg-[#111317] cursor-pointer"
                    >
                      <img
                        src={img.publicUrl}
                        alt={img.title}
                        className="w-full aspect-[16/10] object-cover group-hover:opacity-90 transition-opacity"
                      />
                      <p className="px-3.5 py-2.5 text-xs text-[#C5CBD6] truncate">{img.title}</p>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Downloadable Resources */}
            {attachedFiles.length > 0 && (
              <section className="space-y-4 pt-6 border-t border-white/[0.08]">
                <h2 className="text-base font-semibold text-[#F3F4F6]">Lesson Downloads</h2>
                <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg bg-[#111317]">
                  {attachedFiles.map((file) => (
                    <div
                      key={file.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="w-4 h-4 text-[#C8A96A] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#F3F4F6] truncate">{file.title}</p>
                          <p className="font-mono text-[11px] text-[#8B92A0]">
                            {file.fileType.toUpperCase()} · {formatBytes(file.sizeBytes)}
                          </p>
                        </div>
                      </div>
                      <a
                        href={`${file.publicUrl}?download=1`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#C8A96A] border border-[#C8A96A]/40 rounded-md hover:bg-[#C8A96A]/10 shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </a>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Prev / Next Navigation */}
            <nav className="pt-8 border-t border-white/[0.08] flex items-center justify-between gap-4">
              {prevLesson ? (
                <button
                  type="button"
                  onClick={() => setActiveLessonId(prevLesson.id)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#E5E7EB] bg-[#15181E] border border-white/[0.1] hover:border-white/[0.25] rounded-md cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span className="truncate max-w-[180px] sm:max-w-[240px]">
                    {prevLesson.title}
                  </span>
                </button>
              ) : (
                <div />
              )}

              {nextLesson ? (
                <button
                  type="button"
                  onClick={() => setActiveLessonId(nextLesson.id)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] rounded-md cursor-pointer"
                >
                  <span className="truncate max-w-[180px] sm:max-w-[240px]">
                    Next: {nextLesson.title}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'dashboard' })}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#34D399] hover:opacity-90 rounded-md cursor-pointer"
                >
                  Finish &amp; Dashboard
                </button>
              )}
            </nav>
          </>
        )}
      </main>

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-6"
          onClick={() => setLightboxUrl(null)}
        >
          <img
            src={lightboxUrl}
            alt="Expanded chart screenshot"
            className="max-w-full max-h-[85vh] object-contain rounded-lg border border-white/[0.15]"
          />
        </div>
      )}
    </div>
  );
};
