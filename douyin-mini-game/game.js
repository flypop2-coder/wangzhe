// Kontra uses performance.now; older hosts can use the millisecond clock.
if(typeof performance==='undefined')GameGlobal.performance={now:()=>Date.now()};
if(typeof self==='undefined')GameGlobal.self=GameGlobal;
const { start } = require('./src/game');
start(tt);
