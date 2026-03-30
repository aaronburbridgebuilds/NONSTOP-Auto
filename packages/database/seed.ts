import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create demo organization with owner
  const passwordHash = await bcrypt.hash('demo1234', 12);

  const org = await prisma.organization.upsert({
    where: { slug: 'demo-hvac-company' },
    update: {},
    create: {
      name: 'Demo HVAC Company',
      slug: 'demo-hvac-company',
      settings: {
        vertical: 'HVAC',
        voiceAiEnabled: false,
      },
      users: {
        create: {
          email: 'demo@nonstop.auto',
          name: 'Demo User',
          passwordHash,
          role: 'OWNER',
        },
      },
      pipelines: {
        create: {
          name: 'Sales Pipeline',
          isDefault: true,
          stages: {
            createMany: {
              data: [
                { name: 'New Lead', order: 0, color: '#6366f1' },
                { name: 'Contacted', order: 1, color: '#3b82f6' },
                { name: 'Qualified', order: 2, color: '#0ea5e9' },
                { name: 'Appointment Set', order: 3, color: '#14b8a6' },
                { name: 'Proposal Sent', order: 4, color: '#eab308' },
                { name: 'Won', order: 5, color: '#22c55e' },
                { name: 'Lost', order: 6, color: '#ef4444' },
              ],
            },
          },
        },
      },
      calendarConfig: {
        create: {
          timezone: 'America/New_York',
          bufferMinutes: 15,
          availability: {
            monday: { start: '09:00', end: '17:00' },
            tuesday: { start: '09:00', end: '17:00' },
            wednesday: { start: '09:00', end: '17:00' },
            thursday: { start: '09:00', end: '17:00' },
            friday: { start: '09:00', end: '17:00' },
          },
        },
      },
    },
    include: {
      pipelines: { include: { stages: true } },
    },
  });

  const stages = org.pipelines[0]?.stages ?? [];
  const newLeadStage = stages.find((s) => s.name === 'New Lead');
  const contactedStage = stages.find((s) => s.name === 'Contacted');
  const qualifiedStage = stages.find((s) => s.name === 'Qualified');
  const appointmentStage = stages.find((s) => s.name === 'Appointment Set');

  // Create demo contacts
  const contacts = await Promise.all([
    prisma.contact.create({
      data: {
        organizationId: org.id,
        firstName: 'John',
        lastName: 'Smith',
        email: 'john.smith@example.com',
        phone: '+15551234567',
        source: 'google_ads',
        tags: ['hvac', 'ac-repair'],
        pipelineStageId: appointmentStage?.id,
      },
    }),
    prisma.contact.create({
      data: {
        organizationId: org.id,
        firstName: 'Sarah',
        lastName: 'Johnson',
        email: 'sarah.j@example.com',
        phone: '+15559876543',
        source: 'referral',
        tags: ['hvac', 'new-install'],
        pipelineStageId: qualifiedStage?.id,
      },
    }),
    prisma.contact.create({
      data: {
        organizationId: org.id,
        firstName: 'Mike',
        lastName: 'Williams',
        email: 'mike.w@example.com',
        phone: '+15555551234',
        source: 'website',
        tags: ['hvac', 'maintenance'],
        pipelineStageId: contactedStage?.id,
      },
    }),
    prisma.contact.create({
      data: {
        organizationId: org.id,
        firstName: 'Emily',
        lastName: 'Davis',
        email: 'emily.d@example.com',
        phone: '+15553334444',
        source: 'facebook_ads',
        tags: ['hvac', 'furnace'],
        pipelineStageId: newLeadStage?.id,
      },
    }),
    prisma.contact.create({
      data: {
        organizationId: org.id,
        firstName: 'Robert',
        lastName: 'Brown',
        phone: '+15557778888',
        source: 'phone_call',
        tags: ['hvac', 'emergency'],
        pipelineStageId: newLeadStage?.id,
      },
    }),
  ]);

  // Create demo workflow
  await prisma.workflow.create({
    data: {
      organizationId: org.id,
      name: 'New Lead Auto-Follow-up',
      description: 'Automatically follows up with new leads via SMS and email',
      trigger: { type: 'contact.created', config: {} },
      steps: [
        { id: 'step1', action: 'send_sms', config: { template: 'Hi {{firstName}}! Thanks for reaching out about your HVAC needs. When works best for a quick call?' } },
        { id: 'step2', action: 'send_email', config: { subject: 'Welcome!', template: '<p>Hi {{firstName}}, thanks for contacting us!</p>' }, delay: { value: 30, unit: 'minutes' } },
        { id: 'step3', action: 'move_pipeline_stage', config: { stageName: 'Contacted' } },
      ],
      isActive: true,
    },
  });

  // Create demo campaign
  await prisma.campaign.create({
    data: {
      organizationId: org.id,
      name: 'Summer AC Maintenance Reactivation',
      type: 'REACTIVATION',
      status: 'ACTIVE',
      steps: [
        { id: 's1', action: 'send_sms', config: { template: 'Hi {{firstName}}! Summer is here. Time to schedule your AC tune-up! Book now and save 20%.' }, delay: { value: 0, unit: 'days' } },
        { id: 's2', action: 'send_email', config: { subject: 'Summer AC Special', template: '<p>Schedule your summer AC maintenance and save!</p>' }, delay: { value: 3, unit: 'days' } },
        { id: 's3', action: 'send_sms', config: { template: 'Last chance! Our summer AC special ends this week. Book your tune-up now.' }, delay: { value: 7, unit: 'days' } },
      ],
    },
  });

  // Create demo message templates
  await prisma.messageTemplate.createMany({
    data: [
      { organizationId: org.id, name: 'Welcome SMS', channel: 'SMS', body: 'Hi {{firstName}}, welcome to {{businessName}}! How can we help you today?', variables: ['firstName', 'businessName'] },
      { organizationId: org.id, name: 'Appointment Reminder', channel: 'SMS', body: 'Hi {{firstName}}, reminder: your appointment is tomorrow at {{appointmentTime}}. Reply YES to confirm.', variables: ['firstName', 'appointmentTime'] },
      { organizationId: org.id, name: 'Review Request', channel: 'SMS', body: 'Hi {{firstName}}, thanks for choosing us! Would you mind leaving a quick review? It really helps!', variables: ['firstName'] },
      { organizationId: org.id, name: 'Welcome Email', channel: 'EMAIL', subject: 'Welcome to {{businessName}}', body: '<h2>Welcome, {{firstName}}!</h2><p>Thanks for choosing us for your home service needs.</p>', variables: ['firstName', 'businessName'] },
    ],
  });

  console.log('Seed complete!');
  console.log(`  Organization: ${org.name} (${org.slug})`);
  console.log(`  Login: demo@nonstop.auto / demo1234`);
  console.log(`  Contacts: ${contacts.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
