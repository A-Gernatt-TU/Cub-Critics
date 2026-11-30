# Venue card navigation update

Copy app.js, review-experience.js, and styles.css from this ZIP into your current project. These are the only application files changed since Cub-Critics-7720-Tiger-Meals.zip. The full ZIP includes all previous menu updates. A new tests/card-navigation.test.cjs is included as well.

- Clicking the star, score, or review count opens Student reviews at the top of the venue dialog.
- Menu opens Menu & details.
- Write review opens Student reviews and moves directly to the composer after reviews finish loading. Logged-out visitors reach the sign-in prompt there.
- The rating row is a real button with keyboard support and a visible focus outline.
- Closing the dialog or choosing a different tab while loading cancels a pending form jump.

No database migration or seeding is needed for these navigation changes. Restart your static server if needed and hard-refresh the page with Ctrl+F5.

Validation: 29 dependency-free tests passed and both changed JavaScript files passed syntax checks. The new navigation tests exercise the actual show function with a simulated DOM, including tab selection, composer focus/scroll, and cancellation. A real browser layout check could not run because this workspace's Chromium executable is missing. Please verify the three actions in your local browser, including a logged-out live session.
