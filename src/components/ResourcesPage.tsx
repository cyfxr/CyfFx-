import React from 'react';
import { BookOpen, FileText, ArrowRight, Calculator } from 'lucide-react';
import type { AppRoute, UserProfile } from '../lib/types.ts';
import { EconomicCalendarWidget } from './EconomicCalendarWidget.tsx';

export const ResourcesPage: React.FC<{
  user: UserProfile | null;
  onNavigate: (route: AppRoute) => void;
}> = ({ user, onNavigate }) => {
  // Practical interactive Forex Position Size Calculator
  const [balance, setBalance] = React.useState('10000');
  const [riskPct, setRiskPct] = React.useState('1.0');
  const [stopPips, setStopPips] = React.useState('20');
  const [pipValuePerLot, setPipValuePerLot] = React.useState('10');

  const bal = Number.parseFloat(balance) || 0;
  const rPct = Number.parseFloat(riskPct) || 0;
  const sl = Number.parseFloat(stopPips) || 0;
  const pipVal = Number.parseFloat(pipValuePerLot) || 10;
  const dollarRisk = bal * (rPct / 100);
  const lotSize = sl > 0 && pipVal > 0 ? dollarRisk / (sl * pipVal) : 0;

  return (
    <main className="max-w-[1280px] mx-auto px-6 py-14 space-y-14">
      <header className="space-y-3 max-w-2xl">
        <p className="text-xs font-medium tracking-wider text-[#C8A96A]">Trading Desk Resources</p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#F3F4F6]">
          Economic Calendar &amp; Risk Tools
        </h1>
        <p className="text-base text-[#A1A7B3] leading-relaxed">
          Filter upcoming high-impact forex news events by currency and volatility, and size
          every position mathematically before placing an order.
        </p>
      </header>

      {/* Full Interactive Economic Calendar */}
      <EconomicCalendarWidget />

      {/* Position Size Calculator + Study Desk Links */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-[#111317] border border-white/[0.08] rounded-lg p-6 sm:p-7 space-y-6">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#C8A96A]" />
            <h2 className="text-lg font-semibold text-[#F3F4F6]">Forex Position Size Calculator</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Account Balance (USD)</label>
              <input
                type="number"
                min="0"
                step="100"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Risk Percentage (%)</label>
              <input
                type="number"
                min="0.1"
                max="10"
                step="0.1"
                value={riskPct}
                onChange={(e) => setRiskPct(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Stop-Loss Distance (Pips)</label>
              <input
                type="number"
                min="1"
                step="1"
                value={stopPips}
                onChange={(e) => setStopPips(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Pip Value per Standard Lot ($)</label>
              <input
                type="number"
                min="1"
                step="0.5"
                value={pipValuePerLot}
                onChange={(e) => setPipValuePerLot(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.08] grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-[#8B92A0]">Capital at Risk</p>
              <p className="font-mono text-xl font-semibold text-[#F3F4F6] tabular-nums mt-0.5">
                ${dollarRisk.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8B92A0]">Standard Lots</p>
              <p className="font-mono text-xl font-semibold text-[#C8A96A] tabular-nums mt-0.5">
                {lotSize.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8B92A0]">Mini Lots</p>
              <p className="font-mono text-xl font-semibold text-[#F3F4F6] tabular-nums mt-0.5">
                {(lotSize * 10).toFixed(1)}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#111317] border border-white/[0.08] rounded-lg p-6 sm:p-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-[#F3F4F6]">Student Workspace</h2>
            <p className="text-sm text-[#A1A7B3] leading-relaxed">
              Sign in to access your personal trade journal, win-rate analytics charts, course
              PDF workbooks, and lesson progress tracking.
            </p>
            <ul className="space-y-3 text-sm text-[#C5CBD6] pt-2">
              <li className="flex items-start gap-2.5">
                <BookOpen className="w-4 h-4 text-[#C8A96A] mt-0.5 shrink-0" />
                <span>Trade journal with chart screenshot uploads and R-multiple tracking</span>
              </li>
              <li className="flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-[#C8A96A] mt-0.5 shrink-0" />
                <span>Downloadable PDF checklists attached directly inside lessons</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() =>
              user
                ? onNavigate({ page: 'dashboard', tab: 'journal' })
                : onNavigate({ page: 'auth', mode: 'login' })
            }
            className="inline-flex items-center justify-center gap-2 w-full py-3 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] rounded-md transition-colors cursor-pointer"
          >
            <span>{user ? 'Open Trade Journal' : 'Sign In to Access Journal'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </main>
  );
};
