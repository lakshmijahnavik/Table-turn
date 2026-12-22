const router = require('express').Router();
const c = require('../controllers/restaurant.controller');
const validate = require('../middleware/validate');
const loadMyRestaurant = require('../middleware/loadMyRestaurant');
const { requireAuth, requireRole } = require('../middleware/auth');
const { idParams } = require('../validators/common.schemas');
const s = require('../validators/restaurant.schemas');

const owner = [requireAuth, requireRole('owner')];
const admin = [requireAuth, requireRole('admin')];

router.get('/', validate(s.searchSchema, 'query'), c.listApproved);

router.get('/mine', owner, c.getMine);
router.post('/mine', owner, validate(s.createRestaurantSchema), c.createMine);
router.patch('/mine', owner, loadMyRestaurant, validate(s.updateRestaurantSchema), c.updateMine);

router.get('/admin', admin, c.listForAdmin);
router.patch('/:id/approval', admin, validate(idParams, 'params'), validate(s.approvalSchema), c.setApproval);

// Keep this last: ":id" would otherwise also match "mine" and "admin".
router.get('/:id', validate(idParams, 'params'), c.getApproved);

module.exports = router;
