'use strict';

// The session: logging in by a handle of the users registry or with a login
// and a password, the refusal of the login form, logging out, who is logged
// in and with which profile, the interface the profile gets (standard or
// simplified), the pages by their names, the main menu, and the refusal of a
// page the profile may not open.
//
// Accounts are configuration, not test data: they are listed in cucumber.js
// (`worldParameters.users`) and made once by the build of the site. A feature
// never creates or deletes users.

const { Given, When, Then } = require('@cucumber/cucumber');
const { failure, isTimeout, waitBudget, clickLocator } = require('webship-js/tests/step-definitions/webship');
const h = require('./desk-helpers');

/**
 * Log in as an account of the users registry (`worldParameters.users` in
 * cucumber.js), by its handle, through the login form. The step proves the
 * session: the user menu shows.
 *
 * Example #1: Given I am logged in as the "administrator" user
 * Example #2: Given we are logged in as the "technician" user
 * Example #3: Given I am logged in as the "requester" user
 * Example #4: And I am logged in as the "technician" user
 * Example #5: Given I am logged in as the "administrator" user
 */
Given(/^(?:I am |we are )*logged in as the "([^"]*)" user$/, async function (handle) {
  await h.logInAs(this, handle);
});

/**
 * Send the login form with a login and a password. The step does not expect
 * the site to take it: assert the outcome with the next step.
 *
 * Example #1: When I log in with the login "technician" and the password "Not-the-password-1"
 * Example #2: When we log in with the login "nobody" and the password "Whatever-123!"
 * Example #3: And I log in with the login "requester" and the password "wrong"
 * Example #4: When I log in with the login "administrator" and the password "Wrong-password-2"
 * Example #5: When I log in with the login "tech" and the password "tech"
 */
When(/^(?:I |we )*log in with the login "([^"]*)" and the password "([^"]*)"$/, async function (login, password) {
  this.__deskUser = null;
  this.__deskRefusal = await h.submitLogin(this, login, password);
});

/**
 * Assert the error page the site shows, by a part of its text: the refusal of
 * a login, or the page a visitor gets for a page of the site ("Your session
 * has expired"). Nobody is logged in on it.
 *
 * Example #1: Then the page should show the error "Incorrect username or password"
 * Example #2: Then the page should show the error "Your session has expired"
 * Example #3: And the page should show the error "Incorrect username"
 * Example #4: Then the page should show the error "Please log in again"
 * Example #5: And the page should show the error "password"
 */
Then(/^the page should show the error "([^"]*)"$/, async function (expected) {
  const page = this.page;
  if (await h.userMenuButton(page).count()) {
    throw failure(page, `Expected the error "${expected}", and somebody is logged in.`, {
      hint: 'send a login the site refuses first: When I log in with the login "…" and the password "…"',
    });
  }
  const text = await h.refusalText(this);
  if (!text.includes(expected)) {
    throw failure(page, `Expected the error "${expected}".`, {
      found: `the page says "${text}"`,
      hint: 'write a part of the error as the page shows it ("Incorrect username or password").',
    });
  }
});

/**
 * Assert who is logged in: the user menu names the account of the users
 * registry (its `name`, "Last First" as the site shows it); without a handle,
 * that somebody (or nobody) is logged in.
 *
 * Example #1: Then I should be logged in as "technician"
 * Example #2: Then we should be logged in as "administrator"
 * Example #3: Then I should be logged in
 * Example #4: Then I should not be logged in
 * Example #5: And I should be logged in as "requester"
 */
Then(/^(?:I |we )*should( not)* be logged in(?: as "([^"]*)")?$/, async function (notCase, handle) {
  const name = await h.loggedInName(this);
  if (notCase) {
    if (name) {
      throw failure(this.page, 'Expected nobody to be logged in.', {
        found: `"${name}" is logged in`,
        hint: 'log out first: When I log out',
      });
    }
    return;
  }
  if (!name) {
    throw failure(this.page, 'Expected somebody to be logged in, found a visitor: the page shows the login form.', {
      hint: 'log in first: Given I am logged in as the "…" user',
    });
  }
  if (handle) {
    const user = h.account(this, handle);
    if (name !== user.name) {
      throw failure(this.page, `Expected "${handle}" (${user.name}) to be logged in.`, {
        found: `"${name}" is logged in`,
        hint: 'the user menu names the account "Last First"; set `name` of the account in worldParameters.users to match.',
      });
    }
  }
});

/**
 * Log out as a person does: the user menu of the header, then "Logout". The
 * session ends on the server: the login form shows.
 *
 * Example #1: When I log out
 * Example #2: When we log out
 * Example #3: And I log out
 * Example #4: Then I log out
 * Example #5: Given I log out
 */
When(/^(?:I |we )*log out$/, async function () {
  const page = this.page;
  const button = h.userMenuButton(page);
  if (!(await button.count())) await h.openPath(this, '/');
  if (!(await button.count())) {
    throw failure(page, 'Nobody is logged in: the page shows no user menu.', { hint: 'log in first: Given I am logged in as the "…" user' });
  }
  await clickLocator(page, button, 'User menu', { world: this });
  const menu = page.getByTestId('user-menu-dropdown').filter({ visible: true });
  await clickLocator(page, menu.getByRole('link', { name: 'Logout', exact: true }), 'Logout', { world: this });
  try {
    await page.getByRole('textbox', { name: 'Login', exact: true }).waitFor({ state: 'visible', timeout: waitBudget(this, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, 'The login form did not show after "Logout".', { hint: 'the site may have kept the session; open the front page and look.' });
  }
  this.__deskUser = null;
});

/**
 * Assert that the page is (or is not) the login form: where a visitor is
 * sent for any page of the site.
 *
 * Example #1: Then I should see the login form
 * Example #2: Then we should see the login form
 * Example #3: Then I should not see the login form
 * Example #4: And I should see the login form
 * Example #5: And I should not see the login form
 */
Then(/^(?:I |we )*should( not)* see the login form$/, async function (notCase) {
  const page = this.page;
  const form = page.getByRole('button', { name: 'Sign in', exact: true });
  try {
    await form.waitFor({ state: notCase ? 'detached' : 'visible', timeout: waitBudget(this, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, notCase ? 'The page shows the login form.' : 'Expected the login form.', {
      found: `the page "${await page.title()}"`,
      hint: notCase ? 'the session ended, or the account never logged in.' : 'a visitor is sent to the login form for every page of the site; log out first: When I log out',
    });
  }
});

/**
 * Assert the interface the profile of the account gets: the standard one
 * (the main menu at the side) or the simplified one (the help desk home, for
 * requesters).
 *
 * Example #1: Then I should be on the standard interface
 * Example #2: Then I should be on the simplified interface
 * Example #3: And we should be on the simplified interface
 * Example #4: And I should be on the standard interface
 * Example #5: Then we should be on the standard interface
 */
Then(/^(?:I |we )*should be on the (standard|simplified) interface$/, async function (kind) {
  const page = this.page;
  const sidebar = page.getByRole('complementary', { name: 'Sidebar' });
  const helpdesk = page.getByRole('banner').getByRole('navigation', { name: 'Main navigation' });
  const wanted = kind === 'standard' ? sidebar : helpdesk;
  try {
    await wanted.first().waitFor({ state: 'visible', timeout: waitBudget(this, 'step') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, `Expected the ${kind} interface.`, {
      found: (await sidebar.count()) ? 'the standard interface (the main menu at the side)' : ((await helpdesk.count()) ? 'the simplified interface (the menu in the header)' : 'no interface: the page shows no menu'),
      hint: 'the profile of the account sets the interface: requesters (Self-Service) get the simplified one.',
    });
  }
});

/**
 * Assert the profile the account works with, as the user menu names it.
 *
 * Example #1: Then my profile should be "Super-Admin"
 * Example #2: Then my profile should be "Technician"
 * Example #3: And my profile should be "Self-Service"
 * Example #4: Then our profile should be "Technician"
 * Example #5: And my profile should not be "Super-Admin"
 */
Then(/^(?:my|our) profile should( not)* be "([^"]*)"$/, async function (notCase, profile) {
  const page = this.page;
  const button = h.userMenuButton(page);
  if (!(await button.count())) await h.openPath(this, '/');
  const text = h.clean(await button.first().textContent());
  const has = new RegExp(`(^|\\s)${h.escapeRegExp(profile)}(\\s|$)`).test(text);
  if (has === !!notCase) {
    throw failure(page, notCase ? `The profile is "${profile}".` : `Expected the profile "${profile}".`, {
      found: `the user menu says "${text}"`,
      hint: 'the build gives each account one profile (Super-Admin, Technician, Self-Service).',
    });
  }
});

/**
 * Open a page of the site by its name and wait for it to load: Home, Help
 * desk home, Service catalog, Tickets, New ticket, Computers, New computer,
 * Users, Groups, New group, Profiles, Ticket categories, Knowledge base, New
 * article, FAQ, My settings. A list opens with its search reset. A page of a
 * sensitive area that asks for the password again gets the account's.
 *
 * Example #1: When I open the "Tickets" page
 * Example #2: When we open the "New computer" page
 * Example #3: And I open the "Groups" page
 * Example #4: Given I open the "Knowledge base" page
 * Example #5: When I open the "Help desk home" page
 */
When(/^(?:I |we )*open the "([^"]*)" page$/, async function (name) {
  await h.openPath(this, h.pagePath(this, name));
});

/**
 * Assert an entry of the main menu (the sidebar of the standard interface, or
 * the header of the simplified one), by its name: the menu shows only what
 * the profile allows.
 *
 * Example #1: Then the navigation should offer "Administration"
 * Example #2: Then the navigation should not offer "Administration"
 * Example #3: And the navigation should offer "Assets"
 * Example #4: And the navigation should offer "FAQ"
 * Example #5: Then the navigation should not offer "Setup"
 */
Then(/^the navigation should( not)* offer "([^"]*)"$/, async function (notCase, name) {
  const page = this.page;
  const nav = page.getByRole('navigation', { name: 'Main navigation' }).filter({ visible: true }).first();
  try {
    await nav.waitFor({ state: 'visible', timeout: waitBudget(this, 'lookup') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(page, 'The page shows no main menu.', { hint: 'log in and open a page first: When I open the "Home" page' });
  }
  const entries = (await nav.locator(':scope > ul > li').allInnerTexts()).map(h.clean).filter(Boolean);
  const has = entries.some((e) => e.toLowerCase() === h.clean(name).toLowerCase());
  if (has === !!notCase) {
    throw failure(page, notCase ? `The main menu offers "${name}".` : `The main menu does not offer "${name}".`, {
      found: `the entries ${h.listed(entries)}`,
      hint: notCase ? 'the profile of the account allows it.' : 'name an entry as the menu shows it; the profile of the account may not allow it.',
    });
  }
});

/**
 * Assert that the site refused the page that was opened ("Access denied"),
 * as it does for a page the profile may not open.
 *
 * Example #1: Then I should be refused access to the page
 * Example #2: Then we should be refused access to the page
 * Example #3: Then I should not be refused access to the page
 * Example #4: And I should be refused access to the page
 * Example #5: And I should not be refused access to the page
 */
Then(/^(?:I |we )*should( not)* be refused access to the page$/, async function (notCase) {
  const page = this.page;
  await this.smartSettle();
  const text = h.clean(await page.locator('body').innerText().catch(() => ''));
  const refused = /Access denied|You don't have permission to perform this action/i.test(text);
  if (refused === !!notCase) {
    throw failure(page, notCase ? 'The site refused the page.' : 'Expected the site to refuse the page.', {
      found: `the page "${await page.title()}": "${text.slice(0, 120)}"`,
      hint: notCase ? 'the profile of the account has no right for this page.' : 'open a page the profile may not open first: When I open the "Users" page',
    });
  }
});
