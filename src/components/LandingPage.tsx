import React from 'react';
import { ArrowRight, ChevronDown, BookOpen, ShieldCheck, LineChart, Layers } from 'lucide-react';
import type { AppRoute, CourseItem, SiteSettingsMap, TestimonialItem } from '../lib/types.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

const HERO_IMG = '/src/assets/images/hero_trading_desk_1798822937350.jpg';
const ABOUT_IMG = '/src/assets/images/about_academy_1798822937078.jpg';

const FAQ_ITEMS = [
  {
    q: 'Is CYF FX suitable for complete beginners?',
    a: 'Yes. Module 01 begins with core forex market foundations—currency pairs, pips, lots, spreads, and trading sessions—before progressing systematically into technical structure, advanced concepts, and risk management.',
  },
  {
    q: 'Do you provide trading signals or guaranteed profits?',
    a: 'No. CYF FX is strictly an educational academy. We teach repeatable analysis frameworks, risk control, and independent execution so you can build your own verifiable edge. Trading involves substantial risk and returns are never guaranteed.',
  },
  {
    q: 'How is my learning progress saved?',
    a: 'Every lesson completion, video playback position, enrolled course, and trade journal entry is saved automatically to your personal CYF FX account so you can continue where you stopped across sessions.',
  },
  {
    q: 'Are downloadable study resources included?',
    a: 'Yes. Administrators attach downloadable PDFs, checklists, and chart screenshots directly inside modules and lessons, alongside the interactive economic calendar, position size calculator, and personal trade journal.',
  },
  {
    q: 'Can the academy curriculum be updated over time?',
    a: 'Yes. New lessons, case studies, video walkthroughs, and announcements published by the CYF FX administrator appear automatically inside the student dashboard and course player.',
  },
];

interface LandingPageProps {
  courses: CourseItem[];
  testimonials: TestimonialItem[];
  settings: Partial<SiteSettingsMap>;
  onNavigate: (route: AppRoute) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  courses,
  testimonials,
  settings,
  onNavigate,
}) => {
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);
  const flagship = courses[0];
  const flagshipModules = flagship?.modules || [];

  return (
    <main className="bg-[#0B0C0E] text-[#F3F4F6]">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="max-w-[1280px] mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-7">
            <p className="text-xs font-medium tracking-[0.14em] text-[#C8A96A]">
              International Forex Trading Academy
            </p>
            <h1 className="font-display text-[clamp(2.35rem,4.4vw,3.9rem)] font-bold tracking-tight leading-[1.04] text-[#F3F4F6]">
              Master the Markets. Build Your Edge.
            </h1>
            <p className="text-base sm:text-[17px] leading-[1.68] text-[#A1A7B3] max-w-[56ch]">
              {settings.heroDescription ||
                'A disciplined, structured forex trading masterclass designed to take you from core market mechanics to institutional execution, risk preservation, and live chart fluency.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'auth', mode: 'register' })}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Join the Masterclass</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'courses' })}
                className="inline-flex items-center px-6 py-3.5 text-sm font-medium text-[#F3F4F6] border border-white/[0.16] hover:border-white/[0.34] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Courses
              </button>
            </div>
            <p className="text-xs text-[#6E7582] pt-2">
              Educational programme only · No signals or guaranteed returns
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] rounded-lg overflow-hidden border border-white/[0.1] relative">
              <ImageWithFallback
                src={HERO_IMG}
                alt="Institutional forex trading research desk overlooking city skyline"
                aspectClassName="aspect-[16/10] lg:h-full"
                fallbackTitle="CYF FX Masterclass Studio"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0C0E]/55 via-transparent to-transparent" />
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED COURSES */}
      <section className="max-w-[1280px] mx-auto px-6 py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
          <div className="space-y-1.5">
            <p className="text-xs font-medium tracking-wider text-[#C8A96A]">Curriculum</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F4F6]">
              Featured Courses
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'courses' })}
            className="text-sm font-medium text-[#C8A96A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all courses
          </button>
        </div>

        {courses.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-white/[0.1] rounded-lg">
            <p className="text-sm text-[#A1A7B3]">
              Courses are being prepared by the administrator.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {courses.slice(0, 3).map((course) => (
              <article
                key={course.id}
                onClick={() => onNavigate({ page: 'course', courseId: course.id })}
                className="group bg-[#111317] border border-white/[0.08] hover:border-[#C8A96A]/50 rounded-lg overflow-hidden flex flex-col transition-colors cursor-pointer"
              >
                <ImageWithFallback
                  src={course.thumbnailUrl}
                  alt={course.title}
                  aspectClassName="aspect-[4/3]"
                  fallbackTitle={course.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
                <div className="p-6 flex flex-col flex-1 justify-between space-y-5">
                  <div className="space-y-2.5">
                    <p className="text-xs text-[#8B92A0]">
                      {course.category} <span aria-hidden="true">·</span> {course.level}
                    </p>
                    <h3 className="text-lg font-semibold leading-snug text-[#F3F4F6] group-hover:text-[#C8A96A] transition-colors">
                      {course.title}
                    </h3>
                    <p className="text-sm text-[#A1A7B3] leading-relaxed line-clamp-2">
                      {course.subtitle || course.description}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs text-[#8B92A0] tabular-nums">
                    <span>
                      {course.moduleCount ?? 0} modules · {course.lessonCount ?? 0} lessons
                    </span>
                    <span className="text-[#C8A96A] font-medium">Open</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* SIX-MODULE CURRICULUM OVERVIEW */}
      {flagshipModules.length > 0 && (
        <section className="bg-[#0F1115] border-y border-white/[0.07]">
          <div className="max-w-[1280px] mx-auto px-6 py-20 space-y-12">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-medium tracking-wider text-[#C8A96A]">Masterclass Syllabus</p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F4F6]">
                Structured from foundations to live execution.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-10">
              {flagshipModules.slice(0, 6).map((mod) => (
                <div
                  key={mod.id}
                  className="pt-6 border-t border-white/[0.1] space-y-3"
                >
                  <p className="font-mono text-xs text-[#C8A96A] tabular-nums">
                    Module {mod.moduleNumber}
                  </p>
                  <h3 className="text-lg font-semibold text-[#F3F4F6]">{mod.title}</h3>
                  <ul className="space-y-1.5 text-sm text-[#A1A7B3]">
                    {mod.lessons.slice(0, 5).map((l) => (
                      <li key={l.id} className="truncate">
                        {l.title}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* WHAT STUDENTS WILL LEARN */}
      <section className="max-w-[1280px] mx-auto px-6 py-20 space-y-12">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium tracking-wider text-[#C8A96A]">Academy Outcomes</p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F4F6]">
            What You Will Master
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {[
            {
              icon: LineChart,
              title: 'Price Action & Structure',
              body: 'Read market structure, liquidity sweeps, fair value gaps, and supply/demand zones cleanly.',
            },
            {
              icon: Layers,
              title: 'Repeatable Playbooks',
              body: 'Construct written rule-based strategies validated through systematic multi-timeframe backtesting.',
            },
            {
              icon: ShieldCheck,
              title: 'Capital Preservation',
              body: 'Apply fixed fractional sizing, objective invalidation stops, and hard drawdown limits.',
            },
            {
              icon: BookOpen,
              title: 'Execution & Journaling',
              body: 'Track trades with screenshot reviews, R-multiple analytics, and upcoming macro news awareness.',
            },
          ].map((item) => (
            <div key={item.title} className="space-y-3">
              <item.icon className="w-5 h-5 text-[#C8A96A]" strokeWidth={1.7} />
              <h3 className="text-base font-semibold text-[#F3F4F6]">{item.title}</h3>
              <p className="text-sm leading-relaxed text-[#A1A7B3]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ABOUT CYF FX SPLIT */}
      <section className="border-t border-white/[0.07] bg-[#0F1115]">
        <div className="max-w-[1280px] mx-auto px-6 py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6">
            <div className="h-full rounded-lg overflow-hidden border border-white/[0.08]">
              <ImageWithFallback
                src={ABOUT_IMG}
                alt="CYF FX research briefing library"
                aspectClassName="aspect-[4/3] lg:h-full"
                fallbackTitle="CYF FX Academy"
              />
            </div>
          </div>
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium tracking-wider text-[#C8A96A]">About CYF FX</p>
            <h2 className="text-3xl font-bold tracking-tight text-[#F3F4F6]">
              Precision education without industry hype.
            </h2>
            <p className="text-base leading-relaxed text-[#A1A7B3]">
              CYF FX rejects shortcut signals and flashy promises. Our academy is built like an
              independent research desk—pairing clear video lessons, downloadable PDF frameworks,
              an interactive economic calendar, and a personal trade journal with real win-rate
              analytics.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'resources' })}
                className="px-5 py-2.5 text-xs font-semibold text-[#F3F4F6] bg-[#1B1F27] hover:bg-[#252B36] border border-white/[0.12] rounded-md transition-colors cursor-pointer"
              >
                Open Economic Calendar
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'about' })}
                className="px-5 py-2.5 text-xs font-medium text-[#C8A96A] hover:underline cursor-pointer"
              >
                Read our philosophy
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* GENUINE STUDENT TESTIMONIALS (only rendered when supplied by admin) */}
      {testimonials.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-6 py-20 space-y-10">
          <div className="space-y-1.5">
            <p className="text-xs font-medium tracking-wider text-[#C8A96A]">Student Perspectives</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F4F6]">
              Verified Member Feedback
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {testimonials.map((t) => (
              <blockquote
                key={t.id}
                className="bg-[#111317] border border-white/[0.08] rounded-lg p-6 flex flex-col justify-between space-y-6"
              >
                <p className="text-[15px] leading-relaxed text-[#E5E7EB]">“{t.quote}”</p>
                <footer className="pt-4 border-t border-white/[0.06] text-xs">
                  <div className="font-semibold text-[#F3F4F6]">{t.studentName}</div>
                  {t.roleOrLocation && (
                    <div className="text-[#8B92A0] mt-0.5">{t.roleOrLocation}</div>
                  )}
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="max-w-[920px] mx-auto px-6 py-20 space-y-10">
        <div className="space-y-1.5">
          <p className="text-xs font-medium tracking-wider text-[#C8A96A]">Questions</p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F4F6]">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-[15.5px] font-medium text-[#F3F4F6]">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#C8A96A] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="pb-5 text-sm leading-relaxed text-[#A1A7B3] max-w-[70ch]">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* CLOSING CTA */}
      <section className="border-t border-white/[0.08] bg-[#111317]">
        <div className="max-w-[1280px] mx-auto px-6 py-20 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F4F6]">
              Ready to build a disciplined trading process?
            </h2>
            <p className="text-sm text-[#A1A7B3]">
              Create your CYF FX account to unlock the masterclass dashboard, trade journal, and
              economic calendar tools.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'auth', mode: 'register' })}
            className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Join the Masterclass</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </main>
  );
};
