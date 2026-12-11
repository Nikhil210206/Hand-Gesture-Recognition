# Hand Gesture Recognition using a CNN built from scratch

Samsung mini project. A convolutional neural network (CNN), designed and trained **from scratch** (random starting weights, no pretrained model), recognises **19 hand gestures** in a photo. A small Flask web page lets you upload or take a photo, mark the hand, press **Predict** and see the result.

**Result: 98.35% accuracy on the test set, which contains only people the model never saw during training.**

**Live website:** https://hand-gesture-recognition-tqmh.onrender.com (Render free plan, see "Online version" below)

---

## Contents
1. [Samsung rules: where each one is met](#1-samsung-rules-where-each-one-is-met)
2. [Dataset](#2-dataset)
3. [Project files](#3-project-files)
4. [How to run it](#4-how-to-run-it)
5. [How it works](#5-how-it-works)
6. [Results](#6-results)
7. [Limitations (honest)](#7-limitations-honest)
8. [Credits](#8-credits)

---

## 1. Samsung rules: where each one is met

| Rule | Where |
|---|---|
| CNN built from scratch (own design, random start, Keras allowed, no pretrained model) | `train_model.ipynb`, section 10 (`build_cnn`) |
| Public dataset with at least 1,000 images | HaGRID sample: 31,833 photos, 38,884 hands |
| Web page with a heading, image upload, Predict button and the output | `app.py`, `templates/index.html`, `static/` |
| Good accuracy, reported honestly | 98.35% on unseen people (section 6 below) |
| Saved model, notebook, README, sample images | `model/`, `train_model.ipynb`, this file, `sample_images/` |

---

## 2. Dataset

- **HaGRID** (HAnd Gesture Recognition Image Dataset), the 30k sample at 384p on Kaggle: [`innominate817/hagrid-sample-30k-384p`](https://www.kaggle.com/datasets/innominate817/hagrid-sample-30k-384p). Licence: CC BY-SA 4.0.
- 31,833 photos of **7,973 different people**, with a box around every hand and a gesture label for every box.
- 38,884 hands in total (7,051 photos show two hands).
- **19 classes:** call, dislike, fist, four, like, mute, no_gesture, ok, one, palm, peace, peace_inverted, rock, stop, stop_inverted, three, three2, two_up, two_up_inverted.
  - `no_gesture` means *a hand that is not making a gesture* (usually the second hand in the photo). It has about 7,050 hands; every other class has about 1,730 to 1,855.
- The notebook downloads the dataset by itself with `kagglehub` (about 820 MB, no Kaggle login was needed). It is stored in `data/`, which is not uploaded to git.

---

## 3. Project files

```
train_model.ipynb      the whole machine-learning work, with explanations and saved outputs
app.py                 Flask web app
templates/index.html   the web page
static/style.css       page design
static/app.js          page logic: choose / take a photo, drag a square around the hand
model/                 the trained models (see below)
sample_images/         38 hand photos from the test set (2 per gesture) to try in the app
requirements.txt       Python packages with the exact versions used
README.md              this file
data/                  dataset and cached crops (created by the notebook, not in git)
```

**Files in `model/`**

| File | What it is |
|---|---|
| `gesture_cnn.keras` | the gesture CNN, Keras format (**used by the app**) |
| `gesture_cnn.h5` | the same model, older HDF5 format |
| `gesture_cnn.weights.h5` | only the weights |
| `model_architecture.json` | only the layer design |
| `saved_model/` | TensorFlow SavedModel (for TF Serving) |
| `gesture_cnn.tflite` | TensorFlow Lite (for phones, for example Galaxy devices) |
| `gesture_cnn.onnx` | ONNX (for other frameworks) |
| `class_names.json` | the 19 classes in the model's output order, with display names and emojis |
| `hand_check.keras` + `hand_check_info.json` | the "is there a hand?" check and its threshold (section 5.5) |
| `best_model.keras` | training checkpoint (with optimizer state) that the notebook loads |
| `training_log.csv`, `train_info.json` | training history and training time |

The notebook checks that all formats give the same predictions (largest difference 0.0000001).

---

## 4. How to run it

Tested on Windows 11 with Anaconda Python 3.13, CPU only (no GPU).

**1. Install the packages** (from the project folder):

```
pip install -r requirements.txt
pip install tf2onnx==1.17.0 --no-deps
```

`tf2onnx` is installed with `--no-deps` so it does not change the `protobuf` version that TensorFlow needs. It is only needed for the ONNX export in the notebook.

**2. Start the web app** (needs only the files in `model/`, not the dataset):

```
python app.py
```

Open **http://127.0.0.1:5000** in a browser. Stop the app with Ctrl+C.

**3. Using the page**
1. Click **Choose photo**, or **Take photo** to use the webcam. On a phone, **🔄 Switch camera** swaps between the front (selfie) and rear camera.
2. **Drag a square around the hand.** This is optional, but it helps a lot when the hand is small in the photo.
3. Click **Predict**. The page shows the gesture, how confident the model is, and its top 3 guesses.

You can try the photos in `sample_images/` (no square needed, they are already cropped).

**Live TV control (real-life demo):** scroll down to **03 — Live TV control** and click **Start live camera**. Hold your hand inside the red square so that it **fills the square** (fingers nearly touching the edges). Use the **Square size** slider to make the square fit your hand at your distance from the camera. Keep a gesture still for a moment (about 1 second on your computer, about 4 seconds on the free online version, which answers only about once a second; take the hand away for about 3 seconds before repeating the same gesture). A line under the camera says what is happening ("Hold it...", "Done", "Not sure", "The TV is off"). On a phone the TV is shown right under the camera, and **🔄 Switch camera** (shown only on devices with 2 cameras) swaps to the rear camera, so you can point the phone at someone else's hand. The front camera is shown mirrored like a selfie; the rear camera is not. A pretend TV on the page reacts:

| Gesture | TV action |
|---|---|
| 👍 Like / 👎 Dislike | Volume up / down |
| 🤫 Mute | Mute / unmute |
| ✋ Stop / 🖐️ Palm | Pause / play |
| ☝️ One, ✌️ Peace, 3️⃣ Three, 4️⃣ Four | Channel 1, 2, 3, 4 |
| ✊ Fist | TV on / off |

Each action happens once per gesture, even if you keep holding it. To do it again (for example volume up twice), take the hand away (or show another gesture) for about a second, then show it again.

**4. Re-run the notebook (optional)**

```
jupyter notebook train_model.ipynb
```

Run all cells. The first run downloads the dataset and cuts out the hands (a few minutes). Because the trained model is already saved, the notebook **loads it instead of training again**, so a full run takes about 2 minutes. To train again from zero, set `RETRAIN = True` in the settings cell (about 2 hours on a CPU).

**5. Online version (Render)**

The same app runs at **https://hand-gesture-recognition-tqmh.onrender.com**. It is a Render "web service" on the **free plan**, connected to this GitHub repo: every `git push` to `main` deploys again automatically.

| Setting | Value |
|---|---|
| Build command | `pip install flask==3.1.2 tensorflow==2.22.0 keras==3.15.1 numpy==2.3.5 pillow==12.0.0 gunicorn==23.0.0` (only what the app needs, not the notebook tools) |
| Start command | `gunicorn app:app --workers 1 --threads 4 --timeout 120 --bind 0.0.0.0:$PORT` (gunicorn is a proper web server; `python app.py` is only for your own computer) |
| Environment | `PYTHON_VERSION=3.13.9`, `MALLOC_ARENA_MAX=2` (uses less memory), `TF_CPP_MIN_LOG_LEVEL=2` (fewer TensorFlow messages), `TF_NUM_INTRAOP_THREADS=1`, `TF_NUM_INTEROP_THREADS=1`, `OMP_NUM_THREADS=1` (see below) |

**Keeping it awake.** The free plan puts the app to sleep after 15 minutes without visitors, and waking up takes about a minute. `.github/workflows/keep-awake.yml` is a small GitHub Actions job that opens the home page every 10 minutes (free for a public repo), so the site stays awake. Render's free plan gives 750 hours a month, enough for one app running all the time.

**Why the three "threads" settings matter.** Without them, every prediction on Render got stuck and never answered: TensorFlow saw the big server's many CPU cores and started many threads, but the free plan only gives the app a small slice of one core. Telling TensorFlow to use one thread fixed it.

**Measured on the website (2026-12-10):** all 38 sample photos give the same answers as on a laptop (34/38 correct); a photo takes about 2 s, one live-mode picture about 1 s; 4 people uploading at the same time all get an answer within about 5 s; memory about 370 MB of 512 MB.

Why not Vercel: TensorFlow is bigger than Vercel's size limit for a Python function, so the app cannot run there without changing it.

**On the website the camera works too**, because Render uses HTTPS.

---

## 5. How it works

### 5.1 Cutting out the hands
Each hand is cut out of its photo with the dataset's box, made 20% bigger and square, so no fingers are cut off. Where the square goes past the edge of the photo, it is filled with black. Every crop is resized to **96 x 96 pixels** (the median hand is only 88 pixels wide, so a bigger size would add no detail). Only Pillow is used, no OpenCV.

### 5.2 Split by person
The data is split by **person** (`user_id`) with `GroupShuffleSplit`: 70% train, 15% validation, 15% test. **No person is in two groups**, so the test score shows how the model works on new people, not on faces and backgrounds it has already seen.

| | Hands | People |
|---|---|---|
| Train | 27,518 | 5,581 |
| Validation | 6,020 | 1,196 |
| Test | 5,346 | 1,196 |

A separate check found 0 identical photos and 0 identical crops shared between the training set and the validation or test sets.

### 5.3 The CNN (built from scratch)

```
Input 96 x 96 x 3  ->  Rescaling (0..255 -> 0..1)
Block 1:  [Conv 3x3 (32)  -> BatchNorm -> ReLU] x 2 -> MaxPool -> Dropout 0.1
Block 2:  [Conv 3x3 (64)  -> BatchNorm -> ReLU] x 2 -> MaxPool -> Dropout 0.1
Block 3:  [Conv 3x3 (128) -> BatchNorm -> ReLU] x 2 -> MaxPool -> Dropout 0.1
Block 4:  [Conv 3x3 (256) -> BatchNorm -> ReLU] x 2 -> MaxPool -> Dropout 0.1
GlobalAveragePooling -> Dense 256 (ReLU) -> Dropout 0.5 -> Dense 19 (softmax)
```

**1,246,771 parameters**, all starting from random values. Short experiments chose this design: a simpler version with one convolution per block learned much too slowly.

### 5.4 Training
- **Augmentation** (training images only): left-right flip, small rotation, zoom, shift, brightness and contrast changes. **Never an up-down flip**, because that would turn *peace* into *peace_inverted*.
- **Class weights**, because `no_gesture` has about 4 times more hands than the other classes.
- Adam optimizer (learning rate 0.001), batch 64, sparse categorical cross-entropy.
- Callbacks: keep the best epoch (by validation accuracy), lower the learning rate when progress stops, stop early when nothing improves, log every epoch.
- **Training time:** 32 epochs in about **114 minutes** on the CPU. Training was **stopped by hand** after epoch 32 of 40 because the validation accuracy had levelled off at about 98%. The model from the best epoch (**epoch 30**) is the one that was saved and is used everywhere.

### 5.5 The hand check: "is there a hand?"
A classifier always picks one of its classes, even for a picture with no hand in it. So before the gesture CNN runs, a **hand check** answers yes or no:

- **"Hand" examples:** all the hand crops.
- **"Not a hand" examples:**
  - 31,580 squares cut from the same photos at places with no hand (walls, faces, clothes, furniture)
  - 3,000 simple made-up pictures (plain colours, gradients, shapes, noise)
- **Model:** it reuses the convolution part of **our own gesture CNN**, frozen so the gesture results do not change. On top sits a small new part, Dense 128 -> Dense 1 (sigmoid). Only 33,025 numbers are trained, which takes about 2 minutes.
- **A first try did not work well:** a separate small CNN trained from zero reached only 87.4%. The notebook keeps it as an explained first try.
- **Threshold:** chosen on the validation set, it is 0.5. The test set was used only once.

### 5.6 The web app
`app.py` opens the image with Pillow, turns phone photos the right way up (EXIF), pads it to a black square (like the training crops), resizes it to 96 x 96, then:
1. **Hand check:** if no hand is found, it says **"No hand found"**.
2. **Gesture CNN:** it shows the gesture, the confidence and the top 3 guesses. Below **70% confidence** it adds a **"Not sure"** warning. The 70% was chosen on the validation set: it flags 33% of the wrong answers but only 0.7% of the right ones.

Uploaded images are not saved on the server.

**Speed trick: both CNNs share their first part.** The hand check is built on the gesture CNN's own convolution layers (same weights, see 5.5). So `app.py` joins the two models into **one model with two answers** (hand yes/no, and the 19 gesture scores), and the convolution layers run **once** per picture instead of twice. It runs the joined model with Keras `predict_on_batch`, which runs it as one compiled TensorFlow graph instead of layer by layer. Together this needs **about 60% less CPU work** per picture (measured with 1 CPU thread, like the online server: 53 ms -> 20 ms), and the answers are **exactly the same** (checked on all sample photos: difference 0.0; still 34/38).

**Live mode.** The page (`static/app.js`, plain JavaScript) cuts the red square out of the webcam picture and sends it to `/predict-live` about 2-3 times a second. The server runs the same two steps and answers with a short JSON (gesture, confidence, sure or not). The page keeps the **last 3 answers** and acts when **2 of them are the same gesture** (a small vote), and only when that winner is **new**. Unsure answers (below 70%) are ignored. So one odd picture can neither trigger a wrong action nor repeat the last one. (The first version needed the same answer 3 times in a row; on the slower online version that meant holding perfectly still for about 4 seconds, so the TV often did not react. Known side effect of the vote: if the model keeps jumping between two sure gestures, both actions can happen.) Only the square is used because the model learned from close-up hands (there is no hand finder, see Limitations).

**How full must the square be?** Measured with `scratch/live_distance_check.py` on 800 test-set hands (people never seen in training), cutting squares like the live page does, with the real photo background around the hand:

| Hand size / square size | 130% | 110% | 100% | 90% | 83% | 75% | 70% | 65% | 60% | 45% |
|---|---|---|---|---|---|---|---|---|---|---|
| Correct | 64% | 92% | 96% | 97% | 97% | 95% | 91% | 86% | 71% | 13% |

The model is reliable only when the hand fills **about 70-110%** of the square. That is why the page has the **Square size** slider (default 45% of the camera height, which suits a hand at normal sitting distance) instead of a fixed square.

**Speed fix.** TensorFlow's oneDNN speed-up is built for big batches. On our CPU it made **one** picture take 0.9 s, which is far too slow for live video. `app.py` switches it off (`TF_ENABLE_ONEDNN_OPTS=0`), which brings one picture down to about 0.05 s. The answers stay the same (sample images: same 34/38 and same percentages).

---

## 6. Results

All numbers are on the **test set: 5,346 hands from 1,196 people who were never used in training**.

| | Result |
|---|---|
| **Gesture CNN, test accuracy** | **98.35%** (88 wrong out of 5,346) |
| Gesture CNN, validation accuracy | 98.64% |
| The 18 real gestures only | 98.18% |
| `no_gesture` only | 99.23% |
| Macro F1 score | 0.982 |
| Lowest recall of any class | 95.6% (four) |
| **Hand check, test accuracy** | **98.73%** (missed 1.14% of real hands, let through 1.40% of non-hand pictures) |

The target was at least 90%, so it is reached. The training curves show no big gap between training and validation accuracy (no strong overfitting).

**Per-class results (test set)**

| Gesture | Precision | Recall | F1 | Hands |
|---|---|---|---|---|
| call | 0.964 | 0.985 | 0.975 | 273 |
| dislike | 1.000 | 0.986 | 0.993 | 219 |
| fist | 0.996 | 0.992 | 0.994 | 240 |
| four | 0.988 | 0.956 | 0.972 | 252 |
| like | 0.977 | 0.966 | 0.972 | 267 |
| mute | 0.996 | 0.989 | 0.992 | 261 |
| no_gesture | 0.993 | 0.992 | 0.993 | 906 |
| ok | 1.000 | 0.990 | 0.995 | 210 |
| one | 0.984 | 0.960 | 0.972 | 250 |
| palm | 0.977 | 0.977 | 0.977 | 216 |
| peace | 0.960 | 0.969 | 0.964 | 223 |
| peace_inverted | 0.991 | 0.979 | 0.985 | 237 |
| rock | 0.963 | 1.000 | 0.981 | 258 |
| stop | 0.975 | 0.992 | 0.983 | 239 |
| stop_inverted | 0.992 | 0.992 | 0.992 | 266 |
| three | 0.958 | 0.978 | 0.968 | 232 |
| three2 | 1.000 | 0.982 | 0.991 | 280 |
| two_up | 0.969 | 0.996 | 0.982 | 253 |
| two_up_inverted | 0.981 | 0.981 | 0.981 | 264 |

**Most common mistakes:** four -> three (8), one -> two_up (6), like -> call (6), three2 -> peace (5), palm -> stop (5). These are gestures that look alike: they differ by one finger, or by the thumb.

**Demo pictures (`sample_images/`, 38 random test hands):** **34 of 38 correct** through the web app. They were picked at random, not chosen to look good:
- `one_1` -> Two up
- `one_2` -> Rock (shown with the "Not sure" warning)
- `two_up_2` -> Rock
- `peace_inverted_1` -> "No hand found" (the hand check missed this real hand)

The notebook contains the full report: training curves, the confusion matrix, and grids of right and wrong predictions.

---

## 7. Limitations (honest)

- **Small hands in big photos.** The model learned from cut-out hands. If the hand is small in a full photo, the page will say "No hand found" or give a wrong answer. **Drag a square around the hand** on the page, or take the photo close up. There is no automatic hand finder, because pretrained detectors are not allowed in this project.
- **Pictures without a hand.** The hand check stops most of them (98.73% test accuracy), but no check is perfect: about 1 in 70 non-hand pictures still gets through, and about 1 in 90 real hands is stopped.
- **Similar gestures** (four/three, one/two_up, like/call) cause most of the mistakes.
- **Your own photos may differ** from the dataset (camera, light, background). The 98.35% was measured on HaGRID test photos, not on a new webcam.
- **The camera buttons** (Take photo and Live camera) work when the page is opened on the same computer (`127.0.0.1`). Browsers allow the camera only on `localhost` or HTTPS. On another device, use "Choose photo".
- **Live mode needs the hand inside the square, filling it.** There is no hand tracking, so a hand elsewhere in the picture is not seen, and a hand that is much smaller than the square is usually missed or misread (see the table in 5.6). Use the slider. The live mode was tested with a simulated camera (sample photos), not yet with many real webcams and people. The TV is pretend: a real product would send these commands to a real TV.
- **CPU training is not bit-for-bit repeatable.** Training again will give slightly different numbers.
- **The free online version is slow and tight on memory.** Render's free plan has a small share of one CPU and 512 MB of memory; the app needs about 470 MB. So each prediction takes longer than on a laptop (about 1 s per live-mode picture instead of 0.1 s, so the live mode reacts more slowly), and a very busy moment could make it restart. For a smooth demo, run it on your own computer (`python app.py`).

---

## 8. Credits

- **Dataset:** HaGRID by Kapitanov, Kvanchiani, Nagaev, Kraynov and Makhliarchuk, licence CC BY-SA 4.0. The 30k 384p sample is shared on Kaggle by `innominate817`.

  > A. Kapitanov, K. Kvanchiani, A. Nagaev, R. Kraynov, A. Makhliarchuk. *HaGRID – HAnd Gesture Recognition Image Dataset.* IEEE/CVF Winter Conference on Applications of Computer Vision (WACV), 2024.

- **Libraries:** TensorFlow / Keras, NumPy, pandas, Pillow, matplotlib, seaborn, scikit-learn, Flask, kagglehub, tf2onnx, onnx.
- Both models (gesture CNN and hand check) were trained from random weights in this project. No pretrained weights were used.
