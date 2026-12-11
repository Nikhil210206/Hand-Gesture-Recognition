"""
Hand Gesture Recognition - web app (Flask)

Run:   python app.py
Open:  http://127.0.0.1:5000

The page lets you upload (or take) a photo of a hand. Two CNNs, both trained
from scratch in train_model.ipynb, work in two steps:
  1. hand check CNN  -> is there a hand at all?
  2. gesture CNN     -> which of the 19 gestures is it?
(They share the same conv layers, so the app joins them and runs those layers once.)

The page also has a live camera mode: it sends the square from the webcam a few
times a second to /predict-live and uses the answer to control a pretend TV.
"""
import base64
import io
import json
import os

# TensorFlow's "oneDNN" speed-up helps with big batches (training) but makes ONE picture
# at a time very slow on this CPU (0.9 s instead of 0.05 s). The app checks one picture
# at a time, so we switch it off. This must be set BEFORE TensorFlow is imported.
os.environ["TF_ENABLE_ONEDNN_OPTS"] = "0"

import numpy as np
from flask import Flask, jsonify, render_template, request
from PIL import Image, ImageOps
from tensorflow import keras

# ---------------------------------------------------------------- settings
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "model", "gesture_cnn.keras")
CLASSES_PATH = os.path.join(BASE_DIR, "model", "class_names.json")
HAND_MODEL_PATH = os.path.join(BASE_DIR, "model", "hand_check.keras")
HAND_INFO_PATH = os.path.join(BASE_DIR, "model", "hand_check_info.json")

ALLOWED_TYPES = {"png", "jpg", "jpeg", "webp", "bmp"}
MAX_UPLOAD_MB = 8
MIN_CONFIDENCE = 0.70          # below this, the app says it is not sure
# Why 70%? On the validation set it warns on only 0.7% of correct answers,
# but on 33% of wrong answers (50% would catch only 6% of the wrong answers).

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_MB * 1024 * 1024

# ---------------------------------------------------------------- load the models ONCE at startup
model = keras.models.load_model(MODEL_PATH)               # gesture CNN
hand_model = keras.models.load_model(HAND_MODEL_PATH)     # hand check (is there a hand?)
with open(HAND_INFO_PATH) as f:
    HAND_THRESHOLD = json.load(f)["threshold"]            # chosen on the validation set in the notebook
with open(CLASSES_PATH, encoding="utf-8") as f:
    class_info = json.load(f)
IMG_SIZE = class_info["img_size"]          # 96
CLASSES = class_info["classes"]            # list of {"key", "name", "emoji"}, in the model's output order

# ---------------------------------------------------------------- join the two models (for speed)
# The hand check model = a frozen copy of the gesture CNN's conv part + a small "hand or not" head
# (see the notebook, part 4). So both models start with the SAME conv layers and the same weights.
# Instead of running those conv layers twice per picture, we build ONE model with two answers:
#
#   picture -> conv layers (once) -> [hand check head -> "is it a hand?"]
#                                  -> [gesture head    -> "which of the 19 gestures?"]
#
# The answers are exactly the same as running the two models one after the other.
features = model.get_layer("global_average_pooling2d").output              # the 256 numbers after the conv part
hand_answer = hand_model.get_layer("hand_check_head")(features)
both_model = keras.Model(model.inputs, [hand_answer, model.outputs[0]])

# predict_on_batch runs the model as one compiled TensorFlow graph. That needs about a third of the
# CPU work of calling the model layer by layer (important on the small free server). The first call
# builds the graph (about 0.2 s), so we do it once now instead of during the first visitor's request.
both_model.predict_on_batch(np.zeros((1, IMG_SIZE, IMG_SIZE, 3), dtype="float32"))
print(f"Models loaded: {len(CLASSES)} gestures, image size {IMG_SIZE} x {IMG_SIZE}, hand threshold {HAND_THRESHOLD}")


# ---------------------------------------------------------------- helper functions
def prepare_image(img):
    """Same steps as in training: RGB -> pad to a black square -> resize to IMG_SIZE."""
    img = img.convert("RGB")
    side = max(img.size)
    square = Image.new("RGB", (side, side), (0, 0, 0))                # black square
    square.paste(img, ((side - img.width) // 2, (side - img.height) // 2))
    square = square.resize((IMG_SIZE, IMG_SIZE))
    array = np.asarray(square, dtype="float32")                       # pixel values 0..255
    return array[np.newaxis]                                          # shape (1, 96, 96, 3)


def image_to_base64(img):
    """Small JPEG copy of the uploaded picture, to show it on the page (nothing is saved to disk)."""
    preview = img.convert("RGB")
    preview.thumbnail((500, 500))
    buffer = io.BytesIO()
    preview.save(buffer, format="JPEG", quality=85)
    return base64.b64encode(buffer.getvalue()).decode("ascii")


def classify(img):
    """Runs the two steps on one picture.
    Returns None when there is no hand, otherwise the 3 most likely gestures."""
    x = prepare_image(img)
    hand_output, gesture_output = both_model.predict_on_batch(x)     # both answers in one go

    # step one: is there a hand at all?
    hand_probability = float(hand_output[0][0])
    if hand_probability < HAND_THRESHOLD:
        return None

    # step two: which gesture?
    probabilities = gesture_output[0]
    top3 = np.argsort(probabilities)[::-1][:3]     # the 3 most likely gestures

    results = []
    for i in top3:
        results.append({
            "key": CLASSES[i]["key"],
            "name": CLASSES[i]["name"],
            "emoji": CLASSES[i]["emoji"],
            "percent": round(float(probabilities[i]) * 100, 1),
        })
    return results


def is_allowed(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_TYPES


# ---------------------------------------------------------------- pages
@app.route("/")
def index():
    return render_template("index.html")


@app.route("/predict", methods=["POST"])
def predict():
    file = request.files.get("image")

    # 1. check the upload
    if file is None or file.filename == "":
        return render_template("index.html", error="Please choose an image first.")
    if not is_allowed(file.filename):
        return render_template("index.html", error="Please upload a PNG, JPG, JPEG, WEBP or BMP image.")
    try:
        img = Image.open(file.stream)
        img.load()                                # read the whole file now, so a broken file is caught here
        img = ImageOps.exif_transpose(img)        # fixes phone photos that are stored sideways
    except Exception:
        return render_template("index.html", error="Sorry, this file could not be read as an image.")

    # 2. run the two CNNs
    results = classify(img)
    if results is None:
        return render_template("index.html", no_hand=True, image_data=image_to_base64(img))

    # 3. show the result page
    return render_template(
        "index.html",
        best=results[0],
        top3=results,
        not_sure=results[0]["percent"] < MIN_CONFIDENCE * 100,
        image_data=image_to_base64(img),
    )


@app.route("/predict-live", methods=["POST"])
def predict_live():
    """Live camera mode: the page sends one camera square and gets a short JSON answer back."""
    file = request.files.get("image")
    if file is None:
        return jsonify(error="No image was sent."), 400
    try:
        img = Image.open(file.stream)
        img.load()                                # read the whole file now, so a broken file is caught here
    except Exception:
        return jsonify(error="The image could not be read."), 400

    results = classify(img)
    if results is None:
        return jsonify(hand=False)

    best = results[0]
    return jsonify(
        hand=True,
        key=best["key"],
        name=best["name"],
        emoji=best["emoji"],
        percent=best["percent"],
        sure=best["percent"] >= MIN_CONFIDENCE * 100,
    )


@app.errorhandler(413)
def file_too_big(error):
    return render_template("index.html", error=f"The file is too big. The limit is {MAX_UPLOAD_MB} MB."), 413


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
