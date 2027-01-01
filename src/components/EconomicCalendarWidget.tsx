import React from 'react';
import { Calendar, ChevronDown, ChevronUp, AlertTriangle, Clock } from 'lucide-react';
import type { EconomicEventItem } from '../lib/types.ts';

const CURRENCIES = ['ALL', 'USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'NZD'];
const IMPACTS: { value: 'all' | 'high' | 'medium' | 'low'; label: string }[] = [
  { value: 'all', label: 'All Volatility' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

interface EconomicCalendarWidgetProps {
  compact?: boolean;
  onOpenFullPage?: () => void;
}

export const EconomicCalendarWidget: React.FC<EconomicCalendarWidgetProps> = ({
  compact = false,
  onOpenFullPage,
}) => {
  const [events, setEvents] = React.useState<EconomicEventItem[]>([]);
  const [currency, setCurrency] = React.useState('ALL');
  const [impact, setImpact] = React.useState<'all' | 'high' | 'medium' | 'low'>(
    compact ? 'high' : 'all',
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [expandedId, setExpandedId] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (currency !== 'ALL') params.set('currency', currency);
        if (impact !== 'all') params.set('impact', impact);
        const res = await fetch(`/api/economic-calendar?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load calendar.');
        if (active) setEvents(data.events || []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load calendar.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [currency, impact]);

  const displayedEvents = compact ? events.slice(0, 6) : events;

  const impactLabel = (level: 'high' | 'medium' | 'low') => {
    if (level === 'high') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#FCA5A5]">
          <AlertTriangle className="w-3 h-3" />
          High
        </span>
      );
    }
    if (level === 'medium') {
      return <span className="text-xs font-medium text-[#FCD34D]">Medium</span>;
    }
    return <span className="text-xs font-medium text-[#9CA3AF]">Low</span>;
  };

  return (
    <section className="bg-[#111317] border border-white/[0.08] rounded-lg overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#C8A96A]" />
            <h2 className="text-base font-semibold text-[#F3F4F6]">
              Forex Economic Calendar
            </h2>
          </div>
          <p className="text-xs text-[#8B92A0]">
            Upcoming macro releases with previous vs. forecast figures · All times UTC
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Volatility Filter Segmented Control */}
          <div className="flex items-center p-1 bg-[#0B0C0E] border border-white/[0.08] rounded-md">
            {IMPACTS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setImpact(opt.value)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  impact === opt.value
                    ? 'bg-[#C8A96A] text-[#0B0C0E]'
                    : 'text-[#A1A7B3] hover:text-[#F3F4F6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {compact && onOpenFullPage && (
            <button
              type="button"
              onClick={onOpenFullPage}
              className="px-3 py-1.5 text-xs font-medium text-[#C8A96A] border border-[#C8A96A]/35 rounded-md hover:bg-[#C8A96A]/10 transition-colors whitespace-nowrap cursor-pointer"
            >
              Full Calendar
            </button>
          )}
        </div>
      </div>

      {/* Currency Filter Strip */}
      <div className="px-5 sm:px-6 py-3 bg-[#0E1014] border-b border-white/[0.06] flex items-center gap-1.5 overflow-x-auto">
        {CURRENCIES.map((cur) => (
          <button
            key={cur}
            type="button"
            onClick={() => setCurrency(cur)}
            className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currency === cur
                ? 'bg-[#1D222C] text-[#F3F4F6] border border-[#C8A96A]/60'
                : 'text-[#8B92A0] border border-transparent hover:text-[#F3F4F6]'
            }`}
          >
            {cur === 'ALL' ? 'All Pairs' : cur}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-6 text-sm text-[#FCA5A5]">{error}</div>
      )}

      {loading ? (
        <div className="p-6 space-y-3">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-10 bg-white/[0.04] rounded animate-pulse" />
          ))}
        </div>
      ) : displayedEvents.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[#E5E7EB]">
            No events match this currency and volatility filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setCurrency('ALL');
              setImpact('all');
            }}
            className="text-xs font-medium text-[#C8A96A] hover:underline cursor-pointer"
          >
            Reset calendar filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.07] text-[11px] font-semibold tracking-wider text-[#6E7582]">
                <th className="py-3 px-5 whitespace-nowrap">Date / UTC</th>
                <th className="py-3 px-3 whitespace-nowrap">CCY</th>
                <th className="py-3 px-3 whitespace-nowrap">Event</th>
                <th className="py-3 px-3 whitespace-nowrap">Impact</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Previous</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Forecast</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">Actual</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-sm">
              {displayedEvents.map((ev) => {
                const isExpanded = expandedId === ev.id;
                const formattedDate = new Date(`${ev.eventDate}T12:00:00Z`).toLocaleDateString(
                  'en-GB',
                  { weekday: 'short', day: 'numeric', month: 'short' },
                );
                return (
                  <React.Fragment key={ev.id}>
                    <tr
                      onClick={() => setExpandedId(isExpanded ? null : ev.id)}
                      className="hover:bg-white/[0.03] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5 font-mono text-xs text-[#A1A7B3] tabular-nums whitespace-nowrap">
                        <div>{formattedDate}</div>
                        <div className="text-[#6E7582] flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {ev.eventTimeUtc}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-xs font-semibold text-[#C8A96A] whitespace-nowrap">
                        {ev.currency}
                      </td>
                      <td className="py-3.5 px-3 text-[#F3F4F6] font-medium min-w-[200px]">
                        <div className="flex items-center gap-2">
                          <span>{ev.title}</span>
                          {ev.notes &&
                            (isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-[#6E7582] shrink-0" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-[#6E7582] shrink-0" />
                            ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">{impactLabel(ev.impact)}</td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs text-[#A1A7B3] tabular-nums whitespace-nowrap">
                        {ev.previousValue || '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-xs text-[#F3F4F6] tabular-nums whitespace-nowrap">
                        {ev.forecastValue || '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-xs font-semibold text-[#34D399] tabular-nums whitespace-nowrap">
                        {ev.actualValue || <span className="text-[#6E7582] font-normal">Pending</span>}
                      </td>
                    </tr>
                    {isExpanded && ev.notes && (
                      <tr className="bg-[#0E1014]">
                        <td colSpan={7} className="px-5 py-3 text-xs leading-relaxed text-[#A1A7B3]">
                          <span className="font-semibold text-[#F3F4F6]">Desk note:</span> {ev.notes}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {compact && events.length > 6 && onOpenFullPage && (
        <div className="px-5 py-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-[#8B92A0]">
          <span>
            Showing 6 of {events.length} scheduled events
          </span>
          <button
            type="button"
            onClick={onOpenFullPage}
            className="text-[#C8A96A] font-medium hover:underline cursor-pointer"
          >
            View all events
          </button>
        </div>
      )}
    </section>
  );
};
