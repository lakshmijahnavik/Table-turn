const router = require('express').Router();
const c = require('../controllers/table.controller');
const validate = require('../middleware/validate');
const loadMyRestaurant = require('../middleware/loadMyRestaurant');
const { requireAuth, requireRole } = require('../middleware/auth');
const { idParams } = require('../validators/common.schemas');
const s = require('../validators/table.schemas');

// Every route in this file is for owners only.
router.use(requireAuth, requireRole('owner'), loadMyRestaurant);

router.get('/', c.list);
router.post('/', validate(s.createTableSchema), c.create);
router.patch('/:id', validate(idParams, 'params'), validate(s.updateTableSchema), c.update);
router.delete('/:id', validate(idParams, 'params'), c.remove);

module.exports = router;
