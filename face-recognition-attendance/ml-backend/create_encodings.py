"""
create_encodings.py
-------------------
Extracts 128-d face embeddings from the training-images/ dataset (grouped by
person name) and persists them to:
    - models/encoded-images-data.csv   (human-readable CSV)
    - models/labels.pkl                (LabelEncoder pickle)

This module is designed to be imported by app.py and executed in a worker
thread via asyncio.to_thread to avoid blocking the FastAPI event loop.
"""

import os
import pickle
import numpy as np
import pandas as pd
import face_recognition
from sklearn.preprocessing import LabelEncoder

# ---------------------------------------------------------------------------
# Paths (relative to the ml-backend directory)
# ---------------------------------------------------------------------------
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TRAINING_DIR = os.path.join(BASE_DIR, "training-images")
MODELS_DIR = os.path.join(BASE_DIR, "models")
ENCODING_CSV = os.path.join(MODELS_DIR, "encoded-images-data.csv")
LABELS_PKL = os.path.join(MODELS_DIR, "labels.pkl")

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


def _ensure_dirs() -> None:
    os.makedirs(MODELS_DIR, exist_ok=True)
    os.makedirs(TRAINING_DIR, exist_ok=True)


def _get_person_folders() -> list[str]:
    """Return subdirectory names inside training-images/ (each = one person)."""
    if not os.path.isdir(TRAINING_DIR):
        return []
    return [
        d
        for d in os.listdir(TRAINING_DIR)
        if os.path.isdir(os.path.join(TRAINING_DIR, d))
    ]


def _list_images(folder: str) -> list[str]:
    files = []
    for f in os.listdir(folder):
        _, ext = os.path.splitext(f)
        if ext.lower() in IMAGE_EXTS:
            files.append(os.path.join(folder, f))
    return files


def create_encodings() -> dict:
    """
    Walk training-images/<person_name>/, compute 128-d encodings, and save
    to CSV + labels.pkl.

    Returns a summary dict: {success, encodings_created, classes, message}
    """
    _ensure_dirs()

    labels = _get_person_folders()
    if not labels:
        return {
            "success": False,
            "encodings_created": 0,
            "classes": 0,
            "message": "No person folders found in training-images/. "
            "Create subfolders named after each person and add photos.",
        }

    le = LabelEncoder().fit(labels)
    labels_num = le.transform(labels)

    dataset_rows = []
    encodings_created = 0

    for person_folder_name, label_num in zip(labels, labels_num):
        folder_path = os.path.join(TRAINING_DIR, person_folder_name)
        image_paths = _list_images(folder_path)

        if not image_paths:
            print(f"[create_encodings] No images found for '{person_folder_name}'")
            continue

        for img_path in image_paths:
            try:
                image = face_recognition.load_image_file(img_path)
                encs = face_recognition.face_encodings(image)

                if len(encs) == 0:
                    print(f"[create_encodings] No face found in {img_path}. Skipping.")
                    continue
                if len(encs) > 1:
                    print(
                        f"[create_encodings] Multiple faces in {img_path}. "
                        "Using the first face."
                    )

                encoding = encs[0]
                # Row = [128 features ..., label]
                row = np.append(encoding, label_num)
                dataset_rows.append(row)
                encodings_created += 1
                print(f"[create_encodings] Encoded {img_path} -> '{person_folder_name}'")
            except Exception as exc:
                print(f"[create_encodings] Error processing {img_path}: {exc}")

    if encodings_created == 0:
        return {
            "success": False,
            "encodings_created": 0,
            "classes": len(labels),
            "message": "No faces were detected in any training image.",
        }

    df = pd.DataFrame(dataset_rows)

    # Backup existing CSV
    if os.path.isfile(ENCODING_CSV):
        backup = ENCODING_CSV + ".bak"
        if os.path.isfile(backup):
            os.remove(backup)
        os.rename(ENCODING_CSV, backup)

    df.to_csv(ENCODING_CSV, index=False)

    with open(LABELS_PKL, "wb") as f:
        pickle.dump(le, f)

    return {
        "success": True,
        "encodings_created": encodings_created,
        "classes": len(labels),
        "message": f"Created {encodings_created} encodings across {len(labels)} people.",
    }


if __name__ == "__main__":
    result = create_encodings()
    print(result)