import React from 'react';
import {
  Plus,
  Trash2,
  Upload,
  Image as ImageIcon,
  X,
  TrendingUp,
  TrendingDown,
  AlertCircle,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { TradeJournalItem, TradeJournalStats } from '../lib/types.ts';
import { formatRelativeDate } from '../lib/validation.ts';

const COMMON_PAIRS = [
  'EUR/USD',
  'GBP/USD',
  'USD/JPY',
  'GBP/JPY',
  'EUR/GBP',
  'AUD/USD',
  'USD/CAD',
  'NZD/USD',
  'USD/CHF',
  'XAU/USD',
];

export const TradeJournal: React.FC = () => {
  const [entries, setEntries] = React.useState<TradeJournalItem[]>([]);
  const [stats, setStats] = React.useState<TradeJournalStats>({
    totalTrades: 0,
    closedTrades: 0,
    wins: 0,
    losses: 0,
    breakevens: 0,
    winRate: 0,
    netR: 0,
    avgR: 0,
    profitFactor: null,
  });
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [showForm, setShowForm] = React.useState(false);
  const [lightboxUrl, setLightboxUrl] = React.useState<string | null>(null);

  // Form state
  const [pair, setPair] = React.useState('EUR/USD');
  const [direction, setDirection] = React.useState<'long' | 'short'>('long');
  const [session, setSession] = React.useState<'Asian' | 'London' | 'New York'>('London');
  const [tradeDate, setTradeDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [entryPrice, setEntryPrice] = React.useState('');
  const [stopLossPrice, setStopLossPrice] = React.useState('');
  const [exitPrice, setExitPrice] = React.useState('');
  const [riskPercent, setRiskPercent] = React.useState('1.0');
  const [plannedRr, setPlannedRr] = React.useState('2.0');
  const [realizedR, setRealizedR] = React.useState('2.0');
  const [outcome, setOutcome] = React.useState<'win' | 'loss' | 'breakeven' | 'open'>('win');
  const [setupTag, setSetupTag] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [screenshotUrl, setScreenshotUrl] = React.useState('');
  const [screenshotResourceId, setScreenshotResourceId] = React.useState<number | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const loadJournal = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch('/api/me/journal');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load journal.');
      setEntries(data.entries || []);
      setStats(data.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load trade journal.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadJournal();
  }, [loadJournal]);

  // Auto-calculate R-multiple when Entry, Stop-Loss, and Exit are valid numbers
  React.useEffect(() => {
    const e = Number.parseFloat(entryPrice);
    const sl = Number.parseFloat(stopLossPrice);
    const ex = Number.parseFloat(exitPrice);
    if (Number.isFinite(e) && Number.isFinite(sl) && Number.isFinite(ex) && e !== sl) {
      const riskDist = Math.abs(e - sl);
      const rewardDist = direction === 'long' ? ex - e : e - ex;
      const calcR = Math.round((rewardDist / riskDist) * 100) / 100;
      if (Number.isFinite(calcR)) {
        setRealizedR(String(calcR));
        if (calcR > 0.05) setOutcome('win');
        else if (calcR < -0.05) setOutcome('loss');
        else setOutcome('breakeven');
      }
    }
  }, [entryPrice, stopLossPrice, exitPrice, direction]);

  const handleUploadScreenshot = async (file: File) => {
    setError('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await authFetch('/api/me/journal/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Screenshot upload failed.');
      setScreenshotUrl(data.resource.publicUrl);
      setScreenshotResourceId(data.resource.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await authFetch('/api/me/journal', {
        method: 'POST',
        body: JSON.stringify({
          pair,
          direction,
          session,
          tradeDate,
          entryPrice,
          stopLossPrice,
          exitPrice,
          riskPercent,
          plannedRr,
          realizedR,
          outcome,
          setupTag,
          notes,
          screenshotUrl,
          screenshotResourceId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save trade.');
      setShowForm(false);
      setEntryPrice('');
      setStopLossPrice('');
      setExitPrice('');
      setSetupTag('');
      setNotes('');
      setScreenshotUrl('');
      setScreenshotResourceId(null);
      await loadJournal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log trade.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    setError('');
    try {
      const res = await authFetch(`/api/me/journal/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not delete trade entry.');
      await loadJournal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  // Build chronological equity curve (cumulative R)
  const equityCurve = React.useMemo(() => {
    const closed = [...entries]
      .filter((e) => e.outcome !== 'open')
      .sort((a, b) => a.tradeDate.localeCompare(b.tradeDate) || a.id - b.id);
    let running = 0;
    return closed.map((item, idx) => {
      const r = Number.parseFloat(item.realizedR);
      running += Number.isFinite(r) ? r : 0;
      return {
        index: idx + 1,
        label: item.pair,
        date: item.tradeDate,
        cumR: Math.round(running * 100) / 100,
      };
    });
  }, [entries]);

  // Pair breakdown
  const pairStats = React.useMemo(() => {
    const map = new Map<string, { trades: number; wins: number; netR: number }>();
    for (const e of entries) {
      if (e.outcome === 'open') continue;
      const prev = map.get(e.pair) || { trades: 0, wins: 0, netR: 0 };
      prev.trades += 1;
      if (e.outcome === 'win') prev.wins += 1;
      const r = Number.parseFloat(e.realizedR);
      if (Number.isFinite(r)) prev.netR += r;
      map.set(e.pair, prev);
    }
    return [...map.entries()]
      .map(([name, val]) => ({
        name,
        trades: val.trades,
        winRate: Math.round((val.wins / val.trades) * 100),
        netR: Math.round(val.netR * 100) / 100,
      }))
      .sort((a, b) => b.trades - a.trades)
      .slice(0, 6);
  }, [entries]);

  // SVG Equity Line math
  const svgWidth = 640;
  const svgHeight = 180;
  const padX = 36;
  const padY = 20;
  const vals = [0, ...equityCurve.map((p) => p.cumR)];
  const minVal = Math.min(...vals, -1);
  const maxVal = Math.max(...vals, 1);
  const span = maxVal - minVal || 1;
  const pts = vals.map((v, i) => {
    const x = padX + (i / Math.max(vals.length - 1, 1)) * (svgWidth - padX * 2);
    const y = padY + (1 - (v - minVal) / span) * (svgHeight - padY * 2);
    return { x, y, v };
  });
  const zeroY = padY + (1 - (0 - minVal) / span) * (svgHeight - padY * 2);
  const polylinePoints = pts.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#F3F4F6]">Trade Journal</h2>
          <p className="text-sm text-[#8B92A0] mt-1">
            Log executions, attach chart screenshots, and review your win-rate analytics.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? 'Close Form' : 'Log Trade'}
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 text-xs text-[#FCA5A5] bg-[#3B181C]/60 border border-[#F87171]/30 rounded-md">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* New Trade Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#111317] border border-white/[0.1] rounded-lg p-6 space-y-5"
        >
          <div className="pb-3 border-b border-white/[0.06]">
            <h3 className="text-base font-semibold text-[#F3F4F6]">Log Executed Trade</h3>
            <p className="text-xs text-[#8B92A0]">
              Enter Entry, Stop-Loss, and Exit prices to automatically calculate realised R-multiple.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Currency Pair</label>
              <input
                list="cyf-pairs-list"
                required
                value={pair}
                onChange={(e) => setPair(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
              <datalist id="cyf-pairs-list">
                {COMMON_PAIRS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Direction</label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B0C0E] border border-white/[0.12] rounded-md">
                <button
                  type="button"
                  onClick={() => setDirection('long')}
                  className={`py-1.5 text-xs font-semibold rounded cursor-pointer ${
                    direction === 'long'
                      ? 'bg-[#0F2C22] text-[#34D399]'
                      : 'text-[#8B92A0] hover:text-[#F3F4F6]'
                  }`}
                >
                  Long
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('short')}
                  className={`py-1.5 text-xs font-semibold rounded cursor-pointer ${
                    direction === 'short'
                      ? 'bg-[#3B181C] text-[#FCA5A5]'
                      : 'text-[#8B92A0] hover:text-[#F3F4F6]'
                  }`}
                >
                  Short
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Session</label>
              <select
                value={session}
                onChange={(e) => setSession(e.target.value as 'Asian' | 'London' | 'New York')}
                className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              >
                <option value="Asian">Asian</option>
                <option value="London">London</option>
                <option value="New York">New York</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Trade Date</label>
              <input
                type="date"
                required
                value={tradeDate}
                onChange={(e) => setTradeDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Entry Price</label>
              <input
                type="text"
                required
                placeholder="1.08450"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Stop-Loss Price</label>
              <input
                type="text"
                placeholder="1.08250"
                value={stopLossPrice}
                onChange={(e) => setStopLossPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Exit Price</label>
              <input
                type="text"
                placeholder="1.08950"
                value={exitPrice}
                onChange={(e) => setExitPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Risk %</label>
              <input
                type="text"
                placeholder="1.0"
                value={riskPercent}
                onChange={(e) => setRiskPercent(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Planned R:R (e.g. 2.5)</label>
              <input
                type="text"
                placeholder="2.5"
                value={plannedRr}
                onChange={(e) => setPlannedRr(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Realised R-Multiple</label>
              <input
                type="text"
                placeholder="2.5 or -1.0"
                value={realizedR}
                onChange={(e) => setRealizedR(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Outcome</label>
              <select
                value={outcome}
                onChange={(e) =>
                  setOutcome(e.target.value as 'win' | 'loss' | 'breakeven' | 'open')
                }
                className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              >
                <option value="win">Win</option>
                <option value="loss">Loss</option>
                <option value="breakeven">Breakeven</option>
                <option value="open">Open Position</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Setup Confluence Tag</label>
              <input
                type="text"
                placeholder="e.g. London Sweep + FVG"
                value={setupTag}
                onChange={(e) => setSetupTag(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]">Execution &amp; Psychology Notes</label>
              <textarea
                rows={3}
                placeholder="Document timeframe alignment, why you entered, emotions during the trade, and post-trade lesson..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>

            <div className="lg:col-span-5 space-y-2">
              <label className="text-xs font-medium text-[#A1A7B3]">Chart Screenshot</label>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#F3F4F6] bg-[#1B1F27] hover:bg-[#252B36] border border-white/[0.12] rounded-md cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#C8A96A]" />
                  <span>{uploading ? 'Uploading...' : 'Upload Chart Image'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleUploadScreenshot(file);
                    }}
                  />
                </label>
                {screenshotUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setScreenshotUrl('');
                      setScreenshotResourceId(null);
                    }}
                    className="text-xs text-[#FCA5A5] hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              {screenshotUrl && (
                <div className="mt-2 rounded border border-white/[0.1] overflow-hidden h-20 w-36 bg-[#0B0C0E]">
                  <img
                    src={screenshotUrl}
                    alt="Uploaded chart preview"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs font-medium text-[#A1A7B3] hover:text-[#F3F4F6] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-6 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Trade Entry'}
            </button>
          </div>
        </form>
      )}

      {/* Analytics KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111317] border border-white/[0.08] rounded-lg p-5 space-y-1">
          <p className="text-xs text-[#8B92A0]">Win Rate</p>
          <p className="font-mono text-2xl font-semibold text-[#F3F4F6] tabular-nums">
            {stats.winRate.toFixed(1)}%
          </p>
          <p className="text-xs text-[#6E7582] tabular-nums">
            {stats.wins}W · {stats.losses}L · {stats.breakevens}BE
          </p>
        </div>
        <div className="bg-[#111317] border border-white/[0.08] rounded-lg p-5 space-y-1">
          <p className="text-xs text-[#8B92A0]">Cumulative Return</p>
          <p
            className={`font-mono text-2xl font-semibold tabular-nums ${
              stats.netR > 0
                ? 'text-[#34D399]'
                : stats.netR < 0
                  ? 'text-[#FCA5A5]'
                  : 'text-[#F3F4F6]'
            }`}
          >
            {stats.netR > 0 ? `+${stats.netR}` : stats.netR}R
          </p>
          <p className="text-xs text-[#6E7582] tabular-nums">
            {stats.closedTrades} closed trade{stats.closedTrades === 1 ? '' : 's'}
          </p>
        </div>
        <div className="bg-[#111317] border border-white/[0.08] rounded-lg p-5 space-y-1">
          <p className="text-xs text-[#8B92A0]">Average Expectancy</p>
          <p className="font-mono text-2xl font-semibold text-[#F3F4F6] tabular-nums">
            {stats.avgR > 0 ? `+${stats.avgR}` : stats.avgR}R
          </p>
          <p className="text-xs text-[#6E7582]">Per closed setup</p>
        </div>
        <div className="bg-[#111317] border border-white/[0.08] rounded-lg p-5 space-y-1">
          <p className="text-xs text-[#8B92A0]">Profit Factor</p>
          <p className="font-mono text-2xl font-semibold text-[#C8A96A] tabular-nums">
            {stats.profitFactor !== null ? stats.profitFactor.toFixed(2) : '—'}
          </p>
          <p className="text-xs text-[#6E7582] tabular-nums">
            {stats.totalTrades} total logged
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[#111317] border border-white/[0.08] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#F3F4F6]">Cumulative R-Multiple Curve</h3>
              <p className="text-xs text-[#8B92A0]">Chronological performance across closed trades</p>
            </div>
            <span className="font-mono text-xs text-[#C8A96A] tabular-nums">
              {stats.netR >= 0 ? `+${stats.netR}` : stats.netR}R
            </span>
          </div>
          {equityCurve.length === 0 ? (
            <div className="h-[180px] flex items-center justify-center text-xs text-[#6E7582] border border-dashed border-white/[0.08] rounded">
              Log your first closed trade to plot your equity curve.
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-[180px] overflow-visible"
              role="img"
              aria-label="Cumulative R-Multiple Equity Curve"
            >
              {/* Zero reference line */}
              <line
                x1={padX}
                y1={zeroY}
                x2={svgWidth - padX}
                y2={zeroY}
                stroke="rgba(255,255,255,0.14)"
                strokeDasharray="4 4"
              />
              <text
                x={padX - 6}
                y={zeroY + 3}
                textAnchor="end"
                className="fill-[#6E7582] text-[10px] font-mono"
              >
                0R
              </text>
              {/* Line */}
              <polyline
                fill="none"
                stroke="#C8A96A"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={polylinePoints}
              />
              {pts.slice(1).map((p, i) => (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r="3.5"
                  className={p.v >= 0 ? 'fill-[#34D399]' : 'fill-[#F87171]'}
                />
              ))}
            </svg>
          )}
        </div>

        <div className="lg:col-span-4 bg-[#111317] border border-white/[0.08] rounded-lg p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F3F4F6]">Outcome &amp; Pair Breakdown</h3>
            <p className="text-xs text-[#8B92A0]">Distribution by result and instrument</p>
          </div>

          {/* Stacked win/loss/be bar */}
          {stats.closedTrades > 0 ? (
            <div className="space-y-2">
              <div className="h-3 w-full rounded overflow-hidden flex bg-[#0B0C0E]">
                <div
                  style={{ width: `${(stats.wins / stats.closedTrades) * 100}%` }}
                  className="bg-[#34D399]"
                />
                <div
                  style={{ width: `${(stats.breakevens / stats.closedTrades) * 100}%` }}
                  className="bg-[#6E7582]"
                />
                <div
                  style={{ width: `${(stats.losses / stats.closedTrades) * 100}%` }}
                  className="bg-[#F87171]"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A7B3] tabular-nums">
                <span className="text-[#34D399]">Wins {stats.wins}</span>
                <span>BE {stats.breakevens}</span>
                <span className="text-[#FCA5A5]">Losses {stats.losses}</span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#6E7582]">No closed trades logged yet.</p>
          )}

          <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
            {pairStats.length === 0 ? (
              <p className="text-xs text-[#6E7582]">Pair statistics appear after logging trades.</p>
            ) : (
              pairStats.map((ps) => (
                <div key={ps.name} className="flex items-center justify-between text-xs">
                  <span className="font-mono font-medium text-[#F3F4F6]">
                    {ps.name} <span className="text-[#6E7582]">({ps.trades})</span>
                  </span>
                  <span className="font-mono tabular-nums flex items-center gap-3">
                    <span className="text-[#A1A7B3]">{ps.winRate}%</span>
                    <span className={ps.netR >= 0 ? 'text-[#34D399]' : 'text-[#FCA5A5]'}>
                      {ps.netR > 0 ? `+${ps.netR}` : ps.netR}R
                    </span>
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Trade Entries Table */}
      <div className="bg-[#111317] border border-white/[0.08] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#F3F4F6]">Logged Executions</h3>
          <span className="text-xs text-[#6E7582] font-mono tabular-nums">
            {entries.length} entries
          </span>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 bg-white/[0.04] rounded animate-pulse" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-[#A1A7B3]">Your trade journal is empty.</p>
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="px-5 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] rounded-md cursor-pointer"
            >
              Log First Trade
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.07] text-[11px] font-semibold tracking-wider text-[#6E7582]">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-3">Pair</th>
                  <th className="py-3 px-3">Side</th>
                  <th className="py-3 px-3">Entry / Exit</th>
                  <th className="py-3 px-3 text-right">R:R / Result</th>
                  <th className="py-3 px-3">Outcome</th>
                  <th className="py-3 px-3">Chart</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-sm">
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-white/[0.03]">
                    <td className="py-3.5 px-5 font-mono text-xs text-[#A1A7B3] tabular-nums whitespace-nowrap">
                      <div>{formatRelativeDate(entry.tradeDate)}</div>
                      <div className="text-[#6E7582]">{entry.session}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-mono text-xs font-semibold text-[#F3F4F6]">{entry.pair}</div>
                      {entry.setupTag && (
                        <div className="text-xs text-[#8B92A0] truncate max-w-[160px]">
                          {entry.setupTag}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          entry.direction === 'long' ? 'text-[#34D399]' : 'text-[#FCA5A5]'
                        }`}
                      >
                        {entry.direction === 'long' ? (
                          <TrendingUp className="w-3.5 h-3.5" />
                        ) : (
                          <TrendingDown className="w-3.5 h-3.5" />
                        )}
                        {entry.direction === 'long' ? 'Long' : 'Short'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 font-mono text-xs text-[#C5CBD6] tabular-nums whitespace-nowrap">
                      <div>{entry.entryPrice}</div>
                      <div className="text-[#6E7582]">{entry.exitPrice || 'Open'}</div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <div className="text-[#A1A7B3]">
                        {entry.plannedRr ? `1:${entry.plannedRr}` : '—'}
                      </div>
                      <div
                        className={`font-semibold ${
                          Number.parseFloat(entry.realizedR) > 0
                            ? 'text-[#34D399]'
                            : Number.parseFloat(entry.realizedR) < 0
                              ? 'text-[#FCA5A5]'
                              : 'text-[#A1A7B3]'
                        }`}
                      >
                        {Number.parseFloat(entry.realizedR) > 0 ? `+${entry.realizedR}` : entry.realizedR}R
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs capitalize text-[#E5E7EB] whitespace-nowrap">
                      {entry.outcome}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {entry.screenshotUrl ? (
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(entry.screenshotUrl)}
                          className="inline-flex items-center gap-1 text-xs text-[#C8A96A] hover:underline cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          View
                        </button>
                      ) : (
                        <span className="text-xs text-[#6E7582]">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(entry.id)}
                        aria-label="Delete trade entry"
                        className="p-1.5 text-[#8B92A0] hover:text-[#FCA5A5] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Chart Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-6"
          onClick={() => setLightboxUrl(null)}
        >
          <div className="relative max-w-5xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute -top-10 right-0 text-white hover:text-[#C8A96A] inline-flex items-center gap-1 text-xs cursor-pointer"
            >
              <X className="w-4 h-4" /> Close
            </button>
            <img
              src={lightboxUrl}
              alt="Trade execution chart"
              className="w-full max-h-[80vh] object-contain rounded-lg border border-white/[0.15]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
