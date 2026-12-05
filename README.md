<h1 align="center">GroupSync</h1>

<p align="center"><b>Plan Together. Work Together. Achieve Together.</b></p>

## 📋 Overview

GroupSync is a web-based project management platform designed to help students organize group projects, coordinate tasks, share resources, and monitor team progress in one centralized workspace.

Built with collaboration and accountability in mind, GroupSync helps student teams stay organized, manage deadlines, and keep track of individual contributions throughout the project lifecycle.

GroupSync is a static website (HTML, CSS and JavaScript) that talks directly to [Supabase](https://supabase.com) for accounts, data and file storage. There is no server to install, so it runs on any device with a web browser.

## 🌐 Live Application

**Website:** [https://groupsync.freepage.cc/](https://groupsync.freepage.cc/)

The site is hosted on InfinityFree as plain static files. All data is stored in Supabase.

## 📑 Table of Contents

- [Key Features](#-key-features)
- [Technologies Used](#️-technologies-used)
- [Run It Locally](#-run-it-locally)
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
- Manage your profile and sign out from any page.

### 📁 Project Management

- Create and manage multiple projects.
- Set project descriptions, deadlines, and statuses.
- View project details, a task board, and an activity log in one place.
- Project owners can delete a project, including its tasks, files, and members.

### ✅ Task Management

- Create and assign tasks to team members.
- Set task priorities and due dates.
- Track task progress through To Do, Doing, and Done.

### 👥 Team Collaboration

- Invite members by email. Invitations must be accepted before a person joins.
- Assign project roles such as Owner and Member.
- Owners can change roles and remove members.

### 📚 Resource Management

- Upload files (up to 25 MB) and share links.
- Files are stored in a private Supabase Storage bucket and downloaded through short-lived signed links.
- Filter resources by project or category, and see which project each resource belongs to.

### 📊 Reports and Progress Monitoring

- View progress, overdue tasks, weekly completions, and each member's contribution.
- Report on a single project or on all projects together.

### 🔔 Notifications

- Get notified when someone invites you to a project.
- Get notified when a task is assigned to you.
- Get notified when a project you belong to is deleted.
- Mark notifications as read or clear them from the bell menu.

### ⚙️ User Settings

- Toggle dark mode.
- Manage notification and visibility preferences.

## 🛠️ Technologies Used

| Technology | Purpose |
| ---------- | ------- |
| HTML5 | Website structure |
| CSS3 | Styling and responsive layouts |
| JavaScript | Frontend functionality and interactions |
| Supabase (PostgreSQL) | Database, authentication, and file storage |
| supabase-js | Browser client for the Supabase API |
| Lucide | Icons |
| Git & GitHub | Version control and collaboration |
| InfinityFree | Static hosting for the live site |

## 💻 Run It Locally

No PHP, MySQL, or XAMPP is needed. You only need a way to serve static files.

1. Download or clone this repository.
2. Open a terminal in the project folder (the one that contains `index.html`).
3. Start a local web server with one of these:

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

The Supabase URL and publishable key are already set in `js/config.js`, so the app connects to the project's Supabase backend right away. Everyone who runs the project with this configuration shares the same data. To use a separate database, see [Using Your Own Supabase Project](#-using-your-own-supabase-project).

> The first request after a quiet week can fail. Free Supabase projects pause after about a week of inactivity. The project owner can restore it from the Supabase dashboard.

## 🗄️ Database Structure

GroupSync uses a PostgreSQL database hosted on Supabase.

| Table | Description |
| ----- | ----------- |
| `profiles` | One row per user: display name, color, and settings. Linked to Supabase Auth. |
| `projects` | Project details, group code, and ownership. |
| `project_members` | Connects users to projects and stores their role (Owner or Member). |
| `project_invitations` | Pending, accepted, and declined invitations. |
| `tasks` | Tasks with assignee, priority, due date, and status. |
| `resources` | Shared files and links. Files point to the private storage bucket. |
| `notifications` | User notifications and read status. |
| `project_logs` | The activity log shown on each project. |

Most reads and writes go through database functions (RPC), such as `get_workspace`, `apply_ops`, `get_report`, `get_activity`, `search_workspace`, `respond_invitation`, `delete_project`, `add_file_resource`, and the notification helpers. These functions check that the signed-in user belongs to the project before returning or changing anything.

Uploaded files live in the private `resources` Storage bucket, in a folder named after the project id.

## 📂 Project Structure

```
GroupSync/
│
├── css/
│   ├── variables.css
│   ├── layout.css
│   └── components.css
│
├── js/
│   ├── config.js            # Supabase URL and publishable key
│   ├── supabase-client.js   # Creates the Supabase client
│   ├── storage.js           # Loads and saves workspace data
│   ├── calculations.js      # Progress calculations
│   └── ui.js                # Shared layout, bell, search, logout
│
├── index.html               # Sign in / create account
├── dashboard.html
├── projects.html
├── project-details.html
├── tasks.html
├── resources.html
├── members.html
├── reports.html
├── settings.html
│
└── README.md
```

## 🚀 Deployment

GroupSync is a set of static files, so it can be hosted anywhere that serves HTML.

**InfinityFree (current live site):**

1. Open the File Manager (or connect with FTP) in your InfinityFree account.
2. Upload the `.html` files and the `css/` and `js/` folders into `htdocs`, so that `index.html` sits directly inside `htdocs`.
3. In the Supabase dashboard, go to **Authentication → URL Configuration**. Set the **Site URL** to the live address and add it to **Redirect URLs**.
4. Open the site over **https**, hard refresh (Ctrl+Shift+R), then create an account and test.

Pushing to GitHub does not update InfinityFree automatically. After changing files, upload the changed ones again. GitHub Pages, Netlify, and Vercel can also host the same files and redeploy on every push.

## 🔧 Using Your Own Supabase Project

Use this if you want your own private copy of the data.

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run the database schema from `supabase/schema.sql` (tables, functions, triggers, and access rules).
3. Go to **Storage**, create a **private** bucket named `resources`, and add the storage policies from the schema file.
4. Go to **Authentication → Providers → Email** and turn **Confirm email** off, unless you set up email sending.
5. Go to **Project Settings → API** and copy the **Project URL** and the **publishable (anon) key**.
6. Put them in `js/config.js`:

   ```js
   window.GROUPSYNC_CONFIG = {
     SUPABASE_URL: 'https://YOUR-PROJECT-ID.supabase.co',
     SUPABASE_KEY: 'YOUR-PUBLISHABLE-KEY'
   };
   ```
7. Add `http://localhost:8000` (and your live address) under **Authentication → URL Configuration → Redirect URLs**.

Never put the `service_role` or secret key in this project. The publishable key is designed to be visible in the browser.

## 🔒 Security Considerations

GroupSync applies these practices:

- Accounts and password hashing are handled by Supabase Auth. Passwords are never stored by the app.
- Database functions check project membership before returning or changing data, and only project owners can delete a project or change roles.
- Uploaded files are kept in a private storage bucket and downloaded through signed links that expire after 60 seconds.
- Only the publishable key is shipped to the browser. Secret keys are never part of the project.
- Foreign keys keep related records consistent.

## 🎯 Project Objectives

GroupSync aims to:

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
