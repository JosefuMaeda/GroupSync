# GroupSync backend

REST API for the GroupSync web app. Node.js + Express with a built-in SQLite database (no native modules, no separate DB server).

**Requires Node 22.5 or newer** (`node -v`). Get it at https://nodejs.org.

## Run it

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env   then set JWT_SECRET
npm run seed                # optional: loads the same demo data as js/storage.js
npm start                   # http://localhost:3000
```

`npm start` also serves your HTML pages, so open **http://localhost:3000/**.
Demo login after seeding: name `Admin`, email `admin@groupsync.com`. Demo group code: `GS-3103`.

Other scripts: `npm run dev` (auto-restart), `npm test` (55 end-to-end checks on a temp in-memory DB).

## Configuration (`.env`)

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Server port |
| `JWT_SECRET` | dev fallback | **Set a long random value.** Required when `NODE_ENV=production` |
| `JWT_EXPIRES_IN` | `7d` | Login lifetime |
| `DB_PATH` | `./data/groupsync.db` | SQLite file |
| `CORS_ORIGIN` | `*` | Allowed origins, comma-separated (restrict in production) |
| `FRONTEND_DIR` | `..` | Folder with `index.html`; set empty/invalid to run API-only |
| `REQUIRE_PASSWORD` | `false` | `true` = every account needs a password (see Auth notes) |

## How it maps to your frontend

| Frontend (localStorage) | Backend |
|---|---|
| `Auth.login(name, email)` | `POST /api/auth/login` → `{ token, user }` |
| `Auth.joinWithCode(code, name)` | `POST /api/auth/join` |
| `data.projects` (+ `progress`, `membersCount`) | `GET /api/projects`, computed server-side |
| `data.tasks` / `boardColumn` / kanban | `GET /api/tasks`, `POST /api/tasks/:id/move`, `/cycle` |
| `data.members` (`assigned`, `completed`) | `GET /api/projects/:id/members` (+ `share`) |
| `data.resources` | `GET/POST /api/resources` |
| `data.notifications` | `GET /api/notifications` |
| `data.settings` / profile email | `GET/PATCH /api/settings`, `PATCH /api/auth/me` |
| reports page (hard-coded numbers) | `GET /api/reports?timeframe=week\|month` |

`js/api.js` is a ready-made browser client for all of this (`GroupSync.API.tasks.list(...)`, etc.).
Output field names match what your pages already use (`dueDate`, `boardColumn`, `groupCode`, `membersCount`...).
The one structural change: the frontend's calls are synchronous (`Storage.getData()`), the API is async, so page scripts
need `await` (see "Porting a page" below).

## Endpoints

All routes except `login` and `join` need `Authorization: Bearer <token>`. Errors are `{ error, details? }`.

**Auth**: `POST /api/auth/login` · `POST /api/auth/join` · `GET|PATCH /api/auth/me` · `POST /api/auth/password`

**Projects**: `GET|POST /api/projects` · `GET|PATCH|DELETE /api/projects/:id` · `GET /:id/progress` · `POST /:id/regenerate-code`
`GET /api/projects/:id` returns `{ project, members, tasks, board: { 'To Do', Doing, Done }, counts }` for the project-details page.

**Members**: `GET|POST /api/projects/:id/members` · `PATCH|DELETE /api/projects/:id/members/:userId`

**Tasks**: `GET|POST /api/tasks` · `GET|PATCH|DELETE /api/tasks/:id` · `POST /:id/cycle` · `POST /:id/move {column}`
List filters: `projectId, project, status, priority, assignee, q, limit` (`All` = no filter).

**Resources**: `GET|POST /api/resources` · `DELETE /api/resources/:id`

**Other**: `GET /api/dashboard` · `GET /api/reports` · `GET|POST|PATCH|DELETE /api/notifications` · `GET|PATCH /api/settings` · `GET /api/health`

## Design decisions worth knowing

- **Status and board column are one thing.** Your UI has both `status` (Pending / In Progress / Completed) and `boardColumn` (To Do / Doing / Done), and in the demo data they disagree. The API keeps them in sync: Pending↔To Do, In Progress↔Doing, Completed↔Done. `"Done"` is accepted as an alias of `"Completed"`.
- **Progress** = completed tasks ÷ all tasks (same formula as `calculations.js`); **member share** = member's completed ÷ all completed. Both are computed on the server, so they're always current (the demo's hard-coded 68% will show the real number).
- **Permissions**: you only see projects you belong to (others return 404). Owners can edit/delete the project, invite/remove members and change roles. Any member can create and update tasks and resources. Task deletion: owner or creator. The last owner can't be removed.
- **Dates stay as text** (`"Nov 28"`, `"Dec 15, 2026"`) because that's what your forms collect. If you later switch to `<input type="date">`, the API will store whatever string you send.
- **Notifications** are created when you're assigned a task, a teammate completes one, someone joins, or you're added to a project, and they respect the toggles on the settings page. "Due soon" reminders are not generated, since due dates are free text.

## Auth notes (read before deploying)

Your login form asks only for a name and email, so by default **anyone who knows an email can log in as that account**. That's fine for a class demo, not for real use. To harden it without changing the data model: set `REQUIRE_PASSWORD=true`, add a password field to the login form, and send it as `password`. Accounts that set a password are protected immediately, even without that flag. Passwords are hashed with bcrypt. Guests who join by group code have no email and can't log back in once their 7-day token expires. Login endpoints are rate-limited per IP.

## Not included

File uploads (a resource's `url` is a link, or a note like "340 KB"), email invitations, real-time updates, and "due soon" reminders. These can be added on request.

## Porting a page (example: tasks.html)

```html
<script src="js/api.js"></script>
```
```js
async function renderTasks() {
  const tasks = await GroupSync.API.tasks.list({
    project: filterProject.value, priority: filterPriority.value,
    status: filterStatus.value, q: taskSearch.value,
  });
  // ...same rendering code as before, using `tasks`
}
window.cycleTaskStatus = async (id) => { await GroupSync.API.tasks.cycleStatus(id); renderTasks(); };
window.deleteTask = async (id, title) => { if (confirm(`Delete "${title}"?`)) { await GroupSync.API.tasks.remove(id); renderTasks(); } };
```
