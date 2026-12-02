import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱  Seeding database…');

  // Super Admin
  const passwordHash = await bcrypt.hash('chruch@2006', 12);
  const superAdmin = await prisma.user.upsert({
    where: { email: 'abbu1412@gmail.com' },
    update: { passwordHash },
    create: {
      email: 'abbu1412@gmail.com',
      name: 'Super Administrator',
      passwordHash,
      role: 'SUPER_ADMIN',
      status: 'APPROVED',
      emailVerifiedAt: new Date(),
      approvedAt: new Date(),
    },
  });
  console.log('  ✅ Super admin:', superAdmin.email);

  // Sample member
  const memberPwHash = await bcrypt.hash('Member@Pass2024!', 12);
  const member = await prisma.user.upsert({
    where: { email: 'member@newlifechurch.example.org' },
    update: {},
    create: {
      email: 'member@newlifechurch.example.org',
      name: 'Jane Mensah',
      passwordHash: memberPwHash,
      role: 'MEMBER',
      status: 'APPROVED',
      emailVerifiedAt: new Date(),
      approvedAt: new Date(),
      approvedById: superAdmin.id,
    },
  });
  console.log('  ✅ Sample member:', member.email);

  // Welcome announcement
  await prisma.announcement.upsert({
    where: { id: 'seed-ann-1' },
    update: {
      title: 'Welcome to Christ Goriest Ministry Member Portal!',
    },
    create: {
      id: 'seed-ann-1',
      title: 'Welcome to Christ Goriest Ministry Member Portal!',
      content: 'We are delighted to have you in our online community. Here you can watch sermons, view the photo gallery, stay updated with announcements, and join our online meetings.',
      pinned: true,
      publishAt: new Date(),
      authorId: superAdmin.id,
    },
  });
  console.log('  ✅ Welcome announcement');

  // Sample album
  const album = await prisma.album.upsert({
    where: { slug: 'christmas-service-2024' },
    update: {},
    create: {
      title: 'Christmas Service 2024',
      slug: 'christmas-service-2024',
      description: 'Highlights from our annual Christmas celebration.',
      eventDate: new Date('2024-12-25'),
      createdById: superAdmin.id,
    },
  });
  console.log('  ✅ Sample album:', album.title);

  // Sample meeting
  const roomId = `nlc-${crypto.randomBytes(24).toString('base64url')}`;
  await prisma.meeting.upsert({
    where: { roomId },
    update: {},
    create: {
      title: 'Sunday Online Service',
      description: 'Join us for our regular Sunday worship service streamed online.',
      scheduledAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      durationMinutes: 90,
      roomId,
      provider: 'JITSI',
      audience: 'ALL_MEMBERS',
      waitingRoom: true,
      chatEnabled: true,
      hostId: superAdmin.id,
    },
  });
  console.log('  ✅ Sample meeting scheduled');

  console.log('\n🎉  Seed complete!\n');
  console.log('  Admin:  abbu1412@gmail.com / chruch@2006');
  console.log('  Member: member@newlifechurch.example.org / Member@Pass2024!');
  console.log('\n  ⚠️  Change these credentials immediately after first login!\n');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
