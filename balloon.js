/**
 * RetroPulse Arcade - Hot Air Balloon (Neon Balloon Ride) Game
 * Features HTML5 Canvas buoyancy physics, thermal fuel management, 
 * wind drafts, obstacle avoidance, energy orb pickups, and visual particle flame effects.
 */

class BalloonGame {
    constructor() {
        this.canvas = document.getElementById('balloonCanvas');
        this.ctx = this.canvas.getContext('2d');

        this.baseWidth = 800;
        this.baseHeight = 500;

        // Hot Air Balloon Physics & State
        this.balloon = {
            x: 160,
            y: 250,
            vy: 0,
            radius: 26,
            basketWidth: 20,
            basketHeight: 16,
            gravity: 0.32,
            burnerThrust: -0.75,
            maxSpeedY: 7.5,
            fuel: 100,
            maxFuel: 100,
            burnerActive: false,
            shieldActive: false,
            shieldTimer: 0,
            wobble: 0
        };

        // Game State variables
        this.score = 0;
        this.altitude = 0;
        this.speed = 4.5;
        this.baseSpeed = 4.5;
        this.maxSpeed = 12.0;

        this.isPlaying = false;
        this.isPaused = false;
        this.turboMode = false; // Turbo Rise mode (faster obstacles & strong winds)

        this.obstacles = [];
        this.collectibles = [];
        this.particles = [];
        this.clouds = [];
        this.stars = [];

        this.nextSpawnTimer = 0;

        this.gameLoopId = null;
        this.lastTime = 0;

        // Color Palettes Definition
        this.colorPalettes = {
            purple: {
                name: 'ELECTRIC PLASMA',
                envelope: '#9d00ff',
                stripe: '#00f0ff',
                glow: '#9d00ff',
                accent: '#ff007f',
                rgb: [157, 0, 255]
            },
            orange: {
                name: 'SOLAR FLARE',
                envelope: '#ff5e00',
                stripe: '#ffd700',
                glow: '#ff5e00',
                accent: '#ff007f',
                rgb: [255, 94, 0]
            },
            pink: {
                name: 'LASER PINK',
                envelope: '#ff007f',
                stripe: '#00f0ff',
                glow: '#ff007f',
                accent: '#ffd700',
                rgb: [255, 0, 127]
            },
            green: {
                name: 'CYBER EMERALD',
                envelope: '#39ff14',
                stripe: '#00f0ff',
                glow: '#39ff14',
                accent: '#ffd700',
                rgb: [57, 255, 20]
            },
            cyan: {
                name: 'CYBER CYAN',
                envelope: '#00f0ff',
                stripe: '#9d00ff',
                glow: '#00f0ff',
                accent: '#39ff14',
                rgb: [0, 240, 255]
            },
            yellow: {
                name: 'SOLAR GOLD',
                envelope: '#ffd700',
                stripe: '#ff5e00',
                glow: '#ffd700',
                accent: '#00f0ff',
                rgb: [255, 215, 0]
            }
        };

        this.currentColorKey = localStorage.getItem('retropulse_balloon_color') || 'purple';
        if (!this.colorPalettes[this.currentColorKey]) {
            this.currentColorKey = 'purple';
        }

        // DOM Element Hooks
        this.overlay = document.getElementById('balloonOverlay');
        this.overlayTitle = document.getElementById('balloonOverlayTitle');
        this.overlayScore = document.getElementById('balloonOverlayScore');
        this.overlayBtn = document.getElementById('balloonOverlayBtn');
        this.playPauseBtn = document.getElementById('balloonPlayPauseBtn');
        this.resetBtn = document.getElementById('balloonResetBtn');
        this.playText = document.getElementById('balloonPlayText');

        this.scoreLabel = document.getElementById('balloonScore');
        this.highScoreLabel = document.getElementById('balloonHighScore');
        this.altitudeLabel = document.getElementById('balloonAltitude');
        this.fuelBarFill = document.getElementById('balloonFuelFill');
        this.fuelPercentText = document.getElementById('balloonFuelPercent');

        this.modeClassicBtn = document.getElementById('balloonModeClassic');
        this.modeTurboBtn = document.getElementById('balloonModeTurbo');

        this.colorPickerContainer = document.getElementById('balloonColorPicker');
        this.colorLabel = document.getElementById('balloonColorLabel');

        // Touch Control Hook
        this.padRiseBtn = document.getElementById('balloonPadRise');

        // Bindings
        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleKeyUp = this.handleKeyUp.bind(this);

        this.initEnvironment();
        this.setupEventListeners();
        this.updateUI();
        this.drawInitialState();
    }

    initEnvironment() {
        // Starfield background
        this.stars = [];
        for (let i = 0; i < 50; i++) {
            this.stars.push({
                x: Math.random() * this.baseWidth,
                y: Math.random() * this.baseHeight,
                size: Math.random() * 2 + 1,
                alpha: Math.random() * 0.8 + 0.2,
                speed: Math.random() * 0.4 + 0.1
            });
        }

        // Cloudscape
        this.clouds = [];
        for (let i = 0; i < 6; i++) {
            this.clouds.push({
                x: Math.random() * this.baseWidth,
                y: Math.random() * this.baseHeight,
                width: Math.random() * 100 + 70,
                height: Math.random() * 25 + 15,
                speed: Math.random() * 0.6 + 0.2
            });
        }
    }

    setupEventListeners() {
        window.addEventListener('keydown', this.handleKeyDown);
        window.addEventListener('keyup', this.handleKeyUp);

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
        if (this.modeTurboBtn) {
            this.modeTurboBtn.addEventListener('click', () => this.setGameMode(true));
        }

        // Color selector
        if (this.colorPickerContainer) {
            this.colorPickerContainer.querySelectorAll('.color-swatch').forEach(swatch => {
                swatch.addEventListener('click', (e) => {
                    const colorKey = e.currentTarget.getAttribute('data-color');
                    this.setBalloonColor(colorKey);
                });
            });
        }

        // Mouse / Canvas Hold Burner Controls
        const startBurner = (e) => {
            if (!this.isPlaying || this.isPaused) return;
            e.preventDefault();
            this.balloon.burnerActive = true;
        };

        const stopBurner = (e) => {
            if (!this.isPlaying || this.isPaused) return;
            e.preventDefault();
            this.balloon.burnerActive = false;
        };

        if (this.canvas) {
            this.canvas.addEventListener('mousedown', startBurner);
            this.canvas.addEventListener('mouseup', stopBurner);
            this.canvas.addEventListener('touchstart', startBurner, { passive: false });
            this.canvas.addEventListener('touchend', stopBurner, { passive: false });
        }

        if (this.padRiseBtn) {
            this.padRiseBtn.addEventListener('mousedown', startBurner);
            this.padRiseBtn.addEventListener('mouseup', stopBurner);
            this.padRiseBtn.addEventListener('touchstart', startBurner, { passive: false });
            this.padRiseBtn.addEventListener('touchend', stopBurner, { passive: false });
        }

        this.highlightActiveColorSwatch();
    }

    removeEventListeners() {
        window.removeEventListener('keydown', this.handleKeyDown);
        window.removeEventListener('keyup', this.handleKeyUp);
    }

    handleKeyDown(e) {
        if (!document.getElementById('screenBalloon')?.classList.contains('active')) return;

        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
            e.preventDefault();
            if (!this.isPlaying && !this.isPaused) {
                this.startOrResumeGame();
            } else {
                this.balloon.burnerActive = true;
            }
        } else if (e.code === 'KeyP') {
            e.preventDefault();
            this.togglePlayPause();
        }
    }

    handleKeyUp(e) {
        if (!document.getElementById('screenBalloon')?.classList.contains('active')) return;

        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
            e.preventDefault();
            this.balloon.burnerActive = false;
        }
    }

    setGameMode(isTurbo) {
        this.turboMode = isTurbo;
        this.baseSpeed = isTurbo ? 6.5 : 4.5;

        if (this.modeClassicBtn && this.modeTurboBtn) {
            this.modeClassicBtn.classList.toggle('active', !isTurbo);
            this.modeTurboBtn.classList.toggle('active', isTurbo);
        }

        if (typeof synth !== 'undefined') synth.playTick();
        if (typeof showNotification === 'function') {
            showNotification(`Mode switched to: ${isTurbo ? 'TURBO RISE (High Wind & Speed)' : 'CLASSIC FLIGHT'}`);
        }

        if (!this.isPlaying) {
            this.speed = this.baseSpeed;
            this.updateUI();
        }
    }

    setBalloonColor(colorKey) {
        if (!this.colorPalettes[colorKey]) return;
        this.currentColorKey = colorKey;
        localStorage.setItem('retropulse_balloon_color', colorKey);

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
            this.colorLabel.style.color = palette.envelope;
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
            this.overlayTitle.innerText = 'FLIGHT PAUSED';
            this.overlayScore.innerText = `Current Score: ${Math.floor(this.score)}`;
            this.overlayBtn.innerText = 'RESUME FLIGHT';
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

        this.balloon.y = 250;
        this.balloon.vy = 0;
        this.balloon.fuel = 100;
        this.balloon.burnerActive = false;
        this.balloon.shieldActive = false;
        this.balloon.shieldTimer = 0;

        this.score = 0;
        this.altitude = 0;
        this.speed = this.baseSpeed;

        this.obstacles = [];
        this.collectibles = [];
        this.particles = [];
        this.nextSpawnTimer = 40;

        this.isPlaying = false;
        this.isPaused = false;

        this.overlayTitle.innerText = 'NEON BALLOON RIDE';
        this.overlayScore.innerText = 'Hold Space or Click to Fire Burner!';
        this.overlayBtn.innerText = 'START FLIGHT';
        this.overlay.classList.add('active');
        this.playText.innerText = 'START';

        this.updateUI();
        this.drawInitialState();
    }

    updateUI() {
        if (this.scoreLabel) this.scoreLabel.innerText = Math.floor(this.score);
        if (this.altitudeLabel) this.altitudeLabel.innerText = `${Math.floor(this.altitude)}m`;

        if (this.fuelBarFill && this.fuelPercentText) {
            const pct = Math.max(0, Math.min(100, Math.floor(this.balloon.fuel)));
            this.fuelBarFill.style.width = `${pct}%`;
            this.fuelPercentText.innerText = `${pct}%`;

            if (pct < 25) {
                this.fuelBarFill.style.background = 'var(--pink)';
            } else if (pct < 50) {
                this.fuelBarFill.style.background = 'var(--yellow)';
            } else {
                this.fuelBarFill.style.background = 'linear-gradient(90deg, var(--cyan), var(--green))';
            }
        }

        if (this.highScoreLabel && typeof ScoreSystem !== 'undefined') {
            const hs = ScoreSystem.getHighScore('balloon');
            this.highScoreLabel.innerText = hs;
        }
    }

    spawnElements() {
        const rand = Math.random();

        // Spawn Obstacle
        if (rand > 0.35) {
            const types = ['storm_cloud', 'drone', 'spikes'];
            const type = types[Math.floor(Math.random() * types.length)];

            if (type === 'storm_cloud') {
                this.obstacles.push({
                    type: 'storm_cloud',
                    x: this.baseWidth + 40,
                    y: Math.random() * (this.baseHeight - 120) + 40,
                    width: 70,
                    height: 40,
                    sparkTimer: 0
                });
            } else if (type === 'drone') {
                this.obstacles.push({
                    type: 'drone',
                    x: this.baseWidth + 30,
                    y: Math.random() * (this.baseHeight - 100) + 50,
                    width: 36,
                    height: 36,
                    rotation: 0
                });
            } else {
                this.obstacles.push({
                    type: 'spikes',
                    x: this.baseWidth + 30,
                    y: Math.random() * (this.baseHeight - 140) + 60,
                    width: 32,
                    height: 60
                });
            }
        }

        // Spawn Collectible
        const itemRand = Math.random();
        if (itemRand > 0.4) {
            let cType = 'orb';
            if (itemRand > 0.85) cType = 'shield';
            else if (itemRand > 0.65 || this.balloon.fuel < 40) cType = 'fuel';

            this.collectibles.push({
                type: cType,
                x: this.baseWidth + 50,
                y: Math.random() * (this.baseHeight - 100) + 50,
                radius: 14,
                wobble: 0
            });
        }
    }

    update(dt) {
        // Increment Score & Altitude
        this.score += (this.speed * 0.08);
        this.altitude += (this.speed * 0.06);

        // Milestone chime every 100 points
        if (Math.floor(this.score) > 0 && Math.floor(this.score) % 100 === 0 && Math.floor(this.score - this.speed * 0.08) % 100 !== 0) {
            if (typeof synth !== 'undefined') synth.playScore();
        }

        // Speed ramp up
        if (this.speed < this.maxSpeed) {
            this.speed += 0.0012;
        }

        // Burner Thrust & Fuel consumption
        const palette = this.colorPalettes[this.currentColorKey];

        if (this.balloon.burnerActive && this.balloon.fuel > 0) {
            this.balloon.vy += this.balloon.burnerThrust;
            this.balloon.fuel -= 0.18; // Consume fuel

            // Burner sound tick
            if (Math.random() < 0.25 && typeof synth !== 'undefined') {
                synth.playTone(180 + Math.random() * 60, 'triangle', 0.04, null, 0.04);
            }

            // Burner flame particles
            for (let i = 0; i < 2; i++) {
                this.particles.push({
                    x: this.balloon.x + (Math.random() - 0.5) * 8,
                    y: this.balloon.y + 35,
                    vx: (Math.random() - 0.5) * 2 - this.speed * 0.3,
                    vy: Math.random() * 4 + 2,
                    size: Math.random() * 5 + 3,
                    color: Math.random() > 0.5 ? palette.accent : '#ff5e00',
                    life: 1,
                    decay: 0.08
                });
            }
        } else {
            // Passive gravity descent & slow thermal fuel recovery
            this.balloon.vy += this.balloon.gravity;
            if (this.balloon.fuel < this.balloon.maxFuel) {
                this.balloon.fuel += 0.03;
            }
        }

        // Velocity clamp
        if (this.balloon.vy > this.balloon.maxSpeedY) this.balloon.vy = this.balloon.maxSpeedY;
        if (this.balloon.vy < -this.balloon.maxSpeedY) this.balloon.vy = -this.balloon.maxSpeedY;

        this.balloon.y += this.balloon.vy;
        this.balloon.wobble += 0.05;

        // Boundary Collision (Ceiling & Floor)
        if (this.balloon.y - this.balloon.radius < 10) {
            this.balloon.y = 10 + this.balloon.radius;
            this.balloon.vy = 0;
        }

        if (this.balloon.y + this.balloon.radius + 20 > this.baseHeight - 10) {
            // Touch ground crash!
            if (!this.balloon.shieldActive) {
                this.handleGameOver();
                return;
            } else {
                this.balloon.y = this.baseHeight - 30 - this.balloon.radius;
                this.balloon.vy = -3;
            }
        }

        // Update Shield Timer
        if (this.balloon.shieldActive) {
            this.balloon.shieldTimer--;
            if (this.balloon.shieldTimer <= 0) {
                this.balloon.shieldActive = false;
            }
        }

        // Spawning Elements
        this.nextSpawnTimer -= (this.speed / 4.5);
        if (this.nextSpawnTimer <= 0) {
            this.spawnElements();
            this.nextSpawnTimer = 65 + Math.random() * 45;
        }

        // Move Collectibles & Check Pickups
        for (let i = this.collectibles.length - 1; i >= 0; i--) {
            const c = this.collectibles[i];
            c.x -= this.speed;
            c.wobble += 0.08;

            if (c.x + c.radius < -20) {
                this.collectibles.splice(i, 1);
                continue;
            }

            // Distance to Balloon center
            const dx = this.balloon.x - c.x;
            const dy = this.balloon.y - c.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < this.balloon.radius + c.radius) {
                // Collected!
                if (c.type === 'orb') {
                    this.score += 50;
                    if (typeof synth !== 'undefined') synth.playScore();
                    if (typeof showNotification === 'function') showNotification("+50 Cyber Energy Orbs!");
                } else if (c.type === 'fuel') {
                    this.balloon.fuel = Math.min(this.balloon.maxFuel, this.balloon.fuel + 35);
                    if (typeof synth !== 'undefined') synth.playSuccess();
                    if (typeof showNotification === 'function') showNotification("Thermal Fuel Canister Refilled!");
                } else if (c.type === 'shield') {
                    this.balloon.shieldActive = true;
                    this.balloon.shieldTimer = 360; // ~6 seconds
                    if (typeof synth !== 'undefined') synth.playSuccess();
                    if (typeof showNotification === 'function') showNotification("Cyber Shield Activated!");
                }

                // Sparkle particles
                for (let k = 0; k < 12; k++) {
                    this.particles.push({
                        x: c.x,
                        y: c.y,
                        vx: (Math.random() - 0.5) * 5,
                        vy: (Math.random() - 0.5) * 5,
                        size: Math.random() * 3 + 2,
                        color: c.type === 'fuel' ? '#39ff14' : (c.type === 'shield' ? '#00f0ff' : '#ffd700'),
                        life: 1,
                        decay: 0.05
                    });
                }

                this.collectibles.splice(i, 1);
            }
        }

        // Move Obstacles & Collision Check
        for (let i = this.obstacles.length - 1; i >= 0; i--) {
            const obs = this.obstacles[i];
            obs.x -= this.speed * (obs.type === 'drone' ? 1.2 : 1.0);

            if (obs.type === 'drone') obs.rotation += 0.08;

            if (obs.x + obs.width < -40) {
                this.obstacles.splice(i, 1);
                continue;
            }

            // Bounding box / Circle collision with balloon
            const obsCenter = { x: obs.x + obs.width / 2, y: obs.y + obs.height / 2 };
            const dx = this.balloon.x - obsCenter.x;
            const dy = this.balloon.y - obsCenter.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < this.balloon.radius + Math.min(obs.width, obs.height) / 2 - 4) {
                if (this.balloon.shieldActive) {
                    // Shield destroys obstacle!
                    if (typeof synth !== 'undefined') synth.playExplosion();
                    for (let k = 0; k < 15; k++) {
                        this.particles.push({
                            x: obsCenter.x,
                            y: obsCenter.y,
                            vx: (Math.random() - 0.5) * 6,
                            vy: (Math.random() - 0.5) * 6,
                            size: Math.random() * 4 + 2,
                            color: '#00f0ff',
                            life: 1,
                            decay: 0.06
                        });
                    }
                    this.obstacles.splice(i, 1);
                } else {
                    this.handleGameOver();
                    return;
                }
            }
        }

        // Update Background Stars & Clouds
        this.stars.forEach(s => {
            s.x -= s.speed * (this.speed / 4.5);
            if (s.x < 0) s.x = this.baseWidth;
        });

        this.clouds.forEach(c => {
            c.x -= c.speed * (this.speed / 4.5);
            if (c.x + c.width < 0) c.x = this.baseWidth + 50;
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

        const palette = this.colorPalettes[this.currentColorKey];
        for (let i = 0; i < 35; i++) {
            const angle = Math.random() * Math.PI * 2;
            const spd = Math.random() * 7 + 2;
            this.particles.push({
                x: this.balloon.x,
                y: this.balloon.y,
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd,
                size: Math.random() * 5 + 2,
                color: Math.random() > 0.5 ? palette.envelope : '#ff007f',
                life: 1,
                decay: 0.03
            });
        }

        const finalScore = Math.floor(this.score);
        const altFormatted = `${Math.floor(this.altitude)}m`;

        if (typeof ScoreSystem !== 'undefined') {
            ScoreSystem.saveScore('balloon', finalScore, altFormatted);
        }

        if (typeof synth !== 'undefined') {
            synth.playExplosion();
            synth.playGameOver();
        }

        this.overlayTitle.innerText = 'BALLOON CRASHED';
        this.overlayScore.innerText = `Final Score: ${finalScore} | Altitude: ${altFormatted}`;
        this.overlayBtn.innerText = 'FLY AGAIN';
        this.overlay.classList.add('active');
        this.playText.innerText = 'RESTART';

        this.updateUI();
        this.draw();
    }

    draw() {
        this.ctx.clearRect(0, 0, this.baseWidth, this.baseHeight);

        // Dynamic Stratosphere Sky Gradient
        const skyGrad = this.ctx.createLinearGradient(0, 0, 0, this.baseHeight);
        skyGrad.addColorStop(0, '#0c0721');
        skyGrad.addColorStop(0.5, '#1e0c38');
        skyGrad.addColorStop(1, '#3b124d');
        this.ctx.fillStyle = skyGrad;
        this.ctx.fillRect(0, 0, this.baseWidth, this.baseHeight);

        // Draw Stars & Clouds
        this.ctx.fillStyle = '#ffffff';
        this.stars.forEach(s => {
            this.ctx.globalAlpha = s.alpha;
            this.ctx.fillRect(s.x, s.y, s.size, s.size);
        });
        this.ctx.globalAlpha = 1.0;

        // Draw Clouds
        this.ctx.fillStyle = 'rgba(157, 0, 255, 0.12)';
        this.clouds.forEach(c => {
            this.ctx.beginPath();
            this.ctx.roundRect(c.x, c.y, c.width, c.height, 12);
            this.ctx.fill();
        });

        // Draw Collectibles
        this.collectibles.forEach(c => {
            this.drawCollectible(c);
        });

        // Draw Obstacles
        this.obstacles.forEach(o => {
            this.drawObstacle(o);
        });

        // Draw Hot Air Balloon
        const palette = this.colorPalettes[this.currentColorKey];
        this.drawBalloon(palette);

        // Draw Particles
        this.particles.forEach(p => {
            this.ctx.fillStyle = p.color;
            this.ctx.globalAlpha = Math.max(0, p.life);
            this.ctx.fillRect(p.x, p.y, p.size, p.size);
        });
        this.ctx.globalAlpha = 1.0;
    }

    drawBalloon(palette) {
        this.ctx.save();

        const x = this.balloon.x;
        const y = this.balloon.y + Math.sin(this.balloon.wobble) * 2;
        const r = this.balloon.radius;

        // Shield Aura
        if (this.balloon.shieldActive) {
            this.ctx.strokeStyle = '#00f0ff';
            this.ctx.lineWidth = 3;
            this.ctx.shadowColor = '#00f0ff';
            this.ctx.shadowBlur = 15;
            this.ctx.beginPath();
            this.ctx.arc(x, y + 5, r + 16, 0, Math.PI * 2);
            this.ctx.stroke();
            this.ctx.shadowBlur = 0;
        }

        // Basket & Burner Ropes
        this.ctx.strokeStyle = '#a09cb0';
        this.ctx.lineWidth = 1.5;
        this.ctx.beginPath();
        this.ctx.moveTo(x - 10, y + r - 4);
        this.ctx.lineTo(x - 8, y + r + 20);
        this.ctx.moveTo(x + 10, y + r - 4);
        this.ctx.lineTo(x + 8, y + r + 20);
        this.ctx.stroke();

        // Basket
        this.ctx.fillStyle = '#2a1a40';
        this.ctx.strokeStyle = palette.stripe;
        this.ctx.lineWidth = 2;
        this.ctx.shadowColor = palette.glow;
        this.ctx.shadowBlur = 8;
        this.ctx.beginPath();
        this.ctx.roundRect(x - 10, y + r + 20, 20, 14, 3);
        this.ctx.fill();
        this.ctx.stroke();

        // Main Balloon Envelope
        this.ctx.shadowColor = palette.glow;
        this.ctx.shadowBlur = 15;
        this.ctx.fillStyle = palette.envelope;

        // Teardrop shape for hot air balloon
        this.ctx.beginPath();
        this.ctx.arc(x, y - 4, r, Math.PI * 0.85, Math.PI * 0.15, false);
        this.ctx.quadraticCurveTo(x + r * 0.6, y + r, x + 10, y + r);
        this.ctx.lineTo(x - 10, y + r);
        this.ctx.quadraticCurveTo(x - r * 0.6, y + r, x - r * Math.sin(Math.PI * 0.15), y - 4 + r * Math.cos(Math.PI * 0.15));
        this.ctx.fill();

        // Cyber Decorative Stripes
        this.ctx.fillStyle = palette.stripe;
        this.ctx.beginPath();
        this.ctx.ellipse(x, y - 4, r * 0.45, r * 0.9, 0, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.fillStyle = palette.accent;
        this.ctx.beginPath();
        this.ctx.ellipse(x, y - 4, r * 0.18, r * 0.85, 0, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.restore();
    }

    drawCollectible(c) {
        this.ctx.save();
        this.ctx.shadowBlur = 12;

        const y = c.y + Math.sin(c.wobble) * 3;

        if (c.type === 'orb') {
            this.ctx.shadowColor = '#ffd700';
            this.ctx.fillStyle = '#ffd700';
            this.ctx.beginPath();
            this.ctx.arc(c.x, y, c.radius, 0, Math.PI * 2);
            this.ctx.fill();

            this.ctx.fillStyle = '#ffffff';
            this.ctx.beginPath();
            this.ctx.arc(c.x - 3, y - 3, 4, 0, Math.PI * 2);
            this.ctx.fill();
        } else if (c.type === 'fuel') {
            this.ctx.shadowColor = '#39ff14';
            this.ctx.fillStyle = '#39ff14';
            this.ctx.beginPath();
            this.ctx.roundRect(c.x - 10, y - 14, 20, 28, 4);
            this.ctx.fill();

            this.ctx.fillStyle = '#ffffff';
            this.ctx.fillRect(c.x - 3, y - 8, 6, 16);
            this.ctx.fillRect(c.x - 8, y - 3, 16, 6);
        } else if (c.type === 'shield') {
            this.ctx.shadowColor = '#00f0ff';
            this.ctx.strokeStyle = '#00f0ff';
            this.ctx.lineWidth = 3;
            this.ctx.fillStyle = 'rgba(0, 240, 255, 0.25)';
            this.ctx.beginPath();
            this.ctx.arc(c.x, y, c.radius, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.stroke();
        }

        this.ctx.restore();
    }

    drawObstacle(o) {
        this.ctx.save();

        if (o.type === 'storm_cloud') {
            this.ctx.shadowColor = '#ff007f';
            this.ctx.shadowBlur = 10;
            this.ctx.fillStyle = '#2b0938';
            this.ctx.strokeStyle = '#ff007f';
            this.ctx.lineWidth = 2;

            this.ctx.beginPath();
            this.ctx.roundRect(o.x, o.y, o.width, o.height, 12);
            this.ctx.fill();
            this.ctx.stroke();

            // Lightning spark bolt
            if (Math.random() < 0.4) {
                this.ctx.strokeStyle = '#ffd700';
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                this.ctx.moveTo(o.x + o.width * 0.4, o.y + o.height);
                this.ctx.lineTo(o.x + o.width * 0.3, o.y + o.height + 12);
                this.ctx.lineTo(o.x + o.width * 0.6, o.y + o.height + 10);
                this.ctx.lineTo(o.x + o.width * 0.5, o.y + o.height + 22);
                this.ctx.stroke();
            }
        } else if (o.type === 'drone') {
            this.ctx.shadowColor = '#ff5e00';
            this.ctx.shadowBlur = 10;

            const cx = o.x + o.width / 2;
            const cy = o.y + o.height / 2;

            this.ctx.translate(cx, cy);
            this.ctx.rotate(o.rotation);

            // Core
            this.ctx.fillStyle = '#ff5e00';
            this.ctx.beginPath();
            this.ctx.arc(0, 0, 10, 0, Math.PI * 2);
            this.ctx.fill();

            // Rotors
            this.ctx.strokeStyle = '#ff007f';
            this.ctx.lineWidth = 3;
            this.ctx.beginPath();
            this.ctx.moveTo(-16, 0);
            this.ctx.lineTo(16, 0);
            this.ctx.moveTo(0, -16);
            this.ctx.lineTo(0, 16);
            this.ctx.stroke();
        } else {
            // Floating Spike Mine
            this.ctx.shadowColor = '#ff007f';
            this.ctx.shadowBlur = 10;
            this.ctx.fillStyle = '#ff007f';

            const cx = o.x + o.width / 2;
            const cy = o.y + o.height / 2;

            this.ctx.beginPath();
            this.ctx.arc(cx, cy, 12, 0, Math.PI * 2);
            this.ctx.fill();

            // Spikes
            for (let i = 0; i < 6; i++) {
                const angle = (i * Math.PI) / 3;
                this.ctx.beginPath();
                this.ctx.moveTo(cx + Math.cos(angle) * 12, cy + Math.sin(angle) * 12);
                this.ctx.lineTo(cx + Math.cos(angle) * 20, cy + Math.sin(angle) * 20);
                this.ctx.stroke();
            }
        }

        this.ctx.restore();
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

// Global initialization hook
window.initBalloonGame = function() {
    if (window.balloonGame) {
        window.balloonGame.destroy();
    }
    window.balloonGame = new BalloonGame();
};
