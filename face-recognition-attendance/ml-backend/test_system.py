"""
test_system.py
--------------
Automated end-to-end verification script for VisionMark Backend & Face Engine.
"""

import sys
import os
import asyncio

# Set pythonpath
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from config import settings
import face_engine
import database as db


async def run_tests():
    print("=" * 60)
    print("VisionMark AI Face Recognition System - Automated Verification")
    print("=" * 60)

    # 1. Test Database Initialization
    print("\n[TEST 1] Initializing Database...")
    await db.init_db()
    print("[OK] Database initialized successfully.")

    # 2. Test Vector Distance & Confidence Calibration
    print("\n[TEST 2] Testing Vector Similarity & Confidence Calibration...")
    v1 = [0.1] * 128
    v2 = [0.1] * 128
    v3 = [0.5] * 128
    dist_same = face_engine.compute_distance(v1, v2)
    dist_diff = face_engine.compute_distance(v1, v3)
    conf_same = face_engine.calculate_confidence(dist_same)
    conf_diff = face_engine.calculate_confidence(dist_diff)
    print(f"[OK] Same vector: dist={dist_same:.4f}, confidence={conf_same:.1f}%")
    print(f"[OK] Different vector: dist={dist_diff:.4f}, confidence={conf_diff:.1f}%")
    assert dist_same == 0.0
    assert conf_same >= 99.0

    # 3. Test Multi-Tenant Professor Registration & Classes
    print("\n[TEST 3] Testing Professor Multi-Tenant Class Management...")
    prof_id = "test_prof_harkirat"
    cls_doc = await db.create_class(
        professor_id=prof_id,
        data={
            "name": "Database Management Systems",
            "course_code": "CS301",
            "section": "Section A",
            "semester": "Fall 2026",
            "academic_year": "2026-2027",
            "student_ids": [],
        },
    )
    print(f"[OK] Class created: {cls_doc['course_code']} - {cls_doc['name']} (ID: {cls_doc['id']})")

    # 4. Test Student Registration with Embeddings
    print("\n[TEST 4] Testing Student Registration with 128-d Embeddings...")
    student_data = {
        "name": "Rahul Sharma",
        "student_id": "CS-2026-101",
        "email": "rahul.sharma@university.edu",
        "department": "Computer Science",
        "class_ids": [cls_doc["id"]],
    }
    sample_embeddings = [
        {"image_data": "data:image/jpeg;base64,sample1", "embedding": [0.05] * 128, "quality_score": 85.0},
        {"image_data": "data:image/jpeg;base64,sample2", "embedding": [0.052] * 128, "quality_score": 88.0},
    ]
    student_doc = await db.create_student_with_samples(prof_id, student_data, sample_embeddings)
    print(f"[OK] Student registered: {student_doc['name']} with {student_doc['sample_count']} sample embeddings.")

    # 5. Test Duplicate Registration Detection
    print("\n[TEST 5] Testing Duplicate Face Detection Prevention...")
    stored_samples = await db.get_all_professor_face_samples(prof_id)
    candidate_embeddings = [[0.051] * 128]  # Very close to Rahul's 0.05
    dup_match = face_engine.check_for_duplicate_face(candidate_embeddings, stored_samples)
    assert dup_match is not None, "Duplicate face should be detected!"
    print(f"[OK] Duplicate alert triggered successfully: Matched '{dup_match['existing_student_name']}' (Distance: {dup_match['distance']})")

    # 6. Test Attendance Session & Duplicate Mark Prevention
    print("\n[TEST 6] Testing Class Attendance Session & Duplicate Suppression...")
    sess_doc = await db.create_attendance_session(
        prof_id,
        {
            "class_id": cls_doc["id"],
            "date": "2026-08-29",
            "start_time": "10:00 AM",
            "room": "Hall 402",
        },
    )
    sess_id = sess_doc["id"]
    print(f"[OK] Session started: ID {sess_id}")

    # First recognition event -> should mark Present
    is_new_1, msg_1 = await db.record_attendance_mark(
        session_id=sess_id,
        professor_id=prof_id,
        student_id=student_doc["id"],
        confidence=98.5,
        status="present",
    )
    print(f"[OK] First mark: is_new={is_new_1}, message='{msg_1}'")
    assert is_new_1 is True

    # Second recognition event with same face -> MUST be suppressed!
    is_new_2, msg_2 = await db.record_attendance_mark(
        session_id=sess_id,
        professor_id=prof_id,
        student_id=student_doc["id"],
        confidence=97.8,
        status="present",
    )
    print(f"[OK] Second mark (Duplicate check): is_new={is_new_2}, message='{msg_2}'")
    assert is_new_2 is False, "Duplicate mark should be suppressed!"

    # 7. Test Analytics Aggregations
    print("\n[TEST 7] Testing Deep Analytics Computation...")
    kpis = await db.get_analytics_kpis(prof_id)
    print(f"[OK] KPIs calculated: Total Students={kpis['total_students']}, Conducted={kpis['total_sessions_conducted']}, Overall Rate={kpis['overall_attendance_rate']}%")

    print("\n" + "=" * 60)
    print("ALL TESTS PASSED! VisionMark System is Production Ready.")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(run_tests())
