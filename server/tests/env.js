// Runs before every test file. Tests use their OWN database, never your dev data.
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/tableturn_test';
process.env.JWT_SECRET = 'a-secret-that-is-only-used-by-the-test-suite';
process.env.EMAIL_MODE = 'console';
process.env.WRITE_LIMIT_PER_MINUTE = '100000';
process.env.UTC_OFFSET = '+05:30';
process.env.NO_SHOW_MINUTES = '10';
process.env.PREORDER_CUTOFF_MINUTES = '60';
