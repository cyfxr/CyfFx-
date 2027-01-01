import React from 'react';
import { Menu, X } from 'lucide-react';
import type { AppRoute, UserProfile } from '../lib/types.ts';

interface NavbarProps {
  route: AppRoute;
  user: UserProfile | null;
  onNavigate: (route: AppRoute) => void;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ route, user, onNavigate, onSignOut }) => {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const navigate = (next: AppRoute) => {
    setMobileOpen(false);
    onNavigate(next);
  };

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b ${
      active
        ? 'text-[#F3F4F6] border-[#C8A96A]'
        : 'text-[#A1A7B3] border-transparent hover:text-[#F3F4F6]'
    }`;

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0B0C0E]/92 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => navigate({ page: 'home' })}
          className="font-display text-lg font-bold tracking-[0.12em] text-[#F3F4F6] whitespace-nowrap shrink-0 hover:text-[#C8A96A] transition-colors cursor-pointer"
        >
          CYF FX
        </button>

        {/* Zone 2: 4–5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary Navigation">
          <button
            type="button"
            onClick={() => navigate({ page: 'courses' })}
            className={navLinkClass(route.page === 'courses' || route.page === 'course')}
          >
            Courses
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'resources' })}
            className={navLinkClass(route.page === 'resources')}
          >
            Resources
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'about' })}
            className={navLinkClass(route.page === 'about')}
          >
            About
          </button>
          {user && (
            <button
              type="button"
              onClick={() => navigate({ page: 'dashboard' })}
              className={navLinkClass(route.page === 'dashboard' || route.page === 'profile')}
            >
              Dashboard
            </button>
          )}
          {user?.role === 'admin' ? (
            <button
              type="button"
              onClick={() => navigate({ page: 'admin', section: 'overview' })}
              className={navLinkClass(route.page === 'admin')}
            >
              Admin
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate({ page: 'contact' })}
              className={navLinkClass(route.page === 'contact')}
            >
              Contact
            </button>
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() =>
                navigate(
                  route.page === 'dashboard'
                    ? { page: 'profile' }
                    : { page: 'dashboard' },
                )
              }
              className="hidden md:inline-flex items-center px-4 py-2 text-xs font-semibold tracking-wide text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {route.page === 'dashboard' ? 'Account' : 'Open Academy'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate({ page: 'auth', mode: 'login' })}
              className="hidden md:inline-flex items-center px-4 py-2 text-xs font-semibold tracking-wide text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Join Masterclass
            </button>
          )}

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-[#F3F4F6] hover:text-[#C8A96A] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#111317] border-b border-white/[0.08] px-6 py-5 space-y-1">
          {[
            { label: 'Home', target: { page: 'home' } as AppRoute },
            { label: 'Courses', target: { page: 'courses' } as AppRoute },
            { label: 'About CYF FX', target: { page: 'about' } as AppRoute },
            { label: 'Contact & Support', target: { page: 'contact' } as AppRoute },
            ...(user
              ? [
                  { label: 'Student Dashboard', target: { page: 'dashboard' } as AppRoute },
                  { label: 'Profile & Security', target: { page: 'profile' } as AppRoute },
                ]
              : []),
            ...(user?.role === 'admin'
              ? [{ label: 'Administrator Dashboard', target: { page: 'admin', section: 'overview' } as AppRoute }]
              : []),
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate(item.target)}
              className="w-full text-left py-3 text-[15px] font-medium text-[#E5E7EB] border-b border-white/[0.05] last:border-b-0"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-4">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignOut();
                }}
                className="w-full py-3 text-sm font-semibold text-[#F3F4F6] bg-[#1B1F27] border border-white/[0.1] rounded-md"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate({ page: 'auth', mode: 'register' })}
                className="w-full py-3 text-sm font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md"
              >
                Join the Masterclass
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
