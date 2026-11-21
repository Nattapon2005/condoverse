import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

const db = new PrismaClient();

const DEMO_PASSWORD = 'CondoDemo2026!';

async function main() {
  const passwordHash = await hash(DEMO_PASSWORD, 12);

  const demoAccounts = [
    {
      email: 'admin@condoverse.local',
      name: 'CondoVerse Admin',
      role: 'ADMIN' as const,
      phone: '0812345678',
    },
    {
      email: 'owner@condoverse.local',
      name: 'Somchai (Property Owner)',
      role: 'USER' as const,
      phone: '0898765432',
    },
    {
      email: 'resident@condoverse.local',
      name: 'Alex Morgan (Buyer)',
      role: 'USER' as const,
      phone: '0865554321',
    },
  ];

  console.log('--- SEEDING DEMO ACCOUNTS TO TIDB CLOUD ---');
  for (const acc of demoAccounts) {
    const user = await db.user.upsert({
      where: { email: acc.email },
      update: {
        name: acc.name,
        role: acc.role,
        passwordHash,
        phone: acc.phone,
      },
      create: {
        email: acc.email,
        name: acc.name,
        role: acc.role,
        passwordHash,
        phone: acc.phone,
      },
    });
    console.log(`✓ User [${user.role}] ${user.email} (${user.name}) ready with password: ${DEMO_PASSWORD}`);
  }

  // Also ensure owner has at least 1 condo submission for admin to review
  const owner = await db.user.findUnique({ where: { email: 'owner@condoverse.local' } });
  if (owner) {
    const existingSubmission = await db.condoSubmission.findFirst({ where: { ownerId: owner.id } });
    if (!existingSubmission) {
      await db.condoSubmission.create({
        data: {
          ownerId: owner.id,
          projectName: 'The Parkland Grand Asoke',
          description: 'Luxury high-rise condo in the heart of Asoke with panoramic city views and sky lounge.',
          addressLine: '88 Asoke Montri Rd',
          subdistrict: 'Khlong Toei Nuea',
          district: 'Watthana',
          province: 'Bangkok',
          postalCode: '10110',
          country: 'Thailand',
          latitude: 13.7420,
          longitude: 100.5630,
          startingPrice: 5800000,
          contactName: owner.name,
          contactPhone: owner.phone || '0898765432',
          status: 'PENDING',
        }
      });
      console.log('✓ Created sample PENDING condo submission for Admin approval demo.');
    }
  }

  // Also ensure buyer has at least 1 booking to view contracts and checkout
  const buyer = await db.user.findUnique({ where: { email: 'resident@condoverse.local' } });
  const sampleRoom = await db.room.findFirst({ where: { status: 'AVAILABLE' } });
  if (buyer && sampleRoom) {
    const existingBooking = await db.booking.findFirst({ where: { userId: buyer.id } });
    if (!existingBooking) {
      await db.booking.create({
        data: {
          userId: buyer.id,
          roomId: sampleRoom.id,
          price: sampleRoom.price,
          status: 'PENDING',
          depositAmount: 50000,
          paymentStatus: 'UNPAID',
          phone: buyer.phone || '0865554321',
          notes: 'Demo booking created for payment and contract test.',
        }
      });
      console.log('✓ Created sample booking for buyer demo.');
    }
  }
}

main().finally(() => db.$disconnect());
