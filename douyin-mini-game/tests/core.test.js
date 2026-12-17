const {test}=require('node:test');const assert=require('node:assert/strict');const {Match}=require('../src/core');const {roster}=require('../src/characters');
test('four selectable heroes have distinct stats and skills',()=>{assert.equal(new Set(roster.map(h=>h.skills[1])).size,4);for(let i=0;i<4;i++){const m=new Match(i);assert.equal(m.player.maxHp,roster[i].hp);assert.equal(m.units.filter(u=>u.kind==='hero').length,10);}});
test('movement, purchase limits and cooldowns',()=>{const m=new Match();const x=m.player.x;m.tick(.05,{x:1});assert.ok(m.player.x>x);assert.equal(m.buy(),true);assert.equal(m.buy(),false);assert.equal(m.skill(1),true);assert.equal(m.skill(1),false);for(let i=0;i<550;i++)m.tick(.02);assert.equal(m.cooldowns[1],0);});
test('death and respawn restore selected hero',()=>{const m=new Match(2);m.damage(m.player,9999);assert.equal(m.player.hp,0);for(let i=0;i<150;i++)m.tick(.05);assert.ok(m.player.hp>0);assert.equal(m.player.style,2);});
test('core destruction ends the simulation and prevents further purchases',()=>{const m=new Match();m.damage(m.units.find(u=>u.kind==='core'&&u.team===1),99999);assert.equal(m.winner,0);const time=m.time;m.tick(.05);assert.equal(m.time,time);assert.equal(m.buy(),false);});
test('frog range and sentinel damage apply to nearby enemies',()=>{for(const style of [1,3]){const m=new Match(style),enemy=m.units.find(u=>u.kind==='hero'&&u.team===1);enemy.x=m.player.x+50;enemy.y=m.player.y;const hp=enemy.hp;m.skill(1);assert.equal(hp-enemy.hp,style===3?320:220);}});
test('long battle stays finite with bounded minion population',()=>{const m=new Match(1);for(let i=0;i<24000;i++)m.tick(.05,{attack:true});assert.ok(m.units.length<400);assert.ok(m.units.every(u=>Number.isFinite(u.x+u.y+u.hp)&&u.hp>=0));});
test('recall requires uninterrupted channel and is cancelled by damage or movement',()=>{
 const m=new Match();m.player.x=500;m.player.y=500;assert.equal(m.recall(),true);m.tick(.05,{x:1});assert.equal(m.recalling,0);
 m.recall();m.damage(m.player,1);assert.equal(m.recalling,0);
 // Keep combat away so only the channel timing is tested.
 m.units=m.units.filter(u=>u.team===0);m.recall();for(let i=0;i<59;i++)m.tick(.05);assert.notEqual(m.player.x,120);m.tick(.05);assert.equal(m.player.x,120);assert.equal(m.player.y,600);
});
