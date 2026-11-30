
'use strict';
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE menu_items
        ADD COLUMN category TEXT NOT NULL DEFAULT 'Menu',
        ADD COLUMN price_type TEXT NOT NULL DEFAULT 'dollars',
        ADD CONSTRAINT menu_category_check CHECK (length(trim(category)) BETWEEN 1 AND 50),
        ADD CONSTRAINT menu_price_type_check CHECK (price_type IN ('dollars', 'meals')),
        ADD CONSTRAINT menu_meals_check CHECK (
          (price_type = 'meals' AND category = 'Tiger Meals' AND price >= 1 AND price = trunc(price)) OR
          (price_type = 'dollars' AND lower(trim(category)) <> 'tiger meals')
        );
    `);
  },
  async down(queryInterface) {
    // Never silently turn meal exchanges into dollar prices on rollback.
    const [rows] = await queryInterface.sequelize.query(
      "SELECT id FROM menu_items WHERE price_type = 'meals' LIMIT 1"
    );
    if (rows.length) throw new Error('Remove or explicitly convert Tiger Meals before rolling back this migration.');
    await queryInterface.sequelize.query(`ALTER TABLE menu_items
      DROP CONSTRAINT menu_meals_check, DROP CONSTRAINT menu_price_type_check,
      DROP CONSTRAINT menu_category_check, DROP COLUMN price_type, DROP COLUMN category;`);
  },
};
