const router = require('express').Router();
const c = require('../controllers/menu.controller');
const validate = require('../middleware/validate');
const loadMyRestaurant = require('../middleware/loadMyRestaurant');
const { requireAuth, requireRole } = require('../middleware/auth');
const { idParams } = require('../validators/common.schemas');
const s = require('../validators/menu.schemas');

const owner = [requireAuth, requireRole('owner'), loadMyRestaurant];

router.get('/restaurant/:restaurantId', validate(s.restaurantParams, 'params'), c.listPublic);

router.get('/', owner, c.listMine);
router.post('/', owner, validate(s.createMenuItemSchema), c.create);
router.patch('/:id', owner, validate(idParams, 'params'), validate(s.updateMenuItemSchema), c.update);
router.delete('/:id', owner, validate(idParams, 'params'), c.remove);

module.exports = router;
