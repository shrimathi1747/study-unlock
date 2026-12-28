import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'url';
import { connectDB } from '../config/db.js';
import { Settings } from '../models/Settings.js';
import { SocialTask } from '../models/SocialTask.js';
import { Category } from '../models/Category.js';
import { Material } from '../models/Material.js';
import { Admin } from '../models/Admin.js';

dotenv.config();

const DEFAULT_SOCIAL_TASKS = [
  {
    key: 'instagram',
    order: 1,
    title: 'Follow on Instagram',
    description: 'Visit our official Instagram page to stay updated with daily exam tips and announcements.',
    buttonLabel: 'Open Instagram',
    url: '',
    waitSeconds: 15,
    isActive: true,
  },
  {
    key: 'youtube',
    order: 2,
    title: 'Subscribe on YouTube',
    description: 'Visit our YouTube channel for free classes, syllabus breakdowns, and test discussions.',
    buttonLabel: 'Open YouTube',
    url: '',
    waitSeconds: 15,
    isActive: true,
  },
  {
    key: 'telegram',
    order: 3,
    title: 'Join Telegram Channel',
    description: 'Join our Telegram channel for instant PDF alerts, current affairs, and quiz updates.',
    buttonLabel: 'Open Telegram',
    url: '',
    waitSeconds: 15,
    isActive: true,
  },
];

const DEFAULT_CATEGORIES = [
  {
    slug: 'tnusrb-pc',
    name: 'TNUSRB PC',
    subtitle: 'Police Constable Exam',
    description: 'Structured school books, daily revision sheets, practice tests, and bonus notes for TNUSRB PC.',
    icon: 'shield',
    order: 1,
    isActive: true,
    tasks: [
      {
        key: 'like',
        order: 1,
        title: 'Like the Post / Video',
        description: 'Support the TNUSRB PC study resource by liking our configured post or video.',
        buttonLabel: 'LIKE',
        url: '',
        waitSeconds: 15,
      },
      {
        key: 'comment',
        order: 2,
        title: 'Comment on the Post / Video',
        description: 'Drop a helpful comment to unlock the complete TNUSRB PC Material Hub.',
        buttonLabel: 'COMMENT',
        url: '',
        waitSeconds: 15,
      },
    ],
  },
  {
    slug: 'tnusrb-si',
    name: 'TNUSRB SI',
    subtitle: 'Sub-Inspector Exam',
    description: 'Targeted preparation kits covering Samacheer school books, day sheets, mock tests, and extras.',
    icon: 'award',
    order: 2,
    isActive: true,
    tasks: [
      {
        key: 'like',
        order: 1,
        title: 'Like the Post / Video',
        description: 'Support the TNUSRB SI study resource by liking our configured post or video.',
        buttonLabel: 'LIKE',
        url: '',
        waitSeconds: 15,
      },
      {
        key: 'comment',
        order: 2,
        title: 'Comment on the Post / Video',
        description: 'Drop a helpful comment to unlock the complete TNUSRB SI Material Hub.',
        buttonLabel: 'COMMENT',
        url: '',
        waitSeconds: 15,
      },
    ],
  },
  {
    slug: 'tnpsc',
    name: 'TNPSC',
    subtitle: 'Group Exams Preparation',
    description: 'Comprehensive TNPSC Group study materials including school books, day sheets, tests, and more.',
    icon: 'graduation',
    order: 3,
    isActive: true,
    tasks: [
      {
        key: 'like',
        order: 1,
        title: 'Like the Post / Video',
        description: 'Support the TNPSC study resource by liking our configured post or video.',
        buttonLabel: 'LIKE',
        url: '',
        waitSeconds: 15,
      },
      {
        key: 'comment',
        order: 2,
        title: 'Comment on the Post / Video',
        description: 'Drop a helpful comment to unlock the complete TNPSC Material Hub.',
        buttonLabel: 'COMMENT',
        url: '',
        waitSeconds: 15,
      },
    ],
  },
];

const DEFAULT_MATERIAL_SLOTS = [
  {
    slotKey: 'school-book',
    title: 'School Book',
    description: 'Samacheer Kalvi & standard textbook PDFs curated for this exam.',
    order: 1,
  },
  {
    slotKey: 'day-sheet',
    title: 'Day Sheet',
    description: 'Daily study plans, quick revision tables, and topic-wise notes.',
    order: 2,
  },
  {
    slotKey: 'test',
    title: 'Test',
    description: 'Topic-wise practice quizzes, model question papers, and answer keys.',
    order: 3,
  },
  {
    slotKey: 'others',
    title: 'Others',
    description: 'Previous year papers, syllabus guides, and supplementary resources.',
    order: 4,
  },
];

export async function seedDatabase() {
  await Settings.findOneAndUpdate(
    { key: 'global' },
    { $setOnInsert: { key: 'global' } },
    { upsert: true, new: true }
  );

  for (const task of DEFAULT_SOCIAL_TASKS) {
    await SocialTask.findOneAndUpdate(
      { key: task.key },
      { $setOnInsert: task },
      { upsert: true }
    );
  }

  for (const category of DEFAULT_CATEGORIES) {
    await Category.findOneAndUpdate(
      { slug: category.slug },
      { $setOnInsert: category },
      { upsert: true }
    );

    for (const slot of DEFAULT_MATERIAL_SLOTS) {
      await Material.findOneAndUpdate(
        { categorySlug: category.slug, slotKey: slot.slotKey },
        {
          $setOnInsert: {
            categorySlug: category.slug,
            slotKey: slot.slotKey,
            title: slot.title,
            description: slot.description,
            driveUrl: '',
            order: slot.order,
            isDefault: true,
            isActive: true,
          },
        },
        { upsert: true }
      );
    }
  }

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@studyunlock.local').toLowerCase().trim();
  const existingAdmin = await Admin.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const rawPassword = process.env.ADMIN_PASSWORD || 'ChangeMe@12345';
    const passwordHash = await bcrypt.hash(rawPassword, 12);
    await Admin.create({
      email: adminEmail,
      passwordHash,
      name: process.env.ADMIN_NAME || 'Site Administrator',
      role: 'admin',
    });
    console.log(`Seeded initial admin account: ${adminEmail}`);
  }
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  connectDB()
    .then(seedDatabase)
    .then(() => {
      console.log('Database seed complete.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
