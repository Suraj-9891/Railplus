import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { User } from '../models/User.js';

const getArg = (flag) => {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1].trim();
  return '';
};

const run = async () => {
  const email = (getArg('--email') || process.env.ADMIN_EMAIL || '').toLowerCase();
  const password = getArg('--password') || process.env.ADMIN_PASSWORD || '';
  const name = getArg('--name') || process.env.ADMIN_NAME || 'Platform Admin';

  if (!email) {
    console.error(
      'Usage: npm run seed:admin -- --email admin@example.com --password YourStrongPassword1 [--name "Admin"]'
    );
    process.exit(1);
  }

  await connectDatabase();

  let user = await User.findOne({ email }).select('+passwordHash');
  if (user) {
    user.role = 'admin';
    user.isEmailVerified = true;
    user.isActive = true;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    if (password) {
      user.passwordHash = await User.hashPassword(password);
    }
    await user.save();
    console.log(`Updated existing user "${email}" to verified admin.`);
  } else {
    if (!password || password.length < 8) {
      console.error('A password of at least 8 characters is required when creating a new admin.');
      await disconnectDatabase();
      process.exit(1);
    }
    const passwordHash = await User.hashPassword(password);
    user = await User.create({
      name,
      email,
      passwordHash,
      role: 'admin',
      isEmailVerified: true,
      isActive: true,
      authProvider: 'local',
    });
    console.log(`Created new verified admin account: ${email}`);
  }

  await disconnectDatabase();
};

run().catch(async (err) => {
  console.error('Failed to seed admin:', err.message);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
