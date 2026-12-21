<p align="center"><img src="https://raw.githubusercontent.com/webship/glpi-steps/2.0.x/assets/logo.svg" alt="Service desk ticket logo" width="160"></p>

# glpi-steps

[![Test](https://github.com/webship/glpi-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/glpi-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/glpi-steps) · [GitHub](https://github.com/webship/glpi-steps) · [Issues](https://github.com/webship/glpi-steps/issues) · [Changelog](https://github.com/webship/glpi-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing service desks made with GLPI (12.0), the open-source IT service management and
asset manager, with [webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on
Playwright and Cucumber-js. The pack covers what a service desk does every day:

- **the session**: the login form and its refusal, who is logged in and with which profile, logging out, the standard
  interface of the technicians and the simplified one of the requesters, the main menu each profile gets, and the
  site's refusal of a page a profile may not open;
- **forms**: the fields of a record form or of a help desk form by their labels (drop-down lists that search, lists
  that take several people, rich-text editors, text), its buttons, the messages after a save, the tabs of a record;
- **tickets**: a ticket created and assigned, a follow-up (public or private), a task and a solution added in its
  timeline, its status, the solution approved or refused by the requester, a computer linked to it;
- **assets**: a computer added, linked to a ticket, and the tickets it carries;
- **users and groups**: a group made, a member added, the members of a group and the groups of a user;
- **lists**: a list searched, its rows read by their column headers, a row opened, a record removed for good;
- **the knowledge base**: the list of articles and its search, an article read, written and deleted, the FAQ;
- **the help desk of a requester**: its search (articles and forms), a form of its home ("Report an issue") sent, the
  ongoing tickets, a solution approved.

Each step waits for what a person waits for (the next page, the options a list finds as it is typed into, the answer
of the site to a search, a form that opens in the timeline). No step waits on the clock.

No step phrase names the system: a scenario reads `When I add the solution "The tray is full again."` and
`Then the ticket status should be "Solved"`.

GLPI is under the GPL-3.0 licence. The pack's test data (in [`site/`](site)) is made up: three accounts, a group, two
computers, a ticket and an FAQ article.

CI builds that site with [DDEV](https://ddev.com) on the runner, runs the whole suite against it twice on every push and
pull request (Node.js 24 and 26), checks after each run that the site holds what it held before, then runs the
assertions that must fail. See [The test site](#the-test-site) and
[`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

Most scenarios start by logging in, so these are the steps to know first:

| Step | What it does |
| --- | --- |
| `Given I am logged in as the "technician" user` | Logs in as an account of the users registry, by its handle: the login form the first time in a scenario, then the session the browser keeps for that account |
| `When I log in with the login "technician" and the password "…"` | Sends the login form as typed and asserts nothing: for scenarios about the login itself |
| `Then the page should show the error "Incorrect username or password"` | The site's error page: a refused login, or the page a visitor gets for a page of the site |
| `Then I should be logged in as "technician"` / `Then I should be logged in` / `should not be logged in` | The user menu names the account ("Last First") |
| `Then my profile should be "Technician"` | The profile the user menu shows |
| `Then I should be on the standard interface` / `the simplified interface` | The interface of the profile |
| `When I log out` | The user menu, then "Logout" |
| `Then I should see the login form` / `should not see` | The login form of the site |

```gherkin
Scenario: A technician logs in and out
  Given I am logged in as the "technician" user
  Then I should be logged in as "technician"
  And my profile should be "Technician"
  When I log out
  Then I should see the login form
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, and Node.js 24 or later with npm. The site runs in one
DDEV project (a web and a database container, each capped at 1 GB of memory).

**1. The site.** Either way makes the same site: GLPI 12.0.3 with the accounts `administrator`, `technician` and
`requester` (each `@example.com`), the group "Service Desk", and the made-up computers, ticket and article (see
[The test site](#the-test-site)).

The pack's own build script (the one CI runs) makes it in a DDEV project; its accounts have the password
`dD.123123ddd`:

```bash
git clone https://github.com/webship/glpi-steps.git
SITE_DIR="$PWD/glpi-site" glpi-steps/.github/scripts/build-ddev-site.sh
```

The site answers at `https://glpisteps.ddev.site`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for this
system builds the same site in a sites folder and wires this pack into the testing setup of the site. Its accounts are
the same three, with the workspace's shared password. A new workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-glpi --with-needs
bash core/scripts/plugins.sh --activate glpi --with-needs
bash core/scripts/plugins.sh --install glpi
bash dev/cmd-glpi-project.sh glpisite --install --add-users
bash dev/cmd-tools-testing.sh glpisite --run
```

That site answers at `https://glpisite.ddev.site`.

**2. A test project.**

```bash
mkdir desk-tests && cd desk-tests
npm init -y
npm install --save-dev webship-js @webship-js/glpi-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/glpi-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  // The browser logs "Failed to load resource ... status of N" for a page a profile may not open (403).
  javascript: { mode: 'warn', levels: ['error'], ignore: 'status of (401|403|404)' },
  launchUrl: process.env.LAUNCH_URL || 'https://glpisteps.ddev.site',
  // The accounts, by handle: a login and a password, and the name the site gives the account ("Last First").
  // WEBSHIP_USER_<HANDLE>_USERNAME and _PASSWORD replace them.
  users: {
    administrator: { username: 'administrator', password: 'dD.123123ddd', name: 'Admin Ada' },
    technician: { username: 'technician', password: 'dD.123123ddd', name: 'Technician Tom' },
    requester: { username: 'requester', password: 'dD.123123ddd', name: 'Requester Rita' },
  },
  // The wait lengths of the steps, in milliseconds; WEBSHIP_WAIT_LOOKUP, _STEP and _PAGE win.
  timeouts: { lookup: 5000, step: 15000, page: 30000 },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/glpi-steps/tests/features/`) into your `tests/features/`, or write one:

```gherkin
Feature: The ticket of the requester
  Scenario: The ticket is assigned and linked to the laptop
    Given I am logged in as the "technician" user
    When I open the record of the ticket "The laptop does not start"
    Then the ticket status should be "Processing (assigned)"
    And the ticket should list the item "LAPTOP-0042"
```

**5. Run.** Set `LAUNCH_URL` to the site's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://glpisteps.ddev.site npx cucumber-js
LAUNCH_URL=https://glpisite.ddev.site npx cucumber-js           # the Workspace's site
npx cucumber-js tests/features/tickets.feature                  # one feature
CUCUMBER_TAGS=@tickets npx cucumber-js                          # one tag
```

## Install

```bash
npm install --save-dev webship-js @webship-js/glpi-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-glpi`](https://github.com/webship/workspace-glpi) plugin builds a site and wires this pack
into its tests: see [its Install section](https://github.com/webship/workspace-glpi#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### Pages and access

| Step | What it does |
| --- | --- |
| `When I open the "Tickets" page` | Opens a page by its name: Home, Help desk home, Service catalog, Tickets, New ticket, Computers, New computer, Users, Groups, New group, Profiles, Ticket categories, Knowledge base, New article, FAQ, My settings. A list opens with its default search. When the site asks to confirm the identity of the account, the step gives the account's password |
| `Then the navigation should offer "Administration"` / `should not offer` | The main menu, which depends on the profile |
| `Then I should be refused access to the page` / `should not be refused` | The site's refusal ("Access denied") |

### Forms and records

| Step | What it does |
| --- | --- |
| `When I put "Hardware" in the "Category" field` | A field by its label, or a question of a help desk form: a drop-down list typed into and its option chosen, a list of people, a rich-text editor typed into, a text box |
| `When I enter in the form:` and a table `\| label \| value \|` | The same, field after field |
| `Then the "Assigned to" field should read "Technician Tom"` / `should not read` | The value of a field |
| `When I press "Add" in the form` | A button of the form (or of the open answer form), and the page that follows |
| `Then the page should show the message "Item successfully added"` | The message after a save or a delete |
| `Then the page should show the record "LAPTOP-0042"` / `should not show` | The heading of the record page |
| `When I open the "Users" tab of the record` | A tab of the record page |
| `Then the "Users" tab should list "Technician Tom"` / `should not list` | What a tab lists: the members of a group, the groups of a user, the tickets of a computer, the ongoing tickets of a requester |

### Tickets

| Step | What it does |
| --- | --- |
| `When I open the record of the ticket "The laptop does not start"` | The list of tickets searched for the title, then the ticket |
| `When I add the followup "…"` / `the private followup "…"` / `the task "…"` / `the solution "…"` | The answer forms of the ticket's timeline |
| `Then the timeline should show the followup "…"` / `the task` / `the solution` / `should not show` | The items of the timeline the account may see |
| `Then the ticket status should be "Solved"` | The status in the heading of the ticket |
| `When I approve the solution` / `When I refuse the solution with "…"` | The requester's answer to a solution |
| `When I link the computer "LAPTOP-0042" to the ticket` | The "Items" part of the ticket: the item type, the computer, "Add", then "Save" |
| `Then the ticket should list the item "LAPTOP-0042"` / `should not list` | The items linked to the ticket |

### Lists

| Step | What it does |
| --- | --- |
| `When I look up "0042" in the list` | The list searched for a text in every column it shows |
| `Then the list should show the row "LAPTOP-0042"` / `should not show` | A row with a cell that is the text |
| `Then the list should show a row with:` and a table `\| header \| value \|` | A row whose cells hold the values, by the column headers |
| `Then the list should show 2 rows` / `Then the list should show no rows` | The rows on the page |
| `When I open the row "DESKTOP-0007"` | The link of the row |
| `When I open the record of the computer "LAPTOP-0042"` / `the user "technician"` / `the group "Service Desk"` | The list searched for the name, then the record |
| `When I delete the record of the ticket "…" for good` / `the computer "…"` / `the group "…"` / `When I delete the computer for good` | The trash first where the record has one, then "Delete permanently", confirmed |

### Knowledge base and help desk

| Step | What it does |
| --- | --- |
| `When I search the articles for "password"` | The search box of the list of articles |
| `Then the articles list should offer "How to reset your password"` / `should not offer` | An article of the list, by its title |
| `When I open the article "How to reset your password"` | The article from the list |
| `Then the article should be titled "…"` / `Then the article should say "…"` / `should not say` | The article on the page |
| `When I write the article "…" saying "…"` | The new article page: its title and its text typed in, then "Add article" |
| `When I delete the article` | The article's menu, "Delete article", confirmed |
| `When I search the help desk for "password"` / `Then the help desk search should offer "…"` / `should not offer` | The search of the help desk home: FAQ articles and forms |
| `When I open the help desk form "Report an issue"` | A form of the help desk home, from its quick access |

## Rules of a suite

- **Accounts are configuration.** The build makes them; a scenario never creates or deletes one.
- **What a scenario makes, it removes**: a ticket, a computer, a group or an article is removed at the end of its
  scenario. Name it "Webship test …": the build's `TIDY_ONLY=1` removes those a stopped run left behind.
- **The made-up records of the build are read, never changed.**
- **Mail goes nowhere**: the accounts have `example.com` addresses and the site sends no notification.

## What the site does that a suite meets

- A list remembers its last search for the account: the steps open the lists with their default search, and a search
  replaces every filter of the list with one ("Items seen contains …"), so a solved ticket is found too.
- Drop-down lists ask the site for their options as they are typed into; a tree list shows its options with "»", and a
  computer as "Name - Serial - Inventory": the steps take the name.
- The answer forms of a ticket (follow-up, task, solution) open in its timeline, each with its own editor.
- The site asks for the password again before some pages of the administration; the steps
  give the password of the account of the scenario.
- A technician may not change the actors of a ticket once it is made; the administrator may.
- A requester gets the simplified interface: its own home, its own tickets, the FAQ and the help desk forms.

## Users and profiles

| User | Profile | What they can do |
| --- | --- | --- |
| `administrator` | Super-Admin | Everything |
| `technician` | Technician, in the group "Service Desk" | Tickets, assets and the knowledge base; no administration |
| `requester` | Self-Service | The simplified interface: their own tickets, the FAQ, the help desk forms |

## The test site

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the site in a DDEV
project of type `php` served by nginx, PHP 8.3, MariaDB 10.11, each container capped at 1 GB:

1. the release archive of GLPI 12.0.3 from its GitHub releases;
2. nginx sending every address to `public/index.php`, as the system's install guide asks;
3. the system's own installer (`php bin/console db:install`), in British English;
4. the test data, made with the system's own classes by
   [`site/tools/webship-test-setup.php`](site/tools/webship-test-setup.php): the three accounts, the group "Service
   Desk", the ticket categories Hardware and Software, the location "Head office", the computers LAPTOP-0042 and
   DESKTOP-0007, the ticket "The laptop does not start" (from the requester, assigned to the technician, linked to the
   laptop) and the FAQ article "How to reset your password". The default accounts of the installer are turned off.

The test data tool ships in the npm package too (`site/`): the Webship Workspace's builder takes it from there.

Settings: `PROJECT_NAME`, `SITE_DIR`, `PHP_VERSION`, `APP_VERSION`, `APP_ARCHIVE`, `ACCOUNT_PASSWORD`, `MEMORY_LIMIT`,
`START_LOCK`; `ACCOUNTS_ONLY=1` makes the accounts again, `COUNTS_ONLY=1` prints what the site holds, `TIDY_ONLY=1`
removes the records a stopped run left behind.

## Not covered

- Problems, changes, projects, contracts and the other assets than computers; the inventory agent; mail collectors and
  notifications; the rules engines; the service catalog's own forms editor; plugins and the marketplace; the dashboards;
  other languages than English.

## Licence

MIT, see [LICENSE](LICENSE).

---

Logo: [Simple Icons](https://simpleicons.org) 16.37.0 has no icon for this system; the pack shows a plain service desk
ticket mark drawn for it (#2F5D8A).
