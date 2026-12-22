const router = require('express').Router();
const c = require('../controllers/booking.controller');
const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { idParams } = require('../validators/common.schemas');
const s = require('../validators/booking.schemas');

// Anyone may look at free slots.
router.get('/availability', validate(s.availabilitySchema, 'query'), c.availability);

// Everything below is for logged-in customers.
const customer = [requireAuth, requireRole('customer')];
const id = validate(idParams, 'params');

router.get('/mine', customer, c.listMine);
router.post('/', customer, validate(s.createBookingSchema), c.create);
router.get('/:id', customer, id, c.getMine);
router.patch('/:id', customer, id, validate(s.rescheduleSchema), c.reschedule);
router.patch('/:id/cancel', customer, id, c.cancel);

module.exports = router;
