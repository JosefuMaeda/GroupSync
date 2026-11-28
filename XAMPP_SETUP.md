# GroupSync – XAMPP Setup Guide (Windows)

GroupSync runs on **PHP + MySQL (MariaDB)**. This guide shows how to run it on your own computer with XAMPP.

> The site must be opened through Apache (`http://localhost/...`). Double-clicking `index.html` will not work, because the pages talk to the PHP files in `backend/api/`.

---

## 1. Install XAMPP

1. Download XAMPP for Windows from **https://www.apachefriends.org**.
2. Run the installer. Keep **Apache, MySQL, PHP and phpMyAdmin** ticked.
3. Keep the default folder `C:\xampp`.
4. If Windows Firewall asks, click **Allow**.

## 2. Put the project in `htdocs`

1. Download or clone this repository.
2. Copy the project folder into `C:\xampp\htdocs\` and name it **`GroupSync`**.
3. Check that this file exists: `C:\xampp\htdocs\GroupSync\index.html`
   (not `...\GroupSync\GroupSync-main\index.html`).

## 3. Start Apache and MySQL

Open the **XAMPP Control Panel** and click **Start** next to **Apache** and **MySQL**. Both should turn green.

If MySQL turns red, see **Troubleshooting → MySQL will not start** below.

## 4. Create the database

1. Open **http://localhost/phpmyadmin**.
2. Click the **Import** tab.
3. Choose the file `database/groupsync_full.sql` from this project.
4. Click **Import** at the bottom of the page.

`groupsync_db` should now appear in the left list with these tables:
`users`, `projects`, `project_members`, `tasks`, `resources`, `notifications`, `activity_logs`.

> Importing this file **erases and recreates** the tables. Only use it on a fresh setup, or when you want to start over.

## 5. Create `backend/db.php`

`db.php` holds your database login and is not uploaded to GitHub (it is in `.gitignore`).

1. Go to the `backend` folder.
2. Copy `db.php.example` and rename the copy to **`db.php`**.
3. With the XAMPP defaults it already works (user `root`, empty password, port 3306).
   If you changed the MySQL port (see Troubleshooting), edit the connection line, for example:

```php
$conn = new mysqli("127.0.0.1", "root", "", "groupsync_db", 3307);
```

> Windows can hide file extensions. Make sure the file is not really called `db.php.txt`.

## 6. Open the app

Go to **http://localhost/GroupSync/index.html**

1. Click **Create Account** and register.
2. Click **Sign In**.
3. Create a project from the dashboard.

---

## Test with a second user

1. Open a private/incognito window and register another account (different email).
2. In your first account, open **Members**, choose the project in the dropdown, click **Invite Member**, and enter the second account's email.
   - The person must already have an account.
   - Only the project owner can invite or remove members.
3. Sign in as the second account. The project, its members and its tasks should appear.

Every project also has a group code like `GS-1234` (stored in the `projects` table, column `group_code`). A signed-in user can enter it under **Join Code** on the login page to join that project.

---

## Troubleshooting

### MySQL will not start (port 3306 error)

Open the XAMPP **Logs** button for MySQL → `mysql_error.log`. If you see:

```
Can't start server: Bind on TCP/IP port. Got error: 10013
Do you already have another server running on port: 3306 ?
```

another program (often a separate MySQL install) or Windows is using port 3306. Move XAMPP's MySQL to port **3307**:

1. XAMPP Control Panel → **Config** (MySQL row) → **my.ini**.
2. Change **both** `port=3306` lines to `port=3307`. Save.
3. Open `C:\xampp\phpMyAdmin\config.inc.php` and add this line under the `host` line:
   ```php
   $cfg['Servers'][$i]['port'] = '3307';
   ```
4. In `backend/db.php`, add `3307` as the last value in `new mysqli(...)` (see step 5).
5. Start MySQL again.

### phpMyAdmin: "No connection could be made because the target machine actively refused it"

MySQL is not running, or phpMyAdmin is using the wrong port. Start MySQL in XAMPP and check the port setting above.

### "404 Not Found" at `http://localhost/GroupSync/index.html`

The folder is not in the right place. It must be exactly `C:\xampp\htdocs\GroupSync\` with `index.html` directly inside.
If your folder has another name, use that name in the address.

### "Unable to connect to the server. Make sure Apache and MySQL are running."

The page could not get a valid answer from PHP. Check:

1. Apache and MySQL are both green in XAMPP.
2. `backend/db.php` exists and the port/password match your MySQL.
3. The database `groupsync_db` was imported (step 4).
4. Open **http://localhost/GroupSync/backend/api/register.php** in the browser:
   - `{"success":false,"message":"Invalid request method."}` → PHP and the database connection work.
   - `Cannot connect to MySQL: ...` → fix the host, port or password in `db.php`.
   - A PHP error or blank page → read the message; it usually names the problem.

### Apache will not start

Port 80 may be used by another program (Skype, IIS, etc.). Stop that program, or change Apache's port under **Config → httpd.conf** (`Listen 8080`) and use `http://localhost:8080/GroupSync/index.html`.

### Everything looks right but a page shows old or empty data

Press **Ctrl + F5** to refresh without the browser cache.

---

## Sharing with teammates

Your teammates cannot use `localhost`; that address only works on your own computer.

- **Same Wi-Fi:** find your IPv4 address (`ipconfig` in Command Prompt) and share `http://YOUR-IP/GroupSync/index.html`. Allow Apache (`httpd.exe`) in Windows Firewall for private networks. Your PC must stay on with XAMPP running.
- **Different locations:** use a web host that supports **PHP and MySQL**.
  1. Upload the project files to the host's `htdocs` / `public_html` folder.
  2. Create a MySQL database in the host's panel and import `database/groupsync_full.sql` with its phpMyAdmin (if the import complains about creating the database, remove the first two lines, `CREATE DATABASE ...` and `USE groupsync_db;`).
  3. Create `backend/db.php` using the host, database name, username and password the host gives you.

  Do not expose your own XAMPP to the internet with a tunnel: phpMyAdmin uses the `root` account with no password by default.

---

## Project structure (backend)

| Path | Purpose |
| --- | --- |
| `database/groupsync_full.sql` | Creates the database and all tables |
| `backend/db.php.example` | Template for your own `backend/db.php` |
| `backend/api/register.php`, `login.php`, `logout.php` | Accounts and sessions |
| `backend/api/workspace.php` | Loads the signed-in user's projects, tasks, members, resources |
| `backend/api/sync.php` | Saves changes (create/update/delete) |
| `backend/api/join.php` | Join a project with a group code |
| `js/storage.js` | Connects the pages to the PHP API |
