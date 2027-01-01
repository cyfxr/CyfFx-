export type AppRoute =
  | { page: 'home' }
  | { page: 'courses' }
  | { page: 'course'; courseId: number }
  | { page: 'learn'; courseId: number; lessonId?: number }
  | { page: 'auth'; mode?: 'login' | 'register' | 'reset' }
  | { page: 'dashboard'; tab?: 'overview' | 'journal' | 'calendar' | 'resources' }
  | { page: 'resources' }
  | { page: 'profile' }
  | { page: 'about' }
  | { page: 'contact' }
  | { page: 'privacy' }
  | { page: 'terms' }
  | { page: 'disclaimer' }
  | { page: 'admin'; section?: AdminSection };

export type AdminSection =
  | 'overview'
  | 'courses'
  | 'modules'
  | 'lessons'
  | 'students'
  | 'announcements'
  | 'testimonials'
  | 'messages'
  | 'media'
  | 'settings';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  bio: string;
  role: 'admin' | 'student';
  status: 'active' | 'suspended';
  createdAt: string;
  lastLoginAt: string;
}

export interface ResourceItem {
  id: number;
  courseId: number | null;
  moduleId: number | null;
  lessonId: number | null;
  title: string;
  fileName: string;
  fileType: 'video' | 'pdf' | 'image' | 'thumbnail' | 'document';
  mimeType: string;
  sizeBytes: number;
  publicUrl: string;
  createdAt: string;
}

export interface LessonSummary {
  id: number;
  moduleId: number;
  courseId: number;
  title: string;
  summary: string;
  content?: string;
  videoType: 'youtube' | 'vimeo' | 'upload' | 'none';
  videoUrl: string;
  durationLabel: string;
  isPublished: boolean;
  isFreePreview: boolean;
  sortOrder: number;
  completed?: boolean;
  lastPositionSeconds?: number;
  resources?: ResourceItem[];
  updatedAt: string;
  createdAt: string;
}

export interface ModuleItem {
  id: number;
  courseId: number;
  moduleNumber: string;
  title: string;
  description: string;
  sortOrder: number;
  lessons: LessonSummary[];
}

export interface CourseItem {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: string;
  thumbnailUrl: string;
  isPublished: boolean;
  sortOrder: number;
  moduleCount?: number;
  lessonCount?: number;
  completedCount?: number;
  progressPercent?: number;
  isEnrolled?: boolean;
  modules?: ModuleItem[];
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementItem {
  id: number;
  title: string;
  body: string;
  priority: 'normal' | 'important';
  isPublished: boolean;
  isRead?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TestimonialItem {
  id: number;
  studentName: string;
  roleOrLocation: string;
  quote: string;
  isPublished: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface SiteSettingsMap {
  academyName: string;
  tagline: string;
  heroDescription: string;
  contactEmail: string;
  contactLocation: string;
  instagramUrl: string;
  youtubeUrl: string;
  telegramUrl: string;
  twitterUrl: string;
  riskDisclaimer: string;
  autoEnrollEnabled: string;
}

export interface EconomicEventItem {
  id: number;
  currency: string;
  title: string;
  impact: 'high' | 'medium' | 'low';
  eventDate: string;
  eventTimeUtc: string;
  previousValue: string;
  forecastValue: string;
  actualValue: string;
  notes: string;
  createdAt: string;
}

export interface TradeJournalItem {
  id: number;
  userId: number;
  pair: string;
  direction: 'long' | 'short';
  session: 'Asian' | 'London' | 'New York';
  entryPrice: string;
  exitPrice: string;
  stopLossPrice: string;
  riskPercent: string;
  plannedRr: string;
  realizedR: string;
  outcome: 'win' | 'loss' | 'breakeven' | 'open';
  setupTag: string;
  notes: string;
  screenshotUrl: string;
  screenshotResourceId: number | null;
  tradeDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface TradeJournalStats {
  totalTrades: number;
  closedTrades: number;
  wins: number;
  losses: number;
  breakevens: number;
  winRate: number;
  netR: number;
  avgR: number;
  profitFactor: number | null;
}

