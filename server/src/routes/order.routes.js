const router = require('express').Router();
const c = require('../controllers/order.controller');
const validate = require('../middleware/validate');
const loadMyRestaurant = require('../middleware/loadMyRestaurant');
const { requireAuth, requireRole } = require('../middleware/auth');
const { idParams } = require('../validators/common.schemas');
const s = require('../validators/order.schemas');

const customer = [requireAuth, requireRole('customer'), validate(s.targetParams, 'params')];
const staff = [requireAuth, requireRole('owner'), loadMyRestaurant];

// Staff: move an order along.
router.patch('/:id/status', staff, validate(idParams, 'params'), validate(s.orderStatusSchema), c.setStatus);

// Customer: kind is "booking" or "queue".
router.get('/:kind/:id', customer, c.show);
router.put('/:kind/:id', customer, validate(s.saveOrderSchema), c.save);
router.delete('/:kind/:id', customer, c.cancel);

module.exports = router;
