
'use strict';
const { ValidationError } = require('./httpExceptions');
// Shared by API writes and seed imports; defaults keep legacy menu arrays working.
function normalizeMenuFields(data) {
  const priceType = data.priceType ?? 'dollars';
  let category = (data.category ?? 'Menu').trim();
  if (priceType !== 'dollars' && priceType !== 'meals')
    throw new ValidationError('Price type must be dollars or meals');
  if (!Number.isFinite(data.price) || data.price < 0 || data.price > 9999.99 ||
      Math.abs(data.price * 100 - Math.round(data.price * 100)) > 1e-7)
    throw new ValidationError('Price must be a nonnegative number with at most two decimals');
  if (priceType === 'meals') {
    if (!Number.isInteger(data.price) || data.price < 1)
      throw new ValidationError('Tiger Meals must cost a positive whole number of meals');
    category = 'Tiger Meals';
  } else if (category.toLowerCase() === 'tiger meals') {
    throw new ValidationError('Tiger Meals must use the meals price type');
  }
  if (!category || category.length > 50) throw new ValidationError('Category must be 1–50 characters');
  return { category, price_type: priceType, price: data.price };
}
module.exports = { normalizeMenuFields };
