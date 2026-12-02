import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[0-9]/, 'Password must include a number')
  .regex(/[^A-Za-z0-9]/, 'Password must include a special character');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().email('Valid email address required').toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[1-9]\d{6,14}$/, 'Enter phone in international format (e.g. +15551234567)')
    .optional()
    .or(z.literal('')),
  password: passwordSchema,
  captchaToken: z.string().min(1, 'CAPTCHA verification is required'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email required').toLowerCase(),
  password: z.string().min(1, 'Password is required').max(128),
  captchaToken: z.string().min(1, 'CAPTCHA verification is required'),
});

export const verify2faSchema = z.object({
  challengeToken: z.string().min(10),
  code: z.string().trim().min(6).max(12),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[1-9]\d{6,14}$/, 'Use international format like +15551234567')
    .optional()
    .or(z.literal('')),
  notifyEmail: z.boolean().optional(),
  notifySms: z.boolean().optional(),
  notifyWhatsapp: z.boolean().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});

export const albumCreateSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(),
  eventDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
});

export const mediaMetadataUpdateSchema = z.object({
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().max(2000).optional().nullable(),
  albumId: z.string().cuid().optional().nullable(),
  category: z.enum(['SERMON', 'WORSHIP', 'EVENT', 'TESTIMONY', 'BIBLE_STUDY']).optional().nullable(),
});

export const announcementCreateSchema = z.object({
  title: z.string().trim().min(3).max(180),
  content: z.string().trim().min(5).max(10000),
  pinned: z.boolean().optional().default(false),
  publishAt: z.string().datetime({ offset: true }).optional(),
  expiresAt: z.string().datetime({ offset: true }).optional().nullable(),
});

export const announcementUpdateSchema = announcementCreateSchema.partial();

export const meetingCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(2000).optional(),
  scheduledAt: z.string().datetime({ offset: true }),
  durationMinutes: z.number().int().min(15).max(480).default(60),
  provider: z.enum(['JITSI', 'LIVEKIT', 'ZOOM_MEET_FALLBACK']).default('JITSI'),
  fallbackUrl: z
    .string()
    .url('Must be a valid HTTPS URL')
    .refine((u) => u.startsWith('https://'), 'Fallback link must use HTTPS')
    .optional()
    .or(z.literal('')),
  audience: z.enum(['ALL_MEMBERS', 'ADMINS_ONLY', 'SELECTED_MEMBERS']).default('ALL_MEMBERS'),
  invitedUserIds: z.array(z.string().cuid()).optional().default([]),
  waitingRoom: z.boolean().default(true),
  chatEnabled: z.boolean().default(true),
  recordingEnabled: z.boolean().default(false),
});

export const meetingUpdateSchema = meetingCreateSchema.partial().extend({
  status: z.enum(['SCHEDULED', 'LIVE', 'ENDED', 'CANCELLED']).optional(),
  isLocked: z.boolean().optional(),
  recordingActive: z.boolean().optional(),
});

export const adminMemberActionSchema = z.object({
  action: z.enum(['APPROVE', 'SUSPEND', 'REACTIVATE', 'RESET_PASSWORD', 'PROMOTE_CONTENT_ADMIN', 'DEMOTE_MEMBER', 'PROMOTE_SUPER_ADMIN']),
  newPassword: passwordSchema.optional(),
});
