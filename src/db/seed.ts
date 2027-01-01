import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { courses, economicEvents, lessons, modules, siteSettings } from './schema.ts';

let seedPromise: Promise<void> | null = null;

const HERO_IMG = '/src/assets/images/hero_trading_desk_1798822937350.jpg';
const FOUNDATIONS_IMG = '/src/assets/images/course_foundations_1798822935850.jpg';
const TECHNICAL_IMG = '/src/assets/images/course_technical_1798822936902.jpg';
const INSTITUTIONAL_IMG = '/src/assets/images/course_institutional_1798822936856.jpg';

const DEFAULT_SETTINGS: Record<string, string> = {
  academyName: 'CYF FX',
  tagline: 'MASTER THE MARKETS. BUILD YOUR EDGE.',
  heroDescription:
    'A disciplined, structured forex trading masterclass designed to move you from core market mechanics to institutional execution, risk preservation, and live chart fluency.',
  contactEmail: 'admissions@cyffx.com',
  contactLocation: 'London, United Kingdom · Global Online Academy',
  instagramUrl: 'https://instagram.com',
  youtubeUrl: 'https://youtube.com',
  telegramUrl: 'https://t.me',
  twitterUrl: 'https://x.com',
  riskDisclaimer:
    'CYF FX provides structured educational content strictly for informational and learning purposes. Nothing on this platform constitutes personalised financial, investment, or trading advice, nor does CYF FX guarantee trading profits or future performance. Trading leveraged foreign exchange and financial instruments carries a high level of risk and may not be suitable for all investors. You should never risk capital you cannot afford to lose.',
  autoEnrollEnabled: 'true',
};

interface SeedLesson {
  title: string;
  summary: string;
  durationLabel: string;
  isFreePreview?: boolean;
  content: string;
}

interface SeedModule {
  moduleNumber: string;
  title: string;
  description: string;
  lessons: SeedLesson[];
}

interface SeedCourse {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: string;
  thumbnailUrl: string;
  sortOrder: number;
  modules: SeedModule[];
}

const INITIAL_CURRICULUM: SeedCourse[] = [
  {
    slug: 'cyf-fx-complete-masterclass',
    title: 'CYF FX Complete Trading Masterclass',
    subtitle: 'Flagship six-module curriculum from foundations to live execution',
    description:
      'Our core international programme covering every pillar of independent forex trading: market mechanics, technical structure, institutional concepts, rule-based strategies, position sizing, and practical trade review.',
    category: 'Masterclass',
    level: 'Beginner to Advanced',
    thumbnailUrl: FOUNDATIONS_IMG,
    sortOrder: 0,
    modules: [
      {
        moduleNumber: '01',
        title: 'Trading Foundations',
        description:
          'Build a precise understanding of how global foreign exchange markets operate, how pricing is quoted, and when institutional liquidity peaks.',
        lessons: [
          {
            title: 'Introduction to Forex',
            summary: 'The structure of the global decentralised currency market and its major participants.',
            durationLabel: '14 min',
            isFreePreview: true,
            content: `## What Drives the Foreign Exchange Market

The foreign exchange (FX) market is the largest and most liquid financial market in the world, operating 24 hours a day across five business days. Unlike centralised equity exchanges, FX operates over-the-counter through a global network of Tier-1 liquidity providers, central banks, commercial institutions, and retail brokerages.

### Key Market Participants
- Central banks managing monetary policy, interest rates, and sovereign reserves
- Commercial and investment banks facilitating cross-border trade and institutional order flow
- Hedge funds and asset managers seeking directional and carry returns
- Independent traders executing disciplined probability-based models

### What to Remember
Every currency trade is a relative valuation between two economies. As a CYF FX student, your goal is never to predict every tick, but to align with structured setups where risk is defined before entry.`,
          },
          {
            title: 'Understanding Currency Pairs',
            summary: 'Major, minor, and exotic pairs, base versus quote currency notation, and correlation awareness.',
            durationLabel: '12 min',
            isFreePreview: true,
            content: `## Base and Quote Currencies

Every forex pair quotes the price of one unit of the **base currency** (listed first) in terms of the **quote currency** (listed second). For example, if EUR/USD trades at 1.0850, one euro costs 1.0850 US dollars.

### Pair Classifications
- Major pairs: EUR/USD, GBP/USD, USD/JPY, USD/CHF, AUD/USD, USD/CAD, NZD/USD
- Minor (cross) pairs: EUR/GBP, GBP/JPY, EUR/JPY, AUD/CAD
- Exotic pairs: High-spread emerging-market pairs best avoided until mastery is achieved

Focus your early testing on one or two liquid major pairs during consistent sessions so you learn their characteristic volatility and rhythm.`,
          },
          {
            title: 'How the Forex Market Works',
            summary: 'Bid-ask pricing, liquidity provision, order types, and execution mechanics.',
            durationLabel: '15 min',
            content: `## Pricing, Orders, and Execution

Currencies are quoted with two prices: the **bid** (where you sell) and the **ask** (where you buy). The difference between them is the spread.

### Core Order Types
- Market order: Immediate execution at the best available price
- Limit order: Resting instruction to buy below current price or sell above current price
- Stop order: Triggered when price moves through a specified level in the direction of momentum

Understanding how liquidity rests above swing highs and below swing lows forms the foundation for institutional analysis in Module 03.`,
          },
          {
            title: 'Pips, Lots and Spreads',
            summary: 'Calculating exact pip values, contract sizes, and transaction costs before entering any position.',
            durationLabel: '16 min',
            content: `## Precision in Market Measurement

A **pip** (percentage in point) is the standardised unit used to measure price movement—typically the fourth decimal place (0.0001) on non-JPY pairs, and the second decimal place (0.01) on JPY pairs.

### Standard Contract Sizes
- Standard lot (1.00): 100,000 base units (approx. $10/pip on USD-quoted pairs)
- Mini lot (0.10): 10,000 base units (approx. $1/pip)
- Micro lot (0.01): 1,000 base units (approx. $0.10/pip)

Transaction costs include both spread and commission. Always incorporate spread buffers when placing stop-loss and take-profit orders.`,
          },
          {
            title: 'Trading Sessions',
            summary: 'Asian, London, and New York session profiles, overlaps, and volatility windows.',
            durationLabel: '13 min',
            content: `## Timing Liquidity Across the 24-Hour Clock

Not every hour carries the same quality of price delivery. Aligning your schedule with peak volume prevents overtrading during low-liquidity consolidation.

### The Three Primary Sessions
- Asian session: Often builds clean consolidation ranges and initial reference highs/lows
- London session: Brings significant institutional volume and frequent breakouts from the Asian range
- New York session: Highest overlap liquidity during the first four hours alongside London, driven by US macroeconomic releases`,
          },
        ],
      },
      {
        moduleNumber: '02',
        title: 'Technical Analysis',
        description:
          'Read raw price action cleanly without indicator clutter by mastering candlesticks, levels, structure, and supply/demand zones.',
        lessons: [
          {
            title: 'Understanding Candlesticks',
            summary: 'Interpreting open, high, low, close, displacement bodies, and rejection wicks in context.',
            durationLabel: '14 min',
            content: `## Price Stories Inside Every Candle

A candlestick summarises four critical data points over a chosen timeframe: open, high, low, and close. Rather than memorising dozens of isolated patterns, focus on **context** and **location**.

### What to Read
- Body size reflects conviction and directional displacement
- Long wicks signify liquidity sweeps or immediate price rejection at key levels
- Consecutive small bodies signal indecision, compression, or equilibrium prior to expansion`,
          },
          {
            title: 'Support and Resistance',
            summary: 'Identifying institutional reference levels where orders historically cluster and react.',
            durationLabel: '15 min',
            content: `## Mapping High-Probability Reaction Areas

Support and resistance are zones of prior decision-making rather than razor-thin lines. The strongest levels align across higher timeframes (Daily and 4-Hour) before refining down to execution charts.

### Quality Checklist
- Did price depart from the zone with clear momentum?
- Has the level acted as both support and resistance (polarity flip)?
- Are major round numbers reinforcing the structural area?`,
          },
          {
            title: 'Market Structure',
            summary: 'Sequencing swing highs, swing lows, internal vs. external structure, and clean range mapping.',
            durationLabel: '18 min',
            content: `## The Skeleton of Price Delivery

Market structure gives you objective directional bias:
- Bullish structure: Series of Higher Highs (HH) and Higher Lows (HL)
- Bearish structure: Series of Lower Highs (LH) and Lower Lows (LL)
- Ranging structure: Equal containment between defined range boundaries

Always distinguish between major external structure that governs trend bias and minor internal pullbacks that provide intraday entries.`,
          },
          {
            title: 'Trend Identification',
            summary: 'Aligning higher-timeframe bias to avoid counter-trend traps and emotional reversals.',
            durationLabel: '12 min',
            content: `## Trading With Institutional Momentum

Consistent traders avoid guessing tops and bottoms. Confirm trend state by verifying both the Weekly/Daily directional flow and whether recent candle closes have broken decisive prior swings with displacement.`,
          },
          {
            title: 'Supply and Demand',
            summary: 'Marking fresh institutional origin zones where aggressive imbalance originated.',
            durationLabel: '17 min',
            content: `## Origin of Imbalance

Supply zones form where sellers overwhelmingly absorb buyers, creating rapid downside expansion. Demand zones form where buyers aggressively absorb sellers, producing rapid upside expansion.

### Zone Selection Rules
- Prioritise fresh, unmitigated zones that broke significant market structure
- Avoid heavily retested zones where resting orders have already been consumed`,
          },
        ],
      },
      {
        moduleNumber: '03',
        title: 'Advanced Trading Concepts',
        description:
          'Step inside institutional price delivery with liquidity engineering, structural shifts, fair value gaps, and order blocks.',
        lessons: [
          {
            title: 'Liquidity',
            summary: 'Buy-side liquidity, sell-side liquidity, equal highs/lows, and inducement mechanics.',
            durationLabel: '21 min',
            content: `## Why Price Hunts Resting Orders

Large institutions require opposing orders to fill significant positions without excessive slippage. Stop-loss clusters above equal highs (buy-side liquidity) and below equal lows (sell-side liquidity) act as magnets for price delivery.

Learn to identify where retail stops accumulate so you can become the trader reacting *after* the sweep rather than being trapped *inside* it.`,
          },
          {
            title: 'Break of Structure',
            summary: 'Distinguishing valid body-close trend continuations from deceptive wick sweeps.',
            durationLabel: '16 min',
            content: `## Confirming Continuation (BOS)

A **Break of Structure (BOS)** occurs when price decisively closes beyond a prior swing high in an uptrend or swing low in a downtrend. A wick poke without candle-body closure often signals a liquidity grab rather than sustained continuation.`,
          },
          {
            title: 'Change of Character',
            summary: 'Spotting the earliest objective shift in short-term order flow after a key sweep.',
            durationLabel: '18 min',
            content: `## Early Reversal Confirmation (CHoCH)

A **Change of Character (CHoCH)** marks the first break against the prevailing leg of order flow—specifically when price sweeps a higher-timeframe level and subsequently closes past the most recent opposing internal swing. Always require clear displacement before treating a CHoCH as actionable.`,
          },
          {
            title: 'Fair Value Gaps',
            summary: 'Reading three-candle price imbalances and using equilibrium (50%) for precision refinement.',
            durationLabel: '17 min',
            content: `## Three-Candle Imbalance (FVG)

A Fair Value Gap occurs during rapid displacement when the wicks of candle 1 and candle 3 do not overlap around the aggressive body of candle 2. Price frequently rebalances into these inefficiencies before resuming directional delivery.

Pair FVGs with higher-timeframe bias and liquidity sweeps—never trade them blindly in isolation.`,
          },
          {
            title: 'Order Blocks',
            summary: 'Selecting valid institutional sponsorship candles backed by structure break and imbalance.',
            durationLabel: '20 min',
            content: `## Institutional Order Blocks

An **Order Block** is the final opposing candle prior to an aggressive displacement move that creates both an imbalance (FVG) and a structural break (BOS/CHoCH).

### Validation Criteria
- Initiated from a logical point of interest or liquidity sweep
- Left a visible Fair Value Gap upon departure
- Broke a meaningful structural swing high or low`,
          },
        ],
      },
      {
        moduleNumber: '04',
        title: 'Trading Strategies',
        description:
          'Assemble complete, repeatable trading plans with strict entry checklists, multi-timeframe alignment, and statistical backtesting.',
        lessons: [
          {
            title: 'Building a Trading Strategy',
            summary: 'Drafting a written playbook specifying markets, sessions, setup criteria, and invalidation rules.',
            durationLabel: '19 min',
            content: `## From Concepts to a Repeatable Playbook

Knowledge alone does not produce consistency—rules do. Every CYF FX trading plan must explicitly answer:
1. Which pair(s) and session window will I trade?
2. What constitutes my higher-timeframe directional bias?
3. What exact confluence triggers entry?
4. Where is the setup objectively invalidated (stop-loss)?
5. How do I manage targets and partials?`,
          },
          {
            title: 'Entry Confirmations',
            summary: 'Layering sweep, displacement, structural shift, and imbalance into a clear three-step trigger.',
            durationLabel: '17 min',
            content: `## Filtering Low-Probability Noise

Require patience at your level of interest. A robust confirmation sequence combines:
- Higher-timeframe Point of Interest tap or liquidity sweep
- Lower-timeframe displacement and Change of Character
- Retracement into the newly formed imbalance or order block`,
          },
          {
            title: 'Trade Execution',
            summary: 'Limit vs. market execution, spread protection, partial profit rules, and break-even discipline.',
            durationLabel: '15 min',
            content: `## Clean Execution Under Pressure

Pre-calculate your lot size and place stop-loss orders simultaneously with entry. Avoid moving stops further away from price once a trade is active. Pre-commit to whether you use fixed targets or structural trailing stops before clicking buy or sell.`,
          },
          {
            title: 'Multiple Timeframe Analysis',
            summary: 'Top-down workflow connecting Daily narrative, 4H/1H structure, and 15M/5M execution.',
            durationLabel: '22 min',
            content: `## Top-Down Alignment Framework

- Daily / 4-Hour: Narrative, major liquidity pools, and directional draw
- 1-Hour / 15-Minute: Intermediate structure, session highs/lows, and refined zones
- 5-Minute / 1-Minute: Precise entry confirmation and tight, logical invalidation

Conflict between timeframes is a valid reason to sit on your hands and wait for alignment.`,
          },
          {
            title: 'Backtesting',
            summary: 'Collecting unbiased sample sizes of 50–100 historical setups to quantify expectancy.',
            durationLabel: '20 min',
            content: `## Turning Confidence Into Data

Never deploy real capital on an untested idea. Log at least 50–100 sequential replay trades capturing screenshots, entry rationale, drawdown excursion, R-multiple outcome, and session timing. Review win rate alongside average risk-to-reward to establish true positive expectancy.`,
          },
        ],
      },
      {
        moduleNumber: '05',
        title: 'Risk Management',
        description:
          'Protect capital first through exact position sizing, logical stop placement, mathematical expectancy, and emotional composure.',
        lessons: [
          {
            title: 'Risk-to-Reward Ratios',
            summary: 'Understanding how R-multiples interact with win rate to produce sustainable equity curves.',
            durationLabel: '14 min',
            content: `## The Mathematics of Asymmetric Risk

A trader risking 1R to target 2.5R can break even with less than a 30% win rate. Focus on **process expectancy** rather than chasing a 90% win rate with reckless downside exposure.`,
          },
          {
            title: 'Position Sizing',
            summary: 'Fixed fractional risk formulas (0.5% to 1.0%) tailored to account balance and stop distance.',
            durationLabel: '15 min',
            content: `## Never Guess Your Lot Size

Calculate exact position size on every single trade:
- Determine dollar risk (e.g., 1% of account balance)
- Measure stop-loss distance in pips (including spread allowance)
- Divide dollar risk by (stop-loss pips × pip value per lot)

Consistent fractional sizing prevents any single losing streak from damaging your account.`,
          },
          {
            title: 'Stop-Loss Placement',
            summary: 'Placing stops behind structural invalidation rather than arbitrary tight dollar amounts.',
            durationLabel: '13 min',
            content: `## Respecting Invalidation

A stop-loss belongs where your trade idea is proven wrong—not where you feel uncomfortable losing money. If the structural stop distance produces unacceptable risk, reduce your lot size rather than compressing your stop into normal market noise.`,
          },
          {
            title: 'Trading Psychology',
            summary: 'Managing FOMO, revenge trading, drawdowns, and overconfidence after winning streaks.',
            durationLabel: '18 min',
            content: `## Mastering the Trader Behind the Screen

Most equity drawdowns originate from behavioural breaks rather than technical ignorance. Establish strict daily loss limits (for example, 2 losses maximum per session) and step away from the terminal after completing your trade quota.`,
          },
          {
            title: 'Capital Preservation',
            summary: 'Understanding drawdown recovery mathematics and scaling capital responsibly.',
            durationLabel: '16 min',
            content: `## Survival Unlocks Compounding

A 10% drawdown requires an 11.1% return to recover; a 50% drawdown requires a 100% return just to reach breakeven. Treating capital preservation as your primary mandate separates long-term practitioners from short-term speculators.`,
          },
        ],
      },
      {
        moduleNumber: '06',
        title: 'Practical Trading',
        description:
          'Bridge theory into live execution with structured chart reviews, case studies, trade journaling templates, and performance audits.',
        lessons: [
          {
            title: 'Live Chart Analysis',
            summary: 'Step-by-step pre-session markup marking weekly bias, liquidity targets, and key news events.',
            durationLabel: '24 min',
            content: `## Pre-Session Preparation Routine

Before the London or New York open:
1. Check high-impact economic calendar events for the day
2. Mark previous day high/low and previous week high/low
3. Update directional draw on liquidity on Daily and 4H charts
4. Define your single A+ scenario and sit patiently until price arrives`,
          },
          {
            title: 'Trading Demonstrations',
            summary: 'Walkthrough of end-to-end London and New York session execution sequences.',
            durationLabel: '26 min',
            content: `## Observing Disciplined Execution

Follow complete trade walkthroughs from initial markup through trigger confirmation, risk calculation, active management, and post-trade review—noting why trades skipped are just as valuable as trades executed.`,
          },
          {
            title: 'Case Studies',
            summary: 'Deconstructing winning, breakeven, and losing trades to sharpen pattern recognition.',
            durationLabel: '22 min',
            content: `## Learning Equally From Wins and Losses

A winning trade taken outside your plan is a dangerous error; a losing trade executed flawlessly according to your rules is a professional success. Study real case examples to strengthen objective grading.`,
          },
          {
            title: 'Trade Journaling',
            summary: 'Designing a quantitative and psychological journal capturing before/after screenshots.',
            durationLabel: '15 min',
            content: `## Your Personal Feedback Loop

Record every trade with:
- Date, pair, session, and direction
- Setup grade (A+, A, or rule violation)
- Risk %, planned R:R, and realised R-multiple
- Before and after chart screenshots
- Emotional state notes before entry and after exit`,
          },
          {
            title: 'Strategy Evaluation',
            summary: 'Running monthly equity and mistake audits to refine execution rules systematically.',
            durationLabel: '17 min',
            content: `## Continuous Monthly Calibration

At the close of every month, isolate the single highest-cost behavioural mistake and the single highest-expectancy setup variation. Small iterative refinements compounded over quarters produce genuine edge.`,
          },
        ],
      },
    ],
  },
  {
    slug: 'market-structure-and-liquidity',
    title: 'Market Structure & Liquidity Intensive',
    subtitle: 'Focused deep dive into institutional price delivery and entry refinement',
    description:
      'A concentrated specialist track dedicated to reading liquidity pools, identifying genuine displacement, and refining multi-timeframe entries on major FX pairs.',
    category: 'Technical Analysis',
    level: 'Intermediate',
    thumbnailUrl: TECHNICAL_IMG,
    sortOrder: 1,
    modules: [
      {
        moduleNumber: '01',
        title: 'Institutional Order Flow Basics',
        description: 'Translating classic structure into liquidity-driven narrative.',
        lessons: [
          {
            title: 'External vs. Internal Range Liquidity',
            summary: 'Knowing when price is expanding outward versus rebalancing internally.',
            durationLabel: '19 min',
            isFreePreview: true,
            content: `## Navigating Between Liquidity Pools

Markets alternate continuously between expansion (targeting external swing highs and lows) and retracement (rebalancing internal inefficiencies and fair value gaps). Mapping which phase price occupies dramatically reduces premature counter-trend entries.`,
          },
          {
            title: 'Session Range Engineering',
            summary: 'Using Asian session boundaries to frame London and New York manipulations.',
            durationLabel: '16 min',
            content: `## Framing the Daily Open

The overnight consolidation range sets clear reference liquidity for the European open. Observe how price behaves immediately upon sweeping either boundary rather than chasing initial breakout candles.`,
          },
        ],
      },
    ],
  },
  {
    slug: 'risk-and-psychology-playbook',
    title: 'Risk Preservation & Execution Psychology',
    subtitle: 'Systematic capital protection and behavioural discipline for funded & personal accounts',
    description:
      'Build resilient execution habits, drawdown recovery protocols, and strict quantitative position sizing frameworks designed for long-term market survival.',
    category: 'Risk Management',
    level: 'All Levels',
    thumbnailUrl: INSTITUTIONAL_IMG,
    sortOrder: 2,
    modules: [
      {
        moduleNumber: '01',
        title: 'Drawdown Architecture & Mindset',
        description: 'Designing personal risk guardrails that withstand inevitable losing sequences.',
        lessons: [
          {
            title: 'Building Daily and Weekly Risk Limits',
            summary: 'Hard circuit breakers that eliminate revenge trading during unfavourable conditions.',
            durationLabel: '14 min',
            isFreePreview: true,
            content: `## Automated Discipline

Pre-define your hard daily loss ceiling (e.g., 1.5R to 2R) and weekly drawdown threshold (e.g., 4R). When reached, close charts until the next review cycle. Protecting psychological clarity keeps you sharp for the next A+ environment.`,
          },
          {
            title: 'Post-Trade Review Cadence',
            summary: 'Conducting calm weekend audits that separate execution errors from random variance.',
            durationLabel: '18 min',
            content: `## Grading Process Over Outcome

Tag every historical entry as either **In-Plan** or **Out-of-Plan**. Track the equity curve of In-Plan trades separately—most developing traders discover their strategy is already viable once unplanned entries are removed.`,
          },
        ],
      },
    ],
  },
];

export async function ensureInitialSeed(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      const existingFlag = await db
        .select()
        .from(siteSettings)
        .where(eq(siteSettings.key, 'initial_seed_completed'))
        .limit(1);

      if (existingFlag.length > 0) {
        return;
      }

      // Always seed default site settings safely
      for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
        await db
          .insert(siteSettings)
          .values({ key, value })
          .onConflictDoNothing({ target: siteSettings.key });
      }

      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(courses);

      if (count === 0) {
        for (const c of INITIAL_CURRICULUM) {
          const [insertedCourse] = await db
            .insert(courses)
            .values({
              slug: c.slug,
              title: c.title,
              subtitle: c.subtitle,
              description: c.description,
              category: c.category,
              level: c.level,
              thumbnailUrl: c.thumbnailUrl,
              isPublished: true,
              sortOrder: c.sortOrder,
            })
            .onConflictDoNothing({ target: courses.slug })
            .returning();

          if (!insertedCourse) continue;

          for (let mIdx = 0; mIdx < c.modules.length; mIdx++) {
            const mod = c.modules[mIdx];
            const [insertedModule] = await db
              .insert(modules)
              .values({
                courseId: insertedCourse.id,
                moduleNumber: mod.moduleNumber,
                title: mod.title,
                description: mod.description,
                sortOrder: mIdx,
              })
              .returning();

            for (let lIdx = 0; lIdx < mod.lessons.length; lIdx++) {
              const lesson = mod.lessons[lIdx];
              await db.insert(lessons).values({
                moduleId: insertedModule.id,
                courseId: insertedCourse.id,
                title: lesson.title,
                summary: lesson.summary,
                content: lesson.content,
                videoType: 'none',
                videoUrl: '',
                durationLabel: lesson.durationLabel,
                isPublished: true,
                isFreePreview: Boolean(lesson.isFreePreview),
                sortOrder: lIdx,
              });
            }
          }
        }
      }

      // Mark seed complete so admin deletions persist permanently
      await db
        .insert(siteSettings)
        .values({ key: 'initial_seed_completed', value: 'true' })
        .onConflictDoNothing({ target: siteSettings.key });

      // Store hero banner reference if missing
      await db
        .insert(siteSettings)
        .values({ key: 'heroImageUrl', value: HERO_IMG })
        .onConflictDoNothing({ target: siteSettings.key });
    } catch (error) {
      console.error('Initial seed check failed:', error);
    } finally {
      seedPromise = null;
    }
  })();

  return seedPromise;
}

function nextWeekdayIso(daysAhead: number): string {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  let added = 0;
  while (added < daysAhead) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) added++;
  }
  return d.toISOString().slice(0, 10);
}

let calendarSeedPromise: Promise<void> | null = null;

export async function ensureEconomicEventsSeed(): Promise<void> {
  if (calendarSeedPromise) return calendarSeedPromise;

  calendarSeedPromise = (async () => {
    try {
      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(economicEvents);
      if (count > 0) return;

      const d0 = nextWeekdayIso(0);
      const d1 = nextWeekdayIso(1);
      const d2 = nextWeekdayIso(2);
      const d3 = nextWeekdayIso(3);
      const d4 = nextWeekdayIso(4);
      const d5 = nextWeekdayIso(5);
      const d6 = nextWeekdayIso(6);

      const events = [
        {
          currency: 'USD',
          title: 'Non-Farm Employment Change (NFP)',
          impact: 'high',
          eventDate: d1,
          eventTimeUtc: '13:30',
          previousValue: '192K',
          forecastValue: '175K',
          actualValue: '',
          notes: 'Primary US labour release. Expect elevated spreads and liquidity sweeps on USD majors and XAU/USD.',
        },
        {
          currency: 'USD',
          title: 'Unemployment Rate',
          impact: 'high',
          eventDate: d1,
          eventTimeUtc: '13:30',
          previousValue: '4.1%',
          forecastValue: '4.1%',
          actualValue: '',
          notes: 'Released simultaneously with Non-Farm Payrolls.',
        },
        {
          currency: 'EUR',
          title: 'ECB Monetary Policy Statement & Rate Decision',
          impact: 'high',
          eventDate: d2,
          eventTimeUtc: '13:15',
          previousValue: '3.00%',
          forecastValue: '2.75%',
          actualValue: '',
          notes: 'Follow-up press conference at 13:45 UTC drives EUR volatility.',
        },
        {
          currency: 'GBP',
          title: 'Consumer Price Index (CPI y/y)',
          impact: 'high',
          eventDate: d2,
          eventTimeUtc: '07:00',
          previousValue: '2.6%',
          forecastValue: '2.4%',
          actualValue: '',
          notes: 'Key inflation reading influencing Bank of England rate expectations.',
        },
        {
          currency: 'USD',
          title: 'ISM Manufacturing PMI',
          impact: 'high',
          eventDate: d2,
          eventTimeUtc: '15:00',
          previousValue: '49.3',
          forecastValue: '49.8',
          actualValue: '',
          notes: 'Leading gauge of US industrial demand and input price pressures.',
        },
        {
          currency: 'JPY',
          title: 'BOJ Policy Rate & Outlook Report',
          impact: 'high',
          eventDate: d3,
          eventTimeUtc: '03:00',
          previousValue: '0.50%',
          forecastValue: '0.50%',
          actualValue: '',
          notes: 'Watch JPY cross pairs for rapid repricing during Tokyo session.',
        },
        {
          currency: 'CAD',
          title: 'Employment Change',
          impact: 'high',
          eventDate: d3,
          eventTimeUtc: '13:30',
          previousValue: '28.4K',
          forecastValue: '22.0K',
          actualValue: '',
          notes: 'Released concurrently with US labour or trade updates.',
        },
        {
          currency: 'AUD',
          title: 'CPI q/q Inflation Print',
          impact: 'high',
          eventDate: d4,
          eventTimeUtc: '01:30',
          previousValue: '0.6%',
          forecastValue: '0.5%',
          actualValue: '',
          notes: 'Quarterly inflation benchmark watched by Reserve Bank of Australia.',
        },
        {
          currency: 'GBP',
          title: 'BoE Official Bank Rate Decision',
          impact: 'high',
          eventDate: d4,
          eventTimeUtc: '12:00',
          previousValue: '4.75%',
          forecastValue: '4.50%',
          actualValue: '',
          notes: 'Review MPC vote split alongside headline rate decision.',
        },
        {
          currency: 'USD',
          title: 'Core Retail Sales m/m',
          impact: 'medium',
          eventDate: d4,
          eventTimeUtc: '13:30',
          previousValue: '0.4%',
          forecastValue: '0.3%',
          actualValue: '',
          notes: 'Consumer spending indicator excluding automobile volatility.',
        },
        {
          currency: 'CHF',
          title: 'SNB Consumer Price Index m/m',
          impact: 'medium',
          eventDate: d5,
          eventTimeUtc: '07:30',
          previousValue: '0.1%',
          forecastValue: '0.2%',
          actualValue: '',
          notes: 'Swiss inflation update impacting EUR/CHF and USD/CHF.',
        },
        {
          currency: 'EUR',
          title: 'German Flash Services PMI',
          impact: 'medium',
          eventDate: d5,
          eventTimeUtc: '08:30',
          previousValue: '51.2',
          forecastValue: '51.8',
          actualValue: '',
          notes: 'Core Eurozone growth sentiment indicator during London open.',
        },
        {
          currency: 'USD',
          title: 'FOMC Meeting Minutes',
          impact: 'high',
          eventDate: d5,
          eventTimeUtc: '19:00',
          previousValue: '—',
          forecastValue: '—',
          actualValue: '',
          notes: 'Detailed committee discussion guiding forward USD rate path.',
        },
        {
          currency: 'NZD',
          title: 'RBNZ Business Confidence',
          impact: 'low',
          eventDate: d6,
          eventTimeUtc: '00:00',
          previousValue: '43.5',
          forecastValue: '45.0',
          actualValue: '',
          notes: 'Early Asian session sentiment check on New Zealand economy.',
        },
        {
          currency: 'EUR',
          title: 'Eurozone Trade Balance',
          impact: 'low',
          eventDate: d0,
          eventTimeUtc: '10:00',
          previousValue: '16.0B',
          forecastValue: '14.8B',
          actualValue: '',
          notes: 'Monthly export/import balance affecting long-term EUR flows.',
        },
        {
          currency: 'CAD',
          title: 'Ivey PMI',
          impact: 'medium',
          eventDate: d6,
          eventTimeUtc: '15:00',
          previousValue: '54.2',
          forecastValue: '53.6',
          actualValue: '',
          notes: 'Purchasing managers survey for Canadian corporate activity.',
        },
      ];

      await db.insert(economicEvents).values(events);
    } catch (error) {
      console.error('Economic events seed failed:', error);
    } finally {
      calendarSeedPromise = null;
    }
  })();

  return calendarSeedPromise;
}

