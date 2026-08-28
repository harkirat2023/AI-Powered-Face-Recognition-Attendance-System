# VisionMark - Production Deployment & Architecture Guide

VisionMark is a modern, professor-focused AI Face Recognition Attendance Management SaaS.

---

## 1. Production Architecture Overview

```
Frontend (Vercel) ──HTTPS/WSS──> Backend API & ML Service (Render / Railway / Docker) ──MongoDB Protocol──> MongoDB Atlas
```

- **Frontend**: React 18 + Vite + Tailwind CSS + Recharts + Clerk Auth hosted on **Vercel**.
- **Backend / ML Engine**: FastAPI + Uvicorn + dlib / face-recognition hosted on **Render** / **Railway** / **Docker Container**.
- **Database**: **MongoDB Atlas** (Async Motor driver with indexes and multi-tenant isolation).
- **Authentication**: **Clerk** (Multi-tenant professor identity and session token verification).

---

## 2. Environment Variables Specification

### A. Frontend (`frontend/.env`)
| Variable | Description | Example |
| :--- | :--- | :--- |
| `VITE_API_URL` | Backend REST API base URL | `https://visionmark-backend.onrender.com/api` |
| `VITE_WS_URL` | WebSocket streaming base URL | `wss://visionmark-backend.onrender.com/api` |
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk publishable key | `pk_test_...` |

### B. Backend (`ml-backend/.env`)
| Variable | Description | Example |
| :--- | :--- | :--- |
| `HOST` | Server bind host | `0.0.0.0` |
| `PORT` | Server bind port | `8000` |
| `MONGO_URI` | MongoDB Atlas / local connection string | `mongodb+srv://user:pass@cluster.mongodb.net/?retryWrites=true&w=majority` |
| `MONGO_DB_NAME` | Database name | `visionmark_attendance` |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | `https://visionmark-hazel.vercel.app,http://localhost:5173` |
| `CLERK_SECRET_KEY` | Clerk secret backend key | `sk_test_...` |
| `CLERK_PUBLISHABLE_KEY` | Clerk publishable key | `pk_test_...` |
| `ALLOW_DEV_AUTH` | Allow dev professor accounts for local testing | `True` |
| `FACE_MATCH_THRESHOLD` | Max Euclidean distance for face match | `0.50` |
| `DUPLICATE_FACE_THRESHOLD` | Max distance for duplicate detection alert | `0.42` |
| `MIN_SHARPNESS_SCORE` | Laplacian variance blur cutoff score | `40.0` |

---

## 3. Local Development Setup

### Running Backend:
```bash
cd face-recognition-attendance/ml-backend
pip install -r requirements.txt
python app.py
```
Backend API will be accessible at: `http://localhost:8000`
API Interactive Docs: `http://localhost:8000/docs`

### Running Frontend:
```bash
cd face-recognition-attendance/frontend
npm install
npm run dev
```
Frontend will be accessible at: `http://localhost:5173`

---

## 4. Docker Deployment

From `face-recognition-attendance/`:
```bash
docker compose up --build -d
```

Services started:
- `frontend`: `http://localhost:5173`
- `backend`: `http://localhost:8000`
- `mongo`: `mongodb://localhost:27017`

---

## 5. Deploying to Vercel (Frontend)

1. Connect GitHub repository to Vercel.
2. Set Framework Preset to **Vite**.
3. Set Root Directory to `face-recognition-attendance/frontend`.
4. Configure Environment Variables in Vercel Dashboard:
   - `VITE_API_URL=https://your-backend.onrender.com/api`
   - `VITE_WS_URL=wss://your-backend.onrender.com/api`
   - `VITE_CLERK_PUBLISHABLE_KEY=pk_test_...`
5. Click **Deploy**.

---

## 6. Deploying to Render / Railway (Backend)

1. Create a **Web Service** on Render pointing to `face-recognition-attendance/ml-backend`.
2. Build Command:
   ```bash
   pip install -r requirements.txt
   ```
3. Start Command:
   ```bash
   uvicorn app:app --host 0.0.0.0 --port $PORT
   ```
4. Set Environment Variables:
   - `PYTHON_VERSION=3.11.9` (Important: pins Python to stable 3.11.9 so prebuilt wheels install without compilation errors)
   - `MONGO_URI=mongodb+srv://...`
   - `CORS_ORIGINS=https://your-vercel-app.vercel.app`
   - `CLERK_SECRET_KEY=sk_test_...`
   - `ALLOW_DEV_AUTH=False`
