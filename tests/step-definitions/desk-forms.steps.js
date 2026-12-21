'use strict';

// The forms of the site, the way a person fills them in: a field by its label
// (or, on a form of the help desk, by its question), whatever its kind (a text
// box, a drop-down list that searches as one types, a list that takes several
// people, a rich-text editor); the buttons of the form; the messages the site
// shows after an action; the record page's title and its tabs.

const { When, Then } = require('@cucumber/cucumber');
const { failure, eventually } = require('webship-js/tests/step-definitions/webship');
const h = require('./desk-helpers');

/**
 * Set a field of the form by its label or its question: a text box is filled
 * in, a drop-down list is opened, searched and its option chosen (a tree list's
 * "»" and a computer's " - serial - inventory" are left out of the name), a
 * list of people gets the person added, a rich-text editor is typed into. On
 * a ticket with an answer form open (a follow-up, a solution), the field is
 * the one of that form.
 *
 * Example #1: When I set the "Title" field to "The printer is out of paper"
 * Example #2: When I set the "Category" field to "Hardware"
 * Example #3: And I set the "Assigned to" field to "Technician Tom"
 * Example #4: And we set the "Description" field to "The tray is empty."
 * Example #5: When I set the "Type" field to "Laptop"
 */
When(/^(?:I |we )*set the "([^"]*)" field to "([^"]*)"$/, async function (name, value) {
  await h.writeField(this, name, value);
});

/**
 * Set several fields of the form at once, in the order of the table: one
 * row per field, its label (or question) and its value, as the step above.
 *
 * Example #1: When I set the fields:
 * Example #2: When we set the fields:
 * Example #3: And I set the fields:
 * Example #4: Given I set the fields:
 * Example #5: Then I set the fields:
 */
When(/^(?:I |we )*set the fields:$/, async function (table) {
  for (const [name, value] of table.raw()) {
    await h.writeField(this, name, value);
  }
});

/**
 * Assert the value a field of the form shows, by a part of its text: a text
 * box's text, the value of a drop-down list, one of the people of a list of
 * people, or the text of an editor.
 *
 * Example #1: Then the "Category" field should show "Hardware"
 * Example #2: Then the "Assigned to" field should show "Technician Tom"
 * Example #3: And the "Status" field should show "Solved"
 * Example #4: And the "Serial number" field should show "EX-0042-2026"
 * Example #5: Then the "Assigned to" field should not show "Requester Rita"
 */
Then(/^the "([^"]*)" field should( not)* show "([^"]*)"$/, async function (name, notCase, value) {
  const wanted = h.clean(value);
  const shows = (values) => Array.isArray(values) && values.some((v) => v.includes(wanted));
  await eventually(this, () => h.fieldValue(this, name), (values) => shows(values) === !notCase, {
    message: notCase ? `The "${name}" field shows "${value}".` : `The "${name}" field does not show "${value}".`,
    found: (values) => (values && values.length ? `it shows ${h.listed(values)}` : 'it is empty'),
    hint: notCase ? 'save the form after a change: When I press "Save" in the form' : 'set it first: When I set the "…" field to "…"',
  });
});

/**
 * Press a button of the form by its name, and wait for the page to settle:
 * the open answer form of a ticket, the open dialog, else the page.
 *
 * Example #1: When I press "Add" in the form
 * Example #2: When I press "Save" in the form
 * Example #3: And we press "Submit" in the form
 * Example #4: And I press "Add" in the form
 * Example #5: Then I press "Save" in the form
 */
When(/^(?:I |we )*press "([^"]*)" in the form$/, async function (name) {
  await h.pressFormButton(this, name);
});

/**
 * Assert a message the site shows after an action (the notice at the corner
 * of the page), by a part of its text.
 *
 * Example #1: Then I should see the message "Item successfully added"
 * Example #2: Then I should see the message "Item successfully updated"
 * Example #3: And we should see the message "Item successfully deleted"
 * Example #4: And I should see the message "Item successfully purged"
 * Example #5: Then I should see the message "successfully added: Webship test PC"
 */
Then(/^(?:I |we )*should see the message "([^"]*)"$/, async function (text) {
  await h.waitForMessage(this, text);
});

/**
 * Assert the title of the record the page shows (its main heading), by a
 * part of its text: a ticket's title, a computer's name, a group's name.
 *
 * Example #1: Then the page should show the record "Webship test printer"
 * Example #2: Then the page should show the record "LAPTOP-0042"
 * Example #3: And the page should show the record "Service Desk"
 * Example #4: And the page should show the record "The laptop does not start"
 * Example #5: Then the page should not show the record "DESKTOP-0007"
 */
Then(/^the page should( not)* show the record "([^"]*)"$/, async function (notCase, name) {
  const heading = await h.recordHeading(this);
  if (heading.includes(name) === !!notCase) {
    throw failure(this.page, notCase ? `The page shows the record "${name}".` : `The page does not show the record "${name}".`, {
      found: `the heading "${heading}"`,
      hint: 'open the record first: When I open the computer "…"',
    });
  }
});

/**
 * Open a tab of the record page by its name, without its count ("Users" for
 * "Users (2)"), and wait for its content.
 *
 * Example #1: When I open the "Users" tab
 * Example #2: When I open the "Tickets" tab
 * Example #3: And we open the "Groups" tab
 * Example #4: And I open the "Items" tab
 * Example #5: When I open the "Authorizations" tab
 */
When(/^(?:I |we )*open the "([^"]*)" tab$/, async function (name) {
  this.__deskTab = await h.openTab(this, name);
});
