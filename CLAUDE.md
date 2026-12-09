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
- **IMG_SIZE = 96** (changed from 128 in Phase 3: median hand is ~88 px so 96 loses nothing and is faster). Cache is now `data/crops_96.npz`; the old `crops_128.npz` is unused.
- CNN (FINAL design, chosen by experiments in Phase 3): 4 blocks, each = [Conv3x3 -> BatchNorm -> ReLU] x2 -> MaxPool -> Dropout(0.1), filters 32/64/128/256, then GlobalAveragePooling, Dense(256) + Dropout(0.5), softmax(19). ~1.25M params. The 1-conv-per-block version (461k params) learned far too slowly (~20% val after 3 epochs with augmentation); the 2-conv version had 74% train acc after 3 epochs.
- Augmentation (train only, applied in the tf.data pipeline, NOT inside the saved model so exports stay clean): horizontal flip, rotation 0.03, zoom 0.1, shift 0.08, brightness 0.15, contrast 0.15, fill_mode="constant" (black). NEVER vertical flip (peace vs peace_inverted).
- Loss: sparse categorical cross-entropy + per-sample class weights (no label smoothing, kept simple). Adam 1e-3, batch 64, max 40 epochs, ReduceLROnPlateau(val_loss, 3), EarlyStopping(val_accuracy, 8, restore best).
- Notebook training cell loads `model/best_model.keras` instead of retraining if `model/train_info.json` exists (flag `RETRAIN = False`), so re-running the notebook is fast. Training log is `model/training_log.csv`.
- Run notebooks with `--ExecutePreprocessor.timeout=-1` (training cell takes > 1 h; default timeout would kill it).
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
| 1 | Setup + CLAUDE.md + CPU speed test (96 vs 128 px) | DONE, committed by user |
| 2 | Notebook part 1: download, annotations table, hand crops, EDA | DONE (waiting for user to commit). Notebook has 20 cells, ran clean, crops took 55 s |
| 3 | Notebook part 2: split by user_id, build CNN, train (long CPU run) | DONE (waiting for user to commit). Notebook now 42 cells, executed, outputs saved. User stopped training by hand after epoch 32 of 40; best epoch 30 saved in `model/best_model.keras` |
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
- Chosen image size: **96 px** (see design notes above; speed test earlier favoured 128 but the data says 96 is enough)
- Measured in Phase 3: ~3.4 min/epoch for the final CNN at 96 px (so 40 epochs max ~2.3 h). Pilot/experiment scripts: `scratch/experiment.py`.
- Installed in Phase 1: kagglehub 1.0.3, onnx 1.23.2, tf2onnx 1.17.0 (--no-deps). protobuf unchanged at 7.36.2.
- Kaggle token: NOT needed. `kagglehub` downloaded anonymously (~820 MB, ~1 min) into `data/kaggle_cache/`.
- Dataset facts (checked in Phase 2): 31,833 photos, all have labels; 38,884 hand boxes (7,051 photos have 2 boxes); 7,973 unique users; 19 classes.
  Class counts: 18 gestures ~1,730-1,855 each, `no_gesture` = 7,052 (about 4x bigger) -> Phase 3 must handle this (class weights or cap), keep it simple.
- Dataset path inside data/: `kaggle_cache/datasets/innominate817/hagrid-sample-30k-384p/versions/5/hagrid-sample-30k-384p/{hagrid_30k,ann_train_val}`. Notebook finds it with `find_dataset_root()`.
- Crops: square box +20%, black where it goes outside the photo (the Flask app must ALSO pad with black to square, same as training). Cached in `data/crops_128.npz` (key `X`, uint8, ~1.9 GB) and `data/annotations.csv` (same row order, has `crop_px`).
- Many hands are small in the 384p photos (blurry after upscaling) -> may limit accuracy; report honestly. Measured: median crop 88 px, 80% of crops < 128 px (get enlarged), min 13 px. Users: median 2 hands/person, max 136 (one person) -> GroupShuffleSplit by user_id handles it.
- Phase 4 starts from notebook variables: `model` (best model, loaded), `X_test`,`y_test`,`test_idx`,`test_ds`, `class_names` (19, sorted alphabetically, `no_gesture` is index 6), `class_to_index`, `df`, `IMG_SIZE`=96, `MODEL_DIR`="model". Append cells with `scratch/build_notebook_part3.py` (keep first 42 cells, same pattern as part 2).
- Notebook workflow: `scratch/build_notebook_part1.py` wrote cells for part 1. For later parts, load `train_model.ipynb` with nbformat, APPEND cells, re-execute with `jupyter nbconvert --to notebook --execute --inplace` (crops are cached, so re-runs are fast).
- Keep Bash output small (kagglehub progress bars flood the output).
- **Test accuracy (unseen people): 98.35%** (validation 98.64%; best epoch 30, train acc 98.4%). Target 90% reached. Test = 5,346 hands from 1,196 people not in train/val. Curves show no overfitting gap.
- Training time: ~113.6 min for 32 epochs (log-file timestamps), CPU only. User stopped it by hand (val accuracy had levelled off ~98%); `model/train_info.json` records this honestly (written by `scratch/write_train_info.py`, with `note`, `epochs_completed`, `best_epoch`). Notebook re-run loads `model/best_model.keras` (28 s).
- Anything that failed / not done: nothing failed yet. A 2-epoch pilot and 3-epoch experiments (scratch/) were used to choose the design. Phase 4 still TODO: classification report, confusion matrix, wrong-prediction grid, all export formats, format check, sample_images. NOTE the notebook's training cell skips training when `train_info.json` exists, so Phase 4 re-executions are fast.
