<h1 align="center">GroupSync</h1>

<p align="center"><b>Plan Together. Work Together. Achieve Together.</b></p>

## 📋 Overview

GroupSync is a web-based project management platform designed to help students organize group projects, coordinate tasks, share resources, and monitor team progress in one centralized workspace.

Built with collaboration and accountability in mind, GroupSync helps student teams stay organized, manage deadlines, and keep track of individual contributions throughout the project lifecycle.

## 🌐 Live Application

**Website:** [https://groupsync.freepage.cc/](https://groupsync.freepage.cc/)

GroupSync is hosted online using InfinityFree and uses a MySQL database for persistent data storage.

## 📑 Table of Contents

- [Key Features](#-key-features)
- [Technologies Used](#️-technologies-used)
- [Database Structure](#️-database-structure)
- [Project Structure](#-project-structure)
- [Deployment](#-deployment)
- [Security Considerations](#-security-considerations)
- [Project Objectives](#-project-objectives)
- [Development Team](#-development-team)
- [Project Status](#-project-status)
- [License](#-license)

## ✨ Key Features

### 👤 User Account Management

- Create an account and securely sign in.
- Manage individual user accounts.
- Support for different user roles.

### 📁 Project Management

- Create and manage multiple projects.
- Set project descriptions, deadlines, and statuses.
- View project details in a centralized workspace.
- Organize team members under specific projects.

### ✅ Task Management

- Create and assign tasks to team members.
- Set task priorities and due dates.
- Track task progress through different statuses.
- Monitor pending, ongoing, and completed tasks.

### 👥 Team Collaboration

- Manage project members.
- Assign project roles such as Owner and Member.
- Keep project membership organized.

### 📚 Resource Management

- Upload and share project files.
- Organize resources by category.
- Share external links and documents.
- Access resources associated with specific projects.

### 📊 Reports and Progress Monitoring

- View project progress and task information.
- Monitor project activities.
- Keep track of team progress.

### 🔔 Notifications

- Receive updates about project activities.
- Get notifications related to task assignments and project updates.
- Manage notification preferences.

### ⚙️ User Settings

- Customize application preferences.
- Toggle dark mode.
- Manage notification and visibility settings.

## 🛠️ Technologies Used

| Technology | Purpose |
| ---------- | ------- |
| HTML5 | Website structure |
| CSS3 | Styling and responsive layouts |
| JavaScript | Frontend functionality and interactions |
| PHP | Backend logic and API endpoints |
| MySQL | Database management |
| Git & GitHub | Version control and collaboration |
| InfinityFree | Online hosting |

## 🗄️ Database Structure

GroupSync uses a MySQL relational database consisting of seven main tables.

| Table | Description |
| ----- | ----------- |
| `users` | Stores user account information and settings. |
| `projects` | Stores project details and ownership information. |
| `project_members` | Connects users to their respective projects. |
| `tasks` | Stores project tasks, assignments, priorities, and deadlines. |
| `resources` | Stores uploaded files and shared resource information. |
| `notifications` | Stores user notifications and read statuses. |
| `activity_logs` | Records activities performed within projects. |

The database uses primary keys and foreign keys to maintain relationships between users, projects, tasks, and other records.

## 📂 Project Structure

```
GroupSync/
│
├── backend/
│   ├── api/
│   ├── database/
│   └── uploads/
│
├── css/
├── js/
├── database/
│   └── groupsync_full.sql
│
├── index.html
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

The structure above provides an overview of the main application files and directories.

## 🚀 Deployment

GroupSync runs online on InfinityFree hosting at [https://groupsync.freepage.cc/](https://groupsync.freepage.cc/). It is not run on a local server.

To deploy or redeploy:

1. **Create the database:** in the InfinityFree control panel, create a MySQL database and open its **phpMyAdmin**.
2. **Import the schema:** choose **Import** and select `database/groupsync_full.sql`. Importing erases and recreates the tables, so only do this on a fresh setup.
3. **Connect the backend:** edit `backend/db_online.php` and enter the MySQL host, username, password, and database name shown in your InfinityFree account. All API endpoints load this connection through `backend/api/bootstrap.php`.
4. **Upload the files:** upload the frontend and backend files into the `htdocs` folder of your hosting account using the File Manager or an FTP client, so that `index.html` sits directly inside `htdocs`.
5. **Check the API:** open `https://groupsync.freepage.cc/backend/api/workspace.php`. When signed out you should see `{"success":false,"message":"Please sign in first."}`. A PHP error or blank page usually means the database settings are wrong.
6. **Test the app:** test account registration, login, project management, and the other features on the live site.

**Live URL:** [https://groupsync.freepage.cc/](https://groupsync.freepage.cc/)

## 🔒 Security Considerations

GroupSync incorporates several backend security practices, including:

- Password hashing using PHP's `password_hash()`.
- Password verification through PHP authentication functions.
- Prepared SQL statements to help prevent SQL injection.
- Session-based authentication.
- Backend handling of file uploads and downloads.
- Database relationships and foreign key constraints.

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
| Josefu Maeda | Frontend |
| Christian Paolo M. Buenavisa | Database |
| Frances Iroll M. Fabellar | Backend |

## 📌 Project Status

**Status:** Active Development

GroupSync continues to undergo improvements, testing, and refinement to enhance its functionality, usability, and overall user experience.

## 📄 License

This project was developed for academic purposes. Please contact the development team before redistributing or reusing the project.

---

<p align="center">
  <i>GroupSync — Plan Together. Work Together. Achieve Together.</i>
</p>
