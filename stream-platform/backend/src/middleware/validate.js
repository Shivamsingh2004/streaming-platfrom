'use strict';

const { validationResult } = require('express-validator');

/**
 * Middleware: runs after express-validator chains and returns 422 with errors.
 */
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ errors: errors.array() });
  }
  next();
}

module.exports = { validate };
