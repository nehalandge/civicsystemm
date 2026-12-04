import crypto from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { config } from './config.js';
import { ServiceConfig, User } from './models.js';

await mongoose.connect(config.mongoUri);
await ServiceConfig.updateOne({ key: 'default' }, { $setOnInsert: { key: 'default' } }, { upsert: true });
if (process.env.BOOTSTRAP_ADMIN_EMAIL && process.env.BOOTSTRAP_ADMIN_PASSWORD) {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
  if (!await User.exists({ email })) {
    const name = process.env.BOOTSTRAP_ADMIN_NAME || 'Pilot Administrator';
    await User.create({ publicId: `usr-${crypto.randomUUID()}`, name, initials: name.split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase(), email, passwordHash: await bcrypt.hash(process.env.BOOTSTRAP_ADMIN_PASSWORD, 12), role: 'admin', verified: true });
    console.info('Bootstrap administrator created. Remove bootstrap credentials from the environment.');
  }
}
await mongoose.disconnect();
