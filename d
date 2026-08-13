"""
predict.py
----------
In-memory face recognition & classification engine.

On startup the trained classifier (models/classifier.pkl) is loaded once and
kept in memory.  The ``FaceRecognizer`` class exposes:

    - reload()            -> hot-reload the classifier after retraining
    - is_loaded           -> bool
    - predict_frame(img)  -> list of detection dicts

Each detection dict has the shape:
    {
        "name": str,
        "confidence": float,          # 0.0 - 1.0
        "box": {"top","right","bottom","left"},
        "is_known": bool
    }

All heavy computation is designed to run inside ``asyncio.to_thread`` so the
FastAPI event loop is never blocked.
"""

import os
import pickle
import threading
import numpy as np
import face_recognition
import cv2

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")
CLASSIFIER_PKL = os.path.join(MODELS_DIR, "classifier.pkl")

# Distance threshold for KNN acceptance (lower = stricter)
DEFAULT_DISTANCE_THRESHOLD = 0.5
# Process frames at this scale for speed (0.25 = quarter resolution)
PROCESSING_SCALE = 0.25


class FaceRecognizer:
    """Thread-safe singleton that holds the classifier in memory."""

    def __init__(self) -> None:
        self._le = None
        self._clf = None
        self._lock = threading.Lock()
        self._loaded = False

    # ------------------------------------------------------------------
    # Loading / reloading
    # ------------------------------------------------------------------
    def load(self) -> bool:
        """Load the classifier from disk into memory."""
        with self._lock:
            if not os.path.isfile(CLASSIFIER_PKL):
                print("[predict] classifier.pkl not found — recognizer idle.")
                self._loaded = False
                return False
            try:
                with open(CLASSIFIER_PKL, "rb") as f:
                    self._le, self._clf = pickle.load(f)
                self._loaded = True
                print(
                    f"[predict] Classifier loaded: "
                    f"{len(self._le.classes_)} classes."
                )
                return True
            except Exception as exc:
                print(f"[predict] Failed to load classifier: {exc}")
                self._loaded = False
                return False

    def reload(self) -> bool:
        """Hot-reload after retraining (called by /api/ml/train)."""
        print("[predict] Reloading classifier...")
        return self.load()

    @property
    def is_loaded(self) -> bool:
        return self._loaded

    # ------------------------------------------------------------------
    # Prediction
    # ------------------------------------------------------------------
    def predict_frame(
        self,
        image: np.ndarray,
        distance_threshold: float = DEFAULT_DISTANCE_THRESHOLD,
    ) -> list[dict]:
        """
        Detect & classify all faces in a single RGB image.

        Args:
            image: RGB numpy array (H, W, 3).
            distance_threshold: max KNN distance to accept a match.

        Returns: list of detection dicts (see module docstring).
        """
        if not self._loaded or self._clf is None:
            return []

        # Downscale for speed
        small = cv2.resize(image, (0, 0), fx=PROCESSING_SCALE, fy=PROCESSING_SCALE)

        # Detect face locations on the small image
        raw_locations = face_recognition.face_locations(small, model="hog")
        if not raw_locations:
            return []

        # Compute encodings
        encodings = face_recognition.face_encodings(small, raw_locations)
        if not encodings:
            return []

        # KNN distances
        try:
            distances, _ = self._clf.kneighbors(encodings, n_neighbors=1)
        except Exception:
            distances = [[[1.0]] for _ in encodings]

        predictions = self._clf.predict(encodings)

        results: list[dict] = []
        for idx, (enc, loc) in enumerate(zip(encodings, raw_locations)):
            dist = distances[0][idx][0]
            is_known = dist <= distance_threshold

            # Convert distance to a confidence-like score:
            #   dist=0  -> confidence 1.0
            #   dist=threshold -> confidence 0.5
            confidence = max(0.0, min(1.0, 1.0 - (dist / (distance_threshold * 2))))

            if is_known:
                label = int(predictions[idx])
                name = self._le.inverse_transform([label])[0]
            else:
                name = "Unknown"

            # Scale bounding box back to original image coordinates
            top, right, bottom, left = loc
            scale = 1.0 / PROCESSING_SCALE
            results.append(
                {
                    "name": str(name).title(),
                    "confidence": round(float(confidence), 4),
                    "box": {
                        "top": int(top * scale),
                        "right": int(right * scale),
                        "bottom": int(bottom * scale),
                        "left": int(left * scale),
                    },
                    "is_known": bool(is_known),
                }
            )

        return results


# ---------------------------------------------------------------------------
# Module-level singleton
# ---------------------------------------------------------------------------
recognizer = FaceRecognizer()


def load_on_startup() -> None:
    """Call once during FastAPI startup."""
    recognizer.load()


def get_recognizer() -> FaceRecognizer:
    return recognizer


if __name__ == "__main__":
    load_on_startup()
    print("Recognizer loaded:", recognizer.is_loaded)