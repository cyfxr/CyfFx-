import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  bio: text('bio').notNull().default(''),
  role: text('role').notNull().default('student'), // 'admin' | 'student'
  status: text('status').notNull().default('active'), // 'active' | 'suspended'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  lastLoginAt: timestamp('last_login_at').defaultNow().notNull(),
});

export const courses = pgTable('courses', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull().default(''),
  description: text('description').notNull().default(''),
  category: text('category').notNull().default('Forex Trading'),
  level: text('level').notNull().default('All Levels'),
  thumbnailUrl: text('thumbnail_url').notNull().default(''),
  isPublished: boolean('is_published').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const modules = pgTable('modules', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),
  moduleNumber: text('module_number').notNull().default('01'),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const lessons = pgTable('lessons', {
  id: serial('id').primaryKey(),
  moduleId: integer('module_id')
    .references(() => modules.id, { onDelete: 'cascade' })
    .notNull(),
  courseId: integer('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  summary: text('summary').notNull().default(''),
  content: text('content').notNull().default(''),
  videoType: text('video_type').notNull().default('none'), // 'youtube' | 'vimeo' | 'upload' | 'none'
  videoUrl: text('video_url').notNull().default(''),
  durationLabel: text('duration_label').notNull().default(''),
  isPublished: boolean('is_published').notNull().default(false),
  isFreePreview: boolean('is_free_preview').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const resources = pgTable('resources', {
  id: serial('id').primaryKey(),
  courseId: integer('course_id').references(() => courses.id, { onDelete: 'set null' }),
  moduleId: integer('module_id').references(() => modules.id, { onDelete: 'set null' }),
  lessonId: integer('lesson_id').references(() => lessons.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  fileName: text('file_name').notNull(),
  fileType: text('file_type').notNull().default('document'), // 'video' | 'pdf' | 'image' | 'thumbnail' | 'document'
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull().default(0),
  storageKey: text('storage_key').notNull().unique(),
  publicUrl: text('public_url').notNull(),
  uploadedByUid: text('uploaded_by_uid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const enrollments = pgTable(
  'enrollments',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    courseId: integer('course_id')
      .references(() => courses.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('active'), // 'active' | 'revoked'
    enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('enrollments_user_course_idx').on(table.userId, table.courseId)],
);

export const lessonProgress = pgTable(
  'lesson_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    courseId: integer('course_id')
      .references(() => courses.id, { onDelete: 'cascade' })
      .notNull(),
    lessonId: integer('lesson_id')
      .references(() => lessons.id, { onDelete: 'cascade' })
      .notNull(),
    completed: boolean('completed').notNull().default(false),
    lastPositionSeconds: integer('last_position_seconds').notNull().default(0),
    completedAt: timestamp('completed_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('lesson_progress_user_lesson_idx').on(table.userId, table.lessonId)],
);

export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  priority: text('priority').notNull().default('normal'), // 'normal' | 'important'
  isPublished: boolean('is_published').notNull().default(true),
  authorUid: text('author_uid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notificationReads = pgTable(
  'notification_reads',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    announcementId: integer('announcement_id')
      .references(() => announcements.id, { onDelete: 'cascade' })
      .notNull(),
    readAt: timestamp('read_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('notification_reads_user_announcement_idx').on(
      table.userId,
      table.announcementId,
    ),
  ],
);

export const testimonials = pgTable('testimonials', {
  id: serial('id').primaryKey(),
  studentName: text('student_name').notNull(),
  roleOrLocation: text('role_or_location').notNull().default(''),
  quote: text('quote').notNull(),
  isPublished: boolean('is_published').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('new'), // 'new' | 'read' | 'resolved'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const economicEvents = pgTable('economic_events', {
  id: serial('id').primaryKey(),
  currency: text('currency').notNull(), // USD, EUR, GBP, JPY, CAD, AUD, CHF, NZD
  title: text('title').notNull(),
  impact: text('impact').notNull().default('high'), // 'high' | 'medium' | 'low'
  eventDate: text('event_date').notNull(), // YYYY-MM-DD
  eventTimeUtc: text('event_time_utc').notNull().default('13:30'), // HH:MM UTC
  previousValue: text('previous_value').notNull().default(''),
  forecastValue: text('forecast_value').notNull().default(''),
  actualValue: text('actual_value').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tradeJournalEntries = pgTable('trade_journal_entries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  pair: text('pair').notNull(), // e.g., EUR/USD
  direction: text('direction').notNull().default('long'), // 'long' | 'short'
  session: text('session').notNull().default('London'), // 'Asian' | 'London' | 'New York'
  entryPrice: text('entry_price').notNull(),
  exitPrice: text('exit_price').notNull().default(''),
  stopLossPrice: text('stop_loss_price').notNull().default(''),
  riskPercent: text('risk_percent').notNull().default('1.0'),
  plannedRr: text('planned_rr').notNull().default(''), // e.g., 2.5
  realizedR: text('realized_r').notNull().default('0'), // e.g., 2.4 or -1.0
  outcome: text('outcome').notNull().default('win'), // 'win' | 'loss' | 'breakeven' | 'open'
  setupTag: text('setup_tag').notNull().default(''),
  notes: text('notes').notNull().default(''),
  screenshotUrl: text('screenshot_url').notNull().default(''),
  screenshotResourceId: integer('screenshot_resource_id').references(() => resources.id, {
    onDelete: 'set null',
  }),
  tradeDate: text('trade_date').notNull(), // YYYY-MM-DD
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const coursesRelations = relations(courses, ({ many }) => ({
  modules: many(modules),
  lessons: many(lessons),
  resources: many(resources),
  enrollments: many(enrollments),
}));

export const modulesRelations = relations(modules, ({ one, many }) => ({
  course: one(courses, { fields: [modules.courseId], references: [courses.id] }),
  lessons: many(lessons),
  resources: many(resources),
}));

export const lessonsRelations = relations(lessons, ({ one, many }) => ({
  module: one(modules, { fields: [lessons.moduleId], references: [modules.id] }),
  course: one(courses, { fields: [lessons.courseId], references: [courses.id] }),
  resources: many(resources),
}));

export const resourcesRelations = relations(resources, ({ one }) => ({
  course: one(courses, { fields: [resources.courseId], references: [courses.id] }),
  module: one(modules, { fields: [resources.moduleId], references: [modules.id] }),
  lesson: one(lessons, { fields: [resources.lessonId], references: [lessons.id] }),
}));

export const enrollmentsRelations = relations(enrollments, ({ one }) => ({
  user: one(users, { fields: [enrollments.userId], references: [users.id] }),
  course: one(courses, { fields: [enrollments.courseId], references: [courses.id] }),
}));

export const lessonProgressRelations = relations(lessonProgress, ({ one }) => ({
  user: one(users, { fields: [lessonProgress.userId], references: [users.id] }),
  course: one(courses, { fields: [lessonProgress.courseId], references: [courses.id] }),
  lesson: one(lessons, { fields: [lessonProgress.lessonId], references: [lessons.id] }),
}));
