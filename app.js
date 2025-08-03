class HandDrawingApp {
    constructor() {
        this.video = document.getElementById('video');
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.cursor = document.getElementById('cursor');
        this.status = document.getElementById('status');
        this.loading = document.getElementById('loading');
        this.clearBtn = document.getElementById('clearBtn');
        this.colorOptions = document.querySelectorAll('.color-option');
        
        this.isDrawing = false;
        this.lastX = 0;
        this.lastY = 0;
        this.hands = null;
        this.camera = null;
        this.currentColor = '#ffffff';
        
        this.init();
    }
    
    async init() {
        try {
            await this.setupCamera();
            await this.setupCanvas();
            await this.setupHandTracking();
            this.setupEventListeners();
            this.startHandTracking();
        } catch (error) {
            console.error('Initialization error:', error);
            this.updateStatus('Error: ' + error.message);
        }
    }
    
    async setupCamera() {
        this.updateStatus('Setting up camera...');
        
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: 'user'
            }
        });
        
        this.video.srcObject = stream;
        
        return new Promise((resolve) => {
            this.video.onloadedmetadata = () => {
                this.updateStatus('Camera ready');
                resolve();
            };
        });
    }
    
    setupCanvas() {
        this.canvas.width = this.video.videoWidth || window.innerWidth;
        this.canvas.height = this.video.videoHeight || window.innerHeight;
        
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.lineWidth = 3;
        this.ctx.strokeStyle = this.currentColor;
        
        this.cursor.style.background = this.currentColor;
        
        window.addEventListener('resize', () => {
            this.canvas.width = this.video.videoWidth || window.innerWidth;
            this.canvas.height = this.video.videoHeight || window.innerHeight;
        });
    }
    
    async setupHandTracking() {
        this.updateStatus('Loading hand tracking model...');
        
        this.hands = new Hands({
            locateFile: (file) => {
                return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
            }
        });
        
        this.hands.setOptions({
            maxNumHands: 1,
            modelComplexity: 1,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
        });
        
        this.hands.onResults(this.onResults.bind(this));
        
        this.camera = new Camera(this.video, {
            onFrame: async () => {
                await this.hands.send({image: this.video});
            },
            width: 1280,
            height: 720
        });
        
        this.loading.style.display = 'none';
        this.updateStatus('Hand tracking ready');
    }
    
    startHandTracking() {
        this.camera.start();
    }
    
    setupEventListeners() {
        this.clearBtn.addEventListener('click', () => {
            this.clearCanvas();
        });
        
        this.colorOptions.forEach(option => {
            option.addEventListener('click', () => {
                this.selectColor(option);
            });
        });
    }
    
    selectColor(option) {
        this.colorOptions.forEach(opt => opt.classList.remove('active'));
        option.classList.add('active');
        this.currentColor = option.dataset.color;
        this.ctx.strokeStyle = this.currentColor;
        
        this.cursor.style.background = this.currentColor;
    }
    
    onResults(results) {
        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            const landmarks = results.multiHandLandmarks[0];
            this.processHandLandmarks(landmarks);
            this.updateStatus('Hand detected - Ready to draw');
        } else {
            this.hideCursor();
            this.isDrawing = false;
            this.updateStatus('No hand detected');
        }
    }
    
    processHandLandmarks(landmarks) {
        const indexFingerTip = landmarks[8];
        const indexFingerPip = landmarks[6];
        const middleFingerTip = landmarks[12];
        
        const x = (1 - indexFingerTip.x) * this.canvas.width;
        const y = indexFingerTip.y * this.canvas.height;
        
        this.showCursor(x, y);
        
        const isPointing = indexFingerTip.y < indexFingerPip.y;
        const isMiddleFingerUp = middleFingerTip.y < landmarks[10].y;
        
        if (isPointing && !isMiddleFingerUp) {
            if (!this.isDrawing) {
                this.startDrawing(x, y);
            } else {
                this.continuDrawing(x, y);
            }
        } else {
            this.stopDrawing();
        }
    }
    
    showCursor(x, y) {
        this.cursor.style.left = x + 'px';
        this.cursor.style.top = y + 'px';
        this.cursor.style.display = 'block';
    }
    
    hideCursor() {
        this.cursor.style.display = 'none';
    }
    
    startDrawing(x, y) {
        this.isDrawing = true;
        this.lastX = x;
        this.lastY = y;
        
        this.ctx.beginPath();
        this.ctx.moveTo(x, y);
    }
    
    continuDrawing(x, y) {
        if (!this.isDrawing) return;
        
        this.ctx.lineTo(x, y);
        this.ctx.stroke();
        
        this.lastX = x;
        this.lastY = y;
    }
    
    stopDrawing() {
        if (this.isDrawing) {
            this.isDrawing = false;
            this.ctx.beginPath();
        }
    }
    
    updateStatus(message) {
        this.status.textContent = message;
    }
    
    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new HandDrawingApp();
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'c' || e.key === 'C') {
        const app = window.handDrawingApp;
        if (app) {
            app.clearCanvas();
        }
    }
});