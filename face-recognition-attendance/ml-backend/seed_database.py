import os
import urllib.request

# Sample open-source face images from Wikipedia / Wikimedia Commons for testing
SAMPLE_FACES = {
    "Sample_Student": [
        "https://upload.wikimedia.org/wikipedia/commons/8/89/Portrait_Placeholder.png",
        "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"
    ],
    "Alex_Test": [
        "https://upload.wikimedia.org/wikipedia/commons/3/34/Elon_Musk_Royal_Society_%28crop2%29.jpg"
    ]
}

def seed_training_data(base_dir="training-images"):
    """
    Ensures training-images has at least 2 distinct person directories
    with sample images so the ML classifier can train properly.
    """
    os.makedirs(base_dir, exist_ok=True)
    existing_persons = [d for d in os.listdir(base_dir) if os.path.isdir(os.path.join(base_dir, d))]

    if len(existing_persons) >= 2:
        print(f"[SEED] Found {len(existing_persons)} existing categories. Seeding skipped.")
        return

    print("[SEED] Less than 2 persons found in dataset. Seeding sample images...")

    for person, urls in SAMPLE_FACES.items():
        person_dir = os.path.join(base_dir, person)
        os.makedirs(person_dir, exist_ok=True)

        for idx, url in enumerate(urls):
            file_path = os.path.join(person_dir, f"sample_{idx + 1}.jpg")
            if not os.path.exists(file_path):
                try:
                    # Download sample face image
                    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
                    with urllib.request.urlopen(req) as response, open(file_path, 'wb') as out_file:
                        out_file.write(response.read())
                    print(f"[SEED] Downloaded sample image for {person} -> {file_path}")
                except Exception as e:
                    print(f"[SEED] Could not download sample image: {e}")

if __name__ == "__main__":
    seed_training_data()