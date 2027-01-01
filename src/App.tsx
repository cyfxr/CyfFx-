import React from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, authFetch, logOut } from './lib/firebase.ts';
import type {
  AppRoute,
  CourseItem,
  SiteSettingsMap,
  TestimonialItem,
  UserProfile,
} from './lib/types.ts';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { CoursesPage, CourseDetailPage } from './components/CoursesAndDetail.tsx';
import { AuthPage, ProfilePage } from './components/AuthAndProfile.tsx';
import { StudentDashboard } from './components/StudentDashboard.tsx';
import { MasterclassPlayer } from './components/MasterclassPlayer.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { ResourcesPage } from './components/ResourcesPage.tsx';
import { AboutPage, ContactPage, LegalPage } from './components/StaticPages.tsx';

function routeToHash(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return '#/';
    case 'courses':
      return '#/courses';
    case 'course':
      return `#/courses/${route.courseId}`;
    case 'learn':
      return route.lessonId
        ? `#/learn/${route.courseId}/${route.lessonId}`
        : `#/learn/${route.courseId}`;
    case 'auth':
      return route.mode ? `#/auth/${route.mode}` : '#/auth/login';
    case 'dashboard':
      return route.tab && route.tab !== 'overview' ? `#/dashboard/${route.tab}` : '#/dashboard';
    case 'resources':
      return '#/resources';
    case 'profile':
      return '#/profile';
    case 'about':
      return '#/about';
    case 'contact':
      return '#/contact';
    case 'privacy':
      return '#/privacy';
    case 'terms':
      return '#/terms';
    case 'disclaimer':
      return '#/disclaimer';
    case 'admin':
      return route.section && route.section !== 'overview'
        ? `#/admin/${route.section}`
        : '#/admin';
  }
}

function hashToRoute(hash: string): AppRoute {
  const clean = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (clean.length === 0) return { page: 'home' };
  const [first, second, third] = clean;

  if (first === 'courses') {
    const id = Number.parseInt(second || '', 10);
    return Number.isFinite(id) && id > 0 ? { page: 'course', courseId: id } : { page: 'courses' };
  }
  if (first === 'learn') {
    const courseId = Number.parseInt(second || '', 10);
    const lessonId = Number.parseInt(third || '', 10);
    if (Number.isFinite(courseId) && courseId > 0) {
      return {
        page: 'learn',
        courseId,
        lessonId: Number.isFinite(lessonId) && lessonId > 0 ? lessonId : undefined,
      };
    }
    return { page: 'courses' };
  }
  if (first === 'auth') {
    if (second === 'register' || second === 'reset' || second === 'login') {
      return { page: 'auth', mode: second };
    }
    return { page: 'auth', mode: 'login' };
  }
  if (first === 'dashboard') {
    if (second === 'journal' || second === 'calendar' || second === 'resources') {
      return { page: 'dashboard', tab: second };
    }
    return { page: 'dashboard', tab: 'overview' };
  }
  if (first === 'resources') return { page: 'resources' };
  if (first === 'profile') return { page: 'profile' };
  if (first === 'about') return { page: 'about' };
  if (first === 'contact') return { page: 'contact' };
  if (first === 'privacy') return { page: 'privacy' };
  if (first === 'terms') return { page: 'terms' };
  if (first === 'disclaimer') return { page: 'disclaimer' };
  if (first === 'admin') {
    return {
      page: 'admin',
      section: (second as AppRoute & { page: 'admin' } extends { section?: infer S } ? S : never) || 'overview',
    };
  }
  return { page: 'home' };
}

export default function App() {
  const [route, setRoute] = React.useState<AppRoute>(() => hashToRoute(window.location.hash));
  const [user, setUser] = React.useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = React.useState(false);

  const [courses, setCourses] = React.useState<CourseItem[]>([]);
  const [testimonials, setTestimonials] = React.useState<TestimonialItem[]>([]);
  const [settings, setSettings] = React.useState<Partial<SiteSettingsMap>>({});

  const navigate = React.useCallback((next: AppRoute) => {
    setRoute(next);
    const nextHash = routeToHash(next);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  React.useEffect(() => {
    const onHash = () => setRoute(hashToRoute(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const loadCatalog = React.useCallback(async () => {
    try {
      const res = auth.currentUser
        ? await authFetch('/api/public/catalog')
        : await fetch('/api/public/catalog');
      if (!res.ok) return;
      const data = await res.json();
      setCourses(data.courses || []);
      setTestimonials(data.testimonials || []);
      setSettings(data.settings || {});
    } catch {
      // keep previous state on transient failure
    }
  }, []);

  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setAuthReady(true);
        await loadCatalog();
        return;
      }

      try {
        const res = await authFetch('/api/me');
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        } else {
          setUser(null);
        }
      } catch {
        setUser(null);
      } finally {
        setAuthReady(true);
        await loadCatalog();
      }
    });

    return () => unsubscribe();
  }, [loadCatalog]);

  const handleSignOut = async () => {
    await logOut();
    setUser(null);
    navigate({ page: 'home' });
  };

  const hideFooter = route.page === 'learn' || route.page === 'admin';

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0C0E] text-[#F3F4F6]">
      <Navbar route={route} user={user} onNavigate={navigate} onSignOut={handleSignOut} />

      <div className="flex-1">
        {route.page === 'home' && (
          <LandingPage
            courses={courses}
            testimonials={testimonials}
            settings={settings}
            onNavigate={navigate}
          />
        )}

        {route.page === 'courses' && (
          <CoursesPage courses={courses} onNavigate={navigate} />
        )}

        {route.page === 'course' && (
          <CourseDetailPage
            courseId={route.courseId}
            user={user}
            onNavigate={navigate}
            onRefreshCatalog={loadCatalog}
          />
        )}

        {route.page === 'learn' && (
          <MasterclassPlayer
            courseId={route.courseId}
            initialLessonId={route.lessonId}
            user={user}
            onNavigate={navigate}
          />
        )}

        {route.page === 'resources' && (
          <ResourcesPage user={user} onNavigate={navigate} />
        )}

        {route.page === 'about' && <AboutPage onNavigate={navigate} />}

        {route.page === 'contact' && <ContactPage settings={settings} />}

        {(route.page === 'privacy' || route.page === 'terms' || route.page === 'disclaimer') && (
          <LegalPage kind={route.page} settings={settings} onNavigate={navigate} />
        )}

        {route.page === 'auth' && (
          <AuthPage
            initialMode={route.mode || 'login'}
            onNavigate={navigate}
            onSuccess={async () => {
              const res = await authFetch('/api/me');
              if (res.ok) {
                const data = await res.json();
                setUser(data.user);
                await loadCatalog();
                if (data.user.role === 'admin') {
                  navigate({ page: 'admin', section: 'overview' });
                } else {
                  navigate({ page: 'dashboard', tab: 'overview' });
                }
              }
            }}
          />
        )}

        {route.page === 'dashboard' &&
          (!authReady ? (
            <div className="py-24 text-center text-sm text-[#8B92A0]">Checking session...</div>
          ) : user ? (
            <StudentDashboard
              user={user}
              initialTab={route.tab || 'overview'}
              onNavigate={navigate}
            />
          ) : (
            <AuthPage
              initialMode="login"
              onNavigate={navigate}
              onSuccess={() => navigate({ page: 'dashboard', tab: 'overview' })}
            />
          ))}

        {route.page === 'profile' &&
          (user ? (
            <ProfilePage
              user={user}
              onUserUpdated={(u) => setUser(u)}
              onSignOut={handleSignOut}
              onNavigate={navigate}
            />
          ) : (
            <AuthPage
              initialMode="login"
              onNavigate={navigate}
              onSuccess={() => navigate({ page: 'profile' })}
            />
          ))}

        {route.page === 'admin' &&
          (!authReady ? (
            <div className="py-24 text-center text-sm text-[#8B92A0]">Verifying administrator access...</div>
          ) : user?.role === 'admin' ? (
            <AdminDashboard
              initialSection={route.section || 'overview'}
              onNavigate={navigate}
              onSignOut={handleSignOut}
              onRefreshCatalog={loadCatalog}
            />
          ) : (
            <main className="max-w-lg mx-auto px-6 py-24 text-center space-y-4">
              <h1 className="text-2xl font-bold text-[#F3F4F6]">Administrator Access Required</h1>
              <p className="text-sm text-[#A1A7B3]">
                This dashboard is restricted to authorised CYF FX administrators. Please sign in
                with your administrator account.
              </p>
              <button
                type="button"
                onClick={() => navigate({ page: user ? 'dashboard' : 'auth', mode: 'login' })}
                className="px-6 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
              >
                {user ? 'Go to Student Dashboard' : 'Sign In'}
              </button>
            </main>
          ))}
      </div>

      {!hideFooter && <Footer settings={settings} onNavigate={navigate} />}
    </div>
  );
}
