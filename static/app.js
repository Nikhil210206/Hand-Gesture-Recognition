// Web page logic:
// 1. get a photo (from a file or from the camera)
// 2. show it on a canvas, where the user can drag a square around the hand
// 3. on "Predict": cut out the square (or take the whole photo) and send it to the server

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
cameraButton.addEventListener("click", async function () {
    cameraError.hidden = true;
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
    } catch (error) {
        cameraError.textContent = "The camera could not be opened. Please allow camera access, or use \"Choose photo\".";
        cameraError.hidden = false;
        return;
    }
    video.srcObject = stream;
    cameraBox.hidden = false;
});

document.getElementById("capture-button").addEventListener("click", function () {
    // copy the current camera frame into a picture
    const frame = document.createElement("canvas");
    frame.width = video.videoWidth;
    frame.height = video.videoHeight;
    frame.getContext("2d").drawImage(video, 0, 0);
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
