// Web page logic:
// 1. get a photo (from a file or from the camera)
// 2. show it on a canvas, where the user can drag a square around the hand
// 3. on "Predict": cut out the square (or take the whole photo) and send it to the server
// 4. live camera: send the hand square a few times a second and control a pretend TV

const fileInput = document.getElementById("file-input");       // "Choose photo"
const cameraButton = document.getElementById("camera-button");  // "Take photo"
const cameraBox = document.getElementById("camera-box");
const video = document.getElementById("camera-video");
const cameraError = document.getElementById("camera-error");
const placeholder = document.getElementById("placeholder");
const cropBox = document.getElementById("crop-box");
const canvas = document.getElementById("crop-canvas");
const ctx = canvas.getContext("2d");
const form = document.getElementById("predict-form");
const formInput = document.getElementById("image");             // the field that is sent to the server
const predictButton = document.getElementById("predict-button");

let photo = null;    // the chosen photo (an Image)
let scale = 1;       // canvas pixels = photo pixels * scale
let box = null;      // the square around the hand, in canvas pixels: {x, y, size}
let start = null;    // where the mouse / finger started dragging
let stream = null;   // the camera stream while the camera is on


// ---------- 1a. photo from a file ----------
fileInput.addEventListener("change", function () {
    if (fileInput.files.length > 0) {
        loadPhoto(URL.createObjectURL(fileInput.files[0]));
    }
});

// a photo can also be dropped on the empty box
placeholder.addEventListener("dragover", function (event) {
    event.preventDefault();                       // allow dropping here
    placeholder.classList.add("dragging");
});

placeholder.addEventListener("dragleave", function () {
    placeholder.classList.remove("dragging");
});

placeholder.addEventListener("drop", function (event) {
    event.preventDefault();                       // stop the browser from opening the file
    placeholder.classList.remove("dragging");
    const file = event.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) {
        loadPhoto(URL.createObjectURL(file));
    }
});


// ---------- 1b. photo from the camera ----------
// Phones have a front camera ("user") and a rear camera ("environment").
// The "Switch camera" button swaps between them (it is hidden when there is only one camera).
const cameraSwitch = document.getElementById("camera-switch");
let photoFacing = "user";     // which camera to use for "Take photo"

// true when the device has 2 or more cameras (only known after camera access was allowed)
async function hasTwoCameras() {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter(d => d.kind === "videoinput").length >= 2;
}

// the front camera is shown mirrored (like a selfie), the rear camera is shown as it is
function showFacing(videoElement, facing) {
    videoElement.classList.toggle("rear", facing === "environment");
}

async function openPhotoCamera() {
    stopCamera();                 // close a camera that is still open (only one at a time)
    cameraError.hidden = true;
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: photoFacing } });
    } catch (error) {
        cameraError.textContent = "The camera could not be opened. Please allow camera access, or use \"Choose photo\".";
        cameraError.hidden = false;
        cameraBox.hidden = true;
        return;
    }
    video.srcObject = stream;
    showFacing(video, photoFacing);
    cameraBox.hidden = false;
    cameraSwitch.hidden = !(await hasTwoCameras());
}

cameraButton.addEventListener("click", openPhotoCamera);

cameraSwitch.addEventListener("click", async function () {
    photoFacing = (photoFacing === "user") ? "environment" : "user";
    await openPhotoCamera();
});

document.getElementById("capture-button").addEventListener("click", function () {
    // copy the current camera frame into a picture
    const frame = document.createElement("canvas");
    frame.width = video.videoWidth;
    frame.height = video.videoHeight;
    const frameCtx = frame.getContext("2d");
    if (photoFacing === "user") {               // keep the photo the same way round as the mirrored preview
        frameCtx.translate(frame.width, 0);
        frameCtx.scale(-1, 1);
    }
    frameCtx.drawImage(video, 0, 0);
    stopCamera();
    loadPhoto(frame.toDataURL("image/jpeg", 0.95));
});

document.getElementById("camera-cancel").addEventListener("click", stopCamera);

function stopCamera() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }
    cameraBox.hidden = true;
}


// ---------- 2. show the photo and let the user draw a square ----------
function loadPhoto(url) {
    const img = new Image();
    img.onload = function () {
        photo = img;
        box = null;
        scale = Math.min(1, 640 / img.width, 480 / img.height);   // fit the photo on the page
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        draw();
        placeholder.hidden = true;
        cropBox.hidden = false;
        predictButton.disabled = false;
    };
    img.src = url;
}

function draw() {
    ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
    if (box) {
        // darken everything, then show the square in full colour with a border
        ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.beginPath();
        ctx.rect(box.x, box.y, box.size, box.size);
        ctx.clip();
        ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
        ctx.restore();
        ctx.strokeStyle = "#e5483f";
        ctx.lineWidth = 3;
        ctx.strokeRect(box.x, box.y, box.size, box.size);
    }
}

function canvasPoint(event) {
    // mouse / finger position -> canvas pixels
    const rect = canvas.getBoundingClientRect();
    return {
        x: (event.clientX - rect.left) * canvas.width / rect.width,
        y: (event.clientY - rect.top) * canvas.height / rect.height,
    };
}

canvas.addEventListener("pointerdown", function (event) {
    start = canvasPoint(event);
    canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", function (event) {
    if (!start) return;
    const p = canvasPoint(event);
    const size = Math.max(Math.abs(p.x - start.x), Math.abs(p.y - start.y));   // always a square
    box = {
        x: p.x < start.x ? start.x - size : start.x,
        y: p.y < start.y ? start.y - size : start.y,
        size: size,
    };
    draw();
});

canvas.addEventListener("pointerup", function () {
    start = null;
    if (box && box.size < 10) {        // a click without dragging: no box
        box = null;
        draw();
    }
});

document.getElementById("clear-box").addEventListener("click", function () {
    box = null;
    draw();
});


// ---------- 3. send the square (or the whole photo) to the server ----------
form.addEventListener("submit", function (event) {
    event.preventDefault();
    const out = document.createElement("canvas");
    const outCtx = out.getContext("2d");

    if (box) {
        // the square in photo pixels; parts outside the photo stay black (like in training)
        const x = box.x / scale, y = box.y / scale, size = box.size / scale;
        out.width = out.height = Math.round(Math.min(size, 1024));
        outCtx.fillStyle = "black";
        outCtx.fillRect(0, 0, out.width, out.height);
        outCtx.drawImage(photo, -x * out.width / size, -y * out.height / size,
                         photo.width * out.width / size, photo.height * out.height / size);
    } else {
        // no square: send the whole photo (at most 1600 pixels wide or high)
        const s = Math.min(1, 1600 / Math.max(photo.width, photo.height));
        out.width = Math.round(photo.width * s);
        out.height = Math.round(photo.height * s);
        outCtx.drawImage(photo, 0, 0, out.width, out.height);
    }

    out.toBlob(function (blob) {
        const files = new DataTransfer();
        files.items.add(new File([blob], "hand.jpg", { type: "image/jpeg" }));
        formInput.files = files.files;
        predictButton.disabled = true;
        predictButton.textContent = "Predicting...";
        form.submit();
    }, "image/jpeg", 0.95);
});


// ---------- 4. live camera: control a pretend TV with gestures ----------
const liveCamera = document.querySelector(".live-camera");
const liveVideo = document.getElementById("live-video");
const liveStart = document.getElementById("live-start");
const liveStop = document.getElementById("live-stop");
const liveError = document.getElementById("live-error");
const liveEmoji = document.getElementById("live-emoji");
const liveName = document.getElementById("live-name");
const liveScore = document.getElementById("live-score");
const holdFill = document.getElementById("hold-fill");
const tvScreen = document.getElementById("tv-screen");
const handSquare = document.querySelector(".hand-square");
const squareSize = document.getElementById("square-size");     // slider: square height in % of the camera picture

const VOTES = 3;              // look at the last 3 answers...
const NEEDED = 2;             // ...if 2 of them are the same gesture, it is real (one odd picture does not spoil it)
const WAIT_MS = 100;          // short pause between two pictures sent to the server

const liveStatus = document.getElementById("live-status");

let liveStream = null;        // the camera stream while live mode is on
let recent = [];              // the last answers (gesture keys, or "none" = no hand), newest last
let stableKey = null;         // the gesture that won the last vote
let toastTimer = null;

// the pretend TV and its 4 channels
const tv = { on: true, channel: 1, volume: 30, muted: false, paused: false };
const channels = {
    1: { name: "News", colour: "#1f4fd1" },
    2: { name: "Sports", colour: "#1e8a4c" },
    3: { name: "Movies", colour: "#6a2bd1" },
    4: { name: "Music", colour: "#e08a00" },
};

// which gesture does what (gestures that are not in this list do nothing)
const actions = {
    like:    { text: "Volume up",      run: function () { tv.volume = Math.min(100, tv.volume + 10); tv.muted = false; } },
    dislike: { text: "Volume down",    run: function () { tv.volume = Math.max(0, tv.volume - 10); } },
    mute:    { text: "Mute / unmute",  run: function () { tv.muted = !tv.muted; } },
    stop:    { text: "Paused",         run: function () { tv.paused = true; } },
    palm:    { text: "Playing",        run: function () { tv.paused = false; } },
    one:     { text: "Channel 1",      run: function () { tv.channel = 1; } },
    peace:   { text: "Channel 2",      run: function () { tv.channel = 2; } },
    three:   { text: "Channel 3",      run: function () { tv.channel = 3; } },
    four:    { text: "Channel 4",      run: function () { tv.channel = 4; } },
    fist:    { text: "TV on / off",    run: function () { tv.on = !tv.on; } },
};

// the square on the video follows the slider (the same size is cut out in checkOnePicture)
function updateSquare() {
    handSquare.style.height = squareSize.value + "%";
    handSquare.style.top = (100 - squareSize.value) / 2 + "%";
}
squareSize.addEventListener("input", updateSquare);
updateSquare();

const liveSwitch = document.getElementById("live-switch");
let liveFacing = "user";      // front camera ("user") or rear camera ("environment")

async function startLive() {
    liveError.hidden = true;
    liveStart.disabled = true;                    // no second click while the browser asks for the camera
    liveSwitch.disabled = true;
    try {
        liveStream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480, facingMode: liveFacing },
        });
    } catch (error) {
        liveError.textContent = "The camera could not be opened. Please allow camera access in the browser.";
        liveError.hidden = false;
        stopLive();
        return;
    } finally {
        liveStart.disabled = false;
        liveSwitch.disabled = false;
    }
    liveStream.getVideoTracks()[0].addEventListener("ended", stopLive);   // camera unplugged
    liveVideo.srcObject = liveStream;
    showFacing(liveVideo, liveFacing);
    liveCamera.classList.add("on");
    liveStart.hidden = true;
    liveStop.hidden = false;
    liveSwitch.hidden = !(await hasTwoCameras());
    showAnswer("🖐️", "Show a gesture", "");
    liveLoop(liveStream);
}

liveStart.addEventListener("click", startLive);
liveStop.addEventListener("click", stopLive);

liveSwitch.addEventListener("click", async function () {
    stopLive();                                                    // close the old camera (its loop ends too)
    liveFacing = (liveFacing === "user") ? "environment" : "user";
    await startLive();
});

function stopLive() {
    if (liveStream) {
        liveStream.getTracks().forEach(track => track.stop());
        liveStream = null;
    }
    liveCamera.classList.remove("on");
    liveStart.hidden = false;
    liveStop.hidden = true;
    liveSwitch.hidden = true;
    showAnswer("🖐️", "Press start", "");
    resetHold();
}

// send one picture, wait for the answer, wait a little, repeat.
// The loop belongs to ONE camera stream: after Stop (or Stop + Start again) the old loop ends.
async function liveLoop(myStream) {
    while (liveStream === myStream) {
        if (liveVideo.videoWidth > 0) {
            await checkOnePicture(myStream);
        }
        await new Promise(resolve => setTimeout(resolve, WAIT_MS));
    }
}

async function checkOnePicture(myStream) {
    // cut out the square in the middle of the camera picture (same size as the red square)
    const w = liveVideo.videoWidth, h = liveVideo.videoHeight;
    const size = Math.min(squareSize.value / 100 * h, w);
    const out = document.createElement("canvas");
    out.width = out.height = 192;
    out.getContext("2d").drawImage(liveVideo, (w - size) / 2, (h - size) / 2, size, size, 0, 0, 192, 192);

    const blob = await new Promise(resolve => out.toBlob(resolve, "image/jpeg", 0.9));
    const data = new FormData();
    data.append("image", blob, "live.jpg");

    let answer;
    try {
        const response = await fetch("/predict-live", { method: "POST", body: data });
        answer = await response.json();
    } catch (error) {
        return;                       // the server did not answer: just try again with the next picture
    }
    if (liveStream !== myStream) return;   // Stop was pressed while we were waiting
    handleAnswer(answer);
}

function handleAnswer(answer) {
    // 1. what does this picture show?  a gesture key, "none" (no hand), or null (not sure)
    let key;
    if (!answer.hand) {
        showAnswer("🤷", "No hand", "");
        key = "none";
    } else {
        showAnswer(answer.emoji, answer.name, answer.percent + "%");
        key = answer.sure ? answer.key : null;
    }
    if (key === null) {
        liveStatus.textContent = "Not sure (under 70%): hold still, fit the square to your hand";
        return;                       // not sure: ignore this picture (it neither counts nor resets)
    }

    // 2. remember the last VOTES answers
    recent.push(key);
    if (recent.length > VOTES) {
        recent.shift();
    }
    const votes = recent.filter(k => k === key).length;   // how many of them are this gesture

    // 3. enough votes = real. Act only when the winner CHANGES, so holding a gesture does the action once.
    //    To repeat it (e.g. volume up twice): take the hand away or show another gesture, then show it again.
    if (votes >= NEEDED && key !== stableKey) {
        stableKey = key;
        if (actions[key]) {
            doAction(answer);
        }
    }

    // the red line under the name and the status line: how far we are with this gesture
    if (key === "none") {
        holdFill.style.width = "0%";
        liveStatus.textContent = "Show a gesture inside the square";
    } else if (!actions[key]) {
        holdFill.style.width = "0%";
        liveStatus.textContent = "This gesture has no TV action (see the list)";
    } else if (key === stableKey) {
        holdFill.style.width = "100%";
        liveStatus.textContent = tv.on || key === "fist"
            ? "Done ✔ To repeat it, take your hand away, then show it again"
            : "The TV is off: make a fist to turn it on";
    } else {
        holdFill.style.width = Math.min(100, votes / NEEDED * 100) + "%";
        liveStatus.textContent = "Hold it...";
    }
}

function resetHold() {
    recent = [];
    stableKey = null;
    holdFill.style.width = "0%";
    liveStatus.textContent = "";
}

function showAnswer(emoji, name, score) {
    liveEmoji.textContent = emoji;
    liveName.textContent = name;
    liveScore.textContent = score;
}

function doAction(answer) {
    if (!tv.on && answer.key !== "fist") {
        showToast("The TV is off. Make a fist to turn it on.");
        return;
    }
    actions[answer.key].run();
    drawTV();
    showToast(answer.emoji + " " + actions[answer.key].text);
}

function showToast(text) {
    const toast = document.getElementById("tv-toast");
    toast.textContent = text;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 1800);
}

// show the TV's state on the page
function drawTV() {
    const channel = channels[tv.channel];
    tvScreen.style.background = channel.colour;
    tvScreen.classList.toggle("off", !tv.on);
    tvScreen.classList.toggle("paused", tv.paused);
    document.getElementById("tv-channel").textContent = "CH " + tv.channel + " · " + channel.name;
    document.getElementById("tv-status").textContent = tv.paused ? "⏸ Paused" : "▶ Playing";
    document.getElementById("tv-volume").style.width = (tv.muted ? 0 : tv.volume) + "%";
    document.getElementById("tv-volume-number").textContent = tv.muted ? "Muted" : tv.volume;
    document.getElementById("tv-volume-icon").textContent = tv.muted ? "🔇" : "🔊";
}

drawTV();
