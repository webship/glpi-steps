'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions and no hooks. It holds the
// plumbing the steps use, and that a project can require for steps of its own:
// the pages by their names, the users registry and the login form, the fields
// of the forms (found by their labels or their question, as a person finds
// them), the drop-down lists that search as you type, the rich-text editors,
// the tabs, the messages, the lists (search and rows), and the record pages.
//
// The site is a set of server-rendered pages. A list loads its rows in the
// background after a search, a record page loads its tabs in the background, a
// drop-down list asks the server for its options while one types. A step waits
// for what a person waits for (the rows, the tab, the options, the answer of
// the request), never on the clock: every length comes from webship-js's
// waitBudget (worldParameters.timeouts), every failure goes through failure()
// or friendly(), with what was found, the page and a hint.

const {
  waitBudget,
  eventually,
  clickLocator,
  chooseOption,
  typeLocator,
  fillLocator,
  resolveUser: resolveRegistryUser,
  readRows,
  gotoUrl,
  resolveUrl,
  failure,
  friendly,
  isTimeout,
  excerpt,
} = require('webship-js/tests/step-definitions/webship');

/** White space collapsed and trimmed. */
function clean(text) {
  return String(text === null || text === undefined ? '' : text).replace(/\s+/g, ' ').trim();
}

/** A literal string for a RegExp. */
function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A list for a message: `"a", "b"` or `(none)`. */
function listed(values) {
  const items = [...new Set((values || []).map(clean).filter(Boolean))];
  return items.length ? items.map((item) => `"${item}"`).join(', ') : '(none)';
}

/** The site root, without a trailing slash. */
function siteRoot(world) {
  return String(world.launchUrl || (world.parameters && world.parameters.launchUrl) || '').replace(/\/+$/, '');
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

/**
 * The pages a step opens by name, as the menus name them. A list opens with
 * its search reset (the site keeps the last search of each list otherwise).
 */
const PAGES = {
  home: '/front/central.php',
  'help desk home': '/Helpdesk',
  'service catalog': '/ServiceCatalog',
  tickets: '/front/ticket.php?reset=reset',
  'new ticket': '/front/ticket.form.php',
  computers: '/front/computer.php?reset=reset',
  'new computer': '/front/computer.form.php',
  users: '/front/user.php?reset=reset',
  groups: '/front/group.php?reset=reset',
  'new group': '/front/group.form.php',
  profiles: '/front/profile.php?reset=reset',
  'ticket categories': '/front/itilcategory.php?reset=reset',
  'knowledge base': '/front/knowbaseitem.php',
  'new article': '/front/knowbaseitem.form.php',
  faq: '/front/helpdesk.faq.php',
  'my settings': '/front/preference.php',
};

/** The address of a page by its name, or a failure that lists the names. */
function pagePath(world, name) {
  const key = clean(name).toLowerCase();
  if (Object.prototype.hasOwnProperty.call(PAGES, key)) return PAGES[key];
  throw failure(world.page, `There is no page "${name}" to open.`, {
    found: `the pages ${listed(Object.keys(PAGES))}`,
    hint: 'name a page of the list above (When I open the "Tickets" page), or open an address with: When I go to "/front/…"',
  });
}

/**
 * Open an address of the site and let it settle. A page of a sensitive area
 * asks the account for its password again first: the step answers it with the
 * password of the account that logged in, as that person would.
 */
async function openPath(world, path) {
  const page = world.page;
  await gotoUrl(page, resolveUrl(siteRoot(world), path));
  await world.smartSettle();
  if (/\/ReAuth\/Prompt/.test(page.url())) await confirmIdentity(world);
}

/** Answer the "Confirmation required" prompt of a sensitive area with the password of the account logged in. */
async function confirmIdentity(world) {
  const page = world.page;
  const user = world.__deskUser;
  if (!user) {
    throw failure(page, 'The site asks to confirm the identity of the account, and no account of the users registry logged in in this scenario.', {
      hint: 'log in first: Given I am logged in as the "administrator" user',
    });
  }
  await fillLocator(page, page.getByRole('textbox', { name: 'Password', exact: true }), user.password, 'Password');
  await clickLocator(page, page.getByRole('button', { name: 'Verify', exact: true }), 'Verify', { world });
  await page.waitForURL((url) => !/\/ReAuth\/Prompt/.test(url.pathname), { timeout: waitBudget(world, 'page') }).catch((e) => {
    if (!isTimeout(e)) throw e;
    throw failure(page, `The site did not take the password of "${user.handle}" to confirm the identity.`, {
      hint: 'check the password of the account in worldParameters.users',
    });
  });
  await world.smartSettle();
}

// ---------------------------------------------------------------------------
// Accounts and the session
// ---------------------------------------------------------------------------

/** An account of the users registry by its handle: { handle, username, password, name }. */
function account(world, handle) {
  const user = resolveRegistryUser(world, handle);
  return { ...user, name: user.name || user.username };
}

/** The button of the user menu (the header), present on every page of a session. */
function userMenuButton(page) {
  return page.getByRole('button', { name: /^User menu/ }).filter({ visible: true });
}

/**
 * Send the login form with a login and a password. Returns '' when the site
 * took it (the user menu shows), else the refusal the page shows.
 */
async function submitLogin(world, login, password) {
  const page = world.page;
  await page.context().clearCookies();
  await openPath(world, '/');
  const field = page.getByRole('textbox', { name: 'Login', exact: true });
  try {
    await field.waitFor({ state: 'visible', timeout: waitBudget(world, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, 'There is no login form on the front page.', {
      hint: 'check launchUrl in cucumber.js: it names the site\'s address, and the site\'s front page is its login form.',
    });
  }
  await fillLocator(page, field, login, 'Login');
  await fillLocator(page, page.getByRole('textbox', { name: 'Password', exact: true }), password, 'Password');
  await clickLocator(page, page.getByRole('button', { name: 'Sign in', exact: true }), 'Sign in', { world });
  const outcome = userMenuButton(page).or(page.getByRole('heading', { name: 'Error', exact: true }));
  try {
    await outcome.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    return `the page "${clean(await page.title())}" shows neither a session nor a refusal`;
  }
  await world.smartSettle();
  if (await userMenuButton(page).count()) return '';
  return refusalText(world);
}

/** The refusal the login page shows ("Incorrect username or password"). */
async function refusalText(world) {
  const main = world.page.getByRole('main').last();
  const text = clean(await main.textContent().catch(() => ''));
  return text.replace(/^Error\s*/, '').replace(/\s*Log in again\s*$/, '') || '(an empty page)';
}

/** The name the user menu shows for the account logged in, or '' for a visitor. */
async function loggedInName(world) {
  const page = world.page;
  if (!(await userMenuButton(page).count())) {
    await openPath(world, '/');
  }
  const button = userMenuButton(page);
  if (!(await button.count())) return '';
  await clickLocator(page, button, 'User menu', { world });
  const menu = page.getByTestId('user-menu-dropdown').filter({ visible: true });
  await menu.waitFor({ state: 'visible', timeout: waitBudget(world, 'lookup') });
  const lines = await menu.locator(':scope *').evaluateAll((els) => els.filter((el) => !el.children.length).map((el) => el.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean));
  await page.keyboard.press('Escape');
  return lines[0] || '';
}

/** Log in as an account of the users registry, through the login form; proves the session. */
async function logInAs(world, handle) {
  const user = account(world, handle);
  const refusal = await submitLogin(world, user.username, user.password);
  if (refusal) {
    throw failure(world.page, `Could not log in as "${handle}" (login "${user.username}").`, {
      found: `the page says "${excerpt(refusal, 160)}"`,
      hint: 'check the login and the password of the account in worldParameters.users, and that the build of the site made it (ACCOUNTS_ONLY=1 .github/scripts/build-ddev-site.sh makes the accounts again).',
    });
  }
  world.__deskUser = user;
  return user;
}

// ---------------------------------------------------------------------------
// Forms: fields by their labels or their question
// ---------------------------------------------------------------------------

/**
 * Where a form step looks: the open answer form of a ticket (a follow-up, a
 * solution, a task), else the open dialog, else the page.
 */
async function formScope(world) {
  const page = world.page;
  const block = page.locator('[data-testid^="new-"][data-testid$="-block"]').filter({ visible: true });
  if (await block.count()) return block.last();
  const dialog = page.getByRole('dialog').filter({ visible: true });
  if (await dialog.count()) return dialog.last();
  return page.locator('#page');
}

/** The labels and questions of the visible fields of a scope, for a message. */
async function fieldNames(scope) {
  const labels = await scope.locator('label').filter({ visible: true }).allInnerTexts().catch(() => []);
  const questions = await scope.getByRole('region').locator('h3').filter({ visible: true }).allInnerTexts().catch(() => []);
  return [...labels, ...questions].map((t) => clean(t).replace(/\s*\*$/, '').replace(/\s*Required$/, ''));
}

/**
 * A field of the form by its name: { kind, control, name }.
 * kind: 'text' (a text box), 'list' (a drop-down list; control is its box),
 * 'multi' (a list that takes several values), 'editor' (a rich-text editor;
 * control is its body), 'native' (a plain select).
 */
async function findField(world, name, scope) {
  const page = world.page;
  const where = scope || await formScope(world);
  const lookup = waitBudget(world, 'lookup');
  const byLabel = where.getByLabel(new RegExp(`^\\s*${escapeRegExp(clean(name))}\\s*\\*?\\s*$`));
  const byQuestion = where.getByRole('region', { name, exact: true });
  try {
    await byLabel.or(byQuestion).first().waitFor({ state: 'attached', timeout: lookup });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, `There is no field "${name}" on the form.`, {
      found: `the fields ${listed(await fieldNames(where))}`,
      hint: 'name a field by its label or its question as the form shows it, without the "*" of a required one ("Title", "Category", "Assigned to").',
    });
  }
  if (await byLabel.count()) {
    // A label can name hidden copies (a form drawn twice): the visible one, or the select behind a drop-down list.
    const count = await byLabel.count();
    for (let i = 0; i < count; i += 1) {
      const el = byLabel.nth(i);
      const info = await el.evaluate((node) => ({
        tag: node.tagName,
        control: ['INPUT', 'SELECT', 'TEXTAREA'].includes(node.tagName) || node.isContentEditable,
        multiple: !!node.multiple,
        list: node.classList.contains('select2-hidden-accessible'),
        editor: node.tagName === 'TEXTAREA' && !!node.nextElementSibling && !!node.nextElementSibling.querySelector('iframe'),
        visible: !!(node.offsetWidth || node.offsetHeight || node.getClientRects().length),
      }));
      // A question of a help desk form is a region its label also names: its box is read below.
      if (!info.control) continue;
      if (info.list) {
        const widget = el.locator('xpath=following-sibling::span[1]');
        if (!(await widget.isVisible())) continue;
        return { kind: info.multiple ? 'multi' : 'list', control: widget.getByRole('combobox').first(), widget, name };
      }
      if (info.editor) {
        return { kind: 'editor', control: el.locator('xpath=following-sibling::div[1]').locator('iframe').contentFrame().locator('body'), name };
      }
      if (!info.visible) continue;
      if (info.tag === 'SELECT') return { kind: 'native', control: el, name };
      return { kind: 'text', control: el, name };
    }
  }
  const region = byQuestion.filter({ visible: true }).first();
  if (await region.count()) {
    const select = region.locator('select.select2-hidden-accessible').first();
    if (await select.count()) {
      const widget = select.locator('xpath=following-sibling::span[1]');
      return { kind: (await select.evaluate((node) => node.multiple)) ? 'multi' : 'list', control: widget.getByRole('combobox').first(), widget, name };
    }
    const frame = region.locator('iframe').first();
    if (await frame.count()) return { kind: 'editor', control: frame.contentFrame().locator('body'), name };
    return { kind: 'text', control: region.getByRole('textbox').first(), name };
  }
  throw failure(page, `The field "${name}" is not shown.`, {
    found: `the fields ${listed(await fieldNames(where))}`,
    hint: 'open the part of the form that holds it first (a tab or a section), or name another field.',
  });
}

/**
 * Choose a value in a drop-down list that searches as one types: open it,
 * type into its search box (when it has one), wait for the option, click it.
 * A miss lists the options the list offered.
 */
async function chooseInList(world, field, value) {
  const page = world.page;
  const open = page.locator('.select2-container--open');
  const listbox = open.getByRole('listbox').filter({ visible: true }).first();
  const hint = 'name an option as the list shows it (a person by "Last First", a computer by its name, a category without its "»").';
  // A list that takes several values has its search box in the field itself: typing opens its options. A list of one
  // value opens under the field when clicked, with a search box unless it is short enough to have none; then it is
  // closed again (a click on the field), and the option is clicked in the list the helper opens.
  const inline = field.widget.getByRole('searchbox');
  if (await inline.isVisible()) {
    await chooseOption(page, inline, clean(value), { world, name: field.name, listbox, exact: false, hint });
  } else {
    await clickLocator(page, field.control, field.name, { world });
    // The list asks the site for its first options; it hides its search box once they show, when they are few.
    await listbox.getByRole('option').filter({ hasNotText: /^\s*Searching/ }).first().waitFor({ state: 'visible', timeout: waitBudget(world, 'step') });
    const search = open.locator('.select2-search:not(.select2-search--hide)').getByRole('searchbox');
    if (await search.isVisible()) {
      await chooseOption(page, search, clean(value), { world, name: field.name, listbox, exact: false, hint });
    } else {
      await clickLocator(page, field.control, field.name, { world });
      await listbox.waitFor({ state: 'hidden', timeout: waitBudget(world, 'lookup') });
      await chooseOption(page, field.control, clean(value), { world, name: field.name, type: null, listbox, exact: false, hint });
    }
  }
  await world.smartSettle();
}

/** The values a drop-down list shows: its one value, or the items of a list that takes several. */
async function listValues(field) {
  if (field.kind === 'multi') {
    return (await field.widget.getByRole('listitem').allInnerTexts()).map((t) => clean(t).replace(/^×\s*/, '').replace(/\s+\d+$/, '')).filter(Boolean);
  }
  const text = clean(await field.control.innerText());
  return text && text !== '-----' ? [text.replace(/^»\s*/, '')] : [];
}

/** Write a text into a field of any kind. */
async function writeField(world, name, value, scope) {
  const page = world.page;
  const field = await findField(world, name, scope);
  if (field.kind === 'list' || field.kind === 'multi') return chooseInList(world, field, value);
  if (field.kind === 'native') {
    await field.control.selectOption({ label: value });
    return null;
  }
  if (field.kind === 'editor') {
    // The editor's own body, typed into as a person types (its toolbar and its saved copy follow).
    await typeLocator(page, field.control, value, { world, name, expect: clean(value) ? new RegExp(escapeRegExp(clean(value))) : false });
    return null;
  }
  await fillLocator(page, field.control, value, name);
  return null;
}

/** Type a text into the first rich-text editor of a scope (an answer form, a refusal). */
async function writeEditor(world, scope, text, name) {
  const body = scope.locator('iframe').first().contentFrame().locator('body');
  await typeLocator(world.page, body, text, { world, name, expect: clean(text) ? new RegExp(escapeRegExp(clean(text))) : false });
}

/** The value a field shows: a text, the value(s) of a list, the text of an editor. */
async function fieldValue(world, name, scope) {
  const field = await findField(world, name, scope);
  if (field.kind === 'list' || field.kind === 'multi') return listValues(field);
  if (field.kind === 'editor') return [clean(await field.control.innerText())];
  if (field.kind === 'native') return [clean(await field.control.evaluate((el) => (el.selectedOptions[0] ? el.selectedOptions[0].textContent : '')))];
  return [clean(await field.control.inputValue())];
}

/** The buttons a person can press in a scope, for a message. */
async function buttonNames(scope) {
  return (await scope.getByRole('button').filter({ visible: true }).allInnerTexts().catch(() => [])).map(clean).filter(Boolean);
}

/**
 * Press a button of the form (the open answer form, the dialog, or the page)
 * by its name, then let the page settle.
 */
async function pressFormButton(world, name, scope) {
  const page = world.page;
  const where = scope || await formScope(world);
  const button = where.getByRole('button', { name, exact: true }).filter({ visible: true });
  if (!(await button.count())) {
    throw failure(page, `The form has no button "${name}".`, {
      found: `the buttons ${listed(await buttonNames(where))}`,
      hint: 'name a button as the form shows it ("Add", "Save", "Submit").',
    });
  }
  await clickLocator(page, button.last(), name, { world });
  await page.waitForLoadState('load', { timeout: waitBudget(world, 'page') });
  await world.smartSettle();
}

// ---------------------------------------------------------------------------
// Messages and record pages
// ---------------------------------------------------------------------------

/** The messages the site shows after an action (the toasts at the corner), newest last. */
function messageToasts(page) {
  return page.locator('#messages_after_redirect .toast').filter({ visible: true });
}

/** Wait for a message that contains a text; fail with the messages shown. */
async function waitForMessage(world, text) {
  const page = world.page;
  const wanted = messageToasts(page).filter({ hasText: text });
  try {
    await wanted.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    const shown = (await messageToasts(page).allInnerTexts().catch(() => [])).map(clean);
    throw failure(page, `The site showed no message "${text}".`, {
      found: shown.length ? `the messages ${listed(shown)}` : 'no message',
      hint: 'a message shows right after the action that makes it (When I press "Add" in the form); write a part of its text.',
    });
  }
}

/** The title of the record the page shows (its main heading, without the status and the "(id)"). */
async function recordHeading(world) {
  const heading = world.page.getByRole('heading', { level: 1 }).filter({ visible: true }).first();
  await heading.waitFor({ state: 'visible', timeout: waitBudget(world, 'page') });
  return clean(await heading.innerText());
}

/** Open a tab of the record page by its name (its count left out: "Users" for "Users (2)"), and wait for its content. */
async function openTab(world, name) {
  const page = world.page;
  const tab = page.getByRole('tab', { name: new RegExp(`^${escapeRegExp(clean(name))}( \\(?\\d+\\)?)?$`) }).filter({ visible: true });
  try {
    await tab.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'lookup') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    const tabs = await page.getByRole('tab').filter({ visible: true }).allInnerTexts().catch(() => []);
    throw failure(page, `The page has no tab "${name}".`, {
      found: `the tabs ${listed(tabs)}`,
      hint: 'open a record first (When I open the record of the computer "…"), and name a tab as it shows, without its count.',
    });
  }
  await clickLocator(page, tab.first(), `the tab "${name}"`, { world });
  const panel = page.getByRole('tabpanel').filter({ visible: true }).first();
  await panel.waitFor({ state: 'visible', timeout: waitBudget(world, 'page') });
  await world.smartSettle();
  return panel;
}

// ---------------------------------------------------------------------------
// Lists (the search pages)
// ---------------------------------------------------------------------------

/** The results table of the list on the page. */
function resultsTable(page) {
  return page.getByTestId('search-page').getByRole('table').filter({ visible: true }).first();
}

/** Wait for the list to show its results (a table, or "No results found"). */
async function waitForResults(world) {
  const page = world.page;
  const results = resultsTable(page).or(page.getByText('No results found', { exact: true }).filter({ visible: true }));
  try {
    await results.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, 'The page shows no list.', { hint: 'open a list first: When I open the "Computers" page' });
  }
}

/** The rows of the list: [{ cells, values, text }] (cells by column header); [] when it found nothing. */
async function listRows(world) {
  const page = world.page;
  await waitForResults(world);
  if (!(await resultsTable(page).count())) return [];
  // An empty list draws one row that says so ("No results found"): no row of data.
  const rows = await readRows(resultsTable(page), { by: 'header' });
  return rows.filter((r) => r.values.filter((v) => clean(v)).length > 1);
}

/**
 * Search the list for a text: the list's own search address with the one
 * filter "Items seen contains <text>" (the filter its search panel builds),
 * which replaces the list's default filters (the tickets' "not solved" among
 * them), then wait for the rows that answer.
 */
async function searchList(world, text) {
  const page = world.page;
  await waitForResults(world);
  const url = new URL(page.url());
  const query = new URLSearchParams({
    'criteria[0][link]': 'AND',
    'criteria[0][field]': 'view',
    'criteria[0][searchtype]': 'contains',
    'criteria[0][value]': text,
  });
  await gotoUrl(page, `${url.origin}${url.pathname}?${query.toString()}`);
  await world.smartSettle();
  await waitForResults(world);
}

/** The row of the list whose first column (or any cell) is a text; fails with the rows shown. */
/**
 * Whether a cell of a list holds the name: the whole cell, or the cell after
 * the initials of a person's picture ("TT technician").
 */
function cellIs(value, wanted) {
  const cell = clean(value);
  return cell === wanted || new RegExp(`^[A-Z]{1,3} ${escapeRegExp(wanted)}$`).test(cell);
}

async function listRow(world, text) {
  const page = world.page;
  const wanted = clean(text);
  const rows = await eventually(world, () => listRows(world), (all) => all.some((r) => r.values.some((v) => cellIs(v, wanted))), {
    message: `The list shows no row "${text}".`,
    found: (all) => (all && all.length ? `the rows ${listed(all.map((r) => r.text))}` : 'no row'),
    hint: 'search the list first when it has more than one page: When I look up "…" in the list',
  });
  const index = rows.findIndex((r) => r.values.some((v) => cellIs(v, wanted)));
  return { row: rows[index], locator: resultsTable(page).locator('tbody tr').nth(index) };
}

/** Open a record of the list (its link in the row) and wait for its page. */
async function openRow(world, text) {
  const page = world.page;
  const { locator } = await listRow(world, text);
  await clickLocator(page, locator.getByRole('link', { name: new RegExp(`^(?:[A-Z]{1,3} )?${escapeRegExp(clean(text))}$`) }).first(), text, { world });
  await page.waitForLoadState('load', { timeout: waitBudget(world, 'page') });
  await world.smartSettle();
}

/** Open a record by searching its list for its name: the list page, the search, the row's link. */
async function openRecord(world, listPage, name) {
  await openPath(world, pagePath(world, listPage));
  await searchList(world, name);
  await openRow(world, name);
}

/**
 * Show the first tab of a record page (the record itself, with its buttons):
 * the site opens a record on the tab last shown.
 */
async function showMainTab(world) {
  const page = world.page;
  const first = page.locator('#page').getByRole('tab').first();
  if (!(await first.count())) return;
  if ((await first.getAttribute('aria-selected')) === 'true') return;
  await clickLocator(page, first, 'the first tab', { world });
  await page.locator('#page').getByRole('tabpanel').filter({ visible: true }).first().waitFor({ state: 'visible', timeout: waitBudget(world, 'step') });
  await world.smartSettle();
}

/**
 * Remove the record the page shows for good: "Put in trashbin", then on its
 * page "Delete permanently" and the confirmation. A record with no trash is
 * removed with "Delete permanently" at once.
 */
async function purgeRecord(world) {
  const page = world.page;
  const url = page.url();
  await showMainTab(world);
  const trash = page.getByRole('button', { name: 'Put in trashbin', exact: true }).filter({ visible: true });
  if (await trash.count()) {
    await clickLocator(page, trash, 'Put in trashbin', { world });
    await page.waitForLoadState('load', { timeout: waitBudget(world, 'page') });
    await gotoUrl(page, url);
    await world.smartSettle();
    await showMainTab(world);
  }
  const purge = page.getByRole('button', { name: 'Delete permanently', exact: true }).filter({ visible: true });
  try {
    await purge.first().waitFor({ state: 'visible', timeout: waitBudget(world, 'lookup') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, 'The record has no "Delete permanently" button.', {
      found: `the buttons ${listed(await buttonNames(page.locator('#page')))}`,
      hint: 'the account may not delete this kind of record (its profile).',
    });
  }
  // The site asks "Confirm the final deletion?" in a browser dialog: accept it.
  page.once('dialog', (dialog) => dialog.accept());
  await clickLocator(page, purge.first(), 'Delete permanently', { world });
  await page.waitForLoadState('load', { timeout: waitBudget(world, 'page') });
  await world.smartSettle();
}

module.exports = {
  clean,
  escapeRegExp,
  listed,
  siteRoot,
  PAGES,
  pagePath,
  openPath,
  confirmIdentity,
  account,
  userMenuButton,
  submitLogin,
  refusalText,
  loggedInName,
  logInAs,
  formScope,
  fieldNames,
  findField,
  chooseInList,
  listValues,
  writeField,
  writeEditor,
  fieldValue,
  buttonNames,
  pressFormButton,
  messageToasts,
  waitForMessage,
  recordHeading,
  openTab,
  resultsTable,
  waitForResults,
  listRows,
  cellIs,
  searchList,
  listRow,
  openRow,
  openRecord,
  purgeRecord,
  waitBudget,
};
