'use strict';

// Records and their lists: search a list and read its rows by their column
// headers, open a record by its name (a ticket, a computer, a user, a group),
// read the tabs of its page, and remove for good what a scenario made.

const { When, Then } = require('@cucumber/cucumber');
const { failure, isTimeout, waitBudget, eventually } = require('webship-js/tests/step-definitions/webship');
const h = require('./desk-helpers');

/** The list page of each kind of record. */
const LISTS = { ticket: 'Tickets', computer: 'Computers', user: 'Users', group: 'Groups' };

/**
 * Search the list the page shows for a text (the filter "Items seen
 * contains", the first one of the list), and wait for the rows that answer.
 *
 * Example #1: When I look up "LAPTOP" in the list
 * Example #2: When we look up "0042" in the list
 * Example #3: And I look up "Service Desk" in the list
 * Example #4: When I look up "The laptop does not start" in the list
 * Example #5: And I look up "technician" in the list
 */
When(/^(?:I |we )*look up "([^"]*)" in the list$/, async function (text) {
  await h.searchList(this, text);
});

/**
 * Assert a row of the list the page shows, by a cell that holds exactly the
 * text (a name, a title, a login).
 *
 * Example #1: Then the list should show the row "LAPTOP-0042"
 * Example #2: Then the list should not show the row "DESKTOP-0007"
 * Example #3: And the list should show the row "Service Desk"
 * Example #4: And the list should show the row "The laptop does not start"
 * Example #5: Then the list should not show the row "Webship test PC"
 */
Then(/^the list should( not)* show the row "([^"]*)"$/, async function (notCase, text) {
  const wanted = h.clean(text);
  const has = (rows) => Array.isArray(rows) && rows.some((r) => r.values.some((v) => h.cellIs(v, wanted)));
  await eventually(this, () => h.listRows(this), (rows) => has(rows) === !notCase, {
    message: notCase ? `The list shows the row "${text}".` : `The list shows no row "${text}".`,
    found: (rows) => (rows && rows.length ? `the rows ${h.listed(rows.map((r) => r.text))}` : 'no row'),
    hint: notCase ? 'search the list for it to be sure: When I look up "…" in the list' : 'search the list first when it has more than one page: When I look up "…" in the list',
  });
});

/**
 * Assert a row of the list the page shows that holds every cell of the
 * table: one row per column, its header as the list shows it and a part of
 * the cell's text.
 *
 * Example #1: Then the list should show a row with:
 * Example #2: And the list should show a row with:
 * Example #3: But the list should show a row with:
 * Example #4: Given the list should show a row with:
 * Example #5: * the list should show a row with:
 */
Then(/^the list should show a row with:$/, async function (table) {
  const wanted = table.raw().map(([header, value]) => [h.clean(header).toUpperCase(), h.clean(value)]);
  const cellOf = (row, header) => {
    const key = Object.keys(row.cells).find((k) => h.clean(k).toUpperCase() === header);
    return key === undefined ? null : h.clean(row.cells[key]);
  };
  const matches = (row) => wanted.every(([header, value]) => {
    const cell = cellOf(row, header);
    return cell !== null && cell.includes(value);
  });
  await eventually(this, () => h.listRows(this), (rows) => Array.isArray(rows) && rows.some(matches), {
    message: `The list shows no row with ${wanted.map(([k, v]) => `${k} "${v}"`).join(', ')}.`,
    found: (rows) => {
      if (!rows || !rows.length) return 'no row';
      const headers = Object.keys(rows[0].cells).map(h.clean).filter(Boolean);
      return `the columns ${h.listed(headers)}; the rows ${h.listed(rows.map((r) => r.text))}`;
    },
    hint: 'name the columns as the list heads them ("Name", "Serial number", "Status"); search the list first when it has more than one page.',
  });
});

/**
 * Assert the number of rows the list shows on its page, or that it is empty
 * ("No results found").
 *
 * Example #1: Then the list should show 2 rows
 * Example #2: Then the list should show 1 row
 * Example #3: And the list should show no rows
 * Example #4: Then the list should show no rows
 * Example #5: And the list should show 3 rows
 */
Then(/^the list should show (\d+|no) rows?$/, async function (count) {
  const wanted = count === 'no' ? 0 : Number(count);
  await eventually(this, () => h.listRows(this), (rows) => Array.isArray(rows) && rows.length === wanted, {
    message: wanted ? `The list does not show ${wanted} row${wanted === 1 ? '' : 's'}.` : 'The list is not empty.',
    found: (rows) => (rows && rows.length ? `${rows.length} row(s): ${h.listed(rows.map((r) => r.text))}` : 'no row'),
    hint: 'search the list first (When I look up "…" in the list); a list shows 15 rows a page.',
  });
});

/**
 * Open the record of a row of the list the page shows: the link of the row
 * whose text is the name.
 *
 * Example #1: When I open the row "LAPTOP-0042"
 * Example #2: When we open the row "Service Desk"
 * Example #3: And I open the row "The laptop does not start"
 * Example #4: When I open the row "technician"
 * Example #5: And I open the row "DESKTOP-0007"
 */
When(/^(?:I |we )*open the row "([^"]*)"$/, async function (name) {
  await h.openRow(this, name);
});

/**
 * Open a record by its name: its list, searched for the name, then its link.
 * A ticket by its title, a computer or a group by its name, a user by its
 * login.
 *
 * Example #1: When I open the record of the ticket "The laptop does not start"
 * Example #2: When I open the record of the computer "LAPTOP-0042"
 * Example #3: And we open the record of the group "Service Desk"
 * Example #4: When I open the record of the user "technician"
 * Example #5: Given I open the record of the ticket "Webship test printer"
 */
When(/^(?:I |we )*open the record of the (ticket|computer|user|group) "([^"]*)"$/, async function (kind, name) {
  await h.openRecord(this, LISTS[kind], name);
});

/**
 * Assert what a tab of the record page lists, by a part of its text: the
 * users of a group, the groups of a user, the tickets of a computer, the
 * tickets of the help desk home. The step opens the tab.
 *
 * Example #1: Then the "Users" tab should list "Technician Tom"
 * Example #2: Then the "Tickets" tab should list "Webship test screen"
 * Example #3: And the "Groups" tab should list "Service Desk"
 * Example #4: And the "Users" tab should not list "Requester Rita"
 * Example #5: Then the "Ongoing tickets" tab should list "The laptop does not start"
 */
Then(/^the "([^"]*)" tab should( not)* list "([^"]*)"$/, async function (tab, notCase, text) {
  const page = this.page;
  const panel = await h.openTab(this, tab);
  const item = panel.getByText(text, { exact: false }).filter({ visible: true });
  try {
    await item.first().waitFor({ state: notCase ? 'detached' : 'visible', timeout: waitBudget(this, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    const rows = (await panel.getByRole('row').allInnerTexts().catch(() => [])).map(h.clean).filter(Boolean).slice(1);
    throw failure(page, notCase ? `The "${tab}" tab lists "${text}".` : `The "${tab}" tab does not list "${text}".`, {
      found: rows.length ? `the rows ${h.listed(rows)}` : `"${h.clean(await panel.innerText()).slice(0, 160)}"`,
      hint: 'name a person "Last First", a group or a computer by its name, a ticket by its title.',
    });
  }
});

/**
 * Remove a record for good, by its name (or the record the page shows): a
 * ticket, a computer or a group. "Put in trashbin" first where it has a
 * trash, then "Delete permanently" and its confirmation. For the end of a
 * scenario that made it.
 *
 * Example #1: When I delete the record of the ticket "Webship test printer" for good
 * Example #2: And we delete the record of the computer "Webship test PC" for good
 * Example #3: Then I delete the record of the group "Webship test group" for good
 * Example #4: When I delete the ticket for good
 * Example #5: And I delete the computer for good
 */
When(/^(?:I |we )*delete the (?:record of the )?(ticket|computer|group)(?: "([^"]*)")? for good$/, async function (kind, name) {
  if (name) await h.openRecord(this, LISTS[kind], name);
  await h.purgeRecord(this);
});
