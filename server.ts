import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  announcements,
  contactMessages,
  courses,
  economicEvents,
  enrollments,
  lessonProgress,
  lessons,
  modules,
  notificationReads,
  resources,
  siteSettings,
  testimonials,
  tradeJournalEntries,
  users,
} from './src/db/schema.ts';
import { ensureEconomicEventsSeed, ensureInitialSeed } from './src/db/seed.ts';
import { sanitizeExternalUrl, slugify } from './src/lib/validation.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Upload storage directory strictly confined inside workspace root
const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_ROOT, { recursive: true });

const ALLOWED_MIME_PREFIXES = ['image/', 'video/'];
const ALLOWED_EXACT_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.mp4',
  '.webm',
  '.mov',
  '.m4v',
  '.pdf',
  '.txt',
  '.csv',
  '.xlsx',
  '.xls',
  '.docx',
  '.doc',
]);

function safeResolveUploadPath(storageKey: string): string | null {
  const normalizedKey = storageKey.replace(/^\/+/, '');
  const resolved = path.resolve(UPLOADS_ROOT, normalizedKey);
  if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) {
    return null;
  }
  return resolved;
}

function classifyFileType(
  mimeType: string,
  requestedType?: string,
): 'video' | 'pdf' | 'image' | 'thumbnail' | 'document' {
  if (requestedType === 'thumbnail' && mimeType.startsWith('image/')) return 'thumbnail';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType.startsWith('image/')) return 'image';
  return 'document';
}

const uploadStorage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const courseIdRaw = String(req.body?.courseId ?? '').replace(/[^0-9]/g, '');
    const moduleIdRaw = String(req.body?.moduleId ?? '').replace(/[^0-9]/g, '');
    const courseFolder = courseIdRaw ? `course-${courseIdRaw}` : 'general';
    const moduleFolder = moduleIdRaw ? `module-${moduleIdRaw}` : 'shared';
    const dest = path.resolve(UPLOADS_ROOT, courseFolder, moduleFolder);
    if (!dest.startsWith(UPLOADS_ROOT + path.sep)) {
      cb(new Error('Invalid upload destination.'), '');
      return;
    }
    fs.mkdirSync(dest, { recursive: true });
    cb(null, dest);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '';
    const base = path
      .basename(file.originalname || 'file', ext)
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .slice(0, 48);
    cb(null, `${crypto.randomUUID()}-${base || 'asset'}${safeExt}`);
  },
});

const upload = multer({
  storage: uploadStorage,
  limits: {
    fileSize: 150 * 1024 * 1024, // 150MB max
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    const mimeAllowed =
      ALLOWED_EXACT_MIMES.has(mime) ||
      ALLOWED_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix));
    if (!ALLOWED_EXTENSIONS.has(ext) || !mimeAllowed) {
      cb(
        new Error(
          'Unsupported file type. Allowed: MP4, WebM, MOV, PDF, JPG, PNG, WebP, DOCX, XLSX, CSV, TXT.',
        ),
      );
      return;
    }
    cb(null, true);
  },
});

// Helper: load settings map
async function loadSiteSettingsMap(): Promise<Record<string, string>> {
  const rows = await db.select().from(siteSettings);
  const map: Record<string, string> = {};
  for (const row of rows) {
    if (row.key === 'initial_seed_completed') continue;
    map[row.key] = row.value;
  }
  return map;
}

// Helper: sanitize DB error response
function sendServerError(res: Response, label: string, error: unknown) {
  console.error(label, error);
  res.status(500).json({ error: 'A server error occurred. Please try again.' });
}

function parsePositiveInt(raw: unknown): number | null {
  const parsed = Number.parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

// ==================== MEDIA SERVING (Range-aware for video) ====================

app.get('/api/media/:id', async (req: Request, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid media ID.' });
    return;
  }

  try {
    const [resource] = await db.select().from(resources).where(eq(resources.id, id)).limit(1);
    if (!resource) {
      res.status(404).json({ error: 'Resource not found.' });
      return;
    }

    const filePath = safeResolveUploadPath(resource.storageKey);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Stored file is no longer available.' });
      return;
    }

    const stat = fs.statSync(filePath);
    const totalSize = stat.size;
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');

    const safeFileName = resource.fileName.replace(/["\r\n]/g, '_');
    const isDownload = req.query['download'] === '1';
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="${safeFileName}"`,
    );

    const range = req.headers.range;
    if (range && resource.mimeType.startsWith('video/')) {
      const match = /bytes=(\d+)-(\d*)/.exec(range);
      if (match) {
        const start = Number.parseInt(match[1], 10);
        const end = match[2] ? Math.min(Number.parseInt(match[2], 10), totalSize - 1) : totalSize - 1;
        if (start >= totalSize || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
          return;
        }
        const chunkSize = end - start + 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          'Content-Length': chunkSize,
          'Content-Type': resource.mimeType,
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }

    res.writeHead(200, {
      'Content-Length': totalSize,
      'Content-Type': resource.mimeType || 'application/octet-stream',
    });
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    sendServerError(res, 'Failed to serve media:', error);
  }
});

// ==================== PUBLIC CATALOG & CONTENT ====================

app.get('/api/public/catalog', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureInitialSeed();

    const [courseRows, modRows, lessonRows, testimonialRows, settingsMap] = await Promise.all([
      db
        .select()
        .from(courses)
        .where(eq(courses.isPublished, true))
        .orderBy(asc(courses.sortOrder), asc(courses.id)),
      db.select().from(modules).orderBy(asc(modules.sortOrder), asc(modules.id)),
      db
        .select({
          id: lessons.id,
          moduleId: lessons.moduleId,
          courseId: lessons.courseId,
          title: lessons.title,
          summary: lessons.summary,
          durationLabel: lessons.durationLabel,
          isPublished: lessons.isPublished,
          isFreePreview: lessons.isFreePreview,
          sortOrder: lessons.sortOrder,
          createdAt: lessons.createdAt,
          updatedAt: lessons.updatedAt,
        })
        .from(lessons)
        .where(eq(lessons.isPublished, true))
        .orderBy(asc(lessons.sortOrder), asc(lessons.id)),
      db
        .select()
        .from(testimonials)
        .where(eq(testimonials.isPublished, true))
        .orderBy(asc(testimonials.sortOrder), desc(testimonials.createdAt)),
      loadSiteSettingsMap(),
    ]);

    const enrolledSet = new Set<number>();
    const completedSet = new Set<number>();
    if (req.dbUser) {
      const [userEnrollments, userProgress] = await Promise.all([
        db
          .select()
          .from(enrollments)
          .where(and(eq(enrollments.userId, req.dbUser.id), eq(enrollments.status, 'active'))),
        db
          .select()
          .from(lessonProgress)
          .where(and(eq(lessonProgress.userId, req.dbUser.id), eq(lessonProgress.completed, true))),
      ]);
      for (const e of userEnrollments) enrolledSet.add(e.courseId);
      for (const p of userProgress) completedSet.add(p.lessonId);
    }

    const formattedCourses = courseRows.map((c) => {
      const cMods = modRows.filter((m) => m.courseId === c.id);
      const cLessons = lessonRows.filter((l) => l.courseId === c.id);
      const completedCount = cLessons.filter((l) => completedSet.has(l.id)).length;
      const progressPercent =
        cLessons.length > 0 ? Math.round((completedCount / cLessons.length) * 100) : 0;

      return {
        ...c,
        moduleCount: cMods.length,
        lessonCount: cLessons.length,
        completedCount,
        progressPercent,
        isEnrolled: req.dbUser?.role === 'admin' || enrolledSet.has(c.id),
        modules: cMods.map((m) => ({
          ...m,
          lessons: cLessons.filter((l) => l.moduleId === m.id),
        })),
      };
    });

    res.json({
      courses: formattedCourses,
      testimonials: testimonialRows,
      settings: settingsMap,
    });
  } catch (error) {
    sendServerError(res, 'Failed to load public catalog:', error);
  }
});

app.get('/api/public/courses/:id', optionalAuth, async (req: AuthRequest, res: Response) => {
  const courseId = parsePositiveInt(req.params['id']);
  if (!courseId) {
    res.status(400).json({ error: 'Invalid course ID.' });
    return;
  }

  try {
    const isAdmin = req.dbUser?.role === 'admin';
    const [course] = await db.select().from(courses).where(eq(courses.id, courseId)).limit(1);
    if (!course || (!course.isPublished && !isAdmin)) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    const [courseMods, courseLessons] = await Promise.all([
      db
        .select()
        .from(modules)
        .where(eq(modules.courseId, courseId))
        .orderBy(asc(modules.sortOrder), asc(modules.id)),
      db
        .select({
          id: lessons.id,
          moduleId: lessons.moduleId,
          courseId: lessons.courseId,
          title: lessons.title,
          summary: lessons.summary,
          durationLabel: lessons.durationLabel,
          videoType: lessons.videoType,
          isPublished: lessons.isPublished,
          isFreePreview: lessons.isFreePreview,
          sortOrder: lessons.sortOrder,
          createdAt: lessons.createdAt,
          updatedAt: lessons.updatedAt,
        })
        .from(lessons)
        .where(
          isAdmin
            ? eq(lessons.courseId, courseId)
            : and(eq(lessons.courseId, courseId), eq(lessons.isPublished, true)),
        )
        .orderBy(asc(lessons.sortOrder), asc(lessons.id)),
    ]);

    let isEnrolled = isAdmin;
    const completedSet = new Set<number>();
    if (req.dbUser) {
      const [enr] = await db
        .select()
        .from(enrollments)
        .where(
          and(
            eq(enrollments.userId, req.dbUser.id),
            eq(enrollments.courseId, courseId),
            eq(enrollments.status, 'active'),
          ),
        )
        .limit(1);
      if (enr) isEnrolled = true;

      const progRows = await db
        .select()
        .from(lessonProgress)
        .where(
          and(
            eq(lessonProgress.userId, req.dbUser.id),
            eq(lessonProgress.courseId, courseId),
            eq(lessonProgress.completed, true),
          ),
        );
      for (const p of progRows) completedSet.add(p.lessonId);
    }

    const completedCount = courseLessons.filter((l) => completedSet.has(l.id)).length;
    res.json({
      course: {
        ...course,
        isEnrolled,
        moduleCount: courseMods.length,
        lessonCount: courseLessons.length,
        completedCount,
        progressPercent:
          courseLessons.length > 0 ? Math.round((completedCount / courseLessons.length) * 100) : 0,
        modules: courseMods.map((m) => ({
          ...m,
          lessons: courseLessons
            .filter((l) => l.moduleId === m.id)
            .map((l) => ({ ...l, completed: completedSet.has(l.id) })),
        })),
      },
    });
  } catch (error) {
    sendServerError(res, 'Failed to fetch course:', error);
  }
});

app.get('/api/search', optionalAuth, async (req: AuthRequest, res: Response) => {
  const q = String(req.query['q'] ?? '').trim();
  if (!q || q.length < 2) {
    res.json({ courses: [], lessons: [] });
    return;
  }

  try {
    const pattern = `%${q}%`;
    const isAdmin = req.dbUser?.role === 'admin';

    const matchedCourses = await db
      .select({
        id: courses.id,
        title: courses.title,
        subtitle: courses.subtitle,
        category: courses.category,
        level: courses.level,
      })
      .from(courses)
      .where(
        and(
          isAdmin ? sql`true` : eq(courses.isPublished, true),
          or(
            ilike(courses.title, pattern),
            ilike(courses.description, pattern),
            ilike(courses.category, pattern),
          ),
        ),
      )
      .limit(12);

    const matchedLessons = await db
      .select({
        id: lessons.id,
        courseId: lessons.courseId,
        moduleId: lessons.moduleId,
        title: lessons.title,
        summary: lessons.summary,
        durationLabel: lessons.durationLabel,
        courseTitle: courses.title,
        moduleTitle: modules.title,
        moduleNumber: modules.moduleNumber,
      })
      .from(lessons)
      .innerJoin(courses, eq(lessons.courseId, courses.id))
      .innerJoin(modules, eq(lessons.moduleId, modules.id))
      .where(
        and(
          isAdmin ? sql`true` : and(eq(lessons.isPublished, true), eq(courses.isPublished, true)),
          or(ilike(lessons.title, pattern), ilike(lessons.summary, pattern)),
        ),
      )
      .limit(20);

    res.json({ courses: matchedCourses, lessons: matchedLessons });
  } catch (error) {
    sendServerError(res, 'Search failed:', error);
  }
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(4000),
});

app.post('/api/public/contact', async (req: Request, res: Response) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all contact fields accurately.' });
    return;
  }

  try {
    const [created] = await db
      .insert(contactMessages)
      .values({
        name: parsed.data.name,
        email: parsed.data.email,
        subject: parsed.data.subject,
        message: parsed.data.message,
        status: 'new',
      })
      .returning();
    res.status(201).json({ message: 'Inquiry received.', id: created.id });
  } catch (error) {
    sendServerError(res, 'Failed to submit contact form:', error);
  }
});

// ==================== AUTHENTICATED STUDENT ROUTES ====================

app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({ user: req.dbUser });
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  bio: z.string().trim().max(600).optional(),
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile details.' });
    return;
  }

  try {
    const [updated] = await db
      .update(users)
      .set({
        ...(parsed.data.fullName !== undefined ? { fullName: parsed.data.fullName } : {}),
        ...(parsed.data.bio !== undefined ? { bio: parsed.data.bio } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.dbUser!.id))
      .returning();
    res.json({ user: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update profile:', error);
  }
});

app.get('/api/me/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.dbUser!.id;
    const isAdmin = req.dbUser!.role === 'admin';

    const [
      userEnrollments,
      allCourses,
      allModules,
      allLessons,
      progressRows,
      announcementRows,
      readRows,
    ] = await Promise.all([
      db
        .select()
        .from(enrollments)
        .where(and(eq(enrollments.userId, userId), eq(enrollments.status, 'active'))),
      db
        .select()
        .from(courses)
        .where(isAdmin ? sql`true` : eq(courses.isPublished, true))
        .orderBy(asc(courses.sortOrder), asc(courses.id)),
      db.select().from(modules).orderBy(asc(modules.sortOrder), asc(modules.id)),
      db
        .select()
        .from(lessons)
        .where(isAdmin ? sql`true` : eq(lessons.isPublished, true))
        .orderBy(asc(lessons.sortOrder), asc(lessons.id)),
      db
        .select()
        .from(lessonProgress)
        .where(eq(lessonProgress.userId, userId))
        .orderBy(desc(lessonProgress.updatedAt)),
      db
        .select()
        .from(announcements)
        .where(eq(announcements.isPublished, true))
        .orderBy(desc(announcements.createdAt))
        .limit(15),
      db.select().from(notificationReads).where(eq(notificationReads.userId, userId)),
    ]);

    const enrolledIds = new Set(userEnrollments.map((e) => e.courseId));
    const enrolledCourses = allCourses.filter((c) => isAdmin || enrolledIds.has(c.id));
    const completedSet = new Set(progressRows.filter((p) => p.completed).map((p) => p.lessonId));
    const readAnnouncementIds = new Set(readRows.map((r) => r.announcementId));

    const enrichedCourses = enrolledCourses.map((c) => {
      const cMods = allModules.filter((m) => m.courseId === c.id);
      const cLessons = allLessons.filter((l) => l.courseId === c.id);
      const completedCount = cLessons.filter((l) => completedSet.has(l.id)).length;
      const nextLesson = cLessons.find((l) => !completedSet.has(l.id)) || cLessons[0] || null;
      return {
        ...c,
        moduleCount: cMods.length,
        lessonCount: cLessons.length,
        completedCount,
        progressPercent:
          cLessons.length > 0 ? Math.round((completedCount / cLessons.length) * 100) : 0,
        nextLessonId: nextLesson?.id ?? null,
        nextLessonTitle: nextLesson?.title ?? null,
      };
    });

    const accessibleCourseIds = enrolledCourses.map((c) => c.id);
    const recentLessons = allLessons
      .filter((l) => accessibleCourseIds.includes(l.courseId))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 6)
      .map((l) => {
        const course = allCourses.find((c) => c.id === l.courseId);
        const mod = allModules.find((m) => m.id === l.moduleId);
        return {
          id: l.id,
          courseId: l.courseId,
          courseTitle: course?.title ?? '',
          moduleNumber: mod?.moduleNumber ?? '',
          moduleTitle: mod?.title ?? '',
          title: l.title,
          durationLabel: l.durationLabel,
          completed: completedSet.has(l.id),
          createdAt: l.createdAt,
        };
      });

    const downloadableResources =
      accessibleCourseIds.length > 0
        ? await db
            .select()
            .from(resources)
            .where(
              and(
                inArray(resources.courseId, accessibleCourseIds),
                inArray(resources.fileType, ['pdf', 'document', 'image']),
              ),
            )
            .orderBy(desc(resources.createdAt))
            .limit(20)
        : [];

    const learningHistory = progressRows.slice(0, 10).map((p) => {
      const lesson = allLessons.find((l) => l.id === p.lessonId);
      const course = allCourses.find((c) => c.id === p.courseId);
      return {
        lessonId: p.lessonId,
        courseId: p.courseId,
        lessonTitle: lesson?.title ?? 'Lesson',
        courseTitle: course?.title ?? '',
        completed: p.completed,
        updatedAt: p.updatedAt,
      };
    });

    res.json({
      enrolledCourses: enrichedCourses,
      recentLessons,
      announcements: announcementRows.map((a) => ({
        ...a,
        isRead: readAnnouncementIds.has(a.id),
      })),
      unreadCount: announcementRows.filter((a) => !readAnnouncementIds.has(a.id)).length,
      resources: downloadableResources,
      learningHistory,
    });
  } catch (error) {
    sendServerError(res, 'Failed to load student dashboard:', error);
  }
});

app.post('/api/me/enroll', requireAuth, async (req: AuthRequest, res: Response) => {
  const courseId = parsePositiveInt(req.body?.courseId);
  if (!courseId) {
    res.status(400).json({ error: 'Invalid course ID.' });
    return;
  }

  try {
    const [course] = await db.select().from(courses).where(eq(courses.id, courseId)).limit(1);
    if (!course || (!course.isPublished && req.dbUser!.role !== 'admin')) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }

    const [setting] = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.key, 'autoEnrollEnabled'))
      .limit(1);

    if (setting?.value === 'false' && req.dbUser!.role !== 'admin') {
      res.status(403).json({
        error: 'Self-enrollment is currently closed. Please contact CYF FX admissions for access.',
      });
      return;
    }

    await db
      .insert(enrollments)
      .values({
        userId: req.dbUser!.id,
        courseId,
        status: 'active',
      })
      .onConflictDoUpdate({
        target: [enrollments.userId, enrollments.courseId],
        set: { status: 'active' },
      });

    res.json({ enrolled: true, courseId });
  } catch (error) {
    sendServerError(res, 'Failed to enroll in course:', error);
  }
});

app.get('/api/me/lessons/:lessonId', optionalAuth, async (req: AuthRequest, res: Response) => {
  const lessonId = parsePositiveInt(req.params['lessonId']);
  if (!lessonId) {
    res.status(400).json({ error: 'Invalid lesson ID.' });
    return;
  }

  try {
    const [lesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
    if (!lesson) {
      res.status(404).json({ error: 'Lesson not found.' });
      return;
    }

    const isAdmin = req.dbUser?.role === 'admin';
    if (!lesson.isPublished && !isAdmin) {
      res.status(404).json({ error: 'Lesson not available.' });
      return;
    }

    let canAccess = isAdmin || lesson.isFreePreview;
    if (!canAccess && req.dbUser) {
      const [enr] = await db
        .select()
        .from(enrollments)
        .where(
          and(
            eq(enrollments.userId, req.dbUser.id),
            eq(enrollments.courseId, lesson.courseId),
            eq(enrollments.status, 'active'),
          ),
        )
        .limit(1);
      if (enr) canAccess = true;
    }

    if (!canAccess) {
      res.status(403).json({ error: 'Enroll in this course to unlock this lesson.' });
      return;
    }

    const lessonResources = await db
      .select()
      .from(resources)
      .where(eq(resources.lessonId, lessonId))
      .orderBy(asc(resources.createdAt));

    let completed = false;
    let lastPositionSeconds = 0;
    if (req.dbUser) {
      const [prog] = await db
        .select()
        .from(lessonProgress)
        .where(
          and(
            eq(lessonProgress.userId, req.dbUser.id),
            eq(lessonProgress.lessonId, lessonId),
          ),
        )
        .limit(1);
      if (prog) {
        completed = prog.completed;
        lastPositionSeconds = prog.lastPositionSeconds;
      }
    }

    res.json({
      lesson: {
        ...lesson,
        completed,
        lastPositionSeconds,
        resources: lessonResources,
      },
    });
  } catch (error) {
    sendServerError(res, 'Failed to load lesson:', error);
  }
});

app.post('/api/me/progress', requireAuth, async (req: AuthRequest, res: Response) => {
  const lessonId = parsePositiveInt(req.body?.lessonId);
  const completed =
    typeof req.body?.completed === 'boolean' ? req.body.completed : undefined;
  const lastPositionSeconds =
    typeof req.body?.lastPositionSeconds === 'number' && req.body.lastPositionSeconds >= 0
      ? Math.floor(req.body.lastPositionSeconds)
      : undefined;

  if (!lessonId) {
    res.status(400).json({ error: 'Invalid lesson ID.' });
    return;
  }

  try {
    const [lesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId)).limit(1);
    if (!lesson) {
      res.status(404).json({ error: 'Lesson not found.' });
      return;
    }

    const userId = req.dbUser!.id;
    const isAdmin = req.dbUser!.role === 'admin';
    if (!isAdmin && !lesson.isFreePreview) {
      const [enr] = await db
        .select()
        .from(enrollments)
        .where(
          and(
            eq(enrollments.userId, userId),
            eq(enrollments.courseId, lesson.courseId),
            eq(enrollments.status, 'active'),
          ),
        )
        .limit(1);
      if (!enr) {
        res.status(403).json({ error: 'Please enroll in this course to save progress.' });
        return;
      }
    }

    const existing = await db
      .select()
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lessonId)))
      .limit(1);

    const nextCompleted = completed ?? existing[0]?.completed ?? false;
    const nextPosition = lastPositionSeconds ?? existing[0]?.lastPositionSeconds ?? 0;

    const [saved] = await db
      .insert(lessonProgress)
      .values({
        userId,
        courseId: lesson.courseId,
        lessonId,
        completed: nextCompleted,
        lastPositionSeconds: nextPosition,
        completedAt: nextCompleted ? new Date() : null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [lessonProgress.userId, lessonProgress.lessonId],
        set: {
          completed: nextCompleted,
          lastPositionSeconds: nextPosition,
          completedAt: nextCompleted ? new Date() : null,
          updatedAt: new Date(),
        },
      })
      .returning();

    res.json({ progress: saved });
  } catch (error) {
    sendServerError(res, 'Failed to save progress:', error);
  }
});

app.post('/api/me/notifications/read', requireAuth, async (req: AuthRequest, res: Response) => {
  const announcementId = parsePositiveInt(req.body?.announcementId);
  try {
    if (announcementId) {
      await db
        .insert(notificationReads)
        .values({ userId: req.dbUser!.id, announcementId })
        .onConflictDoNothing();
    } else {
      const pubAnnouncements = await db
        .select({ id: announcements.id })
        .from(announcements)
        .where(eq(announcements.isPublished, true));
      for (const a of pubAnnouncements) {
        await db
          .insert(notificationReads)
          .values({ userId: req.dbUser!.id, announcementId: a.id })
          .onConflictDoNothing();
      }
    }
    res.json({ ok: true });
  } catch (error) {
    sendServerError(res, 'Failed to mark notifications read:', error);
  }
});

// ==================== ADMINISTRATOR ROUTES (RBAC Protected) ====================

app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const [
      studentCountRes,
      courseCountRes,
      publishedCourseRes,
      lessonCountRes,
      enrollmentCountRes,
      unreadMessagesRes,
      recentStudents,
      recentLessons,
      allCourses,
      allEnrollments,
      allLessons,
    ] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(eq(users.role, 'student')),
      db.select({ count: sql<number>`count(*)::int` }).from(courses),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(courses)
        .where(eq(courses.isPublished, true)),
      db.select({ count: sql<number>`count(*)::int` }).from(lessons),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(enrollments)
        .where(eq(enrollments.status, 'active')),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(contactMessages)
        .where(eq(contactMessages.status, 'new')),
      db
        .select({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          status: users.status,
          createdAt: users.createdAt,
          lastLoginAt: users.lastLoginAt,
        })
        .from(users)
        .where(eq(users.role, 'student'))
        .orderBy(desc(users.createdAt))
        .limit(8),
      db
        .select({
          id: lessons.id,
          title: lessons.title,
          courseId: lessons.courseId,
          isPublished: lessons.isPublished,
          updatedAt: lessons.updatedAt,
          courseTitle: courses.title,
        })
        .from(lessons)
        .innerJoin(courses, eq(lessons.courseId, courses.id))
        .orderBy(desc(lessons.updatedAt))
        .limit(8),
      db.select().from(courses).orderBy(asc(courses.sortOrder), asc(courses.id)),
      db.select().from(enrollments).where(eq(enrollments.status, 'active')),
      db.select().from(lessons),
    ]);

    const courseActivity = allCourses.map((c) => ({
      id: c.id,
      title: c.title,
      isPublished: c.isPublished,
      enrollments: allEnrollments.filter((e) => e.courseId === c.id).length,
      lessons: allLessons.filter((l) => l.courseId === c.id).length,
    }));

    res.json({
      stats: {
        totalStudents: studentCountRes[0]?.count ?? 0,
        totalCourses: courseCountRes[0]?.count ?? 0,
        publishedCourses: publishedCourseRes[0]?.count ?? 0,
        totalLessons: lessonCountRes[0]?.count ?? 0,
        activeEnrollments: enrollmentCountRes[0]?.count ?? 0,
        unreadMessages: unreadMessagesRes[0]?.count ?? 0,
      },
      recentStudents,
      recentLessons,
      courseActivity,
    });
  } catch (error) {
    sendServerError(res, 'Failed to load admin overview:', error);
  }
});

// --- Admin Courses ---

app.get('/api/admin/courses', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const [courseRows, modRows, lessonRows] = await Promise.all([
      db.select().from(courses).orderBy(asc(courses.sortOrder), asc(courses.id)),
      db.select().from(modules).orderBy(asc(modules.sortOrder), asc(modules.id)),
      db.select().from(lessons).orderBy(asc(lessons.sortOrder), asc(lessons.id)),
    ]);

    res.json({
      courses: courseRows.map((c) => ({
        ...c,
        moduleCount: modRows.filter((m) => m.courseId === c.id).length,
        lessonCount: lessonRows.filter((l) => l.courseId === c.id).length,
        modules: modRows
          .filter((m) => m.courseId === c.id)
          .map((m) => ({
            ...m,
            lessons: lessonRows.filter((l) => l.moduleId === m.id),
          })),
      })),
    });
  } catch (error) {
    sendServerError(res, 'Failed to load admin courses:', error);
  }
});

const courseBodySchema = z.object({
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(240).optional().default(''),
  description: z.string().trim().max(4000).optional().default(''),
  category: z.string().trim().max(80).optional().default('Forex Trading'),
  level: z.string().trim().max(60).optional().default('All Levels'),
  thumbnailUrl: z.string().trim().max(500).optional().default(''),
  isPublished: z.boolean().optional().default(false),
  sortOrder: z.number().int().optional(),
});

app.post('/api/admin/courses', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = courseBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid course title and details.' });
    return;
  }

  try {
    const baseSlug = slugify(parsed.data.title) || `course-${Date.now()}`;
    const uniqueSlug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
    const [{ maxOrder }] = await db
      .select({ maxOrder: sql<number>`coalesce(max(${courses.sortOrder}), -1)::int` })
      .from(courses);

    const [created] = await db
      .insert(courses)
      .values({
        slug: uniqueSlug,
        title: parsed.data.title,
        subtitle: parsed.data.subtitle,
        description: parsed.data.description,
        category: parsed.data.category,
        level: parsed.data.level,
        thumbnailUrl: sanitizeExternalUrl(parsed.data.thumbnailUrl),
        isPublished: parsed.data.isPublished,
        sortOrder: parsed.data.sortOrder ?? maxOrder + 1,
      })
      .returning();

    res.status(201).json({ course: created });
  } catch (error) {
    sendServerError(res, 'Failed to create course:', error);
  }
});

app.patch('/api/admin/courses/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid course ID.' });
    return;
  }
  const parsed = courseBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid course update payload.' });
    return;
  }

  try {
    const [updated] = await db
      .update(courses)
      .set({
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.subtitle !== undefined ? { subtitle: parsed.data.subtitle } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
        ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
        ...(parsed.data.level !== undefined ? { level: parsed.data.level } : {}),
        ...(parsed.data.thumbnailUrl !== undefined
          ? { thumbnailUrl: sanitizeExternalUrl(parsed.data.thumbnailUrl) }
          : {}),
        ...(parsed.data.isPublished !== undefined ? { isPublished: parsed.data.isPublished } : {}),
        ...(parsed.data.sortOrder !== undefined ? { sortOrder: parsed.data.sortOrder } : {}),
        updatedAt: new Date(),
      })
      .where(eq(courses.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    res.json({ course: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update course:', error);
  }
});

app.post('/api/admin/courses/reorder', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const orderedIds = Array.isArray(req.body?.orderedIds)
    ? req.body.orderedIds.map((x: unknown) => parsePositiveInt(x)).filter(Boolean)
    : [];
  try {
    for (let i = 0; i < orderedIds.length; i++) {
      await db
        .update(courses)
        .set({ sortOrder: i, updatedAt: new Date() })
        .where(eq(courses.id, orderedIds[i] as number));
    }
    res.json({ ok: true });
  } catch (error) {
    sendServerError(res, 'Failed to reorder courses:', error);
  }
});

app.delete('/api/admin/courses/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid course ID.' });
    return;
  }
  try {
    const [deleted] = await db.delete(courses).where(eq(courses.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    res.json({ deleted: true, id });
  } catch (error) {
    sendServerError(res, 'Failed to delete course:', error);
  }
});

// --- Admin Modules ---

const moduleBodySchema = z.object({
  courseId: z.number().int().positive(),
  moduleNumber: z.string().trim().min(1).max(12).optional(),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1500).optional().default(''),
  sortOrder: z.number().int().optional(),
});

app.post('/api/admin/modules', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = moduleBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a course and module title.' });
    return;
  }
  try {
    const [{ maxOrder, count }] = await db
      .select({
        maxOrder: sql<number>`coalesce(max(${modules.sortOrder}), -1)::int`,
        count: sql<number>`count(*)::int`,
      })
      .from(modules)
      .where(eq(modules.courseId, parsed.data.courseId));

    const num = parsed.data.moduleNumber || String(count + 1).padStart(2, '0');
    const [created] = await db
      .insert(modules)
      .values({
        courseId: parsed.data.courseId,
        moduleNumber: num,
        title: parsed.data.title,
        description: parsed.data.description,
        sortOrder: parsed.data.sortOrder ?? maxOrder + 1,
      })
      .returning();

    res.status(201).json({ module: created });
  } catch (error) {
    sendServerError(res, 'Failed to create module:', error);
  }
});

app.patch('/api/admin/modules/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid module ID.' });
    return;
  }
  const parsed = moduleBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid module payload.' });
    return;
  }

  try {
    const [updated] = await db
      .update(modules)
      .set({
        ...(parsed.data.courseId !== undefined ? { courseId: parsed.data.courseId } : {}),
        ...(parsed.data.moduleNumber !== undefined ? { moduleNumber: parsed.data.moduleNumber } : {}),
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
        ...(parsed.data.sortOrder !== undefined ? { sortOrder: parsed.data.sortOrder } : {}),
        updatedAt: new Date(),
      })
      .where(eq(modules.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Module not found.' });
      return;
    }
    res.json({ module: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update module:', error);
  }
});

app.post('/api/admin/modules/reorder', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const orderedIds = Array.isArray(req.body?.orderedIds)
    ? req.body.orderedIds.map((x: unknown) => parsePositiveInt(x)).filter(Boolean)
    : [];
  try {
    for (let i = 0; i < orderedIds.length; i++) {
      await db
        .update(modules)
        .set({
          sortOrder: i,
          moduleNumber: String(i + 1).padStart(2, '0'),
          updatedAt: new Date(),
        })
        .where(eq(modules.id, orderedIds[i] as number));
    }
    res.json({ ok: true });
  } catch (error) {
    sendServerError(res, 'Failed to reorder modules:', error);
  }
});

app.delete('/api/admin/modules/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid module ID.' });
    return;
  }
  try {
    const [deleted] = await db.delete(modules).where(eq(modules.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Module not found.' });
      return;
    }
    res.json({ deleted: true, id });
  } catch (error) {
    sendServerError(res, 'Failed to delete module:', error);
  }
});

// --- Admin Lessons ---

const lessonBodySchema = z.object({
  courseId: z.number().int().positive(),
  moduleId: z.number().int().positive(),
  title: z.string().trim().min(2).max(200),
  summary: z.string().trim().max(500).optional().default(''),
  content: z.string().max(40000).optional().default(''),
  videoType: z.enum(['youtube', 'vimeo', 'upload', 'none']).optional().default('none'),
  videoUrl: z.string().trim().max(1000).optional().default(''),
  durationLabel: z.string().trim().max(40).optional().default(''),
  isPublished: z.boolean().optional().default(false),
  isFreePreview: z.boolean().optional().default(false),
  sortOrder: z.number().int().optional(),
});

app.get('/api/admin/lessons/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid lesson ID.' });
    return;
  }
  try {
    const [lesson] = await db.select().from(lessons).where(eq(lessons.id, id)).limit(1);
    if (!lesson) {
      res.status(404).json({ error: 'Lesson not found.' });
      return;
    }
    const lessonRes = await db
      .select()
      .from(resources)
      .where(eq(resources.lessonId, id))
      .orderBy(asc(resources.createdAt));
    res.json({ lesson: { ...lesson, resources: lessonRes } });
  } catch (error) {
    sendServerError(res, 'Failed to load lesson:', error);
  }
});

app.post('/api/admin/lessons', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = lessonBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete the required lesson fields.' });
    return;
  }

  try {
    const [targetMod] = await db
      .select()
      .from(modules)
      .where(eq(modules.id, parsed.data.moduleId))
      .limit(1);
    if (!targetMod) {
      res.status(404).json({ error: 'Selected module not found.' });
      return;
    }

    const [{ maxOrder }] = await db
      .select({ maxOrder: sql<number>`coalesce(max(${lessons.sortOrder}), -1)::int` })
      .from(lessons)
      .where(eq(lessons.moduleId, parsed.data.moduleId));

    const [created] = await db
      .insert(lessons)
      .values({
        courseId: targetMod.courseId,
        moduleId: targetMod.id,
        title: parsed.data.title,
        summary: parsed.data.summary,
        content: parsed.data.content,
        videoType: parsed.data.videoType,
        videoUrl: sanitizeExternalUrl(parsed.data.videoUrl),
        durationLabel: parsed.data.durationLabel,
        isPublished: parsed.data.isPublished,
        isFreePreview: parsed.data.isFreePreview,
        sortOrder: parsed.data.sortOrder ?? maxOrder + 1,
      })
      .returning();

    res.status(201).json({ lesson: created });
  } catch (error) {
    sendServerError(res, 'Failed to create lesson:', error);
  }
});

app.patch('/api/admin/lessons/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid lesson ID.' });
    return;
  }
  const parsed = lessonBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid lesson update payload.' });
    return;
  }

  try {
    let resolvedCourseId = parsed.data.courseId;
    if (parsed.data.moduleId !== undefined) {
      const [mod] = await db
        .select()
        .from(modules)
        .where(eq(modules.id, parsed.data.moduleId))
        .limit(1);
      if (!mod) {
        res.status(404).json({ error: 'Target module not found.' });
        return;
      }
      resolvedCourseId = mod.courseId;
    }

    const [updated] = await db
      .update(lessons)
      .set({
        ...(resolvedCourseId !== undefined ? { courseId: resolvedCourseId } : {}),
        ...(parsed.data.moduleId !== undefined ? { moduleId: parsed.data.moduleId } : {}),
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.summary !== undefined ? { summary: parsed.data.summary } : {}),
        ...(parsed.data.content !== undefined ? { content: parsed.data.content } : {}),
        ...(parsed.data.videoType !== undefined ? { videoType: parsed.data.videoType } : {}),
        ...(parsed.data.videoUrl !== undefined
          ? { videoUrl: sanitizeExternalUrl(parsed.data.videoUrl) }
          : {}),
        ...(parsed.data.durationLabel !== undefined ? { durationLabel: parsed.data.durationLabel } : {}),
        ...(parsed.data.isPublished !== undefined ? { isPublished: parsed.data.isPublished } : {}),
        ...(parsed.data.isFreePreview !== undefined ? { isFreePreview: parsed.data.isFreePreview } : {}),
        ...(parsed.data.sortOrder !== undefined ? { sortOrder: parsed.data.sortOrder } : {}),
        updatedAt: new Date(),
      })
      .where(eq(lessons.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Lesson not found.' });
      return;
    }
    res.json({ lesson: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update lesson:', error);
  }
});

app.post('/api/admin/lessons/reorder', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const orderedIds = Array.isArray(req.body?.orderedIds)
    ? req.body.orderedIds.map((x: unknown) => parsePositiveInt(x)).filter(Boolean)
    : [];
  try {
    for (let i = 0; i < orderedIds.length; i++) {
      await db
        .update(lessons)
        .set({ sortOrder: i, updatedAt: new Date() })
        .where(eq(lessons.id, orderedIds[i] as number));
    }
    res.json({ ok: true });
  } catch (error) {
    sendServerError(res, 'Failed to reorder lessons:', error);
  }
});

app.delete('/api/admin/lessons/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid lesson ID.' });
    return;
  }
  try {
    const lessonRes = await db.select().from(resources).where(eq(resources.lessonId, id));
    const [deleted] = await db.delete(lessons).where(eq(lessons.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Lesson not found.' });
      return;
    }
    // Remove orphaned files from disk safely
    for (const r of lessonRes) {
      const fp = safeResolveUploadPath(r.storageKey);
      if (fp && fs.existsSync(fp)) {
        try {
          fs.unlinkSync(fp);
        } catch {
          // Non-fatal cleanup error
        }
      }
    }
    res.json({ deleted: true, id });
  } catch (error) {
    sendServerError(res, 'Failed to delete lesson:', error);
  }
});

// --- Admin File Uploads & Media Library ---

app.post(
  '/api/admin/upload',
  requireAuth,
  requireAdmin,
  (req: AuthRequest, res: Response, next: NextFunction) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const message =
          err instanceof Error ? err.message : 'File upload failed validation.';
        res.status(400).json({ error: message });
        return;
      }
      next();
    });
  },
  async (req: AuthRequest, res: Response) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select a file to upload.' });
      return;
    }

    try {
      const courseId = parsePositiveInt(req.body?.courseId);
      const moduleId = parsePositiveInt(req.body?.moduleId);
      const lessonId = parsePositiveInt(req.body?.lessonId);
      const requestedType = String(req.body?.fileType ?? '');
      const title = String(req.body?.title ?? file.originalname).trim().slice(0, 180) || file.originalname;
      const relativeKey = path.relative(UPLOADS_ROOT, file.path).split(path.sep).join('/');
      const fileType = classifyFileType(file.mimetype, requestedType);

      const [created] = await db
        .insert(resources)
        .values({
          courseId,
          moduleId,
          lessonId,
          title,
          fileName: file.originalname,
          fileType,
          mimeType: file.mimetype || 'application/octet-stream',
          sizeBytes: file.size,
          storageKey: relativeKey,
          publicUrl: 'pending',
          uploadedByUid: req.dbUser!.uid,
        })
        .returning();

      const publicUrl = `/api/media/${created.id}`;
      const [updated] = await db
        .update(resources)
        .set({ publicUrl })
        .where(eq(resources.id, created.id))
        .returning();

      res.status(201).json({ resource: updated });
    } catch (error) {
      if (file?.path && fs.existsSync(file.path)) {
        try {
          fs.unlinkSync(file.path);
        } catch {
          // ignore
        }
      }
      sendServerError(res, 'Failed to save uploaded file metadata:', error);
    }
  },
);

app.get('/api/admin/media', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(resources).orderBy(desc(resources.createdAt));
    res.json({ resources: rows });
  } catch (error) {
    sendServerError(res, 'Failed to load media library:', error);
  }
});

app.delete('/api/admin/media/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid resource ID.' });
    return;
  }
  try {
    const [deleted] = await db.delete(resources).where(eq(resources.id, id)).returning();
    if (!deleted) {
      res.status(404).json({ error: 'Resource not found.' });
      return;
    }
    const fp = safeResolveUploadPath(deleted.storageKey);
    if (fp && fs.existsSync(fp)) {
      fs.unlinkSync(fp);
    }
    res.json({ deleted: true, id });
  } catch (error) {
    sendServerError(res, 'Failed to delete media:', error);
  }
});

// --- Admin Student Management ---

app.get('/api/admin/students', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const q = String(req.query['q'] ?? '').trim();
  try {
    const pattern = `%${q}%`;
    const [userRows, allEnrollments, allProgress, allCourses, allLessons] = await Promise.all([
      db
        .select({
          id: users.id,
          uid: users.uid,
          email: users.email,
          fullName: users.fullName,
          avatarUrl: users.avatarUrl,
          bio: users.bio,
          role: users.role,
          status: users.status,
          createdAt: users.createdAt,
          lastLoginAt: users.lastLoginAt,
        })
        .from(users)
        .where(
          q
            ? or(ilike(users.email, pattern), ilike(users.fullName, pattern))
            : sql`true`,
        )
        .orderBy(desc(users.createdAt)),
      db.select().from(enrollments),
      db.select().from(lessonProgress).where(eq(lessonProgress.completed, true)),
      db.select({ id: courses.id, title: courses.title }).from(courses),
      db.select({ id: lessons.id, courseId: lessons.courseId }).from(lessons),
    ]);

    const students = userRows.map((u) => {
      const uEnroll = allEnrollments.filter((e) => e.userId === u.id && e.status === 'active');
      const uCompleted = allProgress.filter((p) => p.userId === u.id);
      const enrolledCourses = uEnroll.map((e) => {
        const c = allCourses.find((course) => course.id === e.courseId);
        const totalLessons = allLessons.filter((l) => l.courseId === e.courseId).length;
        const doneCount = uCompleted.filter((p) => p.courseId === e.courseId).length;
        return {
          courseId: e.courseId,
          title: c?.title ?? 'Course',
          progressPercent: totalLessons > 0 ? Math.round((doneCount / totalLessons) * 100) : 0,
        };
      });

      return {
        ...u,
        enrolledCount: uEnroll.length,
        completedLessonsCount: uCompleted.length,
        enrolledCourses,
      };
    });

    res.json({ students });
  } catch (error) {
    sendServerError(res, 'Failed to load students:', error);
  }
});

app.patch('/api/admin/students/:id/status', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  const status = req.body?.status === 'suspended' ? 'suspended' : req.body?.status === 'active' ? 'active' : null;
  if (!id || !status) {
    res.status(400).json({ error: 'Invalid student ID or status.' });
    return;
  }
  if (id === req.dbUser!.id && status === 'suspended') {
    res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
    return;
  }
  try {
    const [updated] = await db
      .update(users)
      .set({ status, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.json({ student: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update student status:', error);
  }
});

app.post('/api/admin/students/:id/enrollment', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const userId = parsePositiveInt(req.params['id']);
  const courseId = parsePositiveInt(req.body?.courseId);
  const action = req.body?.action === 'revoke' ? 'revoke' : 'grant';
  if (!userId || !courseId) {
    res.status(400).json({ error: 'Invalid student or course ID.' });
    return;
  }

  try {
    if (action === 'revoke') {
      await db
        .update(enrollments)
        .set({ status: 'revoked' })
        .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)));
    } else {
      await db
        .insert(enrollments)
        .values({ userId, courseId, status: 'active' })
        .onConflictDoUpdate({
          target: [enrollments.userId, enrollments.courseId],
          set: { status: 'active' },
        });
    }
    res.json({ ok: true, action, courseId });
  } catch (error) {
    sendServerError(res, 'Failed to update enrollment:', error);
  }
});

// --- Admin Announcements ---

app.get('/api/admin/announcements', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(announcements).orderBy(desc(announcements.createdAt));
    res.json({ announcements: rows });
  } catch (error) {
    sendServerError(res, 'Failed to load announcements:', error);
  }
});

const announcementSchema = z.object({
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(4).max(3000),
  priority: z.enum(['normal', 'important']).optional().default('normal'),
  isPublished: z.boolean().optional().default(true),
});

app.post('/api/admin/announcements', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = announcementSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete the announcement title and message.' });
    return;
  }
  try {
    const [created] = await db
      .insert(announcements)
      .values({
        title: parsed.data.title,
        body: parsed.data.body,
        priority: parsed.data.priority,
        isPublished: parsed.data.isPublished,
        authorUid: req.dbUser!.uid,
      })
      .returning();
    res.status(201).json({ announcement: created });
  } catch (error) {
    sendServerError(res, 'Failed to create announcement:', error);
  }
});

app.patch('/api/admin/announcements/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid announcement ID.' });
    return;
  }
  const parsed = announcementSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid announcement update payload.' });
    return;
  }
  try {
    const [updated] = await db
      .update(announcements)
      .set({
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.body !== undefined ? { body: parsed.data.body } : {}),
        ...(parsed.data.priority !== undefined ? { priority: parsed.data.priority } : {}),
        ...(parsed.data.isPublished !== undefined ? { isPublished: parsed.data.isPublished } : {}),
        updatedAt: new Date(),
      })
      .where(eq(announcements.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Announcement not found.' });
      return;
    }
    res.json({ announcement: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update announcement:', error);
  }
});

app.delete('/api/admin/announcements/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid announcement ID.' });
    return;
  }
  try {
    await db.delete(announcements).where(eq(announcements.id, id));
    res.json({ deleted: true, id });
  } catch (error) {
    sendServerError(res, 'Failed to delete announcement:', error);
  }
});

// --- Admin Testimonials (genuine admin-supplied only) ---

app.get('/api/admin/testimonials', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(testimonials)
      .orderBy(asc(testimonials.sortOrder), desc(testimonials.createdAt));
    res.json({ testimonials: rows });
  } catch (error) {
    sendServerError(res, 'Failed to load testimonials:', error);
  }
});

const testimonialSchema = z.object({
  studentName: z.string().trim().min(2).max(120),
  roleOrLocation: z.string().trim().max(120).optional().default(''),
  quote: z.string().trim().min(10).max(1200),
  isPublished: z.boolean().optional().default(true),
});

app.post('/api/admin/testimonials', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = testimonialSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter the student name and genuine testimonial quote.' });
    return;
  }
  try {
    const [created] = await db.insert(testimonials).values(parsed.data).returning();
    res.status(201).json({ testimonial: created });
  } catch (error) {
    sendServerError(res, 'Failed to create testimonial:', error);
  }
});

app.delete('/api/admin/testimonials/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid testimonial ID.' });
    return;
  }
  try {
    await db.delete(testimonials).where(eq(testimonials.id, id));
    res.json({ deleted: true, id });
  } catch (error) {
    sendServerError(res, 'Failed to delete testimonial:', error);
  }
});

// --- Admin Contact Messages ---

app.get('/api/admin/messages', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt));
    res.json({ messages: rows });
  } catch (error) {
    sendServerError(res, 'Failed to load messages:', error);
  }
});

app.patch('/api/admin/messages/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  const status =
    req.body?.status === 'resolved' || req.body?.status === 'read' || req.body?.status === 'new'
      ? req.body.status
      : null;
  if (!id || !status) {
    res.status(400).json({ error: 'Invalid message ID or status.' });
    return;
  }
  try {
    const [updated] = await db
      .update(contactMessages)
      .set({ status })
      .where(eq(contactMessages.id, id))
      .returning();
    res.json({ message: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update message status:', error);
  }
});

app.delete('/api/admin/messages/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid message ID.' });
    return;
  }
  try {
    await db.delete(contactMessages).where(eq(contactMessages.id, id));
    res.json({ deleted: true, id });
  } catch (error) {
    sendServerError(res, 'Failed to delete message:', error);
  }
});

// --- Admin Site Settings ---

const ALLOWED_SETTING_KEYS = new Set([
  'academyName',
  'tagline',
  'heroDescription',
  'contactEmail',
  'contactLocation',
  'instagramUrl',
  'youtubeUrl',
  'telegramUrl',
  'twitterUrl',
  'riskDisclaimer',
  'autoEnrollEnabled',
]);

app.get('/api/admin/settings', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    res.json({ settings: await loadSiteSettingsMap() });
  } catch (error) {
    sendServerError(res, 'Failed to load settings:', error);
  }
});

app.patch('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const body = req.body;
  if (!body || typeof body !== 'object') {
    res.status(400).json({ error: 'Invalid settings payload.' });
    return;
  }

  try {
    for (const [key, rawVal] of Object.entries(body as Record<string, unknown>)) {
      if (!ALLOWED_SETTING_KEYS.has(key)) continue;
      let val = String(rawVal ?? '').trim().slice(0, 2000);
      if (key.endsWith('Url') && val) {
        val = sanitizeExternalUrl(val);
      }
      await db
        .insert(siteSettings)
        .values({ key, value: val, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: { value: val, updatedAt: new Date() },
        });
    }
    res.json({ settings: await loadSiteSettingsMap() });
  } catch (error) {
    sendServerError(res, 'Failed to update settings:', error);
  }
});

// ==================== ECONOMIC CALENDAR ROUTES ====================

app.get('/api/economic-calendar', async (req: Request, res: Response) => {
  try {
    await ensureEconomicEventsSeed();
    const currencyFilter = String(req.query['currency'] ?? '').trim().toUpperCase();
    const impactFilter = String(req.query['impact'] ?? '').trim().toLowerCase();

    const conditions = [];
    if (currencyFilter && currencyFilter !== 'ALL') {
      conditions.push(eq(economicEvents.currency, currencyFilter));
    }
    if (impactFilter && ['high', 'medium', 'low'].includes(impactFilter)) {
      conditions.push(eq(economicEvents.impact, impactFilter));
    }

    const rows = await db
      .select()
      .from(economicEvents)
      .where(conditions.length > 0 ? and(...conditions) : sql`true`)
      .orderBy(asc(economicEvents.eventDate), asc(economicEvents.eventTimeUtc), asc(economicEvents.id));

    res.json({ events: rows });
  } catch (error) {
    sendServerError(res, 'Failed to load economic calendar:', error);
  }
});

const economicEventSchema = z.object({
  currency: z.string().trim().min(3).max(5),
  title: z.string().trim().min(2).max(160),
  impact: z.enum(['high', 'medium', 'low']).default('high'),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  eventTimeUtc: z.string().trim().min(3).max(10).default('13:30'),
  previousValue: z.string().trim().max(40).optional().default(''),
  forecastValue: z.string().trim().max(40).optional().default(''),
  actualValue: z.string().trim().max(40).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
});

app.post('/api/admin/economic-calendar', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = economicEventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete the economic event details.' });
    return;
  }
  try {
    const [created] = await db
      .insert(economicEvents)
      .values({ ...parsed.data, currency: parsed.data.currency.toUpperCase() })
      .returning();
    res.status(201).json({ event: created });
  } catch (error) {
    sendServerError(res, 'Failed to create economic event:', error);
  }
});

app.patch('/api/admin/economic-calendar/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid event ID.' });
    return;
  }
  const parsed = economicEventSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid event update payload.' });
    return;
  }
  try {
    const [updated] = await db
      .update(economicEvents)
      .set({
        ...parsed.data,
        ...(parsed.data.currency ? { currency: parsed.data.currency.toUpperCase() } : {}),
      })
      .where(eq(economicEvents.id, id))
      .returning();
    res.json({ event: updated });
  } catch (error) {
    sendServerError(res, 'Failed to update economic event:', error);
  }
});

app.delete('/api/admin/economic-calendar/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid event ID.' });
    return;
  }
  try {
    await db.delete(economicEvents).where(eq(economicEvents.id, id));
    res.json({ deleted: true, id });
  } catch (error) {
    sendServerError(res, 'Failed to delete economic event:', error);
  }
});

// ==================== STUDENT TRADE JOURNAL ROUTES ====================

const journalUploadStorage = multer.diskStorage({
  destination: (req: AuthRequest, _file, cb) => {
    const uid = req.dbUser?.id ? `user-${req.dbUser.id}` : 'unknown';
    const dest = path.resolve(UPLOADS_ROOT, 'journal', uid);
    if (!dest.startsWith(UPLOADS_ROOT + path.sep)) {
      cb(new Error('Invalid upload destination.'), '');
      return;
    }
    fs.mkdirSync(dest, { recursive: true });
    cb(null, dest);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.png';
    cb(null, `${crypto.randomUUID()}-chart${safeExt}`);
  },
});

const journalUpload = multer({
  storage: journalUploadStorage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext) || !mime.startsWith('image/')) {
      cb(new Error('Only JPG, PNG, or WebP chart screenshots are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function computeJournalStats(entries: (typeof tradeJournalEntries.$inferSelect)[]) {
  const closed = entries.filter((e) => e.outcome !== 'open');
  const wins = closed.filter((e) => e.outcome === 'win').length;
  const losses = closed.filter((e) => e.outcome === 'loss').length;
  const breakevens = closed.filter((e) => e.outcome === 'breakeven').length;
  const winRate = closed.length > 0 ? Math.round((wins / closed.length) * 1000) / 10 : 0;

  let grossProfitR = 0;
  let grossLossR = 0;
  let netR = 0;
  for (const e of closed) {
    const val = Number.parseFloat(e.realizedR);
    if (!Number.isFinite(val)) continue;
    netR += val;
    if (val > 0) grossProfitR += val;
    if (val < 0) grossLossR += Math.abs(val);
  }
  const avgR = closed.length > 0 ? Math.round((netR / closed.length) * 100) / 100 : 0;
  const profitFactor =
    grossLossR > 0 ? Math.round((grossProfitR / grossLossR) * 100) / 100 : null;

  return {
    totalTrades: entries.length,
    closedTrades: closed.length,
    wins,
    losses,
    breakevens,
    winRate,
    netR: Math.round(netR * 100) / 100,
    avgR,
    profitFactor,
  };
}

app.post(
  '/api/me/journal/upload',
  requireAuth,
  (req: AuthRequest, res: Response, next: NextFunction) => {
    journalUpload.single('file')(req, res, (err: unknown) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
        return;
      }
      next();
    });
  },
  async (req: AuthRequest, res: Response) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select a chart screenshot image.' });
      return;
    }
    try {
      const relativeKey = path.relative(UPLOADS_ROOT, file.path).split(path.sep).join('/');
      const [created] = await db
        .insert(resources)
        .values({
          title: `Journal chart · ${file.originalname}`.slice(0, 180),
          fileName: file.originalname,
          fileType: 'image',
          mimeType: file.mimetype || 'image/png',
          sizeBytes: file.size,
          storageKey: relativeKey,
          publicUrl: 'pending',
          uploadedByUid: req.dbUser!.uid,
        })
        .returning();
      const publicUrl = `/api/media/${created.id}`;
      const [updated] = await db
        .update(resources)
        .set({ publicUrl })
        .where(eq(resources.id, created.id))
        .returning();
      res.status(201).json({ resource: updated });
    } catch (error) {
      sendServerError(res, 'Failed to store journal screenshot:', error);
    }
  },
);

app.get('/api/me/journal', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const entries = await db
      .select()
      .from(tradeJournalEntries)
      .where(eq(tradeJournalEntries.userId, req.dbUser!.id))
      .orderBy(desc(tradeJournalEntries.tradeDate), desc(tradeJournalEntries.createdAt));
    res.json({ entries, stats: computeJournalStats(entries) });
  } catch (error) {
    sendServerError(res, 'Failed to load trade journal:', error);
  }
});

const journalEntrySchema = z.object({
  pair: z.string().trim().min(3).max(20),
  direction: z.enum(['long', 'short']),
  session: z.enum(['Asian', 'London', 'New York']).default('London'),
  entryPrice: z.string().trim().min(1).max(24),
  exitPrice: z.string().trim().max(24).optional().default(''),
  stopLossPrice: z.string().trim().max(24).optional().default(''),
  riskPercent: z.string().trim().max(12).optional().default('1.0'),
  plannedRr: z.string().trim().max(16).optional().default(''),
  realizedR: z.string().trim().max(16).optional().default('0'),
  outcome: z.enum(['win', 'loss', 'breakeven', 'open']).default('win'),
  setupTag: z.string().trim().max(60).optional().default(''),
  notes: z.string().trim().max(3000).optional().default(''),
  screenshotUrl: z.string().trim().max(500).optional().default(''),
  screenshotResourceId: z.number().int().positive().nullable().optional(),
  tradeDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

app.post('/api/me/journal', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = journalEntrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete required trade entry fields (pair, entry price, date).' });
    return;
  }

  try {
    const [created] = await db
      .insert(tradeJournalEntries)
      .values({
        userId: req.dbUser!.id,
        pair: parsed.data.pair.toUpperCase(),
        direction: parsed.data.direction,
        session: parsed.data.session,
        entryPrice: parsed.data.entryPrice,
        exitPrice: parsed.data.exitPrice,
        stopLossPrice: parsed.data.stopLossPrice,
        riskPercent: parsed.data.riskPercent,
        plannedRr: parsed.data.plannedRr,
        realizedR: parsed.data.realizedR,
        outcome: parsed.data.outcome,
        setupTag: parsed.data.setupTag,
        notes: parsed.data.notes,
        screenshotUrl: sanitizeExternalUrl(parsed.data.screenshotUrl),
        screenshotResourceId: parsed.data.screenshotResourceId ?? null,
        tradeDate: parsed.data.tradeDate,
      })
      .returning();

    const entries = await db
      .select()
      .from(tradeJournalEntries)
      .where(eq(tradeJournalEntries.userId, req.dbUser!.id))
      .orderBy(desc(tradeJournalEntries.tradeDate), desc(tradeJournalEntries.createdAt));

    res.status(201).json({ entry: created, stats: computeJournalStats(entries) });
  } catch (error) {
    sendServerError(res, 'Failed to create trade journal entry:', error);
  }
});

app.delete('/api/me/journal/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params['id']);
  if (!id) {
    res.status(400).json({ error: 'Invalid trade entry ID.' });
    return;
  }
  try {
    const [deleted] = await db
      .delete(tradeJournalEntries)
      .where(and(eq(tradeJournalEntries.id, id), eq(tradeJournalEntries.userId, req.dbUser!.id)))
      .returning();
    if (!deleted) {
      res.status(404).json({ error: 'Trade entry not found.' });
      return;
    }
    res.json({ deleted: true, id });
  } catch (error) {
    sendServerError(res, 'Failed to delete trade entry:', error);
  }
});

// ==================== SERVER BOOTSTRAP ====================

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';
  const port = Number(process.env['PORT'] || 3000);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`CYF FX server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CYF FX server:', err);
  process.exit(1);
});
