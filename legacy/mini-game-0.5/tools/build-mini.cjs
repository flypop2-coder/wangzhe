const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=path.join(root,'douyin-mini-game'),out=path.join(root,'dist/douyin');
const manifestPath=path.join(root,'dist/douyin-manifest.json');
let previous=[];if(fs.existsSync(manifestPath))previous=JSON.parse(fs.readFileSync(manifestPath)).files||[];
let existingAppId;if(fs.existsSync(path.join(out,'project.config.json')))existingAppId=JSON.parse(fs.readFileSync(path.join(out,'project.config.json'))).appid;
const files=['game.js','game.json','project.config.json','src/field.js','src/core.js','src/aim-control.js','src/audio-bus.js','src/game.js','src/characters.js','vendor/kontra.js','vendor/KONTRA-LICENSE.txt','vendor/scene3d.js','vendor/THREE-LICENSE.txt'];
function collect(dir){for(const entry of fs.readdirSync(path.join(source,dir),{withFileTypes:true})){const rel=dir+'/'+entry.name;if(entry.isDirectory())collect(rel);else if(entry.isFile())files.push(rel);}}
collect('assets');fs.mkdirSync(out,{recursive:true});
for(const file of files){const target=path.join(out,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(source,file),target);}
for(const file of previous){if(files.includes(file)||file.includes('..')||path.isAbsolute(file))continue;const p=path.join(out,file);if(fs.existsSync(p)&&fs.lstatSync(p).isFile())fs.unlinkSync(p);}
const configFile=path.join(out,'project.config.json'),config=JSON.parse(fs.readFileSync(configFile));const appid=process.env.DOUYIN_APP_ID||config.appid||existingAppId;
if(appid){config.appid=appid;fs.writeFileSync(configFile,JSON.stringify(config,null,2)+'\n');}
const bytes=files.reduce((total,f)=>total+fs.statSync(path.join(out,f)).size,0);fs.writeFileSync(manifestPath,JSON.stringify({files,bytes},null,2));
console.log(`抖音导入目录：${out}\n包体：${(bytes/1024/1024).toFixed(2)} MiB，${files.length} 个文件`);
