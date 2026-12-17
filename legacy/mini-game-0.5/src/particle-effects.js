/**
 * 粒子特效系统 - 用于技能和战斗特效
 */
(function(root){

class Particle {
  constructor(x, y, vx, vy, life, color, size, type = 'circle') {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
    this.color = color;
    this.size = size;
    this.type = type;
    this.rotation = Math.random() * Math.PI * 2;
    this.rotationSpeed = (Math.random() - 0.5) * 0.2;
  }

  update(dt) {
    this.x += this.vx * dt * 60;
    this.y += this.vy * dt * 60;
    this.vy += 0.3; // 重力
    this.life -= dt;
    this.rotation += this.rotationSpeed;
    return this.life > 0;
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    
    if (this.type === 'circle') {
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, this.size);
      grad.addColorStop(0, this.color);
      grad.addColorStop(1, this.color.replace(/[\d.]+\)/, '0)'));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, this.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === 'star') {
      ctx.fillStyle = this.color;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const angle = (i * Math.PI * 2 / 5) - Math.PI / 2;
        const x = Math.cos(angle) * this.size;
        const y = Math.sin(angle) * this.size;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    } else if (this.type === 'spark') {
      ctx.strokeStyle = this.color;
      ctx.lineWidth = this.size / 2;
      ctx.beginPath();
      ctx.moveTo(-this.size, 0);
      ctx.lineTo(this.size, 0);
      ctx.stroke();
    }
    
    ctx.restore();
  }
}

class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  // 技能释放特效
  createSkillEffect(x, y, color, type = 'burst') {
    const count = type === 'burst' ? 30 : type === 'heal' ? 20 : 25;
    
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i / count) + Math.random() * 0.3;
      const speed = type === 'heal' ? 2 + Math.random() * 2 : 3 + Math.random() * 4;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed - (type === 'heal' ? 2 : 0);
      const life = 0.5 + Math.random() * 0.5;
      const size = type === 'heal' ? 4 + Math.random() * 3 : 3 + Math.random() * 4;
      const particleType = type === 'heal' ? 'star' : 'circle';
      
      this.particles.push(new Particle(x, y, vx, vy, life, color, size, particleType));
    }
  }

  // 攻击命中特效
  createHitEffect(x, y, color) {
    for (let i = 0; i < 15; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 3;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const life = 0.3 + Math.random() * 0.3;
      const size = 2 + Math.random() * 2;
      
      this.particles.push(new Particle(x, y, vx, vy, life, color, size, 'spark'));
    }
  }

  // 持续光环特效
  createAuraEffect(x, y, radius, color) {
    for (let i = 0; i < 5; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = radius + (Math.random() - 0.5) * 20;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      const vx = (Math.random() - 0.5) * 0.5;
      const vy = -1 - Math.random();
      const life = 0.8 + Math.random() * 0.4;
      const size = 3 + Math.random() * 2;
      
      this.particles.push(new Particle(px, py, vx, vy, life, color, size, 'circle'));
    }
  }

  // 移动拖尾特效
  createTrailEffect(x, y, color) {
    const vx = (Math.random() - 0.5) * 1;
    const vy = (Math.random() - 0.5) * 1;
    const life = 0.3 + Math.random() * 0.2;
    const size = 2 + Math.random() * 2;
    
    this.particles.push(new Particle(x, y, vx, vy, life, color, size, 'circle'));
  }

  update(dt) {
    this.particles = this.particles.filter(p => p.update(dt));
  }

  draw(ctx) {
    this.particles.forEach(p => p.draw(ctx));
  }

  clear() {
    this.particles = [];
  }
}

const api = { ParticleSystem };
if (typeof module !== 'undefined') module.exports = api;
else root.MobaParticles = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
