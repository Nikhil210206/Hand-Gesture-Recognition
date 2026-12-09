# CLAUDE.md — project memory for Claude (read this first every session)

## What we are building
Samsung mini project: **Hand Gesture Recognition using a CNN built from scratch** (Keras, random weights, NO pretrained models).
Dataset: Kaggle `innominate817/hagrid-sample-30k-384p` (HaGRID sample, 19 classes, CC BY-SA 4.0). Cite HaGRID (Kapitanov et al., WACV 2024).
Full plan: `C:\Users\Lenovo\.claude\plans\you-are-an-ml-luminous-owl-of-8636bd17-66af-4e2c-91fc-63370df863d6.md`

## How the user wants me to work (IMPORTANT)
1. **Never run `git commit` / `git push` / `git add`.** The user commits themself.
2. **Work in phases.** At the end of each phase: stop, give the user the git commands (separate `powershell` blocks, one command each), then WAIT for them to say "next".
3. **Keep it simple.** The user must explain every line in a viva. Prefer plain code, short functions, small clear comments, plain-English markdown cells. No clever tricks, no extra frameworks.
4. **Follow Samsung rules** (below). Report accuracy **honestly**, even if under 90%.
5. Ask the user if something is unclear (they said even silly questions are fine).

## Samsung rules checklist
- [ ] CNN built from scratch (own architecture, random init, Keras OK, no pretrained)
- [ ] Public dataset, >= 1,000 images (we have ~31k)
- [ ] Web page: proper heading, upload image, Predict button, output shown
- [ ] Good accuracy (target >= 90% test accuracy on UNSEEN people), reported honestly
- [ ] Saved model + notebook + README + sample images

## Simple-stack decisions (keep these)
- Python 3.13 (Anaconda), TensorFlow/Keras, NumPy, Pillow, pandas, matplotlib, scikit-learn, Flask. **No OpenCV, no MediaPipe, no YOLO.**
- Images: crop each hand using the dataset's bounding box (Pillow only), resize to square (96 or 128 px, chosen by Phase 1 speed test).
- Split by `user_id` with `GroupShuffleSplit` (70/15/15) so test = new people.
- CNN: start SIMPLE — 4 blocks of Conv -> BatchNorm -> ReLU -> MaxPool (32/64/128/256 filters), GlobalAveragePooling, Dense, Dropout, softmax(19). Only make it deeper (two convs per block) if test accuracy < 90%.
- Augmentation (train only): horizontal flip, small rotation/zoom/shift, brightness/contrast. NEVER vertical flip (peace vs peace_inverted).
- Save in every format: `.keras`, `.h5`, `.weights.h5`, SavedModel, `.tflite`, `.onnx` (+ `model_architecture.json`, `class_names.json`).
- Only extra installs allowed: `kagglehub`, `onnx`, `tf2onnx` (install with `--no-deps` so TensorFlow's protobuf isn't broken).

## Folder layout
```
train_model.ipynb   app.py   requirements.txt   README.md   .gitignore   CLAUDE.md
templates/index.html   static/style.css
model/ (all saved formats)   sample_images/   data/ (git-ignored)   scratch/ (speed test etc.)
```

## Phases (update status as we go)
| # | Phase | Status |
|---|-------|--------|
| 1 | Setup + CLAUDE.md + CPU speed test (96 vs 128 px) | DONE (waiting for user to commit) |
| 2 | Notebook part 1: download, annotations table, hand crops, EDA | todo |
| 3 | Notebook part 2: split by user_id, build CNN, train (long CPU run) | todo |
| 4 | Results + save all model formats + format check + sample_images | todo |
| 5 | Flask app + web page | todo |
| 6 | README + final end-to-end check + honest report | todo |

## Known gotchas
- No GPU: training is CPU-only. Run long jobs in the background.
- Windows: use forward slashes or raw paths; `python -I` when reading downloaded data.
- Kaggle login: if `kagglehub` needs auth, user puts token at `C:\Users\Lenovo\.kaggle\kaggle.json` OR downloads the zip into `data/`. I never handle credentials myself.
- `tf2onnx` may fail on TF 2.22 -> wrap in try/except and say so honestly.
- Dataset ann files probably cover the full HaGRID -> keep only uuids whose image exists.

## Results log (fill in with real numbers)
- Speed test (simple CNN, ~461k params, batch 64, ~22k train images, 24-core CPU, no GPU; script: `scratch/speed_test.py`):
  96 px = 0.16 s/step, ~0.9 min/epoch, ~0.6 h for 40 epochs
  128 px = 0.31 s/step, ~1.8 min/epoch, ~1.2 h for 40 epochs
  (Estimates only; real data loading adds a bit. A double-conv-per-block CNN would be roughly 2-3x slower.)
- Chosen image size: **128 px** (affordable; EarlyStopping will usually finish before 40 epochs)
- Installed in Phase 1: kagglehub 1.0.3, onnx 1.23.2, tf2onnx 1.17.0 (--no-deps). protobuf unchanged at 7.36.2.
- Kaggle token: NOT present yet at `C:\Users\Lenovo\.kaggle\kaggle.json` (needed in Phase 2 if kagglehub asks for login)
- Test accuracy (unseen people): _TBD_
- Training time: _TBD_
- Anything that failed / not done: _TBD_
