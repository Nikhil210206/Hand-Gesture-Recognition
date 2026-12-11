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
- [x] CNN built from scratch (own architecture, random init, Keras OK, no pretrained)
- [x] Public dataset, >= 1,000 images (we have ~31k)
- [x] Web page: proper heading, upload image, Predict button, output shown
- [x] Good accuracy (target >= 90% test accuracy on UNSEEN people), reported honestly -> 98.35%
- [x] Saved model + notebook + README + sample images

## Simple-stack decisions (keep these)
- Python 3.13 (Anaconda), TensorFlow/Keras, NumPy, Pillow, pandas, matplotlib, scikit-learn, Flask. **No OpenCV, no MediaPipe, no YOLO.**
- Images: crop each hand using the dataset's bounding box (Pillow only), resize to square 96 px (see IMG_SIZE note below).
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
templates/index.html   static/style.css   static/app.js
model/ (all saved formats)   sample_images/   data/ (git-ignored)   scratch/ (speed test etc.)
```

## Phases (update status as we go)
| # | Phase | Status |
|---|-------|--------|
| 1 | Setup + CLAUDE.md + CPU speed test (96 vs 128 px) | DONE, committed by user |
| 2 | Notebook part 1: download, annotations table, hand crops, EDA | DONE, committed by user. Notebook part 1 = 20 cells |
| 3 | Notebook part 2: split by user_id, build CNN, train (long CPU run) | DONE, committed by user. Audited 2026-12-10 (no leaks, numbers reproduce). Notebook now 42 cells, executed, outputs saved. User stopped training by hand after epoch 32 of 40; best epoch 30 saved in `model/best_model.keras` |
| 4 | Results + save all model formats + format check + sample_images | DONE (waiting for user to commit). Notebook now 57 cells, full run ~1 min. Builder: `scratch/build_notebook_part3.py` (keeps first 42 cells) |
| 5 | Flask app + web page (+ hand check, crop box, camera) | DONE (waiting for user to commit). `app.py`, `templates/index.html`, `static/style.css`, `static/app.js`. Notebook part 4 (hand check) added: 69 cells, builder `scratch/build_notebook_part4.py` (keeps first 55 cells). Tested with `scratch/test_app.py` + browser pane |
| 6 | README + final end-to-end check + honest report | DONE (waiting for user to commit). README.md written (rules table, dataset + HaGRID citation, run steps, how it works, results + per-class table, honest limitations). Final check 2026-12-10: clean copy of git files only (no data/, no scratch/) -> app loads, sample_images 34/38, red circle -> No hand found, static files 200; notebook 69 cells, 0 errors, all executed; installed versions == requirements.txt; no file > 50 MB outside data/ |

## Hand check + crop box (added in Phase 5, user's choice 2026-12-10)
- User asked to fix non-hand pictures getting a gesture, and to make real/full photos work. Chose: small hand-check model + crop box with camera.
- Notebook part 4 (sections 18-21): "not a hand" = 31,580 background patches (random square per photo not touching any hand box +20%, same size distribution as hand crops; cached `data/background_96.npz` with `users`) + 3,000 made-up pictures (plain/gradient/shapes/noise). Same split by person.
- FIRST TRY (kept in notebook text as "not used"): separate small CNN from zero (3 blocks 16/32/64, 24k params) -> only 87.4% test (missed 5.4% hands, accepted 21% non-hands). First run had unshuffled data (all hands then all not-hands) -> fixed with a permutation.
- FINAL: frozen conv part of OUR gesture CNN (GAP output, 256 numbers) + Dense(128, relu) + Dropout(0.3) + Dense(1, sigmoid). Only 33,025 params trained, ~2 min. Saved as ONE model `model/hand_check.keras` (input 96x96x3 0..255). Gesture CNN unchanged (98.35%).
- Threshold chosen on VALIDATION: highest t in [0.5..0.1] that misses < 1% of hands -> 0.5. Stored in `model/hand_check_info.json` ("threshold"); app reads it.
- Hand check TEST: 98.73% acc, missed 61/5346 hands (1.14%), accepted 68/4842 non-hands (1.40%). Red circle 3.4%, grey/noise 0%.
- App: hand check first -> "No hand found" card (no_hand=True); else gesture CNN as before. sample_images now 34/38 through app (peace_inverted_1 stopped by hand check at 23.8%, a real miss, NOT tuned away). Full uncropped photos -> "No hand found" (before: misleading "No gesture"). Full photo + crop box drawn on page -> Peace 99.7%.
- 2026-12-10 user tests with stock photos: (a) upright "call" (thumb+pinky UP, white background) -> Rock 100%. Cause: in HaGRID every call is held SIDEWAYS like a phone, rock is upright; rotated 45 deg it becomes call 43.6%. Offered "README only" vs "retrain with +-45 deg rotation" -> user chose (2026-12-10) to LEAVE IT: no README note, no retraining. Do not bring it up again. (b) full photos without a square: woman call -> Dislike 99.9% (hand check let it through 99.1%), man ok -> No hand found; with a square around the hand both correct 100%. User first chose to REQUIRE the square, then changed their mind ("it is asking for non full body images"): reverted with git checkout to the Phase 6 commit -> square is OPTIONAL again, whole photo is sent when no square is drawn. Do NOT make the square required again. Full photos without a square often give wrong/odd answers (README limitations already says so).
- Page (`static/app.js`, plain JS + canvas): Choose photo / Take photo (getUserMedia webcam, works on localhost; needs HTTPS on other hosts), drag a square on the canvas (pointer events, works with finger), Predict sends the square (black outside the photo, like training) or the whole photo if no square, as a JPEG via DataTransfer + form.submit().

## Page design (2026-12-10, user's choice after 3 tries)
- User rejected: (1) blue header + white cards ("same design, only layout changed"), (2) minimal white single column ("desktop looks like mobile"), (3) black + mesh. FINAL = POSTER style from the user's reference picture: cream page #f5f0e8 with a faint red mesh grid (32 px boxes), giant red condensed title "HAND GESTURE RECOGNITION" (Google font Bricolage Grotesque, narrow 75% + weight 800 = closest free match to the reference lettering after comparing ~30 fonts; fallback Impact when offline), small red uppercase tagline + small labels in Space Mono (like the reference tagline), then TWO big square tiles side by side: beige photo tile (01 Your photo) + red result tile (02 Result, cream text, huge gesture name in the poster font, confidence number + thin line, "Not sure" dark pill, other guesses as chips, "?" empty state, 🤷 for no hand). Pills: red outline, Predict = solid red. Tiles stack under 860 px.
- app.js: drag-and-drop on the empty box added; crop square stroke is red #e5483f. Element IDs unchanged. scratch/test_app.py regexes now use class="answer-name", "score", "message error".
- Re-tested after redesign: sample_images 34/38 (same), all error cases OK, desktop 1280 + phone 375 checked in the browser pane.

## Live TV control (added 2026-12-10, user's choice: in the web page, NOT OpenCV; reactions = "fake TV control")
- Real-life problem for the viva: touch-free control of devices (smart TV, hospitals, kitchens, kiosks, cars). Our CNN = the "understand the gesture" part.
- Page section "03 — Live TV control": webcam (getUserMedia), mirrored video, red square centered, size from a "Square size" slider (#square-size, 20-90% of frame height, default 45%; updateSquare() sets CSS, checkOnePicture() cuts the same square). Sends a 192 px JPEG of the square to POST /predict-live (JSON: hand, key, name, emoji, percent, sure) in a loop with 250 ms pause.
- Rule (after audit): unsure answers (<70%) are IGNORED (no count, no reset); "none" (no hand) counts like a gesture; an answer seen HOLD_FRAMES=3 times in a row becomes stableKey; action only when stableKey CHANGES. So holding = once, one odd frame cannot repeat/trigger; to repeat: hand away ~1 s. liveLoop(myStream) belongs to one stream (fixes double loop after quick Stop+Start). Start button disabled during camera prompt; track "ended" -> stopLive. Map: like/dislike volume +-10, mute toggle, stop pause, palm play, one/peace/three/four = channel 1-4 (News/Sports/Movies/Music), fist = TV on/off (when off, only fist works).
- app.py: shared `classify(img)` used by /predict and /predict-live; models called as model(x, training=False).
- SPEED GOTCHA: with oneDNN, ONE image took 0.9 s (batch 64 only 0.17 s). app.py sets os.environ["TF_ENABLE_ONEDNN_OPTS"]="0" before importing TF -> 0.05 s per model. Results unchanged (34/38, same %). TFLite would also be fast (0.008 s) but hand_check has no .tflite.
- Tested with a fake camera (canvas.captureStream with sample images in the square): all 12 steps correct, ~2.5 answers/s through the browser.
- AUDIT 2026-12-10: (1) fixed double loop on quick Stop+Start, (2) fixed repeat-trigger on flicker (16/16 logic checks pass), (3) fixed 500 on truncated JPEG in /predict-live (img.load() inside try, also in /predict), (4) MEASURED (scratch/live_distance_check.py, 800 test hands, real background): correct 97% when hand fills 83-90% of square, 91% at 70%, 71% at 60%, 13% at 45%, 92% at 110%, 64% at 130% -> fixed 70% square was too big for normal distance -> slider added. 16 parallel requests OK. test_app still 34/38.
- FIX 2026-12-11 (user: on the phone/online the gestures were found but the TV did not change): causes = (1) on phones the TV was far below the camera, (2) 3-in-a-row rule too strict at ~1 answer/s online (any odd sure answer reset it), (3) unsure (<70%) answers showed a name but were silently ignored. Changes: rule is now a VOTE: keep last VOTES=3 sure answers, act when NEEDED=2 are the same key and it differs from stableKey (HOLD_FRAMES/lastKey/sameCount removed); WAIT_MS 250 -> 100; new status line #live-status (Hold it / Done / Not sure / TV is off / no TV action); layout = 3 blocks .live-cam/.live-controls/.live-tv with grid-template-areas (desktop: cam+controls left, tv right; phone: controls, cam, tv); phone video max-height 45vh, width auto (keeps shape so the square still matches). Tests: 12/13 logic checks (the 1 'fail' = known side effect: alternating two sure gestures triggers both), fake-camera run through the real server 10/10 steps at ~1 answer/s, phone 375 layout with a tall 480x640 camera: square centred and 45%.
- CHECK 2026-12-11 (phone size 375, fake camera with sample_images from GitHub raw): OLD version on the website (~0.85 s per answer, every gesture read at 100%) got only 2 of 7 TV changes right (second like, dislike, fist-on missed; peace and fist-off late). NEW version locally with +750 ms per answer (same speed): 10/10 steps with 3 s holds. 2 s holds also work (action can land ~1 answer late), but taking the hand away for only 1.5 s is too short to repeat a gesture (needs 2 "no hand" answers, ~2 s online). Fake-camera gotcha: Stop ends the stream's tracks, so a fake getUserMedia must return a NEW captureStream each call.
- SWITCH CAMERA 2026-12-11 (user asked for the rear camera for TV and prediction): button "🔄 Switch camera" in BOTH cameras (#camera-switch in the Take photo box, #live-switch next to Stop). getUserMedia({video:{facingMode}}) with "user"/"environment" (not "exact", so laptops just use their one camera). The button is shown only when enumerateDevices finds >= 2 videoinputs. Front camera is mirrored (CSS scaleX(-1) on #camera-video and live video), rear is not (class "rear" -> transform none). Captured front photo is mirrored too, so the photo matches the preview where the user draws the square (horizontal flip is fine: it was a training augmentation). Switching = stop old stream + open the other one; live vote restarts. openPhotoCamera() closes any open camera first. Tested with 2 fake cameras (front=Like, rear=Peace) at phone size: live Like -> vol 40, switch -> Peace -> ch 2, switch back -> Like -> vol 50; always exactly 1 camera open; button hidden on a 1-camera device and when live is off; rear photo + square -> Predict -> Peace 100%. Not yet tried on a real phone.
- Keep-awake PROBLEM found 2026-12-11: GitHub showed 0 scheduled runs in ~22 h (only the manual run at 2026-12-10 10:52 UTC); the site was asleep. Workflow file and state ("active") are fine. Next push may wake GitHub's scheduler; if still 0 scheduled runs, use a free external pinger instead (user must make that account themself).
- Browser pane gotcha: when the pane is hidden, the page is frozen (awaits never resume) -> async UI tests time out; test logic synchronously or from Python instead.

## Deployment (2026-12-10)
- Vercel NOT possible: TensorFlow > Vercel's Python function size limit (500 MB); also 4.5 MB body limit.
- Measured app memory: 457 MB after loading TF + both models, 471 MB after predictions. Render free = 512 MB, 0.1 CPU.
- User chose: keep full TensorFlow (NO TFLite switch), Render FREE plan, plus keep-awake "cron job".
- Render service created by Claude via Render MCP: name hand-gesture-recognition, id srv-dcd7pf68bjmc73bk3a1g, workspace tea-d2k68jumcj7s739v7keg, region singapore, URL https://hand-gesture-recognition-tqmh.onrender.com, autoDeploy on push to main. Build cmd installs only flask/tensorflow/keras/numpy/pillow/gunicorn (pinned). Start: gunicorn app:app --workers 1 --threads 4 --timeout 120 --bind 0.0.0.0:$PORT. Env: PYTHON_VERSION=3.13.9, MALLOC_ARENA_MAX=2, TF_CPP_MIN_LOG_LEVEL=2.
- HANG FIX: first deploy loaded fine but EVERY prediction hung forever with CPU idle (TF thread pools sized for the host's many cores, app gets 0.15 CPU). Fixed by env vars TF_NUM_INTRAOP_THREADS=1, TF_NUM_INTEROP_THREADS=1, OMP_NUM_THREADS=1 (set via Render MCP, no code change).
- Measured online after fix: sample_images 34/38 (same 4 misses as local), /predict ~2 s, /predict-live ~1 s, 4 parallel uploads all 200 in ~5 s, truncated JPEG -> 400, memory ~370 MB / 512 MB.
- Hugging Face Docker/Gradio Spaces need a paid PRO plan now (checked docs 2026-12-10) -> not used.
- Keep-awake = GitHub Actions .github/workflows/keep-awake.yml, curl home page every 10 min (Render cron jobs cost money; Actions free for public repo). Free plan 750 h/month is enough for 1 always-on service.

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
- Crops: square box +20%, black where it goes outside the photo (the Flask app must ALSO pad with black to square, same as training). Cached in `data/crops_96.npz` (key `X`, uint8, ~1.1 GB; old unused `crops_128.npz` ~1.9 GB can be deleted) and `data/annotations.csv` (same row order, has `crop_px`).
- Many hands are small in the 384p photos (blurry after upscaling) -> may limit accuracy; report honestly. Measured: median crop 88 px, 80% of crops < 128 px (get enlarged), min 13 px. Users: median 2 hands/person, max 136 (one person) -> GroupShuffleSplit by user_id handles it.
- Phase 4 starts from notebook variables: `model` (best model, loaded), `X_test`,`y_test`,`test_idx`,`test_ds`, `class_names` (19, sorted alphabetically, `no_gesture` is index 6), `class_to_index`, `df`, `IMG_SIZE`=96, `MODEL_DIR`="model". Append cells with `scratch/build_notebook_part3.py` (keep first 42 cells, same pattern as part 2).
- Notebook workflow: `scratch/build_notebook_part1.py` wrote cells for part 1. For later parts, load `train_model.ipynb` with nbformat, APPEND cells, re-execute with `jupyter nbconvert --to notebook --execute --inplace` (crops are cached, so re-runs are fast).
- Keep Bash output small (kagglehub progress bars flood the output).
- **Test accuracy (unseen people): 98.35%** (validation 98.64%; best epoch 30, train acc 98.4%). Target 90% reached. Test = 5,346 hands from 1,196 people not in train/val. Curves show no overfitting gap.
- Training time: ~113.6 min for 32 epochs (log-file timestamps), CPU only. User stopped it by hand (val accuracy had levelled off ~98%); `model/train_info.json` records this honestly (written by `scratch/write_train_info.py`, with `note`, `epochs_completed`, `best_epoch`). Notebook re-run loads `model/best_model.keras` (28 s).
- Audit (scratch/audit.py, 2026-12-10): 0 identical photos and 0 identical crops shared between train and test/val; test accuracy recomputes to 98.35%; 18 real gestures only = 98.18%, no_gesture only = 99.23%; every class recall >= 95.6% (lowest: four 95.6%, one 96.0%, like 96.6%); macro F1 0.982. Retraining on CPU would give slightly different numbers (not bit-for-bit reproducible).
- Phase 4 results: 88 wrong of 5,346 test hands. Top confusions: four->three 8, one->two_up 6, like->call 6, three2->peace 5, palm->stop 5. ALL formats saved and agree on 20 test images (max diff: keras/h5/weights/SavedModel 0, tflite 2e-10, onnx 1.2e-7). Files: gesture_cnn.keras 5.1 MB (no optimizer, loaded with compile=False), .h5 5.1, .weights.h5 5.1, saved_model/ 10.3, .tflite 5.0, .onnx 5.0, model_architecture.json, class_names.json. `best_model.keras` (15 MB, with optimizer) is kept as the training checkpoint the notebook loads.
- ONNX: tf2onnx.convert.from_function(tf.function wrapper, opset 13) WORKS with TF 2.22. Checked with `onnx.reference.ReferenceEvaluator` (no onnxruntime needed).
- Gotcha: `tf.saved_model.load(dir).serve(...)` in ONE expression fails (object garbage-collected) -> keep loaded object in a variable.
- sample_images/: 38 files (`<class>_1.jpg`, `<class>_2.jpg`), random test-set hands, cropped at 256 px. Tested like the app: 35/38 correct (one_1->two_up, one_2->rock, two_up_2->rock). Kept on purpose (honest). `scratch/pipeline_check.py` showed the app-style path (256 crop -> JPEG -> 96) gives the same 98.3% on 600 test hands (99.8% agreement), so the preprocessing is fine.
- Phase 5 app must: open with Pillow, `ImageOps.exif_transpose`, RGB, pad to BLACK square (centered), resize to 96x96, float32 0..255 (the model has its own Rescaling layer, do NOT divide by 255), predict. `class_names.json` = {"img_size": 96, "classes": [{"key","name","emoji"}, ...]} in class-index order. Notebook function `prepare_like_the_app()` is the reference.
- Phase 5 app facts: loads `model/gesture_cnn.keras` + `class_names.json` once; POST /predict (field `image`), 8 MB limit (413 page), types png/jpg/jpeg/webp/bmp, exif_transpose, black-square pad, 96 px, top-3 bars, base64 preview (nothing saved to disk). Form posts to `/predict#result` so the page jumps to the result. `MIN_CONFIDENCE = 0.70` (chosen on the VALIDATION set: warns on 0.7% of correct, 33% of wrong; 50% caught only 6%). Flask caches templates (debug=False) -> restart app after template edits. `.claude/launch.json` (name `gesture-app`) is only for Claude's preview tool, not part of the deliverable.
- Phase 5 test results: sample_images 35/38 through the web app (same 3 as notebook, so app == notebook pipeline); bad uploads give clear errors; RGBA PNG + EXIF-rotated JPEG work. LIMITATIONS (must go in README): (1) FULL uncropped photos -> "No gesture" with high confidence (model trained on hand crops, there is no hand detector) -> user must crop so the hand fills the frame; (2) non-hand pictures still get a class (grey/gradient -> "No gesture" ~83-85%, drawn circle -> "Fist" 61%, now flagged "Not sure" at 70%).
- Anything that failed / not done: nothing failed yet. A 2-epoch pilot and 3-epoch experiments (scratch/) were used to choose the design. Phase 4 still TODO: classification report, confusion matrix, wrong-prediction grid, all export formats, format check, sample_images. NOTE the notebook's training cell skips training when `train_info.json` exists, so Phase 4 re-executions are fast.
