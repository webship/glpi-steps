'use strict';

// Tickets: answer one in its timeline (a follow-up, a
// private follow-up, a task, a solution), read its status and its timeline,
// approve or refuse its solution as the requester, link a computer to it, and
// read the items linked to it. A ticket is created with the form steps (the
// "New ticket" page, or a form of the help desk), opened and removed with the
// record steps.

const { When, Then } = require('@cucumber/cucumber');
const { failure, isTimeout, waitBudget, clickLocator, setChecked, eventually } = require('webship-js/tests/step-definitions/webship');
const h = require('./desk-helpers');

/** The timeline item class and the answer form of each kind of answer. */
const ANSWERS = {
  followup: { item: 'ITILFollowup', block: 'new-ITILFollowup-block', open: null },
  'private followup': { item: 'ITILFollowup', block: 'new-ITILFollowup-block', open: null },
  task: { item: 'ITILTask', block: 'new-TicketTask-block', open: 'Create a task' },
  solution: { item: 'ITILSolution', block: 'new-ITILSolution-block', open: 'Add a solution' },
};

/** The items of the ticket's timeline of one kind (a follow-up, a task, a solution). */
function timelineItems(page, kind) {
  return page.locator(`.timeline-item.${ANSWERS[kind].item}:not(.collapse)`).filter({ visible: true });
}

/** Open the answer form of a kind on the ticket the page shows; returns the form. */
async function openAnswerForm(world, kind) {
  const page = world.page;
  const answer = page.getByRole('button', { name: 'Answer', exact: true }).filter({ visible: true });
  try {
    await answer.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'lookup') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, `The page offers no way to add a ${kind}: it has no "Answer" button.`, {
      hint: 'open a ticket that is not closed first: When I open the record of the ticket "…"',
    });
  }
  const spec = ANSWERS[kind];
  if (spec.open) {
    await clickLocator(page, page.getByRole('button', { name: 'View other actions', exact: true }), 'View other actions', { world });
    const link = page.getByRole('link', { name: spec.open, exact: true }).filter({ visible: true });
    try {
      await link.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'lookup') });
    } catch (e) {
      if (!isTimeout(e)) throw e;
      const offered = await page.locator('ul.dropdown-menu.show').getByRole('link').allInnerTexts().catch(() => []);
      throw failure(page, `The ticket's other actions offer no "${spec.open}".`, {
        found: `the actions ${h.listed(offered)}`,
        hint: 'the profile of the account may not add it, or the ticket is solved already.',
      });
    }
    await clickLocator(page, link.first(), spec.open, { world });
  } else {
    await clickLocator(page, answer.first(), 'Answer', { world });
  }
  const form = page.getByTestId(spec.block).filter({ visible: true });
  try {
    await form.waitFor({ state: 'visible', timeout: waitBudget(world, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, `The form to add a ${kind} did not open.`, {
      hint: 'the profile of the account may not add it; open the ticket as its technician: When I open the record of the ticket "…"',
    });
  }
  return form;
}

/**
 * Answer the ticket the page shows in its timeline: a follow-up (seen by the
 * requester), a private follow-up (seen only by the technicians), a task, or
 * a solution. The step opens the answer form, types the text into its
 * editor, adds it, and waits for it in the timeline.
 *
 * Example #1: When I add the followup "I replaced the cable."
 * Example #2: When I add the private followup "The cable was cut by a chair."
 * Example #3: And we add the task "Order a new cable."
 * Example #4: When I add the solution "The cable was loose."
 * Example #5: And I add the followup "It works again, thank you."
 */
When(/^(?:I |we )*add the (followup|private followup|task|solution) "([^"]*)"$/, async function (kind, text) {
  const page = this.page;
  const form = await openAnswerForm(this, kind);
  // A follow-up is public by default; a private one has its "Private" switch turned on.
  if (kind === 'private followup') {
    await setChecked(form.getByRole('checkbox', { name: 'Private', exact: true }), true, { timeout: waitBudget(this, 'lookup') });
  }
  await h.writeEditor(this, form, text, `the ${kind}`);
  await h.pressFormButton(this, 'Add', form);
  const added = timelineItems(page, kind).filter({ hasText: text });
  try {
    await added.first().waitFor({ state: 'visible', timeout: waitBudget(this, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, `The ${kind} "${text}" did not show in the ticket's timeline.`, {
      found: `the timeline ${h.listed(await timelineItems(page, kind).allInnerTexts().catch(() => []))}`,
      hint: 'the site may have refused it: look for its message at the corner of the page.',
    });
  }
});

/**
 * Assert an answer in the timeline of the ticket the page shows, by a part of
 * its text: a follow-up, a task or a solution.
 *
 * Example #1: Then the timeline should show the followup "I replaced the cable."
 * Example #2: Then the timeline should show the solution "The cable was loose."
 * Example #3: And the timeline should not show the followup "The cable was cut by a chair."
 * Example #4: And the timeline should show the task "Order a new cable."
 * Example #5: Then the timeline should not show the solution "Reinstalled"
 */
Then(/^the timeline should( not)* show the (followup|task|solution) "([^"]*)"$/, async function (notCase, kind, text) {
  const page = this.page;
  const item = timelineItems(page, kind).filter({ hasText: text });
  try {
    await item.first().waitFor({ state: notCase ? 'detached' : 'visible', timeout: waitBudget(this, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    const shown = (await timelineItems(page, kind).allInnerTexts().catch(() => [])).map((t) => h.clean(t).replace(/^.*?(Just now|Now|ago) by [^ ]+ [^ ]+ /, ''));
    throw failure(page, notCase ? `The timeline shows the ${kind} "${text}".` : `The timeline shows no ${kind} "${text}".`, {
      found: shown.length ? `the ${kind}s ${h.listed(shown)}` : `no ${kind}`,
      hint: notCase ? 'a private follow-up is hidden from a requester only.' : 'open the ticket first: When I open the record of the ticket "…"',
    });
  }
});

/**
 * Assert the status of the ticket the page shows, as its heading names it:
 * New, Processing (assigned), Processing (planned), Pending, Solved, Closed.
 *
 * Example #1: Then the ticket status should be "Solved"
 * Example #2: Then the ticket status should be "New"
 * Example #3: And the ticket status should be "Processing (assigned)"
 * Example #4: And the ticket status should be "Closed"
 * Example #5: Then the ticket status should not be "Solved"
 */
Then(/^the ticket status should( not)* be "([^"]*)"$/, async function (notCase, status) {
  const starts = (heading) => typeof heading === 'string' && heading.startsWith(`${status} `);
  await eventually(this, () => h.recordHeading(this), (heading) => starts(heading) === !notCase, {
    message: notCase ? `The ticket status is "${status}".` : `The ticket status is not "${status}".`,
    found: (heading) => `the heading "${heading}"`,
    hint: 'open the ticket first (When I open the record of the ticket "…"); the heading starts with the status.',
  });
});

/**
 * Approve the solution of the ticket the page shows, or refuse it with a
 * reason, as its requester does: the "Approval of the solution" part of the
 * timeline. Approving closes the ticket; refusing opens it again.
 *
 * Example #1: When I approve the solution
 * Example #2: When we approve the solution
 * Example #3: When I refuse the solution with "The screen still flickers."
 * Example #4: And I refuse the solution with "It is not fixed."
 * Example #5: And I approve the solution
 */
When(/^(?:I |we )*(approve|refuse) the solution(?: with "([^"]*)")?$/, async function (action, reason) {
  const page = this.page;
  const approval = page.locator('.timeline-item').filter({ hasText: 'Approval of the solution' }).filter({ visible: true });
  try {
    await approval.first().waitFor({ state: 'visible', timeout: waitBudget(this, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, 'The ticket asks for no approval of its solution.', {
      hint: 'a ticket asks its requester once it is solved; open it as the requester: When I open the record of the ticket "…"',
    });
  }
  if (action === 'refuse') {
    if (!reason) throw failure(page, 'A refusal needs a reason.', { hint: 'When I refuse the solution with "…"' });
    await h.writeEditor(this, approval.first(), reason, 'the comment of the refusal');
  }
  await h.pressFormButton(this, action === 'approve' ? 'Approve' : 'Refuse', approval.first());
});

/**
 * Link a computer to the ticket the page shows, by its name, as a person does
 * in the "Items" part of the ticket: the kind "Computer", the computer, "Add",
 * then "Save".
 *
 * Example #1: When I link the computer "LAPTOP-0042" to the ticket
 * Example #2: When we link the computer "DESKTOP-0007" to the ticket
 * Example #3: And I link the computer "Webship test PC" to the ticket
 * Example #4: And I link the computer "LAPTOP-0042" to the ticket
 * Example #5: Given I link the computer "DESKTOP-0007" to the ticket
 */
When(/^(?:I |we )*link the computer "([^"]*)" to the ticket$/, async function (name) {
  const page = this.page;
  const region = page.getByRole('region', { name: 'Items', exact: true }).filter({ visible: true }).first();
  try {
    await region.waitFor({ state: 'visible', timeout: waitBudget(this, 'lookup') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, 'The page shows no "Items" part of a ticket.', { hint: 'open a ticket first: When I open the record of the ticket "…"' });
  }
  const lists = region.locator('select.select2-hidden-accessible');
  const kindSelect = lists.nth(1);
  const kindField = { kind: 'list', name: 'Or complete search', widget: kindSelect.locator('xpath=following-sibling::span[1]') };
  kindField.control = kindField.widget.getByRole('combobox').first();
  await h.chooseInList(this, kindField, 'Computer');
  const itemSelect = lists.nth(2);
  await itemSelect.waitFor({ state: 'attached', timeout: waitBudget(this, 'step') });
  const itemField = { kind: 'list', name: 'Computer', widget: itemSelect.locator('xpath=following-sibling::span[1]') };
  itemField.control = itemField.widget.getByRole('combobox').first();
  await h.chooseInList(this, itemField, name);
  await clickLocator(page, region.getByRole('link', { name: 'Add', exact: true }), 'Add', { world: this });
  await region.getByRole('link', { name: new RegExp(`^${h.escapeRegExp(name)}\\b`) }).first().waitFor({ state: 'visible', timeout: waitBudget(this, 'step') });
  await h.pressFormButton(this, 'Save', page.locator('#page'));
});

/**
 * Assert a computer (or another item) in the "Items" part of the ticket the
 * page shows, by its name.
 *
 * Example #1: Then the ticket should list the item "LAPTOP-0042"
 * Example #2: Then the ticket should not list the item "DESKTOP-0007"
 * Example #3: And the ticket should list the item "Webship test PC"
 * Example #4: And the ticket should not list the item "LAPTOP-0042"
 * Example #5: Then the ticket should list the item "DESKTOP-0007"
 */
Then(/^the ticket should( not)* list the item "([^"]*)"$/, async function (notCase, name) {
  const page = this.page;
  const region = page.getByRole('region', { name: 'Items', exact: true }).filter({ visible: true }).first();
  const link = region.getByRole('link', { name: new RegExp(`^${h.escapeRegExp(name)}\\b`) });
  try {
    await link.first().waitFor({ state: notCase ? 'detached' : 'visible', timeout: waitBudget(this, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    const items = (await region.getByRole('link').allInnerTexts().catch(() => [])).map((t) => h.clean(t).replace(/\s*-$/, '')).filter((t) => t && t !== 'Add');
    throw failure(page, notCase ? `The ticket lists the item "${name}".` : `The ticket does not list the item "${name}".`, {
      found: items.length ? `the items ${h.listed(items)}` : 'no item',
      hint: notCase ? 'unlink it first in the "Items" part.' : 'link it first: When I link the computer "…" to the ticket',
    });
  }
});
