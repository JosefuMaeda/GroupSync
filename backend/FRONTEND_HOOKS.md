# Backend update – what is ready and what the pages still need

Everything below is already done on the server side. A few items need the page
(HTML/JS) to *call* the new endpoint, because the browser, not PHP, shows the file
picker, the dropdown and the download. Each one is only a few lines.

## 1. Choose a file from the computer (instead of typing a URL)
`POST backend/api/upload.php` (multipart/form-data): `project_id`, `file`, optional `title`, `category`.
Returns `{success, resource:{...}}` or `{success:false, message}`.
Allowed: PDF, PNG, JPG, GIF, WEBP, DOC(X), XLS(X), PPT(X), TXT, CSV, ZIP, RAR, 7Z, ODT/ODS/ODP, MP3, MP4. Max 25 MB.
```html
<input type="file" id="resFile" required />
```
```js
const fd = new FormData();
fd.append('project_id', projectId);          // the project the person picked
fd.append('title', title);
fd.append('file', document.getElementById('resFile').files[0]);
const res = await fetch('backend/api/upload.php', { method: 'POST', body: fd });
const out = await res.json();
if (!out.success) { GroupSync.UI.showToast(out.message); return; }
GroupSync.Storage.resetDemoData();           // reload data from the server
renderResources();
```

## 2. Download button
Uploaded files now have `url = backend/api/download.php?id=…` and `hasFile: true`.
In `handleResourceAction` (resources.html):
```js
if (isLink && url.startsWith('http')) window.open(url, '_blank');
else if (url) window.location.href = url;    // real download
```

## 3. Invite Member placeholder
members.html line ~158: change `carla@g.batstate-u.edu.ph` to `carla@gmail.com`.
(The server never restricted the email domain.)

## 4. Reports: search + suggestions + per-project report
* `GET backend/api/search.php?q=Group&scope=projects` -> `suggestions:[{type,id,label,sublabel,url,reportUrl}]`
  (call it on every `input` event; show the list under the search box; clicking one goes to `reportUrl`).
* `GET backend/api/reports.php?project_id=ID` (or no `project_id` for all) -> `projects` (every project with its progress),
  `selected`, and `report` (`progress, total, completed, pending, overdue, weekly.counts, contribution[]`).
* `GET backend/api/reports.php?q=Gro` -> the `projects` list filtered by name.
The Reports search box currently has no `id` and no script, which is why nothing shows up.

## 5. Notifications
Nothing required: they are created by the server and follow the Settings toggles.
Optional: `workspace.php` now also returns `unreadNotifications` and `notifications[].read`;
`POST backend/api/notifications.php {"action":"markRead"}` clears the unread state.

## 6. Clicking the "A" avatar
Pure page work (no server change): add a click handler on `#topbarAvatar` that opens a small menu
(name + email from `Storage.getData().currentUser`, links to Settings and Log Out).
