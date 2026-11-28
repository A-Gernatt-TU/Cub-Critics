'use strict';
// The suggestions box: users send ideas, administrators read them and mark them handled.
const { sequelize, Suggestion, User } = require('../models');
const { SUGGESTION_STATUS, SUGGESTION_KIND_LABELS } = require('../constants/statuses');
const { NotFoundError } = require('../utils/httpExceptions');
const audit = require('./auditService');

const AUTHOR_INCLUDE = [{ model: User, as: 'author', attributes: ['id', 'username'] }];

function listKinds() {
  return Object.entries(SUGGESTION_KIND_LABELS).map(([value, label]) => ({ value, label }));
}

function serialize(row) {
  return {
    id: row.id,
    kind: row.kind,
    kindLabel: SUGGESTION_KIND_LABELS[row.kind],
    status: row.status,
    body: row.body,
    createdAt: row.created_at,
    handledAt: row.handled_at,
    author: row.author ? { id: row.author.id, username: row.author.username } : null,
  };
}

// What the person who sent it gets back: confirmation only, never anyone else's data.
async function createSuggestion(userId, { kind, body }) {
  const suggestion = await Suggestion.create({ user_id: userId, kind, body });
  return {
    id: suggestion.id,
    kind: suggestion.kind,
    status: suggestion.status,
    createdAt: suggestion.created_at,
  };
}

// Administrators: newest first, optionally only one status.
async function listForAdmin({ status, limit = 20, offset = 0 } = {}) {
  const { rows, count } = await Suggestion.findAndCountAll({
    where: status ? { status } : {},
    include: AUTHOR_INCLUDE,
    order: [
      ['created_at', 'DESC'],
      ['id', 'DESC'],
    ],
    limit,
    offset,
  });
  return { suggestions: rows.map(serialize), total: count };
}

// Mark a suggestion done, dismissed, or put it back to new. Audited with the change itself.
async function setStatus(adminId, id, status, ip) {
  return sequelize.transaction(async (transaction) => {
    const suggestion = await Suggestion.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!suggestion) throw new NotFoundError('Suggestion not found');

    const reopening = status === SUGGESTION_STATUS.NEW;
    await suggestion.update(
      {
        status,
        handled_at: reopening ? null : new Date(),
        handled_by: reopening ? null : adminId,
      },
      { transaction }
    );
    await audit.recordInTransaction(
      {
        actorId: adminId,
        eventType: audit.EVENTS.SUGGESTION_UPDATED,
        entityType: 'suggestion',
        entityId: suggestion.id,
        ip,
        details: { status },
      },
      transaction
    );
    await suggestion.reload({ include: AUTHOR_INCLUDE, transaction });
    return serialize(suggestion);
  });
}

module.exports = { listKinds, createSuggestion, listForAdmin, setStatus };
