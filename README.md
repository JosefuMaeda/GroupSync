<h1 align="center">GroupSync</h1>

<p align="center"><b>Plan Together. Work Together. Achieve Together.</b></p>

## 📋 Overview

GroupSync is a web-based project management platform designed to help students organize group projects, coordinate tasks, share resources, and monitor team progress in one centralized workspace.

Built with collaboration and accountability in mind, GroupSync helps student teams stay organized, manage deadlines, and keep track of individual contributions throughout the project lifecycle.

GroupSync is a static frontend application (HTML5, CSS3, and modular ES6+ JavaScript) structured around **Hexagonal Architecture (Ports & Adapters)**. It communicates directly with [Supabase](https://supabase.com) for authentication, PostgreSQL database RPCs, and private file storage—requiring no custom backend server.

## 🌐 Live Application

**Website:** [https://groupsync.freepage.cc](https://groupsync.freepage.cc)

The site is hosted on InfinityFree as static files, with all application state, authentication, and file storage powered by Supabase.

## 📑 Table of Contents

- [Key Features](#-key-features)
- [Technologies Used](#️-technologies-used)
- [Run It Online](#-run-it-online)
- [Run It Locally](#-run-it-locally)
- [Architecture](#️-architecture)
- [Database Structure](#️-database-structure)
- [Project Structure](#-project-structure)
- [Deployment](#-deployment)
- [Using Your Own Supabase Project](#-using-your-own-supabase-project)
- [Security Considerations](#-security-considerations)
- [Project Objectives](#-project-objectives)
- [Development Team](#-development-team)
- [Project Status](#-project-status)
- [License](#-license)

## ✨ Key Features

### 👤 User Account Management

- Create an account and securely sign in with Supabase Auth.
- Manage your profile email and sign out from any page.

### 📁 Project Management

- Create and manage multiple group projects with target deadlines and descriptions.
- View project details, an interactive Kanban task board (To Do, Doing, Done), and a filterable activity log in one place.
- Project owners can delete a project along with its associated tasks, members, and uploaded storage files.

### ✅ Task Management

- Create and assign tasks to project members with priority levels and due dates.
- Track task progress across dashboard previews, the tasks table, and the project Kanban board.
- Automatically highlight overdue or urgent tasks.

### 👥 Team Collaboration

- Invite members by email; invitations remain pending until accepted by the recipient.
- Assign project roles (`Owner` and `Member`).
- Project owners can promote/demote roles and remove members from projects.

### 📚 Resource Management

- Upload files (up to 25 MB) and share external links categorized by project and resource type.
- Files are stored in a private Supabase Storage bucket and downloaded via short-lived signed URLs.

### 📊 Reports and Progress Monitoring

- View overall completion progress, overdue tasks, weekly task completions, and per-member contribution charts.
- Filter analytics by an individual project or across all projects.

### 🔔 Notifications

- Receive notifications for project invitations, task assignments, deadline updates, role changes, and project deletions.
- Accept or decline project invitations directly from the notification bell menu, mark items as read, or clear notifications.

### ⚙️ User Settings

- Toggle between Light Mode and Dark Mode.
- Configure notification and account/project visibility preferences.

## 🛠️ Technologies Used

| Technology | Purpose |
| ---------- | ------- |
| HTML5 | Semantic page structure across all 9 views |
| CSS3 | Custom variables, responsive layouts, and Dark Mode theming |
| JavaScript (ES Modules) | Modular frontend structured with Hexagonal Architecture |
| Supabase (PostgreSQL) | Relational database, RPC business logic, Auth, and Storage |
| supabase-js (v2) | Browser client for Supabase Auth, RPC, and Storage APIs |
| Lucide | UI iconography |
| Git & GitHub | Version control and team collaboration |
| InfinityFree | Static web hosting for the live deployment |

## 🌐 Run It Online

No installation or local server is required to use the hosted version of GroupSync:

1. Open **[https://groupsync.freepage.cc](https://groupsync.freepage.cc)** in any modern web browser (Chrome, Edge, Firefox, or Safari).
2. Click **Create Account** to register with your name, email, and password, or **Sign In** if you already have an account.
3. From the **Dashboard** or **My Projects** page, click **Create Project** to start a new workspace—or click the **notification bell** icon in the top-right corner to accept a project invitation from a teammate.
4. Create and assign tasks, invite members by email, upload shared files (up to 25 MB), and monitor progress from the **Reports** tab.

> **Note:** Free Supabase projects automatically pause after ~7 days of inactivity. If signing in or loading workspace data fails on your first visit after a quiet period, ask the project owner to restore the database from the Supabase dashboard and refresh the page.

## 💻 Run It Locally

Because GroupSync uses native JavaScript ES Modules (`type="module"`), pages must be served over HTTP rather than opened directly via `file://`. No PHP, Node backend, or XAMPP is required.

1. Download or clone this repository.
2. Open a terminal in the project root folder (the folder containing `index.html`).
3. Start any local static server:

   ```bash
   python -m http.server 8000
   ```

   or

   ```bash
   npx serve .
   ```

   You can also use the **Live Server** extension in VS Code.
4. Open **http://localhost:8000** in your browser.
5. Choose **Create Account**, then sign in.

The Supabase project URL and publishable key are configured in `js/main/config.js`, so the app connects to Supabase immediately. To connect your own database instance, see [Using Your Own Supabase Project](#-using-your-own-supabase-project).

## 🏗️ Architecture

GroupSync separates business rules from UI rendering and Supabase infrastructure using **Hexagonal Architecture (Ports & Adapters)**:

- **Domain (`js/domain/`)**: Pure JavaScript business logic (`workspace.js` for state diffing and operation generation; `services/calculations.js` for progress, member shares, and deadline calculations) with zero external framework dependencies.
- **Application (`js/application/`)**: Use-case orchestration (`use-cases/WorkspaceService.js`) and the repository port contract (`ports/WorkspaceRepository.js`).
- **Adapters (`js/adapters/`)**:
  - **Inbound (`inbound/`)**: `ui.js` provides the shared navigation shell, search autocomplete, notification bell menu, and toast alerts. `pages/` holds one ES module controller per page (`dashboardController.js`, `projectsController.js`, `projectDetailsController.js`, `tasksController.js`, `resourcesController.js`, `membersController.js`, `reportsController.js`, `settingsController.js`) that binds DOM events and renders views. The sign-in and create-account logic runs inline inside `index.html`.
  - **Outbound (`outbound/`)**: `supabase/SupabaseWorkspaceRepo.js` handles Supabase Auth, RPC calls, and Storage operations, and `supabase/client.js` creates the Supabase client. `browser/BrowserNotifier.js` shows error messages and redirects in the browser.
- **Composition Root (`js/main/`)**: `config.js` holds the Supabase URL and publishable key, and `container.js` wires together all adapters and services for the page controllers.

## 🗄️ Database Structure

GroupSync uses a PostgreSQL database hosted on Supabase:

| Table | Description |
| ----- | ----------- |
| `profiles` | One row per user storing display name, avatar color, email, and user settings. Linked to Supabase Auth. |
| `projects` | Project metadata, deadlines, group codes, and creator ownership. |
| `project_members` | Junction table linking users to projects with their assigned role (`Owner` or `Member`). |
| `project_invitations` | Pending, accepted, and declined project invitations. |
| `tasks` | Project tasks with assignee, priority, due date, and status (`Pending`, `In Progress`, `Completed`). |
| `resources` | Shared links and file metadata pointing to objects in the private storage bucket. |
| `notifications` | Per-user notifications and read status. |
| `project_logs` | Audit trail displayed in each project's Activity tab. |

Reads and writes are executed through PostgreSQL `SECURITY DEFINER` RPC functions (`get_workspace`, `apply_ops`, `get_report`, `get_activity`, `search_workspace`, `respond_invitation`, `delete_project`, `add_file_resource`, `get_resource_file`, and notification helpers) that verify project membership before returning or mutating data.

Uploaded files are stored in the private `resources` Storage bucket under `<project_id>/<uuid>.<ext>`.

## 📂 Project Structure

```text
GroupSync/
│
├── css/
│   ├── variables.css                        # Design tokens and light/dark theme variables
│   ├── layout.css                           # Sidebar, topbar, and responsive page shells
│   └── components.css                       # Cards, modals, tables, badges, and forms
│
├── js/
│   ├── main/
│   │   ├── config.js                        # Supabase URL and publishable key
│   │   └── container.js                     # Dependency injection and service wiring
│   ├── domain/
│   │   ├── workspace.js                     # Workspace state helpers and diff engine
│   │   └── services/
│   │       └── calculations.js              # Progress, contribution, and deadline math
│   ├── application/
│   │   ├── ports/
│   │   │   └── WorkspaceRepository.js       # Repository port interface
│   │   └── use-cases/
│   │       └── WorkspaceService.js          # Application state and use-case orchestration
│   └── adapters/
│       ├── inbound/
│       │   ├── ui.js                        # Shared shell, search, bell menu, and toasts
│       │   └── pages/
│       │       ├── authController.js        # authentication controller
│       │       ├── dashboardController.js   # Dashboard overview controller
│       │       ├── projectsController.js    # Projects list and creation controller
│       │       ├── projectDetailsController.js # Kanban board and activity controller
│       │       ├── tasksController.js       # Task management controller
│       │       ├── resourcesController.js   # File upload and link sharing controller
│       │       ├── membersController.js     # Team roster and invitations controller
│       │       ├── reportsController.js     # Analytics and charts controller
│       │       └── settingsController.js    # Theme, notification, and profile controller
│       └── outbound/
│           ├── supabase/
│           │   ├── client.js                # Creates the Supabase client
│           │   └── SupabaseWorkspaceRepo.js # Supabase RPC, Auth, and Storage adapter
│           └── browser/
│               └── BrowserNotifier.js       # Error messages and page redirects
│
├── index.html                               # Sign in / create account (login logic is inline)
├── dashboard.html                           # Workspace overview
├── projects.html                            # All projects grid
├── project-details.html                     # Single project Kanban board & activity log
├── tasks.html                               # Task list and filters
├── resources.html                           # Shared files and links
├── members.html                             # Project members and role management
├── reports.html                             # Progress and contribution reports
├── settings.html                            # Theme, notification, and profile settings
│
└── README.md
```

## 🚀 Deployment

GroupSync consists solely of static assets and can be deployed to any static host.

**InfinityFree (current live site):**

1. Connect via FTP (e.g., FileZilla using `ftpupload.net`) or open the File Manager in your InfinityFree control panel.
2. Upload all `.html` files along with the `css/` and `js/` folders directly into `htdocs/` so that `index.html` resides at `htdocs/index.html` *(tip: use FTP or upload a single `.zip` and extract it inside `htdocs/` to avoid browser file manager rate limits)*.
3. Enable Free SSL on your domain so the app runs over **HTTPS** (required by browsers for `crypto.randomUUID()` during file uploads).
4. In the Supabase dashboard, go to **Authentication → URL Configuration**, set **Site URL** to `https://groupsync.freepage.cc`, and add it to **Redirect URLs**.
5. Open the live site over `https://`, hard refresh (`Ctrl + Shift + R`), and verify sign-in and file uploads.

Pushing changes to GitHub does not automatically sync to InfinityFree; re-upload modified files whenever you update the frontend. The same static files can also be deployed to GitHub Pages, Netlify, or Vercel.

## 🔧 Using Your Own Supabase Project

Follow these steps to connect GroupSync to your own Supabase backend:

1. Create a new project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and execute the database schema (tables, RPC functions, triggers, and RLS policies).
3. Go to **Storage**, create a **private** bucket named `resources`, and apply the storage access policies for authenticated project members.
4. Go to **Authentication → Providers → Email** and disable **Confirm email** (unless custom SMTP is configured).
5. Go to **Project Settings → API** and copy your **Project URL** and **publishable (`anon`) key**.
6. Update `js/main/config.js`:

   ```js
   window.GROUPSYNC_CONFIG = {
     SUPABASE_URL: 'https://YOUR-PROJECT-ID.supabase.co',
     SUPABASE_KEY: 'YOUR-PUBLISHABLE-KEY'
   };
   ```

7. Add `http://localhost:8000` and your live domain under **Authentication → URL Configuration → Redirect URLs**.

Never place your `service_role` secret key in `js/main/config.js`.

## 🔒 Security Considerations

- **Authentication:** Passwords and session tokens are managed exclusively by Supabase Auth.
- **Server-Side Authorization:** PostgreSQL RPC functions verify project membership and `Owner` privileges before reading or mutating data.
- **Private File Storage:** Uploaded files reside in a private bucket and are served through temporary signed URLs that expire after 60 seconds.
- **Public Key Isolation:** Only the client-safe publishable key is exposed in the browser.

## 🎯 Project Objectives

- Simplify student group project management.
- Improve communication and collaboration among team members.
- Encourage accountability through task assignments and progress monitoring.
- Centralize project files, deadlines, and important information.
- Help student teams complete projects in a more organized and efficient way.

## 👨‍💻 Development Team

GroupSync is a collaborative academic project developed by a team of Computer Science students.

| Name | Role |
| ---- | ---- |
| Josefu Maeda | Developer |
| Christian Paolo M. Buenavisa | Developer |
| Frances Iroll M. Fabellar | Developer |

## 📌 Project Status

**Status:** Active Development

GroupSync continues to undergo improvements, testing, and refinement to enhance its functionality, usability, and overall user experience.

## 📄 License

This project was developed for academic purposes. Please contact the development team before redistributing or reusing the project.

---

<p align="center">
  <i>GroupSync — Plan Together. Work Together. Achieve Together.</i>
</p>
