import React from 'react';
import { ArrowLeft, Mail, MapPin, CheckCircle2, AlertCircle } from 'lucide-react';
import type { AppRoute, SiteSettingsMap } from '../lib/types.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

const ABOUT_IMG = '/src/assets/images/about_academy_1798822937078.jpg';

export const AboutPage: React.FC<{ onNavigate: (route: AppRoute) => void }> = ({ onNavigate }) => {
  return (
    <main className="max-w-[1160px] mx-auto px-6 py-16 space-y-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
          <p className="text-xs font-medium tracking-wider text-[#C8A96A]">About CYF FX</p>
          <h1 className="text-4xl lg:text-[46px] font-bold tracking-tight leading-[1.08] text-[#F3F4F6]">
            Built for traders who treat the market as a craft.
          </h1>
          <p className="text-base leading-relaxed text-[#A1A7B3] max-w-xl">
            CYF FX is an international forex trading academy created to strip away noise,
            shortcuts, and indicator clutter. Every lesson follows a logical progression—from
            understanding liquidity mechanics and currency pair behaviour to building a testable
            playbook grounded in capital preservation.
          </p>
          <div className="pt-2 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'courses' })}
              className="px-6 py-3 text-sm font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] rounded-md transition-colors cursor-pointer"
            >
              Explore Curriculum
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'contact' })}
              className="px-6 py-3 text-sm font-medium text-[#F3F4F6] border border-white/[0.15] hover:border-white/[0.3] rounded-md transition-colors cursor-pointer"
            >
              Contact Academy
            </button>
          </div>
        </div>
        <div className="lg:col-span-6">
          <div className="h-full rounded-lg overflow-hidden border border-white/[0.08]">
            <ImageWithFallback
              src={ABOUT_IMG}
              alt="CYF FX private financial research room"
              aspectClassName="aspect-[4/3] lg:h-full"
              fallbackTitle="CYF FX Research Library"
            />
          </div>
        </div>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-10 pt-12 border-t border-white/[0.08]">
        <div className="space-y-3">
          <p className="font-mono text-xs text-[#C8A96A] tabular-nums">01</p>
          <h2 className="text-xl font-semibold text-[#F3F4F6]">Structured Progression</h2>
          <p className="text-sm leading-relaxed text-[#A1A7B3]">
            Six deliberate modules eliminate fragmented guesswork by sequencing foundations,
            structure, institutional concepts, strategy rules, risk math, and live review.
          </p>
        </div>
        <div className="space-y-3">
          <p className="font-mono text-xs text-[#C8A96A] tabular-nums">02</p>
          <h2 className="text-xl font-semibold text-[#F3F4F6]">Risk Before Return</h2>
          <p className="text-sm leading-relaxed text-[#A1A7B3]">
            Longevity determines compounding. Students learn fixed-fractional position sizing,
            objective invalidation placement, and hard drawdown circuit breakers.
          </p>
        </div>
        <div className="space-y-3">
          <p className="font-mono text-xs text-[#C8A96A] tabular-nums">03</p>
          <h2 className="text-xl font-semibold text-[#F3F4F6]">Independent Execution</h2>
          <p className="text-sm leading-relaxed text-[#A1A7B3]">
            Our goal is never to make students dependent on copied signals. We train repeatable
            analysis, journaling discipline, and independent decision-making.
          </p>
        </div>
      </section>
    </main>
  );
};

export const ContactPage: React.FC<{
  settings: Partial<SiteSettingsMap>;
}> = ({ settings }) => {
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [subject, setSubject] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');
  const [sent, setSent] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit inquiry.');
      }
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-[1160px] mx-auto px-6 py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-14">
        <div className="lg:col-span-5 space-y-6">
          <p className="text-xs font-medium tracking-wider text-[#C8A96A]">Contact &amp; Support</p>
          <h1 className="text-4xl font-bold tracking-tight text-[#F3F4F6]">
            Speak with the CYF FX team.
          </h1>
          <p className="text-base leading-relaxed text-[#A1A7B3]">
            Have questions about curriculum structure, student account access, or enrollment?
            Submit a message and it will be delivered directly to our administrator inbox.
          </p>
          <div className="pt-4 space-y-4 border-t border-white/[0.08] text-sm text-[#C5CBD6]">
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#C8A96A] mt-0.5 shrink-0" />
              <span>{settings.contactEmail || 'admissions@cyffx.com'}</span>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#C8A96A] mt-0.5 shrink-0" />
              <span>{settings.contactLocation || 'London, United Kingdom · Global Online Academy'}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="bg-[#111317] border border-white/[0.08] rounded-lg p-7 sm:p-8">
            {sent ? (
              <div className="py-10 text-center space-y-4">
                <CheckCircle2 className="w-10 h-10 text-[#34D399] mx-auto" />
                <h2 className="text-xl font-semibold text-[#F3F4F6]">Message Received</h2>
                <p className="text-sm text-[#A1A7B3] max-w-md mx-auto">
                  Thank you for contacting CYF FX. Our team has recorded your inquiry and will
                  respond via email.
                </p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="mt-2 px-5 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {error && (
                  <div className="flex items-start gap-2.5 p-3.5 text-sm text-[#FCA5A5] bg-[#3B181C]/60 border border-[#F87171]/30 rounded-md">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#A1A7B3]" htmlFor="contact-name">
                      Full Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
                      placeholder="Your full name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#A1A7B3]" htmlFor="contact-email">
                      Email Address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
                      placeholder="you@example.com"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#A1A7B3]" htmlFor="contact-subject">
                    Subject
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
                    placeholder="Curriculum question or account support"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#A1A7B3]" htmlFor="contact-message">
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={5}
                    minLength={10}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A] resize-y"
                    placeholder="How can we help?"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-7 py-3 text-sm font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  {submitting ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};

export const LegalPage: React.FC<{
  kind: 'privacy' | 'terms' | 'disclaimer';
  settings: Partial<SiteSettingsMap>;
  onNavigate: (route: AppRoute) => void;
}> = ({ kind, settings, onNavigate }) => {
  const titleMap = {
    privacy: 'Privacy Policy',
    terms: 'Terms & Conditions',
    disclaimer: 'Trading Risk Disclaimer',
  };

  return (
    <main className="max-w-[820px] mx-auto px-6 py-16 space-y-8">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'home' })}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#A1A7B3] hover:text-[#F3F4F6] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to home
      </button>

      <header className="space-y-2 pb-6 border-b border-white/[0.08]">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#F3F4F6]">
          {titleMap[kind]}
        </h1>
        <p className="text-xs text-[#6E7582]">CYF FX Trading Academy · Updated 2027</p>
      </header>

      <div className="space-y-6 text-[15px] leading-[1.75] text-[#C5CBD6]">
        {kind === 'disclaimer' && (
          <>
            <p className="text-[#F3F4F6] font-medium">
              {settings.riskDisclaimer ||
                'CYF FX provides educational content strictly for informational and learning purposes. Nothing on this platform constitutes personalised financial advice or guaranteed trading returns.'}
            </p>
            <p>
              Trading foreign exchange (forex), contracts for difference (CFDs), and leveraged
              financial markets involves a high level of risk and may not be suitable for all
              individuals. Leverage amplifies both potential gains and potential losses. You could
              lose some or all of your initial capital.
            </p>
            <p>
              All chart markups, case studies, historical backtesting examples, and educational
              walkthroughs presented inside CYF FX lessons illustrate market concepts only and do
              not constitute signals, solicitations, or live investment recommendations.
            </p>
            <p>
              Before placing live market capital at risk, ensure you fully understand the risks
              involved, practise rigorously in simulated environments, and seek independent advice
              from a qualified, regulated financial adviser where appropriate.
            </p>
          </>
        )}

        {kind === 'privacy' && (
          <>
            <p>
              CYF FX collects only the account information necessary to deliver course access,
              preserve learning progress, and communicate important academy announcements. This
              includes your name, email address, authentication identifier, profile bio, course
              enrollments, and lesson completion history.
            </p>
            <p>
              Authentication is managed through industry-standard secure identity services. We
              never sell, rent, or trade student personal data with third-party advertisers or
              brokerages.
            </p>
            <p>
              You may update your profile details at any time from your account settings or request
              account deletion by contacting {settings.contactEmail || 'admissions@cyffx.com'}.
            </p>
          </>
        )}

        {kind === 'terms' && (
          <>
            <p>
              Access to CYF FX educational courses, videos, PDFs, chart screenshots, and written
              materials is granted strictly for your personal, non-commercial study. Redistributing,
              recording, reselling, or sharing login credentials or downloadable materials is
              prohibited and may result in account suspension.
            </p>
            <p>
              Administrators reserve the right to update, reorganise, add, or retire curriculum
              modules and lessons to keep the educational programme accurate and current.
            </p>
            <p>
              By creating an account or accessing any course material, you acknowledge that you have
              read and agreed to the CYF FX Trading Risk Disclaimer and understand that all market
              decisions remain solely your responsibility.
            </p>
          </>
        )}
      </div>
    </main>
  );
};
