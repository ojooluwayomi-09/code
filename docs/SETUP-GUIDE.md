# Running Ready 2 Teach on your computer

This guide takes you from a computer with nothing installed to the Ready 2 Teach website running in your browser. It's for Windows and Mac, and no coding experience is needed. You'll copy and paste a few commands, and every one is written out in full.

**Time needed:**
- **The first time:** about 45–60 minutes, mostly downloads.
- **After that:** about 2 minutes to start the app.

**What you need:**
- a computer with at least **8 GB of memory** and **10 GB of free disk space**
- an internet connection
- **administrator rights**, to install programs
- **access to the project on GitHub**, if the repository is private. Ask the project owner to invite your GitHub account, and accept the invitation email.

> **Everything runs only on your computer.** No real emails or text messages are sent, and nothing you create is visible to anyone else. You can't break anything, so try things freely.

---

## Part 1: Install four programs (one time only)

Install them in this order. When an installer asks questions, the default answer is fine every time: just keep pressing **Next** / **Continue**.

### 1. Git: downloads the project
- **Windows:** download from https://git-scm.com/download/win and run the installer.
- **Mac:** open the **Terminal** app (see "Opening a terminal" below), type `git --version` and press Enter. If it's not installed, the Mac offers to install it. Click **Install**.

### 2. Node.js: runs the app
- Go to https://nodejs.org.
- Download the version marked **LTS**. It must be **24 or newer**.
- Run the installer.
- **Windows:** if the installer offers "Automatically install the necessary tools", you can leave that box **unticked**.

### 3. Docker Desktop: runs the database in the background
- Download from https://www.docker.com/products/docker-desktop/ and install it.
- **Windows:**
  - If the installer asks about **WSL 2**, keep it ticked.
  - **Restart the computer** when it asks.
  - After the restart, Docker may show a message about updating WSL. Follow its instructions; usually it's one button or one command.
- **Mac:** choose the download for your chip: **Apple Silicon** (M1/M2/M3/M4) or **Intel**. To check, click the  Apple menu → **About This Mac**.
- **First launch:**
  - Open **Docker Desktop**.
  - Accept the terms. You can skip signing in.
  - Wait until the bottom-left corner says **Engine running**, with a green dot.

### 4. pnpm: installs the project's building blocks
Open a terminal (see the next section) and paste:

```
npm install -g pnpm@10
```

- **Mac:** if you see "permission denied", run `sudo npm install -g pnpm@10` instead. It asks for your Mac password; nothing appears as you type it, which is normal. Press Enter.

### Opening a terminal
A terminal is a window where you type commands. Paste a command, then press **Enter** to run it.

- **Windows:**
  - Click Start, type **PowerShell**, and open **Windows PowerShell**.
  - The first time only, paste this and press Enter, so that pnpm is allowed to run:
    ```
    Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
    ```
    If it asks a question, type `Y` and press Enter.
- **Mac:** press **⌘ Space**, type **Terminal**, and press Enter.

### Check that everything is installed
**Close the terminal and open a new one**, so it notices the new programs. Then run these four commands one by one:

```
git --version
node --version
pnpm --version
docker --version
```

Each one should print a version number:
- **node:** `v24…` or higher
- **pnpm:** `10…`

If any says "not recognized" or "command not found", see [Troubleshooting](#troubleshooting).

---

## Part 2: Download and set up the project (one time only)

### 5. Download the project
In the terminal, go to your Documents folder and download the project. Replace the address with the one the project owner gave you; it's on the GitHub page under the green **Code** button.

```
cd Documents
git clone https://github.com/OWNER/REPOSITORY.git ready2teach
cd ready2teach
```

- **A sign-in window may appear:** if GitHub opens one, sign in with the account that was invited.
- **Windows:** if your Documents folder is synced to OneDrive, use `cd C:\` instead of `cd Documents`. That puts the project at `C:\ready2teach`, because OneDrive syncing slows the app down a lot.

> From now on, **every command must be run inside the `ready2teach` folder**. If you open a new terminal later, first run `cd Documents/ready2teach` (or `cd C:\ready2teach`).

### 6. Install the building blocks
```
pnpm install
```
This downloads everything the app needs. It takes **5–15 minutes** and prints a lot of text. It's finished when you can type again. Yellow "WARN" lines are normal; red "ERR" lines are not (see [Troubleshooting](#troubleshooting)).

### 7. Run the setup
**Make sure Docker Desktop is open and says "Engine running"**, then run:

```
pnpm bootstrap
```

It works through six numbered steps, and you don't need to do anything while it runs:
1. checks your tools
2. creates the settings files
3. starts the database
4. builds shared code
5. creates the database tables
6. loads starter data

It ends with **✓ Setup finished.** If it stops with a **✗** message, the message says what to do.

---

## Part 3: Start the app

### 8. Start it
```
pnpm dev
```

1. **Leave this terminal window open** while you use the app. Closing it stops the app.
2. **Wait** until you see both of these lines. Scroll if needed; they can be a few lines apart.
   ```
   Ready 2 Teach API listening on :4000
   ✓ Ready in …
   ```
   - This takes about **1 minute** on a Mac, and **1–3 minutes** on Windows.
   - If you open the site before that, sign-in shows "Network error". Just wait and try again.

### 9. Open the website
In Chrome, Edge, Safari or Firefox, open **http://localhost:3000**.

Two more addresses are useful while testing:

| Address | What it is |
|---|---|
| http://localhost:3000 | **The Ready 2 Teach website** |
| http://localhost:8035 | **Mailpit**, a pretend mailbox. Every email the app "sends" (confirm your email, reset password, alerts) lands here instead |

---

## Part 4: Try it out

### Create a teacher account
1. Go to http://localhost:3000/sign-in and choose **Create an account**.
2. Enter a made-up email such as `teacher1@test.com` and a password of 8 or more characters. Tick the terms box, then continue.
3. Choose **Teacher**.
4. **Confirm the email:** open **http://localhost:8035** in a new tab, open the "Confirm your email address" message, and click **Confirm email**.
5. **Verify the phone:**
   - Go to **Account → Verify**, or click **Verify now** on the yellow banner.
   - Enter any Nigerian-style number, e.g. `0803 123 4567`, and press **Send code**.
   - No real text message is sent: the code is **shown on the page**. Press **Use this code**, then **Verify**.
6. Fill in the teacher profile.

### Create a school account at the same time
To act as a teacher and a school at once, open a **private window**:
- **Chrome/Edge:** Ctrl+Shift+N, or ⌘+Shift+N on a Mac
- **Safari:** ⌘+Shift+N
- **Firefox:** Ctrl/⌘+Shift+P

Create a second account there with a **different email and a different phone number** (e.g. `school1@test.com` and `0803 765 4321`). Choose **School**, confirm and verify as above, then create the school.

> A confirmed email **and** a verified phone are needed before a teacher can **apply** or a school can **publish a job**. Browsing and building profiles work without them.

### A good first test (about 15 minutes)
1. **School:** post a job, e.g. Mathematics for Senior Secondary in an LGA near the teacher's. Watch the pay guide while you fill it in, then **Publish**.
2. **Teacher:** open **Jobs** (or **Jobs for you** on the dashboard), open the job, and **Apply**.
3. **School:** open the job's candidates. You'll see the teacher and a new-application alert on the 🔔 bell. **Shortlist**, then **Invite to interview**.
4. **Both:** use **Message teacher** / **Message school** to chat. New messages appear within about 5 seconds.
5. **School:** press **Offer interview times** on the candidate page and send a few. **Teacher:** pick one in **My applications** and try **Add to calendar**.
6. **School:** press **Make an offer**. **Teacher:** press **Accept offer** in **My applications**. The application is now **Hired**.
7. Check the 🔔 bell on both accounts, and Mailpit (http://localhost:8035) for the emails.

More detailed walkthroughs of every feature, including teacher document verification, matching and view counters, are in **[TESTING.md](TESTING.md#walkthroughs)**.

### Reviewing documents as an admin (optional)
Document review (`/admin/verification`) is only for admins, and for safety there is no button to become one. To make an account an admin:

1. Leave `pnpm dev` running and open a **second** terminal.
2. Go to the project folder (`cd Documents/ready2teach`) and run the command below, using the email of an account you created:
   ```
   pnpm --filter @r2t/api admin:grant school1@test.com
   ```
3. Sign out and back in with that account, then open http://localhost:3000/admin/verification.

### What's switched off on a test computer
- **"Continue with Google"** is hidden, because it needs Google keys that are only set up for the live site. Use email + password instead.
- **Text messages** are not sent. Phone codes appear on the page, and SMS alerts are only printed in the `pnpm dev` window.
- **Uploaded files** (photos, videos, documents) are stored in the project folder, at `apps/api/.storage`.

---

## Stopping, and starting again later

**To stop:**
1. Click the terminal running `pnpm dev` and press **Ctrl+C**. On a Mac, it's also **Ctrl+C**, not ⌘. If it asks "Terminate batch job?", type `Y` and press Enter.
2. Optionally, stop the database too: run `pnpm infra:down`. Your test data is kept. Or just quit Docker Desktop.

**To start again another day:**
1. Open **Docker Desktop** and wait for **Engine running**.
2. Open a terminal and go to the project folder: `cd Documents/ready2teach`
3. Start the database: `pnpm infra:up`
4. Start the app: `pnpm dev`, then wait for the two "ready" lines as before.

**To get a newer version of the project**, after the owner pushes changes:
```
git pull
pnpm install
pnpm bootstrap
```
Then start with `pnpm dev` as usual.

---

## Troubleshooting

| What you see | What to do |
|---|---|
| `'git'` / `'node'` / `'pnpm'` **is not recognized**, or **command not found** | Close the terminal and open a new one. If it still happens, re-run that program's installer (Part 1), then restart the computer. |
| **"running scripts is disabled on this system"** (Windows) | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, type `Y`, then try again. Or use **Command Prompt** instead of PowerShell: the commands are the same. |
| **"Docker is not running"**, or `error during connect` / `Cannot connect to the Docker daemon` | Open Docker Desktop, wait for **Engine running**, then run the command again. |
| Docker Desktop (Windows) says **WSL needs updating**, or won't start | Open PowerShell and run `wsl --update`, then restart the computer. If it mentions **virtualization**, it has to be switched on in the computer's BIOS settings; ask IT for help. |
| **"port is already allocated"** / **"address already in use"** | Another program is using one of the ports (3000, 4000, 5442, 6389 or 8035). Restarting the computer usually fixes it. If you ran the app before, an old copy may still be running: close every terminal, then try again. |
| **"Network error"** on the sign-in page | The app is still starting. Wait for `Ready 2 Teach API listening on :4000` in the `pnpm dev` window, then refresh the page. If that line never appears, look for red text in that window. |
| The website shows **"This site can't be reached"** | `pnpm dev` isn't running, or isn't ready yet. Check its window. |
| **No confirmation email** | Open **http://localhost:8035** (Mailpit), not your real inbox. Mailpit only works while Docker is running. |
| **"This number is already verified on another account"** | Each number can be verified on only one account. Use a different made-up number, e.g. change the last digit. |
| **Can't apply or publish a job** | That account still needs its email confirmed and its phone verified (the yellow banner says which). |
| `pnpm install` shows red **ERR_PNPM_…** or network errors | Check the internet connection and run `pnpm install` again. It continues where it stopped. |
| **`pnpm bootstrap` stops with ✗** | Read the line after the ✗: it says what's wrong. Fix it, then run `pnpm bootstrap` again (it's safe to repeat). |
| Something else | Take a screenshot of the **whole** terminal window and the browser, and send them to the project owner. |

## Starting completely fresh

To wipe all test accounts and data and start over:

```
docker compose -f infra/docker-compose.yml down -v
pnpm bootstrap
```

`down -v` deletes the database. It only affects this project's test data on your computer.
