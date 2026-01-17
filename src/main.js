import './style.css'

const canvas = document.getElementById('thread-canvas');
const ctx = canvas.getContext('2d');

let width = window.innerWidth;
let height = window.innerHeight;

const resize = () => {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
};
window.addEventListener('resize', resize);
resize();

// --- Configuration ---
const CONFIG = {
  pointCount: 60,
  gravity: 0.2,
  friction: 0.96, // Air resistance
  stiffness: 1, // How rigid the sticks are (0-1)
  iterations: 5, // Physics accuracy
  mouseForce: 50,
  mouseRange: 100
};

// --- Physics Engine ---

class Point {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.oldx = x;
    this.oldy = y;
    this.pinned = false;
  }

  update() {
    if (this.pinned) return;

    const vx = (this.x - this.oldx) * CONFIG.friction;
    const vy = (this.y - this.oldy) * CONFIG.friction;

    this.oldx = this.x;
    this.oldy = this.y;

    this.x += vx;
    this.y += vy;
    this.y += CONFIG.gravity;

    // Ground collision (Optional)
    if (this.y > height) {
      this.y = height;
      this.oldy = this.y + vy * 0.5; // Bounce
    }
  }
}

class Stick {
  constructor(p1, p2, length) {
    this.p1 = p1;
    this.p2 = p2;
    this.length = length || Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }

  update() {
    const dx = this.p2.x - this.p1.x;
    const dy = this.p2.y - this.p1.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // Prevent division by zero
    if (dist === 0) return;

    const diff = this.length - dist;
    const percent = (diff / dist) / 2;

    const offsetX = dx * percent * CONFIG.stiffness;
    const offsetY = dy * percent * CONFIG.stiffness;

    if (!this.p1.pinned) {
      this.p1.x -= offsetX;
      this.p1.y -= offsetY;
    }
    if (!this.p2.pinned) {
      this.p2.x += offsetX;
      this.p2.y += offsetY;
    }
  }
}

// --- World setup ---

const points = [];
const sticks = [];

// Initialize Rope
const startX = 0;
const startY = height / 2;
const endX = width;
const segmentLength = width / (CONFIG.pointCount - 1);

for (let i = 0; i < CONFIG.pointCount; i++) {
  const x = startX + i * segmentLength;
  // Add some initial sine wave shape
  const y = startY + Math.sin(i * 0.2) * 100;

  const p = new Point(x, y);
  // Pin ends
  if (i === 0 || i === CONFIG.pointCount - 1) {
    p.pinned = true;
  }
  points.push(p);

  if (i > 0) {
    sticks.push(new Stick(points[i - 1], p));
  }
}

// --- Interaction ---

const mouse = { x: -1000, y: -1000, active: false };

window.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;
});

// Scroll Interaction: Move the "pinned" points vertically
window.addEventListener('scroll', () => {
  const scrollY = window.scrollY;
  // Move start/end points based on scroll
  // This makes the rope "travel"
  if (points.length > 0) {
    points[0].y = height / 2 + Math.sin(scrollY * 0.01) * 200;
    points[points.length - 1].y = height / 2 + Math.cos(scrollY * 0.01) * 200;

    // Add "tension" pulse on fast scroll? 
    // Maybe later.
  }
});

// --- Main Loop ---

const updatePhysics = () => {
  // 1. Update Points
  for (let p of points) {
    p.update();

    // Mouse Interaction (Repel/Pluck)
    if (mouse.active) {
      const dx = p.x - mouse.x;
      const dy = p.y - mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < CONFIG.mouseRange) {
        const force = (1 - dist / CONFIG.mouseRange) * CONFIG.mouseForce;
        const angle = Math.atan2(dy, dx);

        // Add force to velocity (by modifying old position)
        // Pushing away
        p.oldx -= Math.cos(angle) * force * 0.5;
        p.oldy -= Math.sin(angle) * force * 0.5;
      }
    }
  }

  // 2. Update Sticks (Constraints) multiple times
  for (let i = 0; i < CONFIG.iterations; i++) {
    for (let s of sticks) {
      s.update();
    }
  }
};

const draw = () => {
  ctx.clearRect(0, 0, width, height);

  // Style
  ctx.beginPath();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Draw Curve through points (Cardinal Spline or simple lineTo)
  // Simple lineTo is faster, but Quadratic is smoother.
  // Let's use Quadratic midpoint smoothing.

  if (points.length > 0) {
    ctx.moveTo(points[0].x, points[0].y);

    for (let i = 1; i < points.length - 2; i++) {
      const p1 = points[i];
      const p2 = points[i + 1];

      // Midpoint
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;

      ctx.quadraticCurveTo(p1.x, p1.y, midX, midY);
    }

    // Last two points
    if (points.length > 2) {
      const last = points[points.length - 1];
      const secondLast = points[points.length - 2];
      ctx.quadraticCurveTo(secondLast.x, secondLast.y, last.x, last.y);
    }
  }

  // Add Glow
  ctx.shadowBlur = 15;
  ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Optional: Draw Points for debugging or effect
  // ctx.fillStyle = 'red';
  // for(let p of points) {
  //     ctx.beginPath();
  //     ctx.arc(p.x, p.y, 2, 0, Math.PI*2);
  //     ctx.fill();
  // }
};

const tick = () => {
  updatePhysics();
  draw();
  requestAnimationFrame(tick);
};

tick();
