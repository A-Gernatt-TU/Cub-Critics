'use strict';
// suggestions: ideas sent to the administrators through the suggestions box.
const { Model } = require('sequelize');
const { SUGGESTION_STATUS, SUGGESTION_KIND, values } = require('../constants/statuses');

module.exports = (sequelize, DataTypes) => {
  class Suggestion extends Model {
    static associate(models) {
      Suggestion.belongsTo(models.User, { foreignKey: 'user_id', as: 'author' });
      Suggestion.belongsTo(models.User, { foreignKey: 'handled_by', as: 'handler' });
    }
  }

  Suggestion.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      user_id: { type: DataTypes.INTEGER, allowNull: false },
      kind: {
        type: DataTypes.TEXT,
        allowNull: false,
        defaultValue: SUGGESTION_KIND.OTHER,
        validate: { isIn: [values(SUGGESTION_KIND)] },
      },
      body: { type: DataTypes.STRING(1000), allowNull: false },
      status: {
        type: DataTypes.TEXT,
        allowNull: false,
        defaultValue: SUGGESTION_STATUS.NEW,
        validate: { isIn: [values(SUGGESTION_STATUS)] },
      },
      handled_at: { type: DataTypes.DATE, allowNull: true },
      handled_by: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      sequelize,
      modelName: 'Suggestion',
      tableName: 'suggestions',
      createdAt: 'created_at',
      updatedAt: false,
    }
  );

  return Suggestion;
};
