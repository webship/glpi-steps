'use strict';

// The knowledge base and the help desk: the list of articles (its search box
// and its tree), an article (its title and its text), writing a new article
// and deleting it, the search of the help desk home (articles and forms), and
// the forms of the help desk a requester opens from its home.

const { When, Then } = require('@cucumber/cucumber');
const { failure, isTimeout, waitBudget, clickLocator, typeLocator, fillLocator } = require('webship-js/tests/step-definitions/webship');
const h = require('./desk-helpers');

/**
 * The list of articles at the side of the knowledge base (and of the FAQ):
 * the tree "All articles", or the results of its search box while it holds a
 * text.
 */
function articlesList(page) {
  return page.getByRole('complementary')
    .filter({ has: page.getByRole('textbox', { name: 'Search articles', exact: true }) })
    .getByRole('list').filter({ visible: true }).first();
}

/** An article of the list by its title: a search result also shows the start of its text after it. */
function articleLink(page, title) {
  return articlesList(page).getByRole('link', { name: new RegExp(`^${h.escapeRegExp(h.clean(title))}(?:\\s|$)`) }).filter({ visible: true });
}

/** The titles the list of articles offers. */
async function articleTitles(page) {
  return articlesList(page).getByRole('link').filter({ visible: true }).evaluateAll((links) => links.map((a) => (a.firstChild && a.firstChild.textContent ? a.firstChild.textContent : a.textContent).replace(/\s+/g, ' ').trim()));
}

/** The article the page shows. */
function article(page) {
  return page.locator('main article').filter({ visible: true }).first();
}

/** Wait for the list of articles; fail with a hint when the page has none. */
async function waitForArticles(world) {
  try {
    await articlesList(world.page).waitFor({ state: 'visible', timeout: waitBudget(world, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, 'The page shows no list of articles.', { hint: 'open the knowledge base first: When I open the "Knowledge base" page (or the "FAQ" page)' });
  }
}

/**
 * Search the list of articles of the knowledge base (or the FAQ) for a text:
 * its "Search articles" box. The list keeps only the articles that match.
 *
 * Example #1: When I search the articles for "password"
 * Example #2: When we search the articles for "router"
 * Example #3: And I search the articles for "reset"
 * Example #4: When I search the articles for "Webship test"
 * Example #5: And I search the articles for "nothing like this"
 */
When(/^(?:I |we )*search the articles for "([^"]*)"$/, async function (text) {
  const page = this.page;
  await waitForArticles(this);
  await fillLocator(page, page.getByRole('textbox', { name: 'Search articles', exact: true }), text, 'Search articles');
  await this.smartSettle();
});

/**
 * Assert an article the list of articles offers, by its title.
 *
 * Example #1: Then the articles list should offer "How to reset your password"
 * Example #2: Then the articles list should not offer "How to reset your password"
 * Example #3: And the articles list should offer "Webship test article"
 * Example #4: And the articles list should not offer "Webship test article"
 * Example #5: Then the articles list should offer "Home"
 */
Then(/^the articles list should( not)* offer "([^"]*)"$/, async function (notCase, title) {
  const page = this.page;
  await waitForArticles(this);
  const link = articleLink(page, title);
  try {
    await link.first().waitFor({ state: notCase ? 'hidden' : 'visible', timeout: waitBudget(this, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    const titles = await articleTitles(page).catch(() => []);
    throw failure(page, notCase ? `The articles list offers "${title}".` : `The articles list does not offer "${title}".`, {
      found: `the articles ${h.listed(titles)}`,
      hint: notCase ? 'search the articles for another text first.' : 'name an article by its whole title; the account may not see it (its visibility).',
    });
  }
});

/**
 * Open an article of the list of articles by its title, and wait for it.
 *
 * Example #1: When I open the article "How to reset your password"
 * Example #2: When we open the article "Webship test article"
 * Example #3: And I open the article "Home"
 * Example #4: Given I open the article "How to reset your password"
 * Example #5: And I open the article "Webship test article"
 */
When(/^(?:I |we )*open the article "([^"]*)"$/, async function (title) {
  const page = this.page;
  await waitForArticles(this);
  const link = articleLink(page, title);
  try {
    await link.first().waitFor({ state: 'visible', timeout: waitBudget(this, 'lookup') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    const titles = await articleTitles(page).catch(() => []);
    throw failure(page, `The articles list offers no "${title}".`, {
      found: `the articles ${h.listed(titles)}`,
      hint: 'name an article by its whole title, or search the articles first: When I search the articles for "…"',
    });
  }
  await clickLocator(page, link.first(), title, { world: this });
  await article(page).getByRole('heading', { level: 1, name: title, exact: true }).waitFor({ state: 'visible', timeout: waitBudget(this, 'page') });
  await this.smartSettle();
});

/**
 * Assert the article the page shows: its title, or a part of its text.
 *
 * Example #1: Then the article should be titled "How to reset your password"
 * Example #2: Then the article should say "Forgotten password?"
 * Example #3: And the article should say "Restart the router first."
 * Example #4: And the article should not say "Call the vendor"
 * Example #5: Then the article should be titled "Webship test article"
 */
Then(/^the article should( not)* (be titled|say) "([^"]*)"$/, async function (notCase, what, text) {
  const page = this.page;
  const target = what === 'be titled'
    ? article(page).getByRole('heading', { level: 1, name: text, exact: true })
    : article(page).getByText(text, { exact: false });
  try {
    await target.first().waitFor({ state: notCase ? 'detached' : 'visible', timeout: waitBudget(this, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    const shown = h.clean(await article(page).innerText().catch(() => ''));
    throw failure(page, `The article ${notCase ? '' : 'does not '}${what === 'be titled' ? 'carry the title' : 'say'} "${text}".`, {
      found: shown ? `the article "${shown.slice(0, 200)}"` : 'no article on the page',
      hint: 'open the article first: When I open the article "…"',
    });
  }
});

/**
 * Write a new article of the knowledge base with a title and a text, and add
 * it: the "New article" page, its title and its editor typed into as a person
 * types, then "Add article".
 *
 * Example #1: When I write the article "Webship test article" saying "Restart the router first."
 * Example #2: When we write the article "Webship test printer tips" saying "Check the paper tray."
 * Example #3: And I write the article "Webship test VPN" saying "Use the company network."
 * Example #4: Given I write the article "Webship test article" saying "Restart it."
 * Example #5: When I write the article "Webship test mail" saying "Open the inbox."
 */
When(/^(?:I |we )*write the article "([^"]*)" saying "([^"]*)"$/, async function (title, text) {
  const page = this.page;
  await h.openPath(this, h.pagePath(this, 'New article'));
  await typeLocator(page, page.getByTestId('subject'), title, { world: this, name: 'the title of the article' });
  await typeLocator(page, page.locator('#kb-tiptap-editor .ProseMirror'), text, { world: this, name: 'the text of the article', expect: new RegExp(h.escapeRegExp(h.clean(text))) });
  await clickLocator(page, page.getByRole('button', { name: 'Add article', exact: true }), 'Add article', { world: this });
  try {
    await page.waitForURL(/knowbaseitem\.form\.php\?id=\d+/, { timeout: waitBudget(this, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, `The article "${title}" was not added.`, { hint: 'the account may not write articles (its profile).' });
  }
  await article(page).getByRole('heading', { level: 1, name: title, exact: true }).waitFor({ state: 'visible', timeout: waitBudget(this, 'page') });
});

/**
 * Delete the article the page shows: "More actions", "Delete article", then
 * "Delete" in the confirmation; the article is gone for good.
 *
 * Example #1: When I delete the article
 * Example #2: When we delete the article
 * Example #3: And I delete the article
 * Example #4: Then I delete the article
 * Example #5: Given I delete the article
 */
When(/^(?:I |we )*delete the article$/, async function () {
  const page = this.page;
  const shown = article(page);
  await clickLocator(page, shown.getByRole('button', { name: 'More actions', exact: true }), 'More actions', { world: this });
  await clickLocator(page, page.getByRole('button', { name: 'Delete article', exact: true }), 'Delete article', { world: this });
  const dialog = page.getByRole('dialog').filter({ hasText: 'Delete article' }).filter({ visible: true });
  await dialog.waitFor({ state: 'visible', timeout: waitBudget(this, 'lookup') });
  await clickLocator(page, dialog.getByRole('button', { name: 'Delete', exact: true }), 'Delete', { world: this });
  await page.waitForURL((url) => !/[?&]id=\d+/.test(url.search) || /id=1\b/.test(url.search), { timeout: waitBudget(this, 'page') });
  await this.smartSettle();
});

/**
 * Search the help desk home (its "Search for knowledge base entries or
 * forms" box) for a text, and wait for its results.
 *
 * Example #1: When I search the help desk for "password"
 * Example #2: When we search the help desk for "issue"
 * Example #3: And I search the help desk for "reset"
 * Example #4: When I search the help desk for "service"
 * Example #5: And I search the help desk for "nothing like this"
 */
When(/^(?:I |we )*search the help desk for "([^"]*)"$/, async function (text) {
  const page = this.page;
  const box = page.getByRole('textbox', { name: 'Search for knowledge base entries or forms', exact: true });
  try {
    await box.waitFor({ state: 'visible', timeout: waitBudget(this, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, 'The page has no help desk search box.', { hint: 'open the help desk home first: When I open the "Help desk home" page' });
  }
  await fillLocator(page, box, text, 'the help desk search');
  await page.getByRole('region', { name: 'Search results', exact: true }).waitFor({ state: 'visible', timeout: waitBudget(this, 'step') });
  await this.smartSettle();
});

/**
 * Assert a result of the help desk search, by a part of its title: an
 * article of the FAQ or a form.
 *
 * Example #1: Then the help desk search should offer "How to reset your password"
 * Example #2: Then the help desk search should offer "Report an issue"
 * Example #3: And the help desk search should not offer "Webship test article"
 * Example #4: And the help desk search should offer "Request a service"
 * Example #5: Then the help desk search should not offer "How to reset your password"
 */
Then(/^the help desk search should( not)* offer "([^"]*)"$/, async function (notCase, title) {
  const page = this.page;
  const region = page.getByRole('region', { name: 'Search results', exact: true });
  const result = region.getByRole('link').filter({ hasText: title });
  try {
    await result.first().waitFor({ state: notCase ? 'detached' : 'visible', timeout: waitBudget(this, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    const links = (await region.getByRole('link').allInnerTexts().catch(() => [])).map((t) => h.clean(t).slice(0, 60));
    throw failure(page, notCase ? `The help desk search offers "${title}".` : `The help desk search does not offer "${title}".`, {
      found: links.length ? `the results ${h.listed(links)}` : 'no result',
      hint: 'search first: When I search the help desk for "…"; a requester sees FAQ articles only.',
    });
  }
});

/**
 * Open a form of the help desk from its home, by its name as the home names
 * it ("Report an issue", "Request a service"), and wait for its questions.
 *
 * Example #1: When I open the help desk form "Report an issue"
 * Example #2: When we open the help desk form "Request a service"
 * Example #3: And I open the help desk form "Report an issue"
 * Example #4: Given I open the help desk form "Report an issue"
 * Example #5: When I open the help desk form "Request a service"
 */
When(/^(?:I |we )*open the help desk form "([^"]*)"$/, async function (name) {
  const page = this.page;
  await h.openPath(this, h.pagePath(this, 'Help desk home'));
  const quick = page.getByRole('region', { name: 'Quick Access', exact: true });
  const link = quick.getByRole('link', { name, exact: true });
  try {
    await link.first().waitFor({ state: 'visible', timeout: waitBudget(this, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    const offered = await quick.getByRole('link').allInnerTexts().catch(() => []);
    throw failure(page, `The help desk home offers no form "${name}".`, {
      found: `the links ${h.listed(offered)}`,
      hint: 'the help desk home is the home of a requester: Given I am logged in as the "requester" user',
    });
  }
  await clickLocator(page, link.first(), name, { world: this });
  await page.getByRole('heading', { level: 1, name, exact: true }).waitFor({ state: 'visible', timeout: waitBudget(this, 'page') });
  await this.smartSettle();
});
