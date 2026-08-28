# VisionMark – AI-Powered Face Recognition Attendance Management Platform

[![Frontend Deployed](https://img.shields.io/badge/Frontend-Vercel-black?style=flat-square&logo=vercel)](https://visionmark-hazel.vercel.app/)
[![Backend](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com/)
[![Database](https://img.shields.io/badge/Database-MongoDB%20Atlas-47A248?style=flat-square&logo=mongodb)](https://www.mongodb.com/)
[![Auth](https://img.shields.io/badge/Auth-Clerk-6C47FF?style=flat-square&logo=clerk)](https://clerk.com/)

**VisionMark** is a full-stack, multi-tenant, professor-facing AI attendance management platform. It transforms face-recognition attendance from manual developer scripts into an automated, UI-driven SaaS experience for academic institutions.

---

## 🌟 Key Features

### 1. 🎓 Professor-Centric Architecture
- **Clerk Multi-Tenant Authentication**: Complete data isolation. Each professor independently manages their own courses, students, live attendance sessions, and analytics without cross-tenant exposure.
- **Modern Dark/Light SaaS UI**: Built with React 18, Tailwind CSS, Lucide icons, and Radix UI primitives.

### 2. 📸 4-Step UI Student Enrollment (Zero Developer Training Needed)
- **Direct Web Enrollment**: Professors register students directly from the browser using webcam capture or multi-file upload (5 sample images recommended).
- **Automated Face Quality Validation**: Instant sharpness verification (Laplacian variance), single-face enforcement, and illumination checks before saving.
- **Duplicate Registration Prevention**: Automatically extracts 128-dimensional dlib face embeddings and compares them against the database. If a face already belongs to another registered student, registration is blocked with identity collision details.
- **Instant Vector Embedding Indexing**: No disk-based folder creation or manual `train.py` model retraining required.

### 3. 🎯 Class-Filtered Real-Time Attendance
- **Course & Section Management**: Create courses (e.g. CS301 Database Management Systems), configure sections, and assign student rosters.
- **Class-Filtered Vector Matching**: When attendance starts for CS301, the AI scans incoming webcam frames **exclusively against students enrolled in that specific class** for sub-millisecond recognition speeds and zero cross-class false positives.
- **Live Visual Feedback**: Real-time bounding boxes with green/red status overlays, student names, and calibrated recognition confidence percentages.
- **Duplicate Attendance Prevention**: Unique compound constraints prevent double-marking the same person within a session.
- **Manual Attendance Overrides**: Professors can mark Present, Late, Absent, or Excused with tracked audit trails.

### 4. 📊 Institutional Analytics & Reports
- **Real-Time KPIs**: Total enrolled students, active courses, today's present counts, and institutional attendance rate.
- **Interactive Recharts Visualizations**: 14-day attendance rate trend line chart, present vs. absent pie breakdown, and course-wise performance comparison.
- **Student Insights**: Roster ranking for top attendees and automated low-attendance warnings (<75%).
- **Export Capabilities**: One-click downloadable CSV export and formatted printable institutional reports.

---

## 🏗️ Architecture

```
                                  ┌─────────────────────────┐
                                  │   Clerk Authentication  │
                                  └────────────┬────────────┘
                                               │ JWT / Session
                                               ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                               Professor Web Application                                │
│                     (React 18 + Vite + Tailwind CSS + Recharts)                        │
│                                                                                        │
│  ├── Dashboard (Live KPIs, Today's Classes, Trend Mini-Charts)                         │
│  ├── Student Enrollment Wizard (4 Steps: Details -> Capture -> Validate -> Build)      │
│  ├── Student Roster Management (Profile, Vector Samples Gallery, History)              │
│  ├── Course Section Management (Classes, Rosters, Direct Attendance Launcher)          │
│  ├── Live Attendance Screen (Webcam Feed, Bounding Box Overlay, Realtime Feed)        │
│  ├── Deep Analytics (Trend Charts, Course Comparison, Low Attendance Alerts)           │
│  └── Sensitivity & Privacy Settings (Match & Duplicate Distance Sliders)               │
└──────────────────────────────────────────┬─────────────────────────────────────────────┘
                                           │ REST APIs & WebSockets
                                           ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                          FastAPI Backend & ML Service Engine                           │
│                                                                                        │
│  ├── Multi-Tenant Auth Middleware (Clerk JWT & Tenant Isolation)                       │
│  ├── Face Validation Pipeline (Laplacian Sharpness, Single Face Check)                 │
│  ├── 128-d Vector Embedding Generator (dlib ResNet Architecture)                       │
│  ├── Duplicate Detection Engine (Euclidean Distance Matrix Check)                      │
│  ├── Class-Filtered Recognition Engine (Real-Time Sub-Millisecond Search)              │
│  └── Analytics & Reporting Engine (Aggregated KPIs, Trends, CSV Generator)             │
└──────────────────────────────────────────┬─────────────────────────────────────────────┘
                                           │ Motor Async Driver
                                           ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              MongoDB Database Collections                              │
│                                                                                        │
│  • professors  • classes  • students  • face_samples  • attendance_sessions            │
│  • attendance_records (Unique compound index on session_id + student_id) • audit_logs │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 🚀 Quickstart & Local Setup

### Prerequisites
- Python 3.10+
- Node.js 18+
- MongoDB (local or Atlas free cluster)

### 1. Start ML Backend
```bash
cd face-recognition-attendance/ml-backend
pip install -r requirements.txt
python app.py
```
*API running on `http://localhost:8000` (Docs at `http://localhost:8000/docs`)*

### 2. Start Frontend
```bash
cd face-recognition-attendance/frontend
npm install
npm run dev
```
*Frontend running on `http://localhost:5173`*

### 3. (Optional) Run with Docker Compose
```bash
cd face-recognition-attendance
docker compose up --build -d
```

---

## 🧪 Automated Testing

Run the automated verification suite to validate vector matching, duplicate collision prevention, session deduplication, and analytics:

```bash
cd face-recognition-attendance/ml-backend
python test_system.py
```

---

## ⚙️ Environment Variables

### Backend (`ml-backend/.env`)
```env
HOST=0.0.0.0
PORT=8000
MONGO_URI=mongodb://localhost:27017
MONGO_DB_NAME=visionmark_attendance
CORS_ORIGINS=http://localhost:5173,https://visionmark-hazel.vercel.app
ALLOW_DEV_AUTH=True
FACE_MATCH_THRESHOLD=0.50
DUPLICATE_FACE_THRESHOLD=0.42
MIN_SHARPNESS_SCORE=40.0
```

### Frontend (`frontend/.env`)
```env
VITE_API_URL=http://localhost:8000/api
VITE_WS_URL=ws://localhost:8000/api
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
```

---

## 📄 License
MIT License. Developed for modern universities, schools, and academic faculty.