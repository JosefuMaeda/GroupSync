# GroupSync backend setup (XAMPP + PHP + MySQL)

1. Copy the whole project folder to `C:\xampp\htdocs\GroupSync` (so `index.html` is directly inside it).
2. Open the XAMPP Control Panel and **Start Apache** and **Start MySQL**.
3. Open http://localhost/phpmyadmin -> **Import** -> choose `database/groupsync_full.sql` -> **Go**.
   (This creates the `groupsync_db` database. It erases old tables, so old test accounts are gone.)
4. In the `backend` folder, copy `db.php.example` to `db.php`. The defaults match XAMPP (user `root`, empty password).
5. Open **http://localhost/GroupSync/index.html** (do NOT double-click the file).
6. Click **Create Account**, register, then sign in.

## Test with a second person
- Same computer: open a private/incognito window, register a second account, then in the first account go to
  Members -> Invite Member and type the second account's email.
  Or: sign in as the second account and use **Join with Code** with the project's group code (shown in the project data as `GS-####`).
- Other computers on the same Wi-Fi: find your PC's IPv4 address (`ipconfig`), then they open
  `http://YOUR-IP/GroupSync/index.html`. Allow Apache in Windows Firewall if asked.

## If something fails
- Open http://localhost/GroupSync/backend/api/workspace.php in the browser. Signed out you should see
  `{"success":false,"message":"Please sign in first."}`. A PHP error or blank page means db.php or MySQL is the problem.
