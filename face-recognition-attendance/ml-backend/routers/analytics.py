"""
routers/analytics.py
--------------------
Endpoints for aggregated analytics dashboards, trends, and CSV report export.
"""

import io
import csv
from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Query, Response
from auth import get_current_professor, ProfessorContext
from models import (
    AnalyticsDashboardResponse,
    AnalyticsDashboardKPIs,
    AttendanceTrendPoint,
    ClassAttendanceStat,
    StudentResponse,
)
import database as db

router = APIRouter(prefix="/api/analytics", tags=["Analytics & Reports"])


@router.get("/dashboard", response_model=AnalyticsDashboardResponse)
async def get_dashboard(prof: ProfessorContext = Depends(get_current_professor)):
    kpis_data = await db.get_analytics_kpis(prof.user_id)
    kpis = AnalyticsDashboardKPIs(**kpis_data)

    students = await db.get_students_by_professor(prof.user_id)
    classes = await db.get_classes_by_professor(prof.user_id)
    sessions = await db.get_sessions_by_professor(prof.user_id, limit=50)

    # Calculate 14-day attendance trend
    trend_map: Dict[str, Dict[str, int]] = {}
    today = datetime.utcnow().date()
    for d in range(13, -1, -1):
        day_str = (today - timedelta(days=d)).strftime("%Y-%m-%d")
        trend_map[day_str] = {"present": 0, "total_expected": 0}

    all_records = []
    class_map = {str(c["id"]): c for c in classes}
    for sess in sessions:
        cid = str(sess.get("class_id"))
        cls = class_map.get(cid)
        exp = len(cls.get("student_ids", [])) if cls else 0
        s_date = sess.get("date")

        recs = await db.get_session_records(sess["id"])
        all_records.extend(recs)
        p_count = sum(1 for r in recs if r.get("status") == "present")

        if s_date in trend_map:
            trend_map[s_date]["present"] += p_count
            trend_map[s_date]["total_expected"] += exp

    trends = []
    for d_str, stats in trend_map.items():
        exp = stats["total_expected"]
        p = stats["present"]
        rate = round((p / max(1, exp)) * 100.0, 1) if exp > 0 else (100.0 if p > 0 else 0.0)
        trends.append(AttendanceTrendPoint(
            date=d_str,
            attendance_percentage=min(100.0, rate),
            present=p,
            total_expected=exp,
        ))

    # Status distribution
    present_total = sum(1 for r in all_records if r.get("status") == "present")
    late_total = sum(1 for r in all_records if r.get("status") == "late")
    total_expected_all = sum(len(class_map.get(str(s.get("class_id")), {}).get("student_ids", [])) for s in sessions if s.get("status") == "completed")
    absent_total = max(0, total_expected_all - (present_total + late_total))

    status_distribution = {
        "present": present_total,
        "late": late_total,
        "absent": absent_total,
    }

    # Class stats
    class_stats = []
    for c in classes:
        cid = str(c["id"])
        c_sess = [s for s in sessions if str(s.get("class_id")) == cid and s.get("status") == "completed"]
        c_rate = 0.0
        for sess in c_sess:
            recs = [r for r in all_records if str(r.get("session_id")) == str(sess["id"])]
            p_c = sum(1 for r in recs if r.get("status") == "present")
            if len(c.get("student_ids", [])) > 0:
                c_rate += (p_c / len(c["student_ids"])) * 100.0

        avg_c_rate = round(c_rate / max(1, len(c_sess)), 1) if c_sess else 0.0
        class_stats.append(ClassAttendanceStat(
            class_id=cid,
            class_name=c["name"],
            course_code=c["course_code"],
            section=c.get("section", "Section A"),
            enrolled_count=len(c.get("student_ids", [])),
            sessions_held=len(c_sess),
            avg_attendance_rate=min(100.0, avg_c_rate),
        ))

    # Student ranking
    student_responses = []
    for st in students:
        s_id = str(st["id"])
        st_recs = [r for r in all_records if str(r.get("student_id")) == s_id]
        p_count = sum(1 for r in st_recs if r.get("status") == "present")
        st_cids = [str(x) for x in st.get("class_ids", [])]
        held = sum(1 for s in sessions if str(s.get("class_id")) in st_cids and s.get("status") == "completed")
        rate = round((p_count / max(1, held)) * 100.0, 1) if held > 0 else (100.0 if p_count > 0 else 0.0)

        student_responses.append(StudentResponse(
            id=s_id,
            name=st["name"],
            student_id=st.get("student_id", ""),
            email=st.get("email", ""),
            department=st.get("department", ""),
            class_ids=st_cids,
            class_names=[class_map.get(cid, {}).get("name", "") for cid in st_cids if cid in class_map],
            sample_count=st.get("sample_count", 0),
            status=st.get("status", "active"),
            avatar_url=st.get("avatar_url"),
            total_classes_held=held,
            total_present=p_count,
            attendance_rate=min(100.0, rate),
            created_at=st.get("created_at", ""),
            updated_at=st.get("updated_at"),
        ))

    sorted_students = sorted(student_responses, key=lambda s: s.attendance_rate, reverse=True)
    top_students = sorted_students[:5]
    low_students = sorted([s for s in sorted_students if s.total_classes_held > 0], key=lambda s: s.attendance_rate)[:5]

    recent_sessions_resp = []
    for sess in sessions[:5]:
        from routers.sessions import build_session_response
        recent_sessions_resp.append(await build_session_response(prof.user_id, sess))

    return AnalyticsDashboardResponse(
        kpis=kpis,
        trends=trends,
        status_distribution=status_distribution,
        class_stats=class_stats,
        top_attending_students=top_students,
        low_attending_students=low_students,
        recent_sessions=recent_sessions_resp,
    )


@router.get("/export")
async def export_attendance_csv(
    class_id: Optional[str] = None,
    prof: ProfessorContext = Depends(get_current_professor),
):
    """Exports attendance records to CSV."""
    sessions = await db.get_sessions_by_professor(prof.user_id)
    if class_id:
        sessions = [s for s in sessions if str(s.get("class_id")) == str(class_id)]

    students = await db.get_students_by_professor(prof.user_id)
    student_map = {str(s["id"]): s for s in students}

    classes = await db.get_classes_by_professor(prof.user_id)
    class_map = {str(c["id"]): c for c in classes}

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Date",
        "Course Code",
        "Class Name",
        "Section",
        "Student ID / Roll No",
        "Student Name",
        "Department",
        "Status",
        "Recognition Confidence",
        "Time Marked",
        "Verification Type",
    ])

    for sess in sessions:
        cid = str(sess.get("class_id"))
        cls = class_map.get(cid, {})
        records = await db.get_session_records(sess["id"])
        
        for r in records:
            st = student_map.get(str(r.get("student_id")), {})
            writer.writerow([
                sess.get("date", ""),
                cls.get("course_code", ""),
                cls.get("name", ""),
                cls.get("section", ""),
                st.get("student_id", ""),
                st.get("name", ""),
                st.get("department", ""),
                r.get("status", "present").capitalize(),
                f"{float(r.get('confidence', 100.0)):.1f}%",
                r.get("recognized_at", ""),
                "Manual Override" if r.get("is_manual") else "AI Face Recognized",
            ])

    filename = f"attendance_report_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv"
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


# ---------------------------------------------------------------------------
# Legacy Compatibility Endpoints
# ---------------------------------------------------------------------------
@router.get("/summary")
async def legacy_summary(prof: ProfessorContext = Depends(get_current_professor)):
    kpis = await db.get_analytics_kpis(prof.user_id)
    return {
        "total_registered": kpis["total_students"],
        "present_today": kpis["today_present_count"],
        "absent_today": max(0, kpis["total_students"] - kpis["today_present_count"]),
    }


@router.get("/history")
async def legacy_history(
    limit: int = 50,
    prof: ProfessorContext = Depends(get_current_professor),
):
    sessions = await db.get_sessions_by_professor(prof.user_id, limit=limit)
    students = await db.get_students_by_professor(prof.user_id)
    student_map = {str(s["id"]): s for s in students}

    records = []
    for sess in sessions:
        recs = await db.get_session_records(sess["id"])
        for r in recs:
            st = student_map.get(str(r.get("student_id")), {})
            records.append({
                "person_name": st.get("name", "Student"),
                "timestamp": r.get("recognized_at", sess.get("date")),
                "confidence_score": float(r.get("confidence", 100.0)),
                "status": r.get("status", "present"),
            })
    return {"records": records[:limit]}
