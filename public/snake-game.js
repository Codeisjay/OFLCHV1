// Advanced Snake Game
class SnakeGame {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.container.appendChild(this.canvas);

    // Game properties
    this.tileSize = 20;
    this.gridWidth = 0;
    this.gridHeight = 0;
    this.gameRunning = false;
    this.gamePaused = false;
    this.score = 0;
    this.highScore = localStorage.getItem('snakeHighScore') || 0;
    this.level = 1;
    this.frameCounter = 0;
    this.frameDelay = 8;

    // Snake properties
    this.snake = [{ x: 10, y: 10 }];
    this.direction = { x: 1, y: 0 };
    this.nextDirection = { x: 1, y: 0 };

    // Food properties
    this.food = { x: 15, y: 15 };
    this.specialFood = null;
    this.specialFoodTime = 0;

    // Obstacles
    this.obstacles = [];

    // Particles for effects
    this.particles = [];

    // Initialize canvas
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());

    // Input handling
    document.addEventListener('keydown', (e) => this.handleInput(e));
    document.addEventListener('keyup', (e) => this.handleKeyUp(e));

    // Touch controls
    this.touchStartX = 0;
    this.touchStartY = 0;
    this.canvas.addEventListener('touchstart', (e) => this.handleTouchStart(e));
    this.canvas.addEventListener('touchmove', (e) => this.handleTouchMove(e));

    // Start game
    this.start();
  }

  resizeCanvas() {
    this.canvas.width = this.container.clientWidth;
    this.canvas.height = this.container.clientHeight;
    this.gridWidth = Math.floor(this.canvas.width / this.tileSize);
    this.gridHeight = Math.floor(this.canvas.height / this.tileSize);

    // Generate obstacles based on level
    if (this.obstacles.length === 0) {
      this.generateObstacles();
    }
  }

  generateObstacles() {
    this.obstacles = [];
    const obstacleCount = Math.min(this.level * 2, 10);

    for (let i = 0; i < obstacleCount; i++) {
      let obstacle;
      let valid = false;

      while (!valid) {
        obstacle = {
          x: Math.floor(Math.random() * this.gridWidth),
          y: Math.floor(Math.random() * this.gridHeight)
        };

        // Check if obstacle collides with snake or existing obstacles
        valid = !this.snake.some(seg => seg.x === obstacle.x && seg.y === obstacle.y) &&
                !this.obstacles.some(obs => obs.x === obstacle.x && obs.y === obstacle.y) &&
                !(obstacle.x === this.food.x && obstacle.y === this.food.y);
      }

      this.obstacles.push(obstacle);
    }
  }

  handleInput(e) {
    const key = e.key.toLowerCase();

    // Allow pause and restart even when game is not running
    if (key === 'p') {
      this.togglePause();
      e.preventDefault();
      return;
    }
    if (key === 'r') {
      this.reset();
      this.gameRunning = true;
      e.preventDefault();
      return;
    }

    // Block other inputs when game is not running
    if (!this.gameRunning) return;

    switch (key) {
      case 'arrowup':
      case 'w':
        if (this.direction.y === 0) this.nextDirection = { x: 0, y: -1 };
        e.preventDefault();
        break;
      case 'arrowdown':
      case 's':
        if (this.direction.y === 0) this.nextDirection = { x: 0, y: 1 };
        e.preventDefault();
        break;
      case 'arrowleft':
      case 'a':
        if (this.direction.x === 0) this.nextDirection = { x: -1, y: 0 };
        e.preventDefault();
        break;
      case 'arrowright':
      case 'd':
        if (this.direction.x === 0) this.nextDirection = { x: 1, y: 0 };
        e.preventDefault();
        break;
    }
  }

  handleKeyUp(e) {
    // For spacebar pause if needed
  }

  handleTouchStart(e) {
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
  }

  handleTouchMove(e) {
    if (!this.gameRunning) return;

    const touchEndX = e.touches[0].clientX;
    const touchEndY = e.touches[0].clientY;

    const deltaX = touchEndX - this.touchStartX;
    const deltaY = touchEndY - this.touchStartY;

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX > 0 && this.direction.x === 0) {
        this.nextDirection = { x: 1, y: 0 };
      } else if (deltaX < 0 && this.direction.x === 0) {
        this.nextDirection = { x: -1, y: 0 };
      }
    } else {
      if (deltaY > 0 && this.direction.y === 0) {
        this.nextDirection = { x: 0, y: 1 };
      } else if (deltaY < 0 && this.direction.y === 0) {
        this.nextDirection = { x: 0, y: -1 };
      }
    }

    this.touchStartX = touchEndX;
    this.touchStartY = touchEndY;
  }

  start() {
    this.gameRunning = true;
    this.spawnFood();
    this.gameLoop();
  }

  togglePause() {
    this.gamePaused = !this.gamePaused;
  }

  reset() {
    this.snake = [{ x: 10, y: 10 }];
    this.direction = { x: 1, y: 0 };
    this.nextDirection = { x: 1, y: 0 };
    this.score = 0;
    this.level = 1;
    this.specialFood = null;
    this.specialFoodTime = 0;
    this.particles = [];
    this.gamePaused = false;
    this.frameCounter = 0;
    this.generateObstacles();
    this.spawnFood();
  }

  gameLoop() {
    // Always update and draw, regardless of game state
    if (this.gameRunning && !this.gamePaused) {
      this.update();
    }

    this.draw();
    requestAnimationFrame(() => this.gameLoop());
  }

  update() {
    // Update frame delay based on level
    this.frameDelay = Math.max(4, 8 - Math.floor(this.level * 0.5));
    
    // Throttle updates with frame counter
    this.frameCounter++;
    if (this.frameCounter < this.frameDelay) return;
    this.frameCounter = 0;

    this.direction = this.nextDirection;

    const head = this.snake[0];
    let newX = head.x + this.direction.x;
    let newY = head.y + this.direction.y;

    // Wrap around borders
    if (newX < 0) newX = this.gridWidth - 1;
    if (newX >= this.gridWidth) newX = 0;
    if (newY < 0) newY = this.gridHeight - 1;
    if (newY >= this.gridHeight) newY = 0;

    const newHead = { x: newX, y: newY };

    // Check collisions with self
    if (this.snake.some(seg => seg.x === newHead.x && seg.y === newHead.y)) {
      this.endGame();
      return;
    }

    // Check collisions with obstacles
    if (this.obstacles.some(obs => obs.x === newHead.x && obs.y === newHead.y)) {
      this.endGame();
      return;
    }

    this.snake.unshift(newHead);

    // Check food collision
    if (newHead.x === this.food.x && newHead.y === this.food.y) {
      this.score += 10 * this.level;
      this.particles.push(...this.createExplosion(this.food.x, this.food.y, '#FFD700'));

      // Level up every 50 points
      if (Math.floor(this.score / 50) > this.level - 1) {
        this.level++;
        this.generateObstacles();
      }

      this.spawnFood();
    } else if (this.specialFood && newHead.x === this.specialFood.x && newHead.y === this.specialFood.y) {
      this.score += 50 * this.level;
      this.particles.push(...this.createExplosion(this.specialFood.x, this.specialFood.y, '#FF69B4'));
      this.specialFood = null;
      this.specialFoodTime = 0;
    } else {
      this.snake.pop();
    }

    // Update special food timer
    if (this.specialFood) {
      this.specialFoodTime++;
      if (this.specialFoodTime > 500) {
        this.specialFood = null;
        this.specialFoodTime = 0;
      }
    } else if (Math.random() < 0.001) {
      // Randomly spawn special food
      this.specialFood = {
        x: Math.floor(Math.random() * this.gridWidth),
        y: Math.floor(Math.random() * this.gridHeight)
      };
      this.specialFoodTime = 0;
    }

    // Update particles
    this.particles = this.particles.filter(p => {
      p.life--;
      return p.life > 0;
    });
  }

  spawnFood() {
    let validPosition = false;

    while (!validPosition) {
      this.food = {
        x: Math.floor(Math.random() * this.gridWidth),
        y: Math.floor(Math.random() * this.gridHeight)
      };

      validPosition = !this.snake.some(seg => seg.x === this.food.x && seg.y === this.food.y) &&
                      !this.obstacles.some(obs => obs.x === this.food.x && obs.y === this.food.y) &&
                      !(this.specialFood && this.food.x === this.specialFood.x && this.food.y === this.specialFood.y);
    }
  }

  createExplosion(x, y, color) {
    const particles = [];

    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const velocity = 2 + Math.random() * 2;

      particles.push({
        x: x * this.tileSize + this.tileSize / 2,
        y: y * this.tileSize + this.tileSize / 2,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        color: color,
        size: 3 + Math.random() * 2,
        life: 40
      });
    }

    return particles;
  }

  draw() {
    // Clear canvas with gradient background
    const gradient = this.ctx.createLinearGradient(0, 0, this.canvas.width, this.canvas.height);
    gradient.addColorStop(0, '#1a1a2e');
    gradient.addColorStop(1, '#16213e');
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw grid
    this.ctx.strokeStyle = 'rgba(0, 240, 255, 0.05)';
    this.ctx.lineWidth = 0.5;

    for (let i = 0; i <= this.gridWidth; i++) {
      this.ctx.beginPath();
      this.ctx.moveTo(i * this.tileSize, 0);
      this.ctx.lineTo(i * this.tileSize, this.canvas.height);
      this.ctx.stroke();
    }

    for (let i = 0; i <= this.gridHeight; i++) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, i * this.tileSize);
      this.ctx.lineTo(this.canvas.width, i * this.tileSize);
      this.ctx.stroke();
    }

    // Draw obstacles
    this.obstacles.forEach(obs => {
      const x = obs.x * this.tileSize;
      const y = obs.y * this.tileSize;

      // Obstacle with glow
      this.ctx.shadowColor = '#FF6B6B';
      this.ctx.shadowBlur = 10;
      this.ctx.fillStyle = '#FF6B6B';
      this.ctx.fillRect(x + 2, y + 2, this.tileSize - 4, this.tileSize - 4);
      this.ctx.shadowColor = 'transparent';

      // Add pattern
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      this.ctx.lineWidth = 1;
      this.ctx.strokeRect(x + 3, y + 3, this.tileSize - 6, this.tileSize - 6);
    });

    // Draw food
    this.drawFood();

    // Draw special food with pulsing effect
    if (this.specialFood) {
      const pulse = Math.sin(Date.now() * 0.01) * 0.5 + 0.5;
      const x = this.specialFood.x * this.tileSize + this.tileSize / 2;
      const y = this.specialFood.y * this.tileSize + this.tileSize / 2;
      const radius = (this.tileSize - 4) / 2 * (0.7 + pulse * 0.3);

      this.ctx.shadowColor = '#FF69B4';
      this.ctx.shadowBlur = 15;
      this.ctx.fillStyle = '#FF69B4';
      this.ctx.beginPath();
      this.ctx.arc(x, y, radius, 0, Math.PI * 2);
      this.ctx.fill();

      // Star pattern on special food
      this.drawStar(x, y, 5, radius * 0.6, radius * 0.3, '#FFD700');
      this.ctx.shadowColor = 'transparent';
    }

    // Draw snake
    this.snake.forEach((segment, index) => {
      const x = segment.x * this.tileSize;
      const y = segment.y * this.tileSize;

      if (index === 0) {
        // Head with glow effect
        this.ctx.shadowColor = '#00F0FF';
        this.ctx.shadowBlur = 15;
        this.ctx.fillStyle = '#00F0FF';
        this.ctx.fillRect(x + 1, y + 1, this.tileSize - 2, this.tileSize - 2);

        // Eyes
        this.ctx.fillStyle = '#000';
        const eyeSize = 3;
        const eyeOffset = 4;

        if (this.direction.x === 1) {
          this.ctx.fillRect(x + eyeOffset + 3, y + eyeOffset, eyeSize, eyeSize);
          this.ctx.fillRect(x + eyeOffset + 3, y + this.tileSize - eyeOffset - eyeSize, eyeSize, eyeSize);
        } else if (this.direction.x === -1) {
          this.ctx.fillRect(x + eyeOffset - 2, y + eyeOffset, eyeSize, eyeSize);
          this.ctx.fillRect(x + eyeOffset - 2, y + this.tileSize - eyeOffset - eyeSize, eyeSize, eyeSize);
        } else if (this.direction.y === -1) {
          this.ctx.fillRect(x + eyeOffset, y + eyeOffset - 2, eyeSize, eyeSize);
          this.ctx.fillRect(x + this.tileSize - eyeOffset - eyeSize, y + eyeOffset - 2, eyeSize, eyeSize);
        } else if (this.direction.y === 1) {
          this.ctx.fillRect(x + eyeOffset, y + eyeOffset + 3, eyeSize, eyeSize);
          this.ctx.fillRect(x + this.tileSize - eyeOffset - eyeSize, y + eyeOffset + 3, eyeSize, eyeSize);
        }
      } else {
        // Body with gradient color based on position
        const colorIntensity = Math.max(0.3, 1 - index / this.snake.length);
        this.ctx.shadowColor = `rgba(0, 240, 255, ${colorIntensity})`;
        this.ctx.shadowBlur = 8;
        this.ctx.fillStyle = `rgba(0, 200, 255, ${colorIntensity})`;
        this.ctx.fillRect(x + 2, y + 2, this.tileSize - 4, this.tileSize - 4);
      }
    });

    this.ctx.shadowColor = 'transparent';

    // Draw particles
    this.particles.forEach(particle => {
      particle.x += particle.vx;
      particle.y += particle.vy;

      const alpha = particle.life / 40;
      this.ctx.fillStyle = particle.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba');
      this.ctx.beginPath();
      this.ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      this.ctx.fill();
    });

    // Draw UI
    this.drawUI();
  }

  drawFood() {
    const x = this.food.x * this.tileSize + this.tileSize / 2;
    const y = this.food.y * this.tileSize + this.tileSize / 2;
    const radius = (this.tileSize - 4) / 2;

    // Rotating food
    const rotation = (Date.now() * 0.005) % (Math.PI * 2);

    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.rotate(rotation);

    // Glow effect
    this.ctx.shadowColor = '#FFD700';
    this.ctx.shadowBlur = 20;

    // Food main sphere
    this.ctx.fillStyle = '#FFD700';
    this.ctx.beginPath();
    this.ctx.arc(0, 0, radius, 0, Math.PI * 2);
    this.ctx.fill();

    // Shine effect
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    this.ctx.beginPath();
    this.ctx.arc(-radius / 3, -radius / 3, radius / 3, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.restore();
  }

  drawStar(cx, cy, spikes, outerRadius, innerRadius, color) {
    let rot = Math.PI / 2 * 3;
    let step = Math.PI / spikes;

    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.moveTo(cx, cy - outerRadius);

    for (let i = 0; i < spikes; i++) {
      this.ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
      rot += step;

      this.ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
      rot += step;
    }

    this.ctx.lineTo(cx, cy - outerRadius);
    this.ctx.closePath();
    this.ctx.fill();
  }

  drawUI() {
    // Score and level panel
    this.ctx.fillStyle = 'rgba(0, 240, 255, 0.1)';
    this.ctx.fillRect(10, 10, 200, 80);

    this.ctx.strokeStyle = 'rgba(0, 240, 255, 0.3)';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(10, 10, 200, 80);

    this.ctx.fillStyle = '#00F0FF';
    this.ctx.font = 'bold 14px Arial';
    this.ctx.fillText(`Score: ${this.score}`, 20, 30);
    this.ctx.fillText(`Level: ${this.level}`, 20, 50);
    this.ctx.fillText(`High: ${this.highScore}`, 20, 70);

    // Pause text
    if (this.gamePaused) {
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

      this.ctx.fillStyle = '#FFD700';
      this.ctx.font = 'bold 40px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.fillText('PAUSED', this.canvas.width / 2, this.canvas.height / 2);

      this.ctx.font = '16px Arial';
      this.ctx.fillText('Press P to resume, R to restart', this.canvas.width / 2, this.canvas.height / 2 + 40);
      this.ctx.textAlign = 'left';
    }

    // Game over
    if (!this.gameRunning) {
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

      this.ctx.fillStyle = '#FF6B6B';
      this.ctx.font = 'bold 50px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.fillText('GAME OVER', this.canvas.width / 2, this.canvas.height / 2 - 30);

      this.ctx.fillStyle = '#FFD700';
      this.ctx.font = 'bold 24px Arial';
      this.ctx.fillText(`Final Score: ${this.score}`, this.canvas.width / 2, this.canvas.height / 2 + 20);

      if (this.score > this.highScore) {
        this.highScore = this.score;
        localStorage.setItem('snakeHighScore', this.highScore);
        this.ctx.fillStyle = '#00F0FF';
        this.ctx.fillText('NEW HIGH SCORE!', this.canvas.width / 2, this.canvas.height / 2 + 60);
      }

      this.ctx.fillStyle = '#888';
      this.ctx.font = '16px Arial';
      this.ctx.fillText('Press R to restart', this.canvas.width / 2, this.canvas.height / 2 + 100);
      this.ctx.textAlign = 'left';
    }
  }

  endGame() {
    this.gameRunning = false;
  }

  stop() {
    this.gameRunning = false;
  }
}

// Export for use
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SnakeGame;
}
