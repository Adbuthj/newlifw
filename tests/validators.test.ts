import { describe, it, expect } from 'vitest';
import {
  registerSchema,
  loginSchema,
  meetingCreateSchema,
  announcementCreateSchema,
  passwordSchema,
} from '../src/lib/validators';

describe('registerSchema', () => {
  const valid = {
    name: 'Jane Mensah',
    email: 'jane@example.org',
    password: 'SecureP@ss2024!',
    captchaToken: 'abc123',
  };

  it('accepts valid registration data', () => {
    expect(() => registerSchema.parse(valid)).not.toThrow();
  });

  it('rejects short password', () => {
    expect(() => registerSchema.parse({ ...valid, password: 'Short1!' })).toThrow();
  });

  it('rejects invalid email', () => {
    expect(() => registerSchema.parse({ ...valid, email: 'not-an-email' })).toThrow();
  });

  it('lowercases email', () => {
    const result = registerSchema.parse({ ...valid, email: 'JANE@EXAMPLE.ORG' });
    expect(result.email).toBe('jane@example.org');
  });
});

describe('meetingCreateSchema', () => {
  const valid = {
    title: 'Sunday Service',
    scheduledAt: new Date(Date.now() + 86400000).toISOString(),
    durationMinutes: 60,
    provider: 'JITSI' as const,
    audience: 'ALL_MEMBERS' as const,
    waitingRoom: true,
    chatEnabled: true,
    recordingEnabled: false,
  };

  it('accepts valid meeting data', () => {
    expect(() => meetingCreateSchema.parse(valid)).not.toThrow();
  });

  it('rejects duration below minimum', () => {
    expect(() => meetingCreateSchema.parse({ ...valid, durationMinutes: 5 })).toThrow();
  });

  it('rejects an http fallback URL', () => {
    expect(() =>
      meetingCreateSchema.parse({ ...valid, provider: 'ZOOM_MEET_FALLBACK', fallbackUrl: 'http://insecure.com/meeting' })
    ).toThrow();
  });

  it('accepts https fallback URL', () => {
    expect(() =>
      meetingCreateSchema.parse({ ...valid, provider: 'ZOOM_MEET_FALLBACK', fallbackUrl: 'https://meet.google.com/abc' })
    ).not.toThrow();
  });
});

describe('announcementCreateSchema', () => {
  it('accepts a valid announcement (title >= 3 chars)', () => {
    expect(() => announcementCreateSchema.parse({ title: 'Sun', content: 'short content' })).not.toThrow();
  });
  it('rejects title shorter than 3 chars', () => {
    expect(() => announcementCreateSchema.parse({ title: 'T', content: 'some content here' })).toThrow();
  });
  it('rejects empty title', () => {
    expect(() => announcementCreateSchema.parse({ title: '', content: 'some content here' })).toThrow();
  });
});
