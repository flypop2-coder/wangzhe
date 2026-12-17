/**
 * 王者荣耀风格的技能轮盘系统
 */
(function(root){

class SkillWheel {
  constructor() {
    this.active = false;
    this.startX = 0;
    this.startY = 0;
    this.currentX = 0;
    this.currentY = 0;
    this.selectedSkill = -1;
    this.skillButtons = [];
    this.touchId = null;
  }

  activate(x, y, skills) {
    this.active = true;
    this.startX = x;
    this.startY = y;
    this.currentX = x;
    this.currentY = y;
    this.selectedSkill = -1;
    this.skillButtons = skills.map((skill, i) => {
      const angle = (i * Math.PI * 2 / skills.length) - Math.PI / 2;
      const radius = 80;
      return {
        x: x + Math.cos(angle) * radius,
        y: y + Math.sin(angle) * radius,
        angle,
        skill,
        index: i
      };
    });
  }

  update(x, y) {
    if (!this.active) return;
    this.currentX = x;
    this.currentY = y;
    
    // 检测选中哪个技能
    const dx = x - this.startX;
    const dy = y - this.startY;
    const dist = Math.hypot(dx, dy);
    
    if (dist > 30) {
      const angle = Math.atan2(dy, dx);
      let minDiff = Infinity;
      let selected = -1;
      
      this.skillButtons.forEach((btn, i) => {
        let diff = Math.abs(angle - btn.angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < minDiff) {
          minDiff = diff;
          selected = i;
        }
      });
      
      this.selectedSkill = selected;
    } else {
      this.selectedSkill = -1;
    }
  }

  deactivate() {
    this.active = false;
    const result = this.selectedSkill;
    this.selectedSkill = -1;
    return result;
  }

  draw(ctx, scale = 1, offsetX = 0, offsetY = 0) {
    if (!this.active) return;

    ctx.save();
    ctx.scale(scale, scale);
    
    const x = (this.startX - offsetX) / scale;
    const y = (this.startY - offsetY) / scale;
    const curX = (this.currentX - offsetX) / scale;
    const curY = (this.currentY - offsetY) / scale;

    // 绘制中心圆
    const centerGrad = ctx.createRadialGradient(x, y, 0, x, y, 45);
    centerGrad.addColorStop(0, 'rgba(50, 120, 180, 0.9)');
    centerGrad.addColorStop(1, 'rgba(20, 60, 100, 0.8)');
    
    ctx.beginPath();
    ctx.arc(x, y, 45, 0, Math.PI * 2);
    ctx.fillStyle = centerGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(200, 220, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 绘制方向指示器
    if (this.selectedSkill >= 0) {
      const dx = curX - x;
      const dy = curY - y;
      const angle = Math.atan2(dy, dx);
      const len = Math.min(Math.hypot(dx, dy), 80);
      
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      ctx.strokeStyle = 'rgba(255, 220, 100, 0.8)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // 绘制技能按钮
    this.skillButtons.forEach((btn, i) => {
      const isSelected = i === this.selectedSkill;
      const radius = isSelected ? 38 : 32;
      
      // 技能圆形背景
      const btnGrad = ctx.createRadialGradient(
        btn.x / scale, btn.y / scale, 0,
        btn.x / scale, btn.y / scale, radius
      );
      
      if (isSelected) {
        btnGrad.addColorStop(0, 'rgba(255, 220, 100, 0.95)');
        btnGrad.addColorStop(1, 'rgba(230, 150, 50, 0.85)');
      } else {
        btnGrad.addColorStop(0, 'rgba(80, 140, 200, 0.85)');
        btnGrad.addColorStop(1, 'rgba(40, 80, 130, 0.75)');
      }
      
      ctx.beginPath();
      ctx.arc(btn.x / scale, btn.y / scale, radius, 0, Math.PI * 2);
      ctx.fillStyle = btnGrad;
      ctx.fill();
      ctx.strokeStyle = isSelected ? 'rgba(255, 255, 200, 0.9)' : 'rgba(150, 180, 220, 0.6)';
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.stroke();

      // 技能图标 (简化版)
      ctx.fillStyle = isSelected ? 'rgba(50, 30, 0, 0.9)' : 'rgba(255, 255, 255, 0.9)';
      ctx.font = `bold ${radius * 0.6}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      const icons = ['⚡', '💥', '💚'];
      ctx.fillText(icons[i] || '★', btn.x / scale, btn.y / scale);

      // 技能名称
      if (isSelected && btn.skill) {
        ctx.font = '12px sans-serif';
        ctx.fillStyle = 'rgba(255, 255, 200, 0.95)';
        ctx.fillText(btn.skill.name, btn.x / scale, btn.y / scale + radius + 15);
      }
    });

    // 中心提示文字
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('选择技能', x, y);

    ctx.restore();
  }
}

const api = { SkillWheel };
if (typeof module !== 'undefined') module.exports = api;
else root.MobaSkillWheel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
