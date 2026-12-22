const router = require('express').Router();
const c = require('../controllers/prep.controller');
const a = require('../controllers/analytics.controller');
const v = require('../validators/prep.schemas');
const validate = require('../middleware/validate');
const loadMyRestaurant = require('../middleware/loadMyRestaurant');
const { requireAuth, requireRole } = require('../middleware/auth');
const { summarySchema } = require('../validators/order.schemas');

router.use(requireAuth, requireRole('owner'), loadMyRestaurant);

router.get('/summary', validate(summarySchema, 'query'), c.summary);

router.get('/logs', validate(v.daySlotSchema, 'query'), a.getLogs);
router.put('/logs', validate(v.saveLogsSchema), a.saveLogs);
router.get('/waste', validate(v.wasteSchema, 'query'), a.wasteReport);
router.get('/forecast', validate(v.daySlotSchema, 'query'), a.forecast);
router.get('/accuracy', a.accuracy);

module.exports = router;
