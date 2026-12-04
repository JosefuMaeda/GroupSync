# GroupSync

**Everyone on the same page.** GroupSync is a web-based group project tracker for students. It helps a team manage tasks, deadlines, shared resources, and each member's contributions in one place.

## Table of Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Testing with a second person](#testing-with-a-second-person)
- [Troubleshooting](#troubleshooting)
- [Database](#database)
- [Developers](#developers)
- [Notes](#notes)

## Features

- **Accounts:** create an account and sign in.
- **Dashboard:** an overview of your projects and recent activity.
- **Projects:** create and browse your group projects, with a detail page for each one.
- **Tasks:** assign work, set deadlines, and track progress.
- **Members:** see who is in a project and invite teammates by email.
- **Resources:** upload and download shared files and links.
- **Reports:** summaries of progress and team contributions.
- **Notifications and activity log:** see what changed and who did it.
- **Search and settings:** find items quickly and manage your profile.

## Tech stack

| Layer    | Technology                                   |
| -------- | -------------------------------------------- |
| Frontend | HTML, CSS, vanilla JavaScript                |
| Backend  | PHP (JSON API in `backend/api/`)             |
| Database | MySQL / MariaDB (via `mysqli`)               |
| Local server | XAMPP (Apache + MySQL + phpMyAdmin)      |

## Project structure

```
GroupSync/
├── index.html              # Login / create account page
├── dashboard.html          # Dashboard
├── projects.html           # My projects
├── project-details.html    # Single project view
├── tasks.html              # Tasks
├── members.html            # Members and invitations
├── resources.html          # Shared resources
├── reports.html            # Reports
├── settings.html           # Settings
├── css/                    # variables.css, layout.css, components.css
├── js/                     # auth.js, storage.js, ui.js, calculations.js
├── backend/
│   ├── api/                # PHP endpoints (login, register, workspace, ...)
│   ├── database/           # Migrations
│   ├── uploads/            # Uploaded files (not tracked by git)
│   ├── db.php.example      # Copy to db.php and edit
│   └── SETUP.md
├── database/
│   └── groupsync_full.sql  # Full database schema
├── XAMPP_SETUP.md          # Detailed Windows setup guide
└── README.md
```

## Getting started

> The site must be opened through Apache at `http://localhost/...`. Double-clicking `index.html` will not work, because the pages call the PHP files in `backend/api/`.

1. **Install XAMPP** from [apachefriends.org](https://www.apachefriends.org) (keep Apache, MySQL, PHP, and phpMyAdmin selected).
2. **Copy the project** into `C:\xampp\htdocs\GroupSync` so that `index.html` is directly inside that folder.
3. **Start Apache and MySQL** in the XAMPP Control Panel.
4. **Create the database:** open [http://localhost/phpmyadmin](http://localhost/phpmyadmin), choose **Import**, select `database/groupsync_full.sql`, and click **Import**. This creates `groupsync_db`.
   Importing erases and recreates the tables, so use it only on a fresh setup.
5. **Create the database config:** in the `backend` folder, copy `db.php.example` to `db.php`. The defaults match XAMPP (user `root`, empty password, port `3306`).
6. **Open the app** at [http://localhost/GroupSync/index.html](http://localhost/GroupSync/index.html), click **Create Account**, register, and sign in.

For screenshots-level detail and fixes for common problems (for example MySQL not starting), see [XAMPP_SETUP.md](XAMPP_SETUP.md).

## Testing with a second person

- **Same computer:** open a private/incognito window, register a second account, then in the first account go to **Members → Invite Member** and enter the second account's email.
- **Other computers on the same Wi-Fi:** find your PC's IPv4 address with `ipconfig`, then have them open `http://YOUR-IP/GroupSync/index.html`. Allow Apache through Windows Firewall if prompted.

## Troubleshooting

- Open `http://localhost/GroupSync/backend/api/workspace.php`. When signed out you should see `{"success":false,"message":"Please sign in first."}`. A PHP error or blank page means `db.php` or MySQL is the problem.
- Make sure `db.php` is not accidentally named `db.php.txt` (Windows can hide file extensions).
- If you changed the MySQL port, update the connection line in `backend/db.php`.

## Database

The schema lives in `database/groupsync_full.sql` and includes these tables: `users`, `projects`, `project_members`, `tasks`, `resources`, `notifications`, and `activity_logs`. Extra setup scripts (`create_invitations_table.sql`, `create_project_logs_table.sql`) and migrations in `backend/database/migrations/` are provided for upgrading older databases.

## Developers

| Name | Role |
| ---- | ---- |
| Frances Iroll M. Fabellar | _Frontend / Backend / Database (edit this)_ |
| Josefu Maeda | _Frontend / Backend / Database (edit this)_ |
| Christian Paolo M. Buenavisa | _Frontend / Backend / Database (edit this)_ |

## Notes

- `backend/db.php` and `backend/uploads/*` are listed in `.gitignore`, so database credentials and uploaded files are not committed.
