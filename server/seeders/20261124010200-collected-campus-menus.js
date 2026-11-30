
'use strict';
const venues = require('../data/campus-menus.json');
const { normalizeMenuFields } = require('../utils/menuFields');

module.exports = {
  async up(queryInterface) {
    // Reject malformed source data before writing anything.
    for (const venue of venues) for (const item of venue.menu) normalizeMenuFields(item);
    await queryInterface.sequelize.transaction(async (transaction) => {
      const q = (sql, replacements = {}) => queryInterface.sequelize.query(sql, { replacements, transaction });
      // Serialize this importer with other venue/menu writes during its short transaction.
      await q('LOCK TABLE venues, menu_items IN SHARE ROW EXCLUSIVE MODE');
      for (const venue of venues) {
        const [categories] = await q('SELECT id FROM categories WHERE name = :name', { name: venue.category });
        if (!categories.length) throw new Error('Run the categories seeder first: ' + venue.category);
        const [matches] = await q('SELECT id, name FROM venues WHERE name IN (:names) AND location = :location',
          { names: [venue.name, ...(venue.aliases || [])], location: venue.location });
        if (matches.length > 1) throw new Error('Duplicate venues need review: ' + venue.name);
        let id = matches[0]?.id;
        if (id && matches[0].name !== venue.name) {
          await q('UPDATE venues SET name = :name, updated_at = NOW() WHERE id = :id', { name: venue.name, id });
        }
        if (!id) {
          const [created] = await q(`INSERT INTO venues (name, category_id, description, location)
            VALUES (:name, :categoryId, :description, :location) RETURNING id`,
          { ...venue, categoryId: categories[0].id });
          id = created[0].id;
        }
        // No hours or reviews are fabricated. Existing venue details are preserved.
        for (const source of venue.menu) {
          const fields = normalizeMenuFields(source);
          const [existing] = await q(`SELECT id FROM menu_items WHERE venue_id = :venue
            AND name = :name AND category = :category AND price_type = :price_type`,
          { venue: id, name: source.name, ...fields });
          if (existing.length) continue;
          await q(`INSERT INTO menu_items (venue_id, name, description, price, category, price_type)
            VALUES (:venue, :name, :description, :price, :category, :price_type)`,
          { venue: id, name: source.name, description: source.description ?? null, ...fields });
        }
      }
    });
  },
  async down() {
    throw new Error('Collected menu imports cannot be automatically undone: existing venue and review data must be preserved. Remove specific imported records through the admin API if needed.');
  },
};
