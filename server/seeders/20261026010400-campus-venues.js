'use strict';
const { normalizeMenuFields } = require('../utils/menuFields');

//Only edit this VENUES array with the following information in this format
//Venues can ONLY be one of the following: 'Dining Hall', 'Café', 'Grab-and-Go', 'Fast Food'
//Hours are formatted by the following: [[(Days)], (Opening Time), (Closing Time)]
//Days are numbered: 0=Sunday, 6=Saturday
//Times are in Military time format. Days with no hours listed are closed
//For overnight hours, put the closing time after midnight, ex: '18:00', '02:00'.
// Legacy menu arrays still work: [name, description, dollarPrice].
// New format: { name: 'Loaded Nachos', category: 'Entrees', price: 9.39 }
// Tiger Meal: { name: 'Loaded Nachos', priceType: 'meals', price: 1 }
// Meal-priced items are automatically assigned to Tiger Meals.
const VENUES = [
  {
    name: '7720 Café',
    category: 'Café',
    location: 'Administration Building',
    description: '7720 Café serves signature grill items, made-to-order sandwiches, salad bar and fresh grab-n-go meals. Fuel up with Matriarch Coffee, our local coffee partner. Located in the Administration Building. Order ahead on the Grubhub app.',
    hours: [
      [[1, 2, 3, 4, 5], '07:30', '14:00'],
    ],
    menu: [
        ['The 7720 Club', 'Grilled chicken, bacon, lettuce, tomato, and guacamole on a potato roll.', 8.73],
        ['Black Jack', 'Grilled blackened seasoned chicken breast filet, pepper jack cheese, coleslaw, lettuce, tomato, and red onion on a potato roll.', 8.21],
        ['Cuban Club', 'Grilled chicken breast, smoked bacon, Swiss cheese, ham, dill pickle, crispy onions and Cajun Dijon mayo.', 8.73],
        ['Nashville Chicken Sandwich', 'Chicken tenders, pickles and spicy Nashville ranch sauce on a potato roll.', 8.62],
        ['Chicken Salad Sandwich', '', 8.93],
        ['Tuna Salad Sandwich', '', 8.93],
        ['Shrimp Salad Sandwich', '', 10.18],
        ['Chicken Caesar Salad Sandwich', '', 8.21],
        ['BYOB Sandwich', '', 7.19],
        ['Chicken Caesar Wrap', 'Grilled chicken, bacon, romaine, parmesan.', 6.85],
        ['BBQ Turkey Panini', 'Smoked turkey, cheddar, carmelized onions on Italian bread with BBQ sauce.', 8.21],
        ['Italian Panini', 'Smoked ham, genoa salami, pepperoni, provolone cheese, tomato, onion & banana peppers with mayo.', 8.21],
        ['Baltimore Burger', 'Cheddar cheese, apple smoked bacon, crisp lettuce, tomato, onion, burger sauce, on a pretzel roll.', 8.73],
        ['Plant Forward Burger', 'Beyond meat topped with BBQ jackfruit, and apple slaw on a potato roll.', 8.62],
        ['BYOB Burger', '', 7.27],
        ['Classic Flatbread', 'Fresh garlic and basil pesto topped with fresh mozzarella and creamy goat cheese.', 8.21],
        ['3 Tenders', 'Buttermilk marinated, hot crispy chicken tenders.', 5.71],
        ['5 Tenders', 'Buttermilk marinated, hot crispy chicken tenders.', 9.14],
        ['Ranch Fries', 'Fried crisp and tossed with ranch seasoning and smoked paprika.', 2.49],
        ['Onion Rings', 'Crunchy deep-fried batter-dipped and panko crumb-coatted onion rings.', 3.94],
        ['Chicken Salad', '', 8.93],
        ['Tuna Salad', '', 8.93],
        ['Shrimp Salad', '', 10.18],
        ['Philly Cheesesteak', 'Seasoned beef steak and provolone on a roll.', 8.73],
        ['Chicken Cheesesteak', 'Chicken cheesesteak with fried onions and American cheese', 8.73],
        ['Hot Dog', '', 6.75],
    ],
  },
];

module.exports = {
  async up(queryInterface) {
    const q = (sql, replacements) => queryInterface.sequelize.query(sql, { replacements });

    // Validate all new-format prices before inserting any venues.
    for (const v of VENUES) for (const entry of v.menu) {
      normalizeMenuFields(Array.isArray(entry) ? { price: entry[2] } : entry);
    }
    for (const v of VENUES) {
      const [exists] = (await q('SELECT id FROM venues WHERE name = :name', { name: v.name }))[0];
      if (exists) continue;

      const [cat] = (
        await q('SELECT id FROM categories WHERE lower(name) = lower(:c)', { c: v.category })
      )[0];
      if (!cat)
        throw new Error(`Category "${v.category}" is missing; run the categories seeder first.`);

      const [venue] = (
        await q(
          `INSERT INTO venues (name, category_id, description, location)
         VALUES (:name, :cat, :description, :location) RETURNING id`,
          { name: v.name, cat: cat.id, description: v.description, location: v.location }
        )
      )[0];

      const open = new Set();
      for (const [days, opens, closes] of v.hours) {
        for (const d of days) {
          open.add(d);
          await q(
            `INSERT INTO venue_hours (venue_id, day_of_week, opens_at, closes_at)
             VALUES (:venue, :d, :opens, :closes)`,
            { venue: venue.id, d, opens, closes }
          );
        }
      }
      for (let d = 0; d < 7; d += 1) {
        if (!open.has(d)) {
          await q(
            'INSERT INTO venue_hours (venue_id, day_of_week, is_closed) VALUES (:venue, :d, TRUE)',
            { venue: venue.id, d }
          );
        }
      }

      for (const entry of v.menu) {
        const item = Array.isArray(entry)
          ? { name: entry[0], description: entry[1], price: entry[2] }
          : entry;
        await q(
          'INSERT INTO menu_items (venue_id, name, description, price, category, price_type) VALUES (:venue, :name, :description, :price, :category, :price_type)',
          { venue: venue.id, name: item.name, description: item.description ?? null,
            ...normalizeMenuFields(item) }
        );
      }
    }
  },

  async down(queryInterface) {
    // Venue hours and menu items go with the venue (ON DELETE CASCADE). Venues that
    // already have reviews are kept (reviews use RESTRICT), so deleting demo data
    // after testing reviews needs those test reviews removed first.
    await queryInterface.sequelize.query('DELETE FROM venues WHERE name IN (:names)', {
      replacements: { names: VENUES.map((v) => v.name) },
    });
  },
};
