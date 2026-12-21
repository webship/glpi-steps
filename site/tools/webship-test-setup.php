<?php

/**
 * The test data of @webship-js/glpi-steps, made with the application's own
 * classes. Run it from the site's folder (the release's root) in the web
 * container:
 *
 *   WEBSHIP_TEST_PASSWORD_FILE=.webship-test-password php webship-test-setup.php setup
 *
 * Commands:
 *   setup   the accounts, the group, the category, the computer, the ticket and
 *           the article below; the installer's own default accounts disabled
 *   users   the accounts again (password and profile), nothing else
 *   cancel  the accounts technician and requester disabled (the Webship Workspace's "cancel the test users");
 *           administrator stays: it runs the site
 *   counts  what the site holds, one "name: number" per line, to compare runs
 *   tidy    remove what a stopped run left behind: records named "Webship test ..."
 *
 * The password of the accounts is read from the file WEBSHIP_TEST_PASSWORD_FILE
 * names (never from the command line). Everything is made-up content.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    exit(1);
}

$command = $argv[1] ?? '';
if (!in_array($command, ['setup', 'users', 'cancel', 'counts', 'tidy'], true)) {
    fwrite(STDERR, "Usage: php webship-test-setup.php setup|users|cancel|counts|tidy\n");
    exit(2);
}

chdir(__DIR__);
require __DIR__ . '/vendor/autoload.php';
$kernel = new \Glpi\Kernel\Kernel('production');
$kernel->boot();

/** @var \DBmysql $DB */
global $DB;
$_SESSION['glpiname'] = 'cli';

/** The accounts: login => [first name, last name, profile, group]. */
const ACCOUNTS = [
    'administrator' => ['Ada', 'Admin', 'Super-Admin', null],
    'technician' => ['Tom', 'Technician', 'Technician', 'Service Desk'],
    'requester' => ['Rita', 'Requester', 'Self-Service', null],
];

/** The installer's own accounts, disabled by the setup. */
const DEFAULT_ACCOUNTS = ['glpi', 'tech', 'normal', 'post-only'];

/** The prefix of everything a scenario makes; tidy removes it. */
const TEST_PREFIX = 'Webship test';

function fail(string $message): void
{
    fwrite(STDERR, $message . "\n");
    exit(1);
}

function password(): string
{
    $file = getenv('WEBSHIP_TEST_PASSWORD_FILE') ?: '';
    if ($file === '' || !is_readable($file)) {
        fail('Set WEBSHIP_TEST_PASSWORD_FILE to a file that holds the password of the accounts.');
    }
    $password = trim((string) file_get_contents($file));
    if ($password === '') {
        fail('The password file is empty.');
    }
    return $password;
}

/** The id of a row of a table found by its fields, or 0. */
function idOf(string $table, array $where): int
{
    global $DB;
    $row = $DB->request(['SELECT' => 'id', 'FROM' => $table, 'WHERE' => $where, 'LIMIT' => 1])->current();
    return $row ? (int) $row['id'] : 0;
}

function profileId(string $name): int
{
    $id = idOf('glpi_profiles', ['name' => $name]);
    if (!$id) {
        fail("No profile \"$name\".");
    }
    return $id;
}

/** A record of a class found by its name, made with the fields when missing; its id. */
function ensure(string $class, string $name, array $fields = []): int
{
    $item = new $class();
    $id = idOf($item::getTable(), ['name' => $name]);
    if ($id) {
        $item->update(['id' => $id] + $fields);
        return $id;
    }
    $id = (int) $item->add(['name' => $name, 'entities_id' => 0] + $fields);
    if (!$id) {
        fail("Could not make the $class \"$name\".");
    }
    return $id;
}

function groupId(string $name): int
{
    return ensure(\Group::class, $name, ['is_recursive' => 1, 'is_requester' => 1, 'is_assign' => 1, 'is_watcher' => 1, 'is_usergroup' => 1, 'comment' => 'The first line of support.']);
}

/** Make (or set again) the accounts: active, the password, one profile on the root entity, the group. */
function accounts(): void
{
    $password = password();
    foreach (ACCOUNTS as $login => [$first, $last, $profile, $group]) {
        $user = new \User();
        $profileId = profileId($profile);
        $input = [
            'name' => $login,
            'firstname' => $first,
            'realname' => $last,
            'password' => $password,
            'password2' => $password,
            'is_active' => 1,
            'profiles_id' => $profileId,
            'entities_id' => 0,
            'language' => 'en_GB',
        ];
        $id = idOf('glpi_users', ['name' => $login]);
        if ($id) {
            // The same password again is refused ("used too recently"): set it only when it differs.
            $user->getFromDB($id);
            if (\Auth::checkPassword($password, (string) $user->fields['password'])) {
                unset($input['password'], $input['password2']);
            }
            $user->update(['id' => $id] + $input);
        } else {
            $id = (int) $user->add($input + ['_useremails' => ["$login@example.com"]]);
            if (!$id) {
                fail("Could not make the account \"$login\".");
            }
        }
        // One profile, on the root entity and its children.
        global $DB;
        $DB->delete('glpi_profiles_users', ['users_id' => $id, 'NOT' => ['profiles_id' => $profileId]]);
        if (!idOf('glpi_profiles_users', ['users_id' => $id, 'profiles_id' => $profileId, 'entities_id' => 0])) {
            (new \Profile_User())->add(['users_id' => $id, 'profiles_id' => $profileId, 'entities_id' => 0, 'is_recursive' => 1]);
        }
        $DB->update('glpi_users', ['profiles_id' => $profileId, 'entities_id' => 0, 'is_active' => 1], ['id' => $id]);
        if ($group !== null) {
            $groupId = groupId($group);
            if (!idOf('glpi_groups_users', ['users_id' => $id, 'groups_id' => $groupId])) {
                (new \Group_User())->add(['users_id' => $id, 'groups_id' => $groupId]);
            }
        }
        echo "account $login ($profile)\n";
    }
}

/** Disable the installer's default accounts and give them a password nobody knows. */
function disableDefaultAccounts(): void
{
    global $DB;
    foreach (DEFAULT_ACCOUNTS as $login) {
        $id = idOf('glpi_users', ['name' => $login]);
        if (!$id) {
            continue;
        }
        $secret = bin2hex(random_bytes(24));
        (new \User())->update(['id' => $id, 'password' => $secret, 'password2' => $secret]);
        $DB->update('glpi_users', ['is_active' => 0], ['id' => $id]);
    }
    echo "default accounts disabled\n";
}

/** The data the suite reads (it never changes it). */
function content(): void
{
    global $DB;
    $technician = idOf('glpi_users', ['name' => 'technician']);
    $requester = idOf('glpi_users', ['name' => 'requester']);
    $groupId = groupId('Service Desk');

    $category = ensure(\ITILCategory::class, 'Hardware', ['is_recursive' => 1, 'is_helpdeskvisible' => 1, 'comment' => 'Computers, screens and printers.']);
    ensure(\ITILCategory::class, 'Software', ['is_recursive' => 1, 'is_helpdeskvisible' => 1, 'comment' => 'Applications and licences.']);

    $location = ensure(\Location::class, 'Head office', ['is_recursive' => 1]);
    $type = ensure(\ComputerType::class, 'Laptop');
    $manufacturer = ensure(\Manufacturer::class, 'Example Computers');
    $computer = ensure(\Computer::class, 'LAPTOP-0042', [
        'serial' => 'EX-0042-2026',
        'otherserial' => 'INV-0042',
        'computertypes_id' => $type,
        'manufacturers_id' => $manufacturer,
        'locations_id' => $location,
        'users_id' => $requester,
        'groups_id_tech' => $groupId,
        'users_id_tech' => $technician,
        'comment' => 'The laptop of the requester.',
    ]);
    ensure(\Computer::class, 'DESKTOP-0007', [
        'serial' => 'EX-0007-2026',
        'otherserial' => 'INV-0007',
        'computertypes_id' => ensure(\ComputerType::class, 'Desktop'),
        'manufacturers_id' => $manufacturer,
        'locations_id' => $location,
        'comment' => 'A spare desktop.',
    ]);

    // One open ticket of the requester, on the laptop, assigned to the technician.
    $title = 'The laptop does not start';
    if (!idOf('glpi_tickets', ['name' => $title])) {
        $ticket = new \Ticket();
        $id = (int) $ticket->add([
            'name' => $title,
            'content' => 'The laptop shows a black screen after the logo.',
            'entities_id' => 0,
            'itilcategories_id' => $category,
            'type' => \Ticket::INCIDENT_TYPE,
            'urgency' => 3,
            'impact' => 3,
            '_users_id_requester' => $requester,
            '_users_id_assign' => $technician,
            'items_id' => ['Computer' => [$computer]],
            '_skip_auto_assign' => true,
        ]);
        if (!$id) {
            fail('Could not make the ticket.');
        }
    }

    // One public article of the knowledge base, in the FAQ.
    $article = 'How to reset your password';
    $articleId = idOf('glpi_knowbaseitems', ['name' => $article]);
    if (!$articleId) {
        $articleId = (int) (new \KnowbaseItem())->add([
            'name' => $article,
            'answer' => '<p>Open the sign-in page, choose "Forgotten password?" and follow the link sent to your address.</p>',
            'is_faq' => 1,
            'entities_id' => 0,
            'is_recursive' => 1,
            'users_id' => idOf('glpi_users', ['name' => 'administrator']),
        ]);
        if (!$articleId) {
            fail('Could not make the article.');
        }
    }
    // Visible to everyone of the root entity and its children (the self-service FAQ too).
    if (!idOf('glpi_entities_knowbaseitems', ['knowbaseitems_id' => $articleId, 'entities_id' => 0])) {
        (new \Entity_KnowbaseItem())->add(['knowbaseitems_id' => $articleId, 'entities_id' => 0, 'is_recursive' => 1]);
    }
    echo "content ready\n";
}

/** Remove what a stopped run left behind: every record named "Webship test ...", purged. */
function tidy(): void
{
    global $DB;
    $classes = [\Ticket::class, \Computer::class, \KnowbaseItem::class, \Group::class, \ITILCategory::class];
    $removed = 0;
    foreach ($classes as $class) {
        $item = new $class();
        foreach ($DB->request(['SELECT' => 'id', 'FROM' => $item::getTable(), 'WHERE' => ['name' => ['LIKE', TEST_PREFIX . '%']]]) as $row) {
            if ($item->delete(['id' => (int) $row['id']], true)) {
                $removed++;
            }
        }
    }
    echo "removed $removed\n";
}

/** What the site holds, to compare runs. */
function counts(): void
{
    global $DB;
    $tables = [
        'users' => 'glpi_users',
        'groups' => 'glpi_groups',
        'groups_users' => 'glpi_groups_users',
        'profiles_users' => 'glpi_profiles_users',
        'computers' => 'glpi_computers',
        'tickets' => 'glpi_tickets',
        'tickets_users' => 'glpi_tickets_users',
        'groups_tickets' => 'glpi_groups_tickets',
        'items_tickets' => 'glpi_items_tickets',
        'followups' => 'glpi_itilfollowups',
        'solutions' => 'glpi_itilsolutions',
        'knowbaseitems' => 'glpi_knowbaseitems',
        'itilcategories' => 'glpi_itilcategories',
    ];
    foreach ($tables as $name => $table) {
        $count = (int) $DB->request(['COUNT' => 'c', 'FROM' => $table])->current()['c'];
        echo "$name: $count\n";
    }
}

// Everything runs as the application's own system account, the way its console commands do.
\Session::callAsSystem(function () use ($command): void {
    global $DB;
    switch ($command) {
        case 'setup':
            accounts();
            disableDefaultAccounts();
            content();
            break;
        case 'users':
            accounts();
            break;
        case 'cancel':
            foreach (array_keys(ACCOUNTS) as $login) {
                if ($login !== 'administrator') {
                    $DB->update('glpi_users', ['is_active' => 0], ['name' => $login]);
                }
            }
            echo "accounts disabled\n";
            break;
        case 'counts':
            counts();
            break;
        case 'tidy':
            tidy();
            break;
    }
});
