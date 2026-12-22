const { z } = require('zod');

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email'));

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name needs at least 2 characters').max(80),
  email,
  password: z
    .string()
    .min(8, 'Password needs at least 8 characters')
    // bcrypt silently ignores everything after 72 bytes
    .refine((p) => Buffer.byteLength(p, 'utf8') <= 72, 'Password is too long (max 72 bytes)'),
  // "admin" is deliberately missing: nobody can sign up as an admin.
  role: z.enum(['customer', 'owner']).default('customer'),
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});

module.exports = { registerSchema, loginSchema };
