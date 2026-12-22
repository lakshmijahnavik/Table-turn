// Read environment variables in ONE place, and fail early if one is missing.
function required(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing environment variable: ${name}`);
    console.error('Did you copy server/.env.example to server/.env ?');
    process.exit(1);
  }
  return value;
}

// Anyone who knows this secret can create a valid login for any user, admin included.
function jwtSecret() {
  const value = required('JWT_SECRET');
  const weak = value.length < 32 || value.startsWith('replace-this');
  if (process.env.NODE_ENV === 'production' && weak) {
    console.error('JWT_SECRET is too short or is still the placeholder. Refusing to start in production.');
    console.error(`Make one with: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`);
    process.exit(1);
  }
  return value;
}

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5050,
  mongoUri: required('MONGO_URI'),
  jwtSecret: jwtSecret(),
  writeLimitPerMinute: Number(process.env.WRITE_LIMIT_PER_MINUTE) || 120,
  trustProxy: Number(process.env.TRUST_PROXY) || 0, // how many proxies sit in front of the app
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  noShowMinutes: Number(process.env.NO_SHOW_MINUTES) || 10,
  preorderCutoffMinutes: Number(process.env.PREORDER_CUTOFF_MINUTES) || 60,
  utcOffset: process.env.UTC_OFFSET || '+05:30', // restaurants' timezone (India)
  email: {
    mode: process.env.EMAIL_MODE || 'ethereal', // ethereal | smtp | console
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.EMAIL_FROM || 'TableTurn <no-reply@tableturn.test>',
  },
};
