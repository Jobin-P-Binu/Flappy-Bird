/**
 * Windy Flappy Bird
 * A crisp, responsive Flappy Bird clone with wind mechanics.
 */

/* --- Configuration --- */
const CONFIG = {
    gravity: 0.25,          // Downward acceleration
    flapStrength: -6,       // Upward velocity on flap
    spawnRate: 120,         // Frames between pipe spawns (approx 2s at 60fps)
    gameSpeed: 3,           // Base horizontal speed of pipes
    pipeGap: 180,           // Vertical gap between pipes
    pipeWidth: 60,          // Width of obstacle pipes
    windChangeInterval: 300,// Frames between wind changes (approx 5s)
    maxWindSpeed: 1.5       // Maximum wind force
};

/* --- Assets --- */
const flapSound = document.getElementById('flap-sound');

/* --- Classes --- */

class Wind {
    constructor() {
        this.x = 0; // Horizontal wind force (+ right, - left)
        this.y = 0; // Vertical wind force (+ down, - up)
        this.timer = 0;
        this.arrowElement = document.getElementById('wind-arrow');
        this.strengthElement = document.getElementById('wind-strength');
        this.updateUI();
    }

    update() {
        this.timer++;
        if (this.timer > CONFIG.windChangeInterval) {
            this.randomize();
            this.timer = 0;
        }
    }

    randomize() {
        // Randomize wind direction and strength
        // X: -CONFIG.maxWindSpeed to +CONFIG.maxWindSpeed
        // Y: -CONFIG.maxWindSpeed/2 to +CONFIG.maxWindSpeed/2 (less vertical wind)
        
        this.x = (Math.random() * 2 - 1) * CONFIG.maxWindSpeed;
        this.y = (Math.random() * 2 - 1) * (CONFIG.maxWindSpeed * 0.5);

        this.updateUI();
    }

    updateUI() {
        // Calculate angle for the arrow
        // Math.atan2(y, x) returns radians.
        const angle = Math.atan2(this.y, this.x);
        const degrees = angle * (180 / Math.PI);
        
        // Calculate magnitude for strength display
        const magnitude = Math.sqrt(this.x*this.x + this.y*this.y);
        const intensity = magnitude / CONFIG.maxWindSpeed; // 0 to 1 approx

        this.arrowElement.style.transform = `rotate(${degrees}deg)`;
        
        // Reset scale first
        this.arrowElement.style.scale = 1 + intensity * 0.5;

        let text = "Calm";
        if (intensity > 0.3) text = "Breezy";
        if (intensity > 0.7) text = "Stormy";
        
        this.strengthElement.textContent = text;
    }

    reset() {
        this.x = 0;
        this.y = 0;
        this.timer = 0;
        this.updateUI();
    }
}

class Bird {
    constructor(canvasWidth, canvasHeight) {
        this.radius = 15;
        this.x = canvasWidth / 3;
        this.y = canvasHeight / 2;
        this.velocity = 0;
        this.driftX = 0; // Horizontal drift from wind
        this.color = '#ffd700'; // Gold
    }

    flap() {
        this.velocity = CONFIG.flapStrength;
        
        // Reset and play sound
        if (flapSound) {
            flapSound.currentTime = 0;
            flapSound.play().catch(e => console.log("Audio play blocked until interaction"));
        }
    }

    update(wind) {
        // Apply Gravity
        this.velocity += CONFIG.gravity;
        
        // Apply Wind (Vertical)
        this.velocity += wind.y * 0.05; // damping wind effect

        // Apply Wind (Horizontal position)
        // We move the bird horizontally based on wind X
        this.x += wind.x;

        // Apply Velocity
        this.y += this.velocity;

        // Rotate based on velocity for visual flair
        this.rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, (this.velocity * 0.1)));
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        
        // Draw Bird Body
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.closePath();

        // Eye
        ctx.beginPath();
        ctx.arc(6, -6, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(8, -6, 1.5, 0, Math.PI * 2);
        ctx.fill();

        // Beak
        ctx.beginPath();
        ctx.moveTo(8, 2);
        ctx.lineTo(16, 6);
        ctx.lineTo(8, 10);
        ctx.fillStyle = '#ff6b6b';
        ctx.fill();

        ctx.restore();
    }
}

class Pipe {
    constructor(canvasWidth, canvasHeight) {
        this.width = CONFIG.pipeWidth;
        this.x = canvasWidth;
        this.highlighted = false; // For scoring or visuals
        this.passed = false;

        // Generate random height for the gap
        // Gap cannot be too high or too low
        const minHeight = 50;
        const maxPos = canvasHeight - minHeight - CONFIG.pipeGap;
        this.topHeight = Math.floor(Math.random() * (maxPos - minHeight)) + minHeight;
        
        this.bottomY = this.topHeight + CONFIG.pipeGap;
        this.bottomHeight = canvasHeight - this.bottomY;
    }

    update() {
        this.x -= CONFIG.gameSpeed;
    }

    draw(ctx, canvasHeight) {
        ctx.fillStyle = '#2ecc71'; // Green pipe color
        ctx.strokeStyle = '#27ae60'; // Darker border
        ctx.lineWidth = 3;

        // Top Pipe
        ctx.fillRect(this.x, 0, this.width, this.topHeight);
        ctx.strokeRect(this.x, 0, this.width, this.topHeight);
        
        // Pipe Cap (Top)
        ctx.fillRect(this.x - 2, this.topHeight - 20, this.width + 4, 20);
        ctx.strokeRect(this.x - 2, this.topHeight - 20, this.width + 4, 20);

        // Bottom Pipe
        ctx.fillRect(this.x, this.bottomY, this.width, this.bottomHeight);
        ctx.strokeRect(this.x, this.bottomY, this.width, this.bottomHeight);

        // Pipe Cap (Bottom)
        ctx.fillRect(this.x - 2, this.bottomY, this.width + 4, 20);
        ctx.strokeRect(this.x - 2, this.bottomY, this.width + 4, 20);
    }
}

/* --- Game Engine --- */

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.resize();
        window.addEventListener('resize', () => this.resize());

        this.bird = new Bird(this.canvas.width, this.canvas.height);
        this.wind = new Wind();
        this.pipes = [];
        
        this.score = 0;
        this.highScore = localStorage.getItem('windyBirdHighScore') || 0;
        
        this.frameCount = 0;
        this.isRunning = false;
        this.isGameOver = false;

        // UI
        this.scoreDisplay = document.getElementById('score-display');
        this.startScreen = document.getElementById('start-screen');
        this.gameOverScreen = document.getElementById('game-over-screen');
        this.finalScoreEl = document.getElementById('final-score');
        this.bestScoreEl = document.getElementById('best-score');
        this.restartBtn = document.getElementById('restart-btn');

        // Input
        this.handleInput = this.handleInput.bind(this);
        document.addEventListener('keydown', this.handleInput);
        document.addEventListener('touchstart', this.handleInput);
        document.addEventListener('mousedown', this.handleInput);
        
        this.restartBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent triggering flap immediately
            this.reset();
        });

        // Loop
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    handleInput(e) {
        if (e.type === 'keydown' && e.code !== 'Space') return;
        if (e.type === 'touchstart') e.preventDefault(); // Prevent scroll
        
        if (!this.isRunning && !this.isGameOver) {
            this.start();
        } else if (this.isRunning) {
            this.bird.flap();
        }
    }

    start() {
        this.isRunning = true;
        this.startScreen.classList.add('hidden');
        this.startScreen.classList.remove('active');
        
        // Initialize Audio context on first user interact if needed
        if (flapSound.paused) {
           flapSound.load(); 
        }
    }

    reset() {
        this.bird = new Bird(this.canvas.width, this.canvas.height);
        this.wind.reset();
        this.pipes = [];
        this.score = 0;
        this.frameCount = 0;
        this.isRunning = false; // Go back to start screen or start immediately? User usually expects immediate restart or back to lobby. Let's go to lobby for clarity.
        
        this.isGameOver = false;
        this.gameOverScreen.classList.add('hidden');
        this.gameOverScreen.classList.remove('active');
        this.startScreen.classList.remove('hidden');
        this.startScreen.classList.add('active');
        
        this.scoreDisplay.textContent = this.score;
        this.draw(); // Draw initial state
    }

    gameOver() {
        this.isRunning = false;
        this.isGameOver = true;
        
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('windyBirdHighScore', this.highScore);
        }

        this.finalScoreEl.textContent = this.score;
        this.bestScoreEl.textContent = this.highScore;
        this.gameOverScreen.classList.remove('hidden');
        this.gameOverScreen.classList.add('active');
    }

    update() {
        if (!this.isRunning) return;

        this.frameCount++;
        
        // Update Wind
        this.wind.update();

        // Update Bird
        this.bird.update(this.wind);

        // Pipe Spawning
        if (this.frameCount % CONFIG.spawnRate === 0) {
            this.pipes.push(new Pipe(this.canvas.width, this.canvas.height));
        }

        // Update Pipes & Collision
        for (let i = this.pipes.length - 1; i >= 0; i--) {
            const pipe = this.pipes[i];
            pipe.update();

            // Remove off-screen pipes
            if (pipe.x + pipe.width < 0) {
                this.pipes.splice(i, 1);
                continue;
            }

            // check passed
            if (!pipe.passed && this.bird.x > pipe.x + pipe.width) {
                this.score++;
                this.scoreDisplay.textContent = this.score;
                pipe.passed = true;
            }

            // Collision Detection
            if (this.checkCollision(this.bird, pipe)) {
                this.gameOver();
            }
        }

        // Boundaries Collision
        if (this.bird.y + this.bird.radius >= this.canvas.height || this.bird.y - this.bird.radius <= 0) {
            this.gameOver();
        }
        
        // Prevent bird from flying too far right or left due to wind
        if (this.bird.x < this.bird.radius) this.bird.x = this.bird.radius;
        if (this.bird.x > this.canvas.width - this.bird.radius) this.bird.x = this.canvas.width - this.bird.radius;
    }

    checkCollision(bird, pipe) {
        // AABB box collision
        
        const birdLeft = bird.x - bird.radius/2; // rough box for bird
        const birdRight = bird.x + bird.radius/2;
        const birdTop = bird.y - bird.radius/2;
        const birdBottom = bird.y + bird.radius/2;

        const pipeLeft = pipe.x;
        const pipeRight = pipe.x + pipe.width;

        // Check if within pipe's horizontal channel
        if (birdRight > pipeLeft && birdLeft < pipeRight) {
            // Check vertical collision (hitting top pipe OR hitting bottom pipe)
            // Top pipe goes from 0 to pipe.topHeight
            // Bottom pipe goes from pipe.bottomY to canvasHeight
            if (birdTop < pipe.topHeight || birdBottom > pipe.bottomY) {
                return true;
            }
        }
        return false;
    }

    draw() {
        // Background
        // Create gradient based on wind for extra flair?
        // Let's keep it simple blue for now, defined in CSS, but we clearRect.
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw Pipes
        this.pipes.forEach(pipe => pipe.draw(this.ctx, this.canvas.height));

        // Draw Bird
        this.bird.draw(this.ctx);
    }

    loop() {
        this.update();
        this.draw();
        requestAnimationFrame(this.loop);
    }
}

// Start Game
window.onload = () => {
    const game = new Game();
};
