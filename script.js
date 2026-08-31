let video, liveCanvas, canvas, overlay, cctvTexture, cctvOverlay, cameraContainer, btnSnap, cctvTime, cctvDate;
let photoModal, photoResult, downloadLink, closeModal;

let isModelLoaded = false;
let currentFilterMode = 'cctv'; // 'cctv', 'case', 'violence'
let detectedBoxes = [];

// ตัวแปรสำหรับเก็บสถานะสุ่มความรุนแรงปัจจุบัน (1 ถึง 4) และมุมมองตา
let currentViolenceType = 1; 
let eyeAngle = 0; 

document.addEventListener('DOMContentLoaded', () => {
    video = document.getElementById('video');
    liveCanvas = document.getElementById('live-canvas');
    canvas = document.getElementById('canvas');
    overlay = document.getElementById('overlay');
    cctvTexture = document.getElementById('cctv-texture');
    cctvOverlay = document.querySelector('.cctv-overlay');
    cameraContainer = document.querySelector('.camera-container');
    btnSnap = document.getElementById('btn-snap');
    cctvTime = document.getElementById('cctv-time');
    cctvDate = document.getElementById('cctv-date');

    photoModal = document.getElementById('photo-modal');
    photoResult = document.getElementById('photo-result');
    downloadLink = document.getElementById('download-link');
    closeModal = document.getElementById('close-modal');

    if (btnSnap) {
        btnSnap.addEventListener('click', takePhoto);
    }

    if (closeModal) {
        closeModal.addEventListener('click', () => {
            if (photoModal) photoModal.style.display = 'none';
        });
    }

    startVideo();
    loadFaceApi();
    setInterval(updateClock, 1000);
    updateClock();
});

function loadFaceApi() {
    faceapi.nets.tinyFaceDetector.loadFromUri('https://justadudewhohacks.github.io/face-api.js/models')
        .then(() => {
            isModelLoaded = true;
            console.log("Face API model loaded successfully.");
        })
        .catch(err => {
            console.error("Error loading face-api models:", err);
        });
}

function startVideo() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert("เบราว์เซอร์นี้ไม่รองรับการเข้าถึงกล้อง");
        return;
    }

    navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, 
        audio: false 
    })
    .then(stream => {
        video.srcObject = stream;
        video.muted = true;
        video.onloadedmetadata = () => {
            video.play().then(() => { detectLoop(); }).catch(e => console.error("Play error:", e));
        };
    })
    .catch(err => {
        console.error("Camera access error:", err);
        alert("ไม่สามารถเปิดกล้องได้ กรุณาตรวจสอบสิทธิ์ Camera Permissions");
    });
}

async function detectLoop() {
    if (video && video.readyState >= 2) {
        try {
            const displaySize = { 
                width: video.clientWidth || video.videoWidth || 640, 
                height: video.clientHeight || video.videoHeight || 480 
            };
            
            if (displaySize.width > 0 && displaySize.height > 0) {
                if (liveCanvas.width !== displaySize.width || liveCanvas.height !== displaySize.height) {
                    liveCanvas.width = displaySize.width;
                    liveCanvas.height = displaySize.height;
                }

                const ctx = liveCanvas.getContext('2d');
                ctx.clearRect(0, 0, liveCanvas.width, liveCanvas.height);
                detectedBoxes = [];

                if (isModelLoaded && currentFilterMode === 'cctv') {
                    const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.15 });
                    const detections = await faceapi.detectAllFaces(video, options);

                    if (detections && detections.length > 0) {
                        const resizedDetections = faceapi.resizeResults(detections, displaySize);
                        resizedDetections.forEach(det => {
                            const faceBox = {
                                x: displaySize.width - det.box.x - det.box.width,
                                y: det.box.y,
                                width: det.box.width,
                                height: det.box.height
                            };
                            const boxData = { face: faceBox };
                            detectedBoxes.push(boxData);
                            drawYellowScanFrame(ctx, boxData);
                        });
                    }
                } else if (currentFilterMode === 'violence') {
                    // วาดกราฟิกความรุนแรงสดๆ บนหน้าจอตาม Type ที่สุ่มได้
                    drawViolenceOverlay(ctx, liveCanvas.width, liveCanvas.height, false);
                }
            }
        } catch (err) {}
    }
    requestAnimationFrame(detectLoop);
}

function drawYellowScanFrame(ctx, boxData) {
    if (!boxData) return;
    const face = boxData.face || boxData;
    if (!face || typeof face.x === 'undefined') return;

    ctx.save();
    ctx.strokeStyle = "#ffff00";
    ctx.lineWidth = 2;
    const fx = face.x, fy = face.y, fw = face.width, fh = face.height;
    const flen = Math.min(fw, fh) * 0.25;

    ctx.beginPath();
    ctx.moveTo(fx, fy + flen); ctx.lineTo(fx, fy); ctx.lineTo(fx + flen, fy);
    ctx.moveTo(fx + fw - flen, fy); ctx.lineTo(fx + fw); ctx.lineTo(fx + fw, fy + flen);
    ctx.moveTo(fx + fw, fy + fh - flen); ctx.lineTo(fx + fw); ctx.lineTo(fx + fw, fy + fh);
    ctx.moveTo(fx + flen, fy + fh); ctx.lineTo(fx, fy + fh); ctx.lineTo(fx, fy + fh - flen);
    ctx.stroke();
    ctx.restore();
}

// ฟังก์ชันวาดกราฟิกสุ่ม 4 รูปแบบความรุนแรง
function drawViolenceOverlay(ctx, w, h, isExport = false) {
    ctx.save();
    eyeAngle += 0.05; // ขยับมุมมองตา

    if (currentViolenceType === 1) {
        // Type 1: ความรุนแรงทางร่างกาย (Physical Violence) - โทนแดงเลือด / รอยขีดข่วน
        ctx.fillStyle = 'rgba(180, 0, 0, 0.25)';
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(255, 0, 0, 0.6)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(w * 0.1, h * 0.2); ctx.lineTo(w * 0.3, h * 0.1);
        ctx.moveTo(w * 0.7, h * 0.8); ctx.lineTo(w * 0.9, h * 0.85);
        ctx.stroke();

        if (!isExport) {
            updateViolenceUI("TYPE 1: PHYSICAL VIOLENCE (รอยแผลและการปะทะ)");
        }

    } else if (currentViolenceType === 2) {
        // Type 2: ความรุนแรงทางจิตใจ/วาจา & ไซเบอร์ (Cyberbullying) - ข้อความ Toxic วิ่ง
        ctx.fillStyle = 'rgba(0, 30, 60, 0.35)';
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = 'rgba(255, 50, 50, 0.75)';
        ctx.font = `bold ${Math.round(h * 0.035)}px 'Courier New', monospace`;
        ctx.fillText("YOU ARE WORTHLESS...", w * 0.1, h * 0.3);
        ctx.fillText("DELETE YOURSELF", w * 0.4, h * 0.6);
        ctx.fillText("WHY DO YOU STILL EXIST?", w * 0.15, h * 0.85);

        if (!isExport) {
            updateViolenceUI("TYPE 2: VERBAL & CYBERBULLYING (การคุกคามทางวาจาและไซเบอร์)");
        }

    } else if (currentViolenceType === 3) {
        // Type 3: ความรุนแรงทางเพศและการคุกคาม (Sexual Violence) - รอยมือแปะ + ตากลอกมอง
        ctx.fillStyle = 'rgba(60, 0, 60, 0.35)';
        ctx.fillRect(0, 0, w, h);

        // วาดรูปมือแปะขอบจอ
        ctx.fillStyle = 'rgba(180, 50, 180, 0.35)';
        ctx.beginPath();
        ctx.arc(w * 0.15, h * 0.4, 45, 0, Math.PI * 2);
        ctx.arc(w * 0.85, h * 0.55, 50, 0, Math.PI * 2);
        ctx.fill();

        // วาดดวงตากลอกมอง
        const eyeX = w * 0.5 + Math.sin(eyeAngle) * 15;
        const eyeY = h * 0.15;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(eyeX - 30, eyeY, 16, 0, Math.PI * 2); ctx.arc(eyeX + 30, eyeY, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff0000';
        ctx.beginPath(); ctx.arc(eyeX - 30 + Math.cos(eyeAngle)*5, eyeY, 6, 0, Math.PI * 2); ctx.arc(eyeX + 30 + Math.cos(eyeAngle)*5, eyeY, 6, 0, Math.PI * 2); ctx.fill();

        if (!isExport) {
            updateViolenceUI("TYPE 3: SEXUAL VIOLENCE & INVASION (การละเมิดและคุกคามสายตา)");
        }

    } else if (currentViolenceType === 4) {
        // Type 4: การละเลยและใช้อำนาจกดขี่ (Neglect & Power Abuse) - เงากรงขัง
        ctx.fillStyle = 'rgba(10, 10, 10, 0.55)';
        ctx.fillRect(0, 0, w, h);

        // วาดเงากรงขัง (Prison Bars)
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.lineWidth = 18;
        for (let x = w * 0.1; x < w; x += w * 0.18) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }

        ctx.fillStyle = '#ff3333';
        ctx.font = `bold ${Math.round(h * 0.04)}px 'Courier New', monospace`;
        ctx.textAlign = "center";
        ctx.fillText("[ SYSTEMIC OPPRESSION & SILENCE ]", w * 0.5, h * 0.92);
        ctx.textAlign = "left";

        if (!isExport) {
            updateViolenceUI("TYPE 4: NEGLECT & POWER ABUSE (การใช้อำนาจกดขี่และเพิกเฉย)");
        }
    }
    ctx.restore();
}

function updateViolenceUI(text) {
    const titleEl = document.getElementById('violence-title');
    if (titleEl) titleEl.textContent = text;
}

function switchFilter(mode) {
    currentFilterMode = mode;
    const btnModes = document.querySelectorAll('.btn-mode');
    btnModes.forEach(btn => btn.classList.remove('active'));

    const violenceOverlayDiv = document.getElementById('violence-overlay');

    if (mode === 'cctv') {
        btnModes[0].classList.add('active');
        cameraContainer.classList.remove('portrait-mode', 'violence-mode');
        video.classList.add('cctv-filter');
        cctvTexture.style.display = 'block';
        cctvOverlay.style.display = 'block';
        overlay.style.display = 'none';
        if (violenceOverlayDiv) violenceOverlayDiv.style.display = 'none';

    } else if (mode === 'case') {
        btnModes[1].classList.add('active');
        cameraContainer.classList.add('portrait-mode');
        cameraContainer.classList.remove('violence-mode');
        video.classList.remove('cctv-filter');
        cctvTexture.style.display = 'none';
        cctvOverlay.style.display = 'none';
        overlay.src = 'images/case-frame.png';
        overlay.style.display = 'block';
        if (violenceOverlayDiv) violenceOverlayDiv.style.display = 'none';

    } else if (mode === 'violence') {
        btnModes[2].classList.add('active');
        cameraContainer.classList.remove('portrait-mode');
        cameraContainer.classList.add('violence-mode');
        video.classList.remove('cctv-filter');
        cctvTexture.style.display = 'none';
        cctvOverlay.style.display = 'none';
        overlay.style.display = 'none';
        
        // สุ่มเลข 1 ถึง 4 ทุกครั้งที่กดเปลี่ยนมาโหมดนี้
        currentViolenceType = Math.floor(Math.random() * 4) + 1;
        if (violenceOverlayDiv) violenceOverlayDiv.style.display = 'flex';
    }
}

function takePhoto(e) {
    if (e) e.preventDefault();
    const vW = video.videoWidth;
    const vH = video.videoHeight;
    if (!vW || !vH) { alert("กล้องยังไม่พร้อมใช้งาน"); return; }

    canvas.width = vW;
    canvas.height = vH;
    const ctx = canvas.getContext('2d');

    if (currentFilterMode === 'cctv') {
        ctx.save();
        ctx.translate(vW, 0); ctx.scale(-1, 1);
        ctx.filter = 'grayscale(0.5) sepia(0.3) hue-rotate(90deg) saturate(1.2) contrast(1.3) brightness(0.85)';
        ctx.drawImage(video, 0, 0, vW, vH);
        ctx.restore();

    } else if (currentFilterMode === 'case') {
        ctx.save();
        ctx.translate(vW, 0); ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, vW, vH);
        ctx.restore();
        if (overlay && overlay.complete && overlay.src) {
            ctx.drawImage(overlay, 0, 0, vW, vH);
        }

    } else if (currentFilterMode === 'violence') {
        ctx.save();
        ctx.translate(vW, 0); ctx.scale(-1, 1);
        ctx.filter = 'contrast(1.3) grayscale(0.3)';
        ctx.drawImage(video, 0, 0, vW, vH);
        ctx.restore();

        // วาดกราฟิกความรุนแรงตาม Type ที่สุ่มได้ลงในรูปที่ถ่าย
        drawViolenceOverlay(ctx, vW, vH, true);
    }

    const imageURL = canvas.toDataURL('image/png');
    if (photoResult && photoModal && downloadLink) {
        photoResult.src = imageURL;
        downloadLink.href = imageURL;
        downloadLink.download = `youth-violence-case-${Date.now()}.png`;
        photoModal.style.display = 'flex';
    }
}

function updateClock() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    if (cctvTime) cctvTime.textContent = `${hours}:${minutes}:${seconds}`;
    if (cctvDate) cctvDate.textContent = `${year}-${month}-${day}`;
}