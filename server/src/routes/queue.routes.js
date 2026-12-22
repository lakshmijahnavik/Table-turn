const router = require('express').Router();
const c = require('../controllers/queue.controller');
const validate = require('../middleware/validate');
const loadMyRestaurant = require('../middleware/loadMyRestaurant');
const { requireAuth, requireRole } = require('../middleware/auth');
const { idParams } = require('../validators/common.schemas');
const s = require('../validators/queue.schemas');

const customer = [requireAuth, requireRole('customer')];
const staff = [requireAuth, requireRole('owner'), loadMyRestaurant];
const id = validate(idParams, 'params');

// Anyone can check how long the wait is.
router.get('/preview', validate(s.previewSchema, 'query'), c.preview);

// Customer
router.post('/', customer, validate(s.joinSchema), c.join);
router.get('/mine', customer, c.mine);
router.patch('/:id/leave', customer, id, c.leave);

// Staff console
router.get('/staff', staff, c.staffView);
router.post('/call-next', staff, c.callNext);
router.patch('/:id/seat', staff, id, c.seat);
router.patch('/:id/skip', staff, id, c.skip);
router.patch('/:id/no-show', staff, id, c.noShow);
router.patch('/:id/finish', staff, id, c.finish);

module.exports = router;
