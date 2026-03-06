'use strict';

const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

/**
 * Generate a cryptographically random stream key.
 * Format:  sk_<username>_<random_hex>
 */
function generateStreamKey(username) {
  const random = crypto.randomBytes(16).toString('hex');
  return `sk_${username}_${random}`;
}

/**
 * Generate a random UUID.
 */
function generateId() {
  return uuidv4();
}

/**
 * Paginate a DB query result.
 * @param {number} page  - 1-based page number
 * @param {number} limit - items per page
 */
function getPagination(page = 1, limit = 20) {
  const safePage = Math.max(1, parseInt(page, 10));
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const offset = (safePage - 1) * safeLimit;
  return { limit: safeLimit, offset, page: safePage };
}

module.exports = { generateStreamKey, generateId, getPagination };
