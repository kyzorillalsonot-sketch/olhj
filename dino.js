/**
 * RetroPulse Arcade - T-Rex Cyber Runner Game
 * Features HTML5 Canvas physics, multi-pose vector rendering, skin customization,
 * classic & hyper drive modes, audio synth integration, and local score persistence.
 */

class DinoGame {
    constructor() {
        this.canvas = document.getElementById('dinoCanvas');
        this.ctx = this.canvas.getContext('2d');

        // Internal logical dimension for responsive scaling
        this.baseWidth = 800;
        this.baseHeight = 400;
        this.groundY = 330;

        // Player Dino physics & dimensions
        this.dino = {
            x: 80,
            y: this.groundY - 48,
            width: 44,
            height: 48,
            normalHeight: 48,
            duckHeight: 28,
            vy: 0,
            gravity: 0.75,
            jumpForce: -13.5,
            isJumping: false,
            isDucking: false,
            jumpsLeft: 1,
            maxJumps: 1,
            legFrame: 0,
            animTimer: 0
        };

        // Game State variables
        this.score = 0;
        this.distance = 0;
        this.speed = 6.5;
        this.baseSpeed = 6.5;
        this.maxSpeed = 16.0;

        this.isPlaying = false;
        this.isPaused = false;
        this.hyperMode = false; // Hyper drive mode allows double jump & faster speed

        this.obstacles = [];
        this.nextObstacleTimer = 0;

        this.particles = [];
        this.stars = [];
        this.clouds = [];

        this.gameLoopId = null;
        this.lastTime = 0;

        // Day / Night cycle theme toggle
        this.isNightMode = true;
        this.themeTransition = 0; // 0 for dark, 1 for sunset

        // Color Palettes Definition
        this.colorPalettes = {
            orange: {
                name: 'PLASMA ORANGE',
                main: '#ff5e00',
                glow: '#ff5e00',
                accent: '#ffd700',
                rgb: [255, 94, 0]
            },
            green: {
                name: 'NEON GREEN',
                main: '#39ff14',
                glow: '#39ff14',
                accent: '#00f0ff',
                rgb: [57, 255, 20]
            },
            cyan: {
                name: 'CYBER CYAN',
                main: '#00f0ff',
                glow: '#00f0ff',
                accent: '#ff007f',
                rgb: [0, 240, 255]
            },
            pink: {
                name: 'LASER PINK',
                main: '#ff007f',
                glow: '#ff007f',
                accent: '#ffd700',
                rgb: [255, 0, 127]
            },
            purple: {
                name: 'NEON PURPLE',
                main: '#9d00ff',
                glow: '#9d00ff',
                accent: '#00f0ff',
                rgb: [157, 0, 255]
            },
            yellow: {
                name: 'SOLAR YELLOW',
                main: '#ffd700',
                glow: '#ffd700',
                accent: '#ff5e00',
                rgb: [255, 215, 0]
            }
        };

        this.currentColorKey = localStorage.getItem('retropulse_dino_color') || 'orange';
        if (!this.colorPalettes[this.currentColorKey]) {
            this.currentColorKey = 'orange';
        }

        // DOM Element Hooks
        this.overlay = document.getElementById('dinoOverlay');
        this.overlayTitle = document.getElementById('dinoOverlayTitle');
        this.overlayScore = document.getElementById('dinoOverlayScore');
        this.overlayBtn = document.getElementById('dinoOverlayBtn');
        this.playPauseBtn = document.getElementById('dinoPlayPauseBtn');
        this.resetBtn = document.getElementById('dinoResetBtn');
        this.playText = document.getElementById('dinoPlayText');

        this.scoreLabel = document.getElementById('dinoScore');
        this.highScoreLabel = document.getElementById('dinoHighScore');
        this.speedLabel = document.getElementById('dinoSpeed');
        this.distanceLabel = document.getElementById('dinoDistance');

        this.modeClassicBtn = document.getElementById('dinoModeClassic');
        this.modeHyperBtn = document.getElementById('dinoModeHyper');

        this.colorPickerContainer = document.getElementById('dinoColorPicker');
        this.colorLabel = document.getElementById('dinoColorLabel');

        // Touch Control Pad Hooks
        this.padJumpBtn = document.getElementById('dinoPadJump');
        this.padDuckBtn = document.getElementById('dinoPadDuck');

        // Bindings
        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleKeyUp = this.handleKeyUp.bind(this);

        this.initBackgroundElements();
        this.setupEventListeners();
        this.updateUI();
        this.drawInitialState();
    }

    initBackgroundElements() {
        // Create stars for background
        this.stars = [];
        for (let i = 0; i < 40; i++) {
            this.stars.push({
                x: Math.random() * this.baseWidth,
                y: Math.random() * (this.groundY - 100),
                size: Math.random() * 2 + 1,
                alpha: Math.random() * 0.8 + 0.2,
                speed: Math.random() * 0.3 + 0.1
            });
        }

        // Create clouds
        this.clouds = [];
        for (let i = 0; i < 4; i++) {
            this.clouds.push({
                x: Math.random() * this.baseWidth,
                y: Math.random() * 120 + 30,
                width: Math.random() * 60 + 50,
                speed: Math.random() * 0.4 + 0.2
            });
        }
    }

    setupEventListeners() {
        // Keyboard handlers
        window.addEventListener('keydown', this.handleKeyDown);
        window.addEventListener('keyup', this.handleKeyUp);

        // UI buttons
        if (this.overlayBtn) {
            this.overlayBtn.addEventListener('click', () => this.startOrResumeGame());
        }
        if (this.playPauseBtn) {
            this.playPauseBtn.addEventListener('click', () => this.togglePlayPause());
        }
        if (this.resetBtn) {
            this.resetBtn.addEventListener('click', () => this.resetGame());
        }

        // Game Modes
        if (this.modeClassicBtn) {
            this.modeClassicBtn.addEventListener('click', () => this.setGameMode(false));
        }
        if (this.modeHyperBtn) {
            this.modeHyperBtn.addEventListener('click', () => this.setGameMode(true));
        }

        // Color selector
        if (this.colorPickerContainer) {
            this.colorPickerContainer.querySelectorAll('.color-swatch').forEach(swatch => {
                swatch.addEventListener('click', (e) => {
                    const colorKey = e.currentTarget.getAttribute('data-color');
                    this.setDinoColor(colorKey);
                });
            });
        }

        // Virtual Touch Pad Controls
        if (this.padJumpBtn) {
            const triggerJump = (e) => {
                e.preventDefault();
                this.jump();
            };
            this.padJumpBtn.addEventListener('touchstart', triggerJump, { passive: false });
            this.padJumpBtn.addEventListener('mousedown', triggerJump);
        }

        if (this.padDuckBtn) {
            const startDuck = (e) => {
                e.preventDefault();
                this.setDuck(true);
            };
            const stopDuck = (e) => {
                e.preventDefault();
                this.setDuck(false);
            };
            this.padDuckBtn.addEventListener('touchstart', startDuck, { passive: false });
            this.padDuckBtn.addEventListener('touchend', stopDuck, { passive: false });
            this.padDuckBtn.addEventListener('mousedown', startDuck);
            this.padDuckBtn.addEventListener('mouseup', stopDuck);
            this.padDuckBtn.addEventListener('mouseleave', stopDuck);
        }

        this.highlightActiveColorSwatch();
    }

    removeEventListeners() {
        window.removeEventListener('keydown', this.handleKeyDown);
        window.removeEventListener('keyup', this.handleKeyUp);
    }

    handleKeyDown(e) {
        if (!document.getElementById('screenDino')?.classList.contains('active')) return;

        // Jump keys: Space, ArrowUp, KeyW
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
            e.preventDefault();
            if (!this.isPlaying && !this.isPaused) {
                this.startOrResumeGame();
            } else {
                this.jump();
            }
        }
        // Duck keys: ArrowDown, KeyS
        else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
            e.preventDefault();
            this.setDuck(true);
        }
        // Pause key: KeyP
        else if (e.code === 'KeyP') {
            e.preventDefault();
            this.togglePlayPause();
        }
    }

    handleKeyUp(e) {
        if (!document.getElementById('screenDino')?.classList.contains('active')) return;

        if (e.code === 'ArrowDown' || e.code === 'KeyS') {
            e.preventDefault();
            this.setDuck(false);
        }
    }

    jump() {
        if (!this.isPlaying || this.isPaused) return;

        if (this.dino.jumpsLeft > 0) {
            this.dino.vy = this.dino.jumpForce;
            this.dino.isJumping = true;
            this.dino.jumpsLeft--;

            // Sound effect
            if (typeof synth !== 'undefined') {
                synth.playRotate();
            }

            // Burst particles
            const palette = this.colorPalettes[this.currentColorKey];
            for (let i = 0; i < 8; i++) {
                this.particles.push({
                    x: this.dino.x + 10 + Math.random() * 20,
                    y: this.groundY - 5,
                    vx: (Math.random() - 0.5) * 3,
                    vy: Math.random() * -2 - 1,
                    size: Math.random() * 3 + 2,
                    color: palette.main,
                    life: 1,
                    decay: 0.05
                });
            }
        }
    }

    setDuck(ducking) {
        if (!this.isPlaying || this.isPaused) return;

        this.dino.isDucking = ducking;
        if (ducking) {
            this.dino.height = this.dino.duckHeight;
            // Quick drop if in mid-air
            if (this.dino.isJumping) {
                this.dino.vy += 5;
            }
        } else {
            this.dino.height = this.dino.normalHeight;
        }
    }

    setGameMode(isHyper) {
        this.hyperMode = isHyper;
        this.dino.maxJumps = isHyper ? 2 : 1;
        this.baseSpeed = isHyper ? 8.5 : 6.5;

        if (this.modeClassicBtn && this.modeHyperBtn) {
            this.modeClassicBtn.classList.toggle('active', !isHyper);
            this.modeHyperBtn.classList.toggle('active', isHyper);
        }

        if (typeof synth !== 'undefined') synth.playTick();
        if (typeof showNotification === 'function') {
            showNotification(`Mode switched to: ${isHyper ? 'HYPER DRIVE (Double Jump)' : 'CLASSIC RUNNER'}`);
        }

        if (!this.isPlaying) {
            this.speed = this.baseSpeed;
            this.updateUI();
        }
    }

    setDinoColor(colorKey) {
        if (!this.colorPalettes[colorKey]) return;
        this.currentColorKey = colorKey;
        localStorage.setItem('retropulse_dino_color', colorKey);

        this.highlightActiveColorSwatch();
        if (typeof synth !== 'undefined') synth.playTick();
        this.drawInitialState();
    }

    highlightActiveColorSwatch() {
        if (!this.colorPickerContainer) return;
        this.colorPickerContainer.querySelectorAll('.color-swatch').forEach(swatch => {
            if (swatch.getAttribute('data-color') === this.currentColorKey) {
                swatch.classList.add('active');
            } else {
                swatch.classList.remove('active');
            }
        });

        const palette = this.colorPalettes[this.currentColorKey];
        if (this.colorLabel && palette) {
            this.colorLabel.innerText = palette.name;
            this.colorLabel.style.color = palette.main;
        }
    }

    startOrResumeGame() {
        if (this.isPlaying && this.isPaused) {
            this.isPaused = false;
            this.overlay.classList.remove('active');
            this.playText.innerText = 'PAUSE';
            this.lastTime = performance.now();
            this.gameLoopId = requestAnimationFrame((ts) => this.loop(ts));
            return;
        }

        if (!this.isPlaying) {
            this.resetGame();
            this.isPlaying = true;
            this.isPaused = false;
            this.overlay.classList.remove('active');
            this.playText.innerText = 'PAUSE';
            this.lastTime = performance.now();
            this.gameLoopId = requestAnimationFrame((ts) => this.loop(ts));

            if (typeof synth !== 'undefined') synth.playScore();
        }
    }

    togglePlayPause() {
        if (!this.isPlaying) {
            this.startOrResumeGame();
            return;
        }

        if (this.isPaused) {
            this.isPaused = false;
            this.overlay.classList.remove('active');
            this.playText.innerText = 'PAUSE';
            this.lastTime = performance.now();
            this.gameLoopId = requestAnimationFrame((ts) => this.loop(ts));
            if (typeof synth !== 'undefined') synth.playTick();
        } else {
            this.isPaused = true;
            this.overlayTitle.innerText = 'GAME PAUSED';
            this.overlayScore.innerText = `Current Score: ${Math.floor(this.score)}`;
            this.overlayBtn.innerText = 'RESUME GAME';
            this.overlay.classList.add('active');
            this.playText.innerText = 'RESUME';
            if (typeof synth !== 'undefined') synth.playTick();
        }
    }

    resetGame() {
        if (this.gameLoopId) {
            cancelAnimationFrame(this.gameLoopId);
            this.gameLoopId = null;
        }

        this.dino.y = this.groundY - this.dino.normalHeight;
        this.dino.height = this.dino.normalHeight;
        this.dino.vy = 0;
        this.dino.isJumping = false;
        this.dino.isDucking = false;
        this.dino.maxJumps = this.hyperMode ? 2 : 1;
        this.dino.jumpsLeft = this.dino.maxJumps;

        this.score = 0;
        this.distance = 0;
        this.speed = this.baseSpeed;

        this.obstacles = [];
        this.particles = [];
        this.nextObstacleTimer = 60;

        this.isPlaying = false;
        this.isPaused = false;

        this.overlayTitle.innerText = 'CYBER T-REX RUNNER';
        this.overlayScore.innerText = 'Press Space or Click to Jump!';
        this.overlayBtn.innerText = 'START GAME';
        this.overlay.classList.add('active');
        this.playText.innerText = 'START';

        this.updateUI();
        this.drawInitialState();
    }

    updateUI() {
        if (this.scoreLabel) this.scoreLabel.innerText = Math.floor(this.score);
        if (this.distanceLabel) this.distanceLabel.innerText = `${Math.floor(this.distance)}m`;
        if (this.speedLabel) this.speedLabel.innerText = `${(this.speed / 6.5).toFixed(1)}x`;

        if (this.highScoreLabel && typeof ScoreSystem !== 'undefined') {
            const hs = ScoreSystem.getHighScore('dino');
            this.highScoreLabel.innerText = hs;
        }
    }

    spawnObstacle() {
        const types = ['cactus_small', 'cactus_large', 'cactus_double', 'pterodactyl'];
        const rand = Math.random();
        let type = 'cactus_small';

        if (this.score > 250 && rand > 0.65) {
            type = 'pterodactyl';
        } else if (rand > 0.45) {
            type = 'cactus_double';
        } else if (rand > 0.25) {
            type = 'cactus_large';
        }

        if (type === 'pterodactyl') {
            const heights = [this.groundY - 35, this.groundY - 65, this.groundY - 95];
            const chosenY = heights[Math.floor(Math.random() * heights.length)];
            this.obstacles.push({
                type: 'pterodactyl',
                x: this.baseWidth + 20,
                y: chosenY,
                width: 44,
                height: 32,
                animFrame: 0,
                animTimer: 0
            });
        } else if (type === 'cactus_double') {
            this.obstacles.push({
                type: 'cactus_double',
                x: this.baseWidth + 20,
                y: this.groundY - 48,
                width: 42,
                height: 48
            });
        } else if (type === 'cactus_large') {
            this.obstacles.push({
                type: 'cactus_large',
                x: this.baseWidth + 20,
                y: this.groundY - 54,
                width: 28,
                height: 54
            });
        } else {
            this.obstacles.push({
                type: 'cactus_small',
                x: this.baseWidth + 20,
                y: this.groundY - 38,
                width: 22,
                height: 38
            });
        }
    }

    update(dt) {
        // Increment Score & Distance
        this.score += (this.speed * 0.08);
        this.distance += (this.speed * 0.05);

        // Milestone chime every 100 points
        if (Math.floor(this.score) > 0 && Math.floor(this.score) % 100 === 0 && Math.floor(this.score - this.speed * 0.08) % 100 !== 0) {
            if (typeof synth !== 'undefined') synth.playScore();
        }

        // Night / Day cycle toggle every 500 points
        this.isNightMode = Math.floor(this.score / 500) % 2 === 0;

        // Speed ramp up
        if (this.speed < this.maxSpeed) {
            this.speed += 0.0015;
        }

        // Update Dino Physics
        const currentHeight = this.dino.isDucking ? this.dino.duckHeight : this.dino.normalHeight;

        this.dino.vy += this.dino.gravity;
        this.dino.y += this.dino.vy;

        // Ground Collision
        if (this.dino.y >= this.groundY - currentHeight) {
            this.dino.y = this.groundY - currentHeight;
            this.dino.vy = 0;
            this.dino.isJumping = false;
            this.dino.jumpsLeft = this.dino.maxJumps;

            // Running footstep particles
            if (Math.random() < 0.3) {
                const palette = this.colorPalettes[this.currentColorKey];
                this.particles.push({
                    x: this.dino.x + 5,
                    y: this.groundY - 2,
                    vx: -this.speed * 0.4 + (Math.random() - 0.5),
                    vy: -Math.random() * 1.5,
                    size: Math.random() * 2 + 1,
                    color: palette.main,
                    life: 1,
                    decay: 0.08
                });
            }
        }

        // Running animation timer
        this.dino.animTimer++;
        if (this.dino.animTimer % 5 === 0) {
            this.dino.legFrame = (this.dino.legFrame + 1) % 2;
        }

        // Obstacles Spawning logic
        this.nextObstacleTimer -= (this.speed / 6.5);
        if (this.nextObstacleTimer <= 0) {
            this.spawnObstacle();
            const minGap = 50 + (1000 / this.speed);
            this.nextObstacleTimer = minGap + Math.random() * 40;
        }

        // Move Obstacles & Collision Check
        const palette = this.colorPalettes[this.currentColorKey];

        for (let i = this.obstacles.length - 1; i >= 0; i--) {
            const obs = this.obstacles[i];
            obs.x -= this.speed;

            // Animated Pterodactyl wings
            if (obs.type === 'pterodactyl') {
                obs.animTimer = (obs.animTimer || 0) + 1;
                if (obs.animTimer % 8 === 0) {
                    obs.animFrame = (obs.animFrame + 1) % 2;
                }
            }

            // Remove off-screen obstacles
            if (obs.x + obs.width < -30) {
                this.obstacles.splice(i, 1);
                continue;
            }

            // Precise Bounding Box Collision Check
            const padding = 4;
            const dinoBox = {
                left: this.dino.x + padding,
                right: this.dino.x + (this.dino.isDucking ? 52 : this.dino.width) - padding,
                top: this.dino.y + padding,
                bottom: this.dino.y + currentHeight - padding
            };

            const obsBox = {
                left: obs.x + padding,
                right: obs.x + obs.width - padding,
                top: obs.y + padding,
                bottom: obs.y + obs.height - padding
            };

            if (
                dinoBox.left < obsBox.right &&
                dinoBox.right > obsBox.left &&
                dinoBox.top < obsBox.bottom &&
                dinoBox.bottom > obsBox.top
            ) {
                this.handleGameOver();
                return;
            }
        }

        // Update Background Stars & Clouds
        this.stars.forEach(star => {
            star.x -= star.speed * (this.speed / 6.5);
            if (star.x < 0) star.x = this.baseWidth;
        });

        this.clouds.forEach(cloud => {
            cloud.x -= cloud.speed * (this.speed / 6.5);
            if (cloud.x + cloud.width < 0) cloud.x = this.baseWidth + 50;
        });

        // Update Particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= p.decay;
            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }

        this.updateUI();
    }

    handleGameOver() {
        this.isPlaying = false;
        this.isPaused = false;

        // Collision explosion particles
        const palette = this.colorPalettes[this.currentColorKey];
        for (let i = 0; i < 30; i++) {
            const angle = Math.random() * Math.PI * 2;
            const spd = Math.random() * 6 + 2;
            this.particles.push({
                x: this.dino.x + 20,
                y: this.dino.y + 20,
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd,
                size: Math.random() * 4 + 2,
                color: Math.random() > 0.5 ? palette.main : '#ff007f',
                life: 1,
                decay: 0.03
            });
        }

        const finalScore = Math.floor(this.score);
        const speedFormatted = `Speed ${(this.speed / 6.5).toFixed(1)}x`;

        // Save High Score
        if (typeof ScoreSystem !== 'undefined') {
            ScoreSystem.saveScore('dino', finalScore, speedFormatted);
        }

        if (typeof synth !== 'undefined') {
            synth.playExplosion();
            synth.playGameOver();
        }

        this.overlayTitle.innerText = 'SYSTEM CRASH';
        this.overlayScore.innerText = `Final Score: ${finalScore} | ${speedFormatted}`;
        this.overlayBtn.innerText = 'PLAY AGAIN';
        this.overlay.classList.add('active');
        this.playText.innerText = 'RESTART';

        this.updateUI();
        this.draw();
    }

    draw() {
        this.ctx.clearRect(0, 0, this.baseWidth, this.baseHeight);

        // Draw Background Night/Sunset fill
        if (this.isNightMode) {
            this.ctx.fillStyle = '#0a081a';
        } else {
            const grad = this.ctx.createLinearGradient(0, 0, 0, this.groundY);
            grad.addColorStop(0, '#1c092b');
            grad.addColorStop(0.6, '#3b0e47');
            grad.addColorStop(1, '#66144e');
            this.ctx.fillStyle = grad;
        }
        this.ctx.fillRect(0, 0, this.baseWidth, this.baseHeight);

        // Draw Stars & Clouds
        this.ctx.fillStyle = '#ffffff';
        this.stars.forEach(star => {
            this.ctx.globalAlpha = star.alpha;
            this.ctx.fillRect(star.x, star.y, star.size, star.size);
        });
        this.ctx.globalAlpha = 1.0;

        // Draw Cyber Sun / Horizon Glow in Day Mode
        if (!this.isNightMode) {
            this.ctx.fillStyle = 'rgba(255, 94, 0, 0.15)';
            this.ctx.beginPath();
            this.ctx.arc(this.baseWidth / 2, this.groundY, 120, Math.PI, 0);
            this.ctx.fill();
        }

        // Draw Neon Clouds
        this.ctx.fillStyle = this.isNightMode ? 'rgba(0, 240, 255, 0.1)' : 'rgba(255, 0, 127, 0.15)';
        this.clouds.forEach(cloud => {
            this.ctx.beginPath();
            this.ctx.roundRect(cloud.x, cloud.y, cloud.width, 14, 7);
            this.ctx.fill();
        });

        // Draw Synthwave Grid Ground Track
        const palette = this.colorPalettes[this.currentColorKey];

        // Main Ground Line
        this.ctx.strokeStyle = palette.main;
        this.ctx.lineWidth = 3;
        this.ctx.shadowColor = palette.glow;
        this.ctx.shadowBlur = 10;
        this.ctx.beginPath();
        this.ctx.moveTo(0, this.groundY);
        this.ctx.lineTo(this.baseWidth, this.groundY);
        this.ctx.stroke();
        this.ctx.shadowBlur = 0;

        // Ground Mesh Dotted grid lines moving left
        this.ctx.strokeStyle = 'rgba(0, 240, 255, 0.25)';
        this.ctx.lineWidth = 1;
        const dashOffset = (this.distance * 10) % 30;
        this.ctx.beginPath();
        for (let x = -dashOffset; x < this.baseWidth; x += 30) {
            this.ctx.moveTo(x, this.groundY);
            this.ctx.lineTo(x - 15, this.baseHeight);
        }
        this.ctx.stroke();

        // Draw Obstacles
        this.obstacles.forEach(obs => {
            this.drawObstacle(obs, palette);
        });

        // Draw Player Cyber Dino
        this.drawDino(palette);

        // Draw Particles
        this.particles.forEach(p => {
            this.ctx.fillStyle = p.color;
            this.ctx.globalAlpha = Math.max(0, p.life);
            this.ctx.fillRect(p.x, p.y, p.size, p.size);
        });
        this.ctx.globalAlpha = 1.0;
    }

    drawDino(palette) {
        this.ctx.save();
        this.ctx.shadowColor = palette.glow;
        this.ctx.shadowBlur = 12;

        const d = this.dino;
        const color = palette.main;
        const accent = palette.accent;

        if (d.isDucking) {
            // Ducking Cyber Dino Posture
            const x = d.x;
            const y = d.y;

            // Body
            this.ctx.fillStyle = color;
            this.ctx.beginPath();
            this.ctx.roundRect(x, y + 6, 48, 20, 4);
            this.ctx.fill();

            // Head (extended forward)
            this.ctx.beginPath();
            this.ctx.roundRect(x + 36, y, 20, 16, 3);
            this.ctx.fill();

            // Cyber Visor / Eye
            this.ctx.fillStyle = accent;
            this.ctx.fillRect(x + 48, y + 4, 6, 4);

            // Tail
            this.ctx.fillStyle = color;
            this.ctx.beginPath();
            this.ctx.moveTo(x, y + 10);
            this.ctx.lineTo(x - 10, y + 14);
            this.ctx.lineTo(x, y + 20);
            this.ctx.fill();

            // Running Legs while ducking
            this.ctx.fillStyle = color;
            if (d.legFrame === 0) {
                this.ctx.fillRect(x + 12, y + 24, 6, 8);
                this.ctx.fillRect(x + 32, y + 22, 6, 6);
            } else {
                this.ctx.fillRect(x + 12, y + 22, 6, 6);
                this.ctx.fillRect(x + 32, y + 24, 6, 8);
            }
        } else {
            // Standing / Running Cyber Dino Posture
            const x = d.x;
            const y = d.y;

            // Head & Jaw
            this.ctx.fillStyle = color;
            this.ctx.beginPath();
            this.ctx.roundRect(x + 18, y, 24, 20, 4);
            this.ctx.fill();

            // Cyber Visor / Glowing Eye
            this.ctx.fillStyle = accent;
            this.ctx.fillRect(x + 32, y + 4, 8, 4);

            // Neck & Torso
            this.ctx.fillStyle = color;
            this.ctx.beginPath();
            this.ctx.roundRect(x + 8, y + 16, 26, 22, 4);
            this.ctx.fill();

            // Arm
            this.ctx.fillRect(x + 28, y + 22, 8, 4);

            // Cyber Tail
            this.ctx.beginPath();
            this.ctx.moveTo(x + 10, y + 20);
            this.ctx.lineTo(x - 10, y + 28);
            this.ctx.lineTo(x + 8, y + 32);
            this.ctx.fill();

            // Legs (animated frame)
            this.ctx.fillStyle = color;
            if (d.isJumping) {
                // Tucked legs during jump
                this.ctx.fillRect(x + 12, y + 38, 6, 8);
                this.ctx.fillRect(x + 24, y + 38, 6, 8);
            } else {
                if (d.legFrame === 0) {
                    this.ctx.fillRect(x + 12, y + 38, 6, 10);
                    this.ctx.fillRect(x + 26, y + 36, 6, 6);
                } else {
                    this.ctx.fillRect(x + 12, y + 36, 6, 6);
                    this.ctx.fillRect(x + 26, y + 38, 6, 10);
                }
            }
        }

        this.ctx.restore();
    }

    drawObstacle(obs, palette) {
        this.ctx.save();
        this.ctx.shadowBlur = 10;

        if (obs.type === 'pterodactyl') {
            // Cyber Pterodactyl Drone
            this.ctx.shadowColor = '#00f0ff';
            this.ctx.fillStyle = '#00f0ff';

            const x = obs.x;
            const y = obs.y;

            // Body
            this.ctx.beginPath();
            this.ctx.roundRect(x + 10, y + 10, 24, 12, 3);
            this.ctx.fill();

            // Head / Beak
            this.ctx.beginPath();
            this.ctx.moveTo(x + 10, y + 10);
            this.ctx.lineTo(x - 6, y + 16);
            this.ctx.lineTo(x + 10, y + 18);
            this.ctx.fill();

            // Visor Eye
            this.ctx.fillStyle = '#ff007f';
            this.ctx.fillRect(x + 2, y + 13, 4, 3);

            // Flapping Wings
            this.ctx.fillStyle = '#00f0ff';
            this.ctx.beginPath();
            if (obs.animFrame === 0) {
                // Wing up
                this.ctx.moveTo(x + 18, y + 12);
                this.ctx.lineTo(x + 26, y - 8);
                this.ctx.lineTo(x + 30, y + 12);
            } else {
                // Wing down
                this.ctx.moveTo(x + 18, y + 14);
                this.ctx.lineTo(x + 26, y + 28);
                this.ctx.lineTo(x + 30, y + 14);
            }
            this.ctx.fill();
        } else {
            // Cyber Cacti
            this.ctx.shadowColor = '#ff007f';
            this.ctx.fillStyle = '#ff007f';

            const x = obs.x;
            const y = obs.y;
            const w = obs.width;
            const h = obs.height;

            if (obs.type === 'cactus_double') {
                this.drawSingleCactus(x, y + 8, 18, h - 8);
                this.drawSingleCactus(x + 22, y, 20, h);
            } else {
                this.drawSingleCactus(x, y, w, h);
            }
        }

        this.ctx.restore();
    }

    drawSingleCactus(x, y, w, h) {
        // Main stem
        this.ctx.beginPath();
        this.ctx.roundRect(x + w * 0.3, y, w * 0.4, h, 4);
        this.ctx.fill();

        // Left arm
        this.ctx.beginPath();
        this.ctx.roundRect(x, y + h * 0.3, w * 0.4, h * 0.3, 3);
        this.ctx.roundRect(x, y + h * 0.15, w * 0.2, h * 0.3, 2);
        this.ctx.fill();

        // Right arm
        this.ctx.beginPath();
        this.ctx.roundRect(x + w * 0.6, y + h * 0.4, w * 0.4, h * 0.3, 3);
        this.ctx.roundRect(x + w * 0.8, y + h * 0.25, w * 0.2, h * 0.3, 2);
        this.ctx.fill();
    }

    drawInitialState() {
        this.draw();
    }

    loop(timestamp) {
        if (!this.isPlaying || this.isPaused) return;

        const dt = timestamp - this.lastTime;
        this.lastTime = timestamp;

        this.update(dt);
        this.draw();

        this.gameLoopId = requestAnimationFrame((ts) => this.loop(ts));
    }

    destroy() {
        if (this.gameLoopId) {
            cancelAnimationFrame(this.gameLoopId);
            this.gameLoopId = null;
        }
        this.isPlaying = false;
        this.isPaused = false;
        this.removeEventListeners();
    }
}

// Global initialization hook called by main.js when opening screenDino
window.initDinoGame = function() {
    if (window.dinoGame) {
        window.dinoGame.destroy();
    }
    window.dinoGame = new DinoGame();
};
