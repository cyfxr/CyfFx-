import React from 'react';
import {
  Search,
  ArrowLeft,
  PlayCircle,
  Lock,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { AppRoute, CourseItem, UserProfile } from '../lib/types.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface SearchResultLesson {
  id: number;
  courseId: number;
  title: string;
  summary: string;
  durationLabel: string;
  courseTitle: string;
  moduleNumber: string;
  moduleTitle: string;
}

export const CoursesPage: React.FC<{
  courses: CourseItem[];
  onNavigate: (route: AppRoute) => void;
}> = ({ courses, onNavigate }) => {
  const [category, setCategory] = React.useState('All');
  const [query, setQuery] = React.useState('');
  const [lessonHits, setLessonHits] = React.useState<SearchResultLesson[]>([]);
  const [searching, setSearching] = React.useState(false);

  const categories = React.useMemo(() => {
    const unique = new Set(courses.map((c) => c.category));
    return ['All', ...unique];
  }, [courses]);

  React.useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setLessonHits([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        setLessonHits(data.lessons || []);
      } catch {
        setLessonHits([]);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const filteredCourses = courses.filter((c) => {
    const catOk = category === 'All' || c.category === category;
    const q = query.trim().toLowerCase();
    const qOk =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q);
    return catOk && qOk;
  });

  return (
    <main className="max-w-[1280px] mx-auto px-6 py-14 space-y-10">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-white/[0.08]">
        <div className="space-y-2 max-w-xl">
          <p className="text-xs font-medium tracking-wider text-[#C8A96A]">Academy Library</p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#F3F4F6]">
            Courses &amp; Curriculum
          </h1>
          <p className="text-sm text-[#A1A7B3]">
            Search courses and individual lessons across the CYF FX masterclass archive.
          </p>
        </div>

        <div className="relative w-full lg:w-[340px]">
          <Search className="w-4 h-4 text-[#6E7582] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses or lessons..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#111317] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
          />
        </div>
      </header>

      {/* Interactive Category Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat
                ? 'bg-[#C8A96A] text-[#0B0C0E] font-semibold'
                : 'bg-[#111317] text-[#A1A7B3] border border-white/[0.08] hover:text-[#F3F4F6]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Matching Courses */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
        {filteredCourses.map((course) => (
          <article
            key={course.id}
            onClick={() => onNavigate({ page: 'course', courseId: course.id })}
            className="group bg-[#111317] border border-white/[0.08] hover:border-[#C8A96A]/50 rounded-lg overflow-hidden flex flex-col cursor-pointer transition-colors"
          >
            <ImageWithFallback
              src={course.thumbnailUrl}
              alt={course.title}
              aspectClassName="aspect-[4/3]"
              fallbackTitle={course.title}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
            <div className="p-6 flex flex-col flex-1 justify-between space-y-5">
              <div className="space-y-2">
                <p className="text-xs text-[#8B92A0]">
                  {course.category} · {course.level}
                </p>
                <h2 className="text-lg font-semibold text-[#F3F4F6] group-hover:text-[#C8A96A] transition-colors">
                  {course.title}
                </h2>
                <p className="text-sm text-[#A1A7B3] leading-relaxed line-clamp-2">
                  {course.description}
                </p>
              </div>
              <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs text-[#8B92A0] tabular-nums">
                <span>
                  {course.moduleCount ?? 0} modules · {course.lessonCount ?? 0} lessons
                </span>
                <span className="text-[#C8A96A] font-medium">
                  {course.isEnrolled ? `${course.progressPercent ?? 0}% complete` : 'View syllabus'}
                </span>
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* Matching Lessons when searching */}
      {query.trim().length >= 2 && (
        <section className="pt-6 border-t border-white/[0.08] space-y-4">
          <h2 className="text-lg font-semibold text-[#F3F4F6]">
            {searching ? 'Searching lessons...' : `Matching Lessons (${lessonHits.length})`}
          </h2>
          {lessonHits.length > 0 && (
            <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg bg-[#111317]">
              {lessonHits.map((hit) => (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() =>
                    onNavigate({ page: 'learn', courseId: hit.courseId, lessonId: hit.id })
                  }
                  className="w-full p-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs text-[#C8A96A]">
                      {hit.courseTitle} · Module {hit.moduleNumber}: {hit.moduleTitle}
                    </p>
                    <p className="text-sm font-medium text-[#F3F4F6] truncate">{hit.title}</p>
                    {hit.summary && (
                      <p className="text-xs text-[#8B92A0] truncate">{hit.summary}</p>
                    )}
                  </div>
                  <span className="font-mono text-xs text-[#8B92A0] shrink-0">
                    {hit.durationLabel || 'Lesson'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
};

export const CourseDetailPage: React.FC<{
  courseId: number;
  user: UserProfile | null;
  onNavigate: (route: AppRoute) => void;
  onRefreshCatalog: () => void;
}> = ({ courseId, user, onNavigate, onRefreshCatalog }) => {
  const [course, setCourse] = React.useState<CourseItem | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [enrolling, setEnrolling] = React.useState(false);
  const [error, setError] = React.useState('');

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = user
        ? await authFetch(`/api/public/courses/${courseId}`)
        : await fetch(`/api/public/courses/${courseId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Course not found.');
      setCourse(data.course);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load course.');
    } finally {
      setLoading(false);
    }
  }, [courseId, user]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleEnrollOrStart = async () => {
    if (!course) return;
    if (!user) {
      onNavigate({ page: 'auth', mode: 'register' });
      return;
    }
    if (course.isEnrolled) {
      const firstLesson = course.modules?.[0]?.lessons?.[0];
      onNavigate({ page: 'learn', courseId: course.id, lessonId: firstLesson?.id });
      return;
    }

    setEnrolling(true);
    setError('');
    try {
      const res = await authFetch('/api/me/enroll', {
        method: 'POST',
        body: JSON.stringify({ courseId: course.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not enroll.');
      await load();
      onRefreshCatalog();
      const firstLesson = course.modules?.[0]?.lessons?.[0];
      onNavigate({ page: 'learn', courseId: course.id, lessonId: firstLesson?.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enrollment failed.');
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return (
      <main className="max-w-[1100px] mx-auto px-6 py-16 space-y-6">
        <div className="h-8 w-48 bg-white/[0.05] rounded animate-pulse" />
        <div className="h-64 w-full bg-white/[0.04] rounded-lg animate-pulse" />
      </main>
    );
  }

  if (!course) {
    return (
      <main className="max-w-[1100px] mx-auto px-6 py-20 text-center space-y-4">
        <p className="text-base text-[#FCA5A5]">{error || 'Course not found.'}</p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'courses' })}
          className="px-5 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
        >
          Back to Courses
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-[1160px] mx-auto px-6 py-14 space-y-12">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'courses' })}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#A1A7B3] hover:text-[#F3F4F6] cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        All Courses
      </button>

      {error && (
        <p className="text-xs text-[#FCA5A5] bg-[#3B181C]/60 border border-[#F87171]/30 p-3.5 rounded-md">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
          <p className="text-xs text-[#C8A96A]">
            {course.category} · {course.level} · {course.moduleCount ?? 0} modules ·{' '}
            {course.lessonCount ?? 0} lessons
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#F3F4F6]">
            {course.title}
          </h1>
          <p className="text-base leading-relaxed text-[#A1A7B3]">{course.description}</p>

          {course.isEnrolled && (
            <div className="space-y-1.5 max-w-sm pt-2">
              <div className="flex items-center justify-between text-xs text-[#A1A7B3] tabular-nums">
                <span>Your Progress</span>
                <span className="font-mono text-[#C8A96A]">{course.progressPercent ?? 0}%</span>
              </div>
              <div className="h-1.5 bg-[#1B1F27] rounded-full overflow-hidden">
                <div
                  style={{ width: `${course.progressPercent ?? 0}%` }}
                  className="h-full bg-[#C8A96A]"
                />
              </div>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              disabled={enrolling}
              onClick={handleEnrollOrStart}
              className="inline-flex items-center gap-2 px-7 py-3 text-sm font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>
                {enrolling
                  ? 'Enrolling...'
                  : course.isEnrolled
                    ? 'Continue Learning'
                    : user
                      ? 'Enroll in Course'
                      : 'Sign In to Enroll'}
              </span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="h-full rounded-lg overflow-hidden border border-white/[0.1]">
            <ImageWithFallback
              src={course.thumbnailUrl}
              alt={course.title}
              aspectClassName="aspect-[4/3] lg:h-full"
              fallbackTitle={course.title}
            />
          </div>
        </div>
      </div>

      {/* Syllabus */}
      <section className="space-y-6 pt-8 border-t border-white/[0.08]">
        <h2 className="text-2xl font-bold tracking-tight text-[#F3F4F6]">Course Syllabus</h2>

        <div className="space-y-5">
          {(course.modules || []).map((mod) => (
            <div
              key={mod.id}
              className="bg-[#111317] border border-white/[0.08] rounded-lg overflow-hidden"
            >
              <div className="px-6 py-4 bg-[#15181E] border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-[#C8A96A]">
                    Module {mod.moduleNumber}
                  </span>
                  <h3 className="text-base font-semibold text-[#F3F4F6] mt-0.5">{mod.title}</h3>
                </div>
                <span className="text-xs text-[#8B92A0] tabular-nums">
                  {mod.lessons.length} lesson{mod.lessons.length === 1 ? '' : 's'}
                </span>
              </div>
              <ul className="divide-y divide-white/[0.05]">
                {mod.lessons.map((lesson) => {
                  const unlocked = course.isEnrolled || lesson.isFreePreview;
                  return (
                    <li key={lesson.id}>
                      <button
                        type="button"
                        disabled={!unlocked}
                        onClick={() =>
                          onNavigate({ page: 'learn', courseId: course.id, lessonId: lesson.id })
                        }
                        className={`w-full px-6 py-3.5 flex items-center justify-between gap-4 text-left transition-colors ${
                          unlocked
                            ? 'hover:bg-white/[0.03] cursor-pointer'
                            : 'opacity-70 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {lesson.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" />
                          ) : unlocked ? (
                            <PlayCircle className="w-4 h-4 text-[#C8A96A] shrink-0" />
                          ) : (
                            <Lock className="w-4 h-4 text-[#6E7582] shrink-0" />
                          )}
                          <span className="text-sm text-[#E5E7EB] truncate">{lesson.title}</span>
                          {lesson.isFreePreview && !course.isEnrolled && (
                            <span className="text-[11px] text-[#C8A96A] shrink-0">Preview</span>
                          )}
                        </div>
                        <span className="font-mono text-xs text-[#8B92A0] tabular-nums shrink-0">
                          {lesson.durationLabel || '—'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
};
