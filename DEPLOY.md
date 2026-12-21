# Deploying Sliced (about 20 minutes, all free)

The app deploys as **one** Render web service: Express serves the API at `/api/...` and the built React app for every other URL. The database is a free MongoDB Atlas cluster.

## 1. MongoDB Atlas (database)
1. Go to https://www.mongodb.com/cloud/atlas/register and sign up (Google login is fine).
2. Create a **free M0 cluster** (any region close to India, e.g. Mumbai `ap-south-1`).
3. **Database Access** → *Add New Database User* → username + password (letters and numbers only is easiest). Role: *Read and write to any database*.
4. **Network Access** → *Add IP Address* → **Allow access from anywhere** (`0.0.0.0/0`). Render's IPs change, so this is needed.
5. **Database** → *Connect* → *Drivers* → copy the string. It looks like
   `mongodb+srv://USER:<db_password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`
6. Replace `<db_password>` with your password and add the database name `sliced` after `.net/`:
   `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/sliced?retryWrites=true&w=majority`

## 2. Test locally in VS Code
```bash
npm run install-all
cp server/.env.example server/.env     # on Windows: copy server\.env.example server\.env
# open server/.env and paste your string after MONGODB_URI=
npm run dev:server      # terminal 1, should print "Connected to MongoDB"
npm run dev:client      # terminal 2, open http://localhost:5173
```

## 3. Push to GitHub
Create a **public** repo called `sliced` on github.com (no README, we already have one), then in the project folder:
```bash
git init
git add .
git commit -m "Sliced: trip expense splitter"
git branch -M main
git remote add origin https://github.com/<your-username>/sliced.git
git push -u origin main
```
`.env` is in `.gitignore`, so your password is NOT uploaded. Double-check that on GitHub.

## 4. Render (hosting)
1. https://render.com → sign up with GitHub.
2. **New → Web Service** → pick the `sliced` repo.
3. Settings:
   - **Language/Runtime:** Node
   - **Root Directory:** leave empty
   - **Build Command:** `npm run build`
   - **Start Command:** `npm start`
   - **Instance type:** Free
4. **Environment Variables** → add `MONGODB_URI` = your Atlas string (and optionally `NODE_VERSION` = `20`).
5. **Create Web Service**. The first build takes 2–4 minutes. When the log says `Connected to MongoDB`, open the `https://sliced-xxxx.onrender.com` link.
6. Check `https://<your-app>.onrender.com/api/health` → `{"ok":true,"db":"connected"}`.

Note: free Render services sleep after 15 minutes idle, so the first visit can take ~50 seconds. Open the link a minute before your interview.

## 5. Paste the links into the README
Edit the "Live demo" and "Video" lines at the top of README.md, commit and push. Render redeploys automatically.
