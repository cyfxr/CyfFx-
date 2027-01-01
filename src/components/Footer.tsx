import React from 'react';
import type { AppRoute, SiteSettingsMap } from '../lib/types.ts';
import { sanitizeExternalUrl } from '../lib/validation.ts';

interface FooterProps {
  settings: Partial<SiteSettingsMap>;
  onNavigate: (route: AppRoute) => void;
}

export const Footer: React.FC<FooterProps> = ({ settings, onNavigate }) => {
  const email = settings.contactEmail || 'admissions@cyffx.com';
  const location = settings.contactLocation || 'London, United Kingdom · Global Online Academy';
  const disclaimer =
    settings.riskDisclaimer ||
    'CYF FX provides educational content strictly for learning purposes and does not offer personalised financial advice or guaranteed trading returns. Trading leveraged forex involves significant risk of capital loss.';

  const socials = [
    { label: 'Instagram', url: sanitizeExternalUrl(settings.instagramUrl || '') },
    { label: 'YouTube', url: sanitizeExternalUrl(settings.youtubeUrl || '') },
    { label: 'Telegram', url: sanitizeExternalUrl(settings.telegramUrl || '') },
    { label: 'X', url: sanitizeExternalUrl(settings.twitterUrl || '') },
  ].filter((s) => Boolean(s.url));

  return (
    <footer className="bg-[#090A0C] border-t border-white/[0.08] text-[#A1A7B3]">
      <div className="max-w-[1280px] mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-12 border-b border-white/[0.06]">
          <div className="md:col-span-5 space-y-4">
            <div className="font-display text-xl font-bold tracking-[0.12em] text-[#F3F4F6]">
              CYF FX
            </div>
            <p className="text-sm leading-relaxed text-[#8B92A0] max-w-sm">
              Master the markets. Build your edge. Structured forex trading education focused on
              market structure, risk discipline, and independent execution.
            </p>
            <div className="pt-1 text-xs text-[#8B92A0] space-y-1">
              <p>{email}</p>
              <p>{location}</p>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-[#F3F4F6]">Academy</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button onClick={() => onNavigate({ page: 'courses' })} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
                  Courses
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate({ page: 'about' })} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
                  About CYF FX
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate({ page: 'contact' })} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
                  Contact &amp; Support
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate({ page: 'auth', mode: 'login' })} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
                  Student Portal
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-[#F3F4F6]">Legal &amp; Compliance</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button onClick={() => onNavigate({ page: 'disclaimer' })} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
                  Trading Risk Disclaimer
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate({ page: 'terms' })} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
                  Terms &amp; Conditions
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate({ page: 'privacy' })} className="hover:text-[#F3F4F6] transition-colors cursor-pointer">
                  Privacy Policy
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-[#F3F4F6]">Channels</h3>
            <ul className="space-y-2.5 text-sm">
              {socials.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#C8A96A] transition-colors"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-8 space-y-4">
          <p className="text-xs leading-relaxed text-[#6E7582] max-w-[100ch]">
            <span className="font-semibold text-[#A1A7B3]">Risk Disclaimer:</span> {disclaimer}
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6E7582]">
            <p>© {new Date().getFullYear()} CYF FX Trading Academy. All rights reserved.</p>
            <p>Educational programme only · Not financial advice</p>
          </div>
        </div>
      </div>
    </footer>
  );
};
