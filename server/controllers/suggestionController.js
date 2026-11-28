'use strict';
// Suggestions box: sending (any signed-in user) and handling (administrators).
const suggestionService = require('../services/suggestionService');

// The choices for the form's "what is this about?" menu.
async function listKinds() {
  return { data: { kinds: suggestionService.listKinds() } };
}

async function createSuggestion({ userId, body }) {
  return {
    statusCode: 201,
    data: { suggestion: await suggestionService.createSuggestion(userId, body) },
  };
}

async function adminList({ query }) {
  return { data: await suggestionService.listForAdmin(query) };
}

async function adminUpdate({ adminId, id, body, ip }) {
  return { data: { suggestion: await suggestionService.setStatus(adminId, id, body.status, ip) } };
}

module.exports = { listKinds, createSuggestion, adminList, adminUpdate };
