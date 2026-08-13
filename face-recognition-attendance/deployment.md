# Deployment Guide

This repository includes a Docker setup for local deployment and deploy-ready configuration for Vercel + Render.

## 1. Local Docker deployment

From the project root (`face-recognition-attendance`):

```bash
docker compose up --build -d
```

Then open:
- Frontend: http://localhost:5173
- Backend docs: http://localhost:8000/docs
- MongoDB: mongodb://localhost:27017

To stop:

```bash
docker compose down -v
```

### Docker notes
- `frontend/Dockerfile` builds the Vite app and serves it with Nginx.
- `ml-backend/Dockerfile` runs the FastAPI app with Uvicorn.
- `docker-compose.yml` wires frontend, backend, and MongoDB together.
- If you build the frontend against a local backend, use these env values:
  - `VITE_API_URL=http://localhost:8000/api`
  - `VITE_WS_URL=ws://localhost:8000/ws`

## 2. Deploy frontend to Vercel

1. Push the `frontend` folder to GitHub as its own repo, or connect the project root as a monorepo if your Vercel project has a root that includes `frontend`.
2. In Vercel project settings, set the framework as Vite.
3. Set the root directory to `frontend` if you deploy from the monorepo.
4. Add these environment variables:

```env
VITE_API_URL=https://your-render-backend.onrender.com/api
VITE_WS_URL=wss://your-render-backend.onrender.com/ws
```

5. Deploy the project.
6. After deployment, verify:
   - frontend loads without CORS errors
   - the app can reach `https://your-render-backend.onrender.com/api/...`
   - WebSocket connection opens at `wss://your-render-backend.onrender.com/ws/recognize`

Important:
- Do not hardcode `http://localhost:8000` in production frontend code.
- The app is already configured to read `VITE_API_URL` and `VITE_WS_URL`.

## 3. Deploy backend to Render

1. Push the `ml-backend` folder to GitHub.
2. In Render, create a new Web Service.
3. Connect the GitHub repo and select the backend folder.
4. Set the build command:

```bash
pip install -r requirements.txt
```

5. Set the start command:

```bash
uvicorn app:app --host 0.0.0.0 --port 10000
```

6. Add these environment variables:

```env
MONGO_URI=mongodb+srv://YOUR_USER:YOUR_PASSWORD@YOUR_CLUSTER.mongodb.net/face_attendance?retryWrites=true&w=majority
MONGO_DB_NAME=face_attendance
CORS_ORIGINS=https://your-vercel-app.vercel.app,http://localhost:5173
```

7. Deploy.

### Render-specific warnings
- Render uses port `10000` at runtime, so the app must bind to `0.0.0.0` and `10000`.
- If you use a MongoDB Atlas cluster, make sure the IP is whitelisted.
- WebSockets on Render work only when the service is configured as a Web Service and the app binds correctly.
- If the app fails to start, check the Render logs for missing `app.py` or import errors.

## 4. Common errors and fixes

### Error: fetch to localhost in production
Cause:
- Frontend still points to `http://localhost:8000` or `window.location.hostname:8000`

Fix:
- Set `VITE_API_URL` and `VITE_WS_URL` in Vercel.
- Use the Render backend URL, not localhost.

### Error: WebSocket connection closes immediately
Cause:
- Frontend tries to connect to the wrong WS URL or Render does not support the socket.

Fix:
- Set `VITE_WS_URL=wss://your-render-backend.onrender.com/ws`
- Ensure the backend exposes a `/ws/recognize` endpoint and is running on 0.0.0.0:10000.

### Error: CORS blocked
Cause:
- Backend allows only localhost but frontend is on Vercel.

Fix:
- Add the Vercel domain to `CORS_ORIGINS` in the Render backend env:

```env
CORS_ORIGINS=https://your-vercel-app.vercel.app
```

### Error: app not found on Render
Cause:
- The backend entry file is not named `app.py` or the app object is not named `app`.

Fix:
- Ensure the backend repo contains `app.py` and the export is:

```python
app = FastAPI()
```

## 5. Recommended production URLs

- Frontend: `https://your-vercel-app.vercel.app`
- Backend: `https://your-render-backend.onrender.com`
- API endpoints: `https://your-render-backend.onrender.com/api/...`
- WebSocket endpoint: `wss://your-render-backend.onrender.com/ws/recognize`

## 6. Final verification checklist

Before calling deployment successful, verify all of these:

- [ ] Vercel frontend loads without blank page
- [ ] Backend has a live Render URL
- [ ] `https://your-render-backend.onrender.com/docs` loads
- [ ] `VITE_API_URL` points to the Render backend
- [ ] `VITE_WS_URL` points to the Render backend websocket URL
- [ ] MongoDB Atlas or local MongoDB is reachable from Render
- [ ] Face registration works from the frontend
- [ ] Attendance scanning can open the websocket and mark attendance
- [ ] CSV export call succeeds

## 7. Optional: production `vercel.json`

If you need custom routing in Vercel, add this file in the frontend project root:

```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

## 8. Optional: start command for backend if using Gunicorn

If Render supports it, you can also use:

```bash
gunicorn app:app --workers 2 --worker-class uvicorn.workers.UvicornWorker --bind 0.0.0.0:10000
```

Install `gunicorn` if required:

```bash
pip install gunicorn
```

## 9. Minimal backend environment example

```env
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/face_attendance?retryWrites=true&w=majority
MONGO_DB_NAME=face_attendance
CORS_ORIGINS=https://your-vercel-app.vercel.app
```

## 10. Minimal frontend environment example

```env
VITE_API_URL=https://your-render-backend.onrender.com/api
VITE_WS_URL=wss://your-render-backend.onrender.com/ws
```

This is the correct pattern for production deployment without localhost errors.
