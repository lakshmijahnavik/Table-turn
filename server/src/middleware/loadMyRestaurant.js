// Finds the logged-in owner's restaurant and puts it on req.restaurant.
// Use after requireAuth. The restaurant id comes from OUR database, never from
// the request, so an owner cannot pretend to manage someone else's restaurant.
const Restaurant = require('../models/Restaurant');
const AppError = require('../utils/AppError');

async function loadMyRestaurant(req, res, next) {
  const restaurant = await Restaurant.findOne({ owner: req.user._id });
  if (!restaurant) throw new AppError(404, 'Create your restaurant profile first');
  req.restaurant = restaurant;
  next();
}

module.exports = loadMyRestaurant;
