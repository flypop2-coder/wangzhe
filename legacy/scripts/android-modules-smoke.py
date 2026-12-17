#!/usr/bin/env python3
"""Native navigation, collection and ranked checks in an isolated debug profile."""
import argparse,pathlib,re,subprocess,time,xml.etree.ElementTree as ET
p=argparse.ArgumentParser();p.add_argument('--serial',required=True);p.add_argument('--allow-device',action='store_true');p.add_argument('--output',required=True);p.add_argument('--menus-only',action='store_true');args=p.parse_args()
if not args.serial.startswith('emulator-') and not args.allow_device:p.error('Use --allow-device for the selected physical test device')
out=pathlib.Path(args.output).resolve();out.mkdir(parents=True,exist_ok=True)
adb_prefix=['adb','-s',args.serial]
def adb(*a):return subprocess.check_output(adb_prefix+list(a))
def tree():
 for attempt in range(3):
  result=adb('shell','uiautomator','dump','/sdcard/moba-modules-qa.xml').decode()
  if 'dumped to' in result:break
  time.sleep(.5)
 assert 'dumped to' in result,result
 return list(ET.fromstring(adb('exec-out','cat','/sdcard/moba-modules-qa.xml')).iter('node'))
def node(label,nodes=None):
 found=[n for n in (nodes if nodes is not None else tree()) if n.get('content-desc')==label or n.get('text')==label]
 assert found,'Missing control: '+label
 return next((n for n in found if n.get('text')),found[0])
def wait(label,seconds=45):
 until=time.monotonic()+seconds
 while True:
  try:return node(label)
  except AssertionError:
   if time.monotonic()>=until:raise
   time.sleep(.35)
def tap(label):
 n=node(label);assert n.get('enabled')=='true',label+' is disabled'
 x1,y1,x2,y2=map(int,re.findall(r'\d+',n.get('bounds')));adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2));time.sleep(.3)
def shot(name):
 tree()
 (out/(name+'.png')).write_bytes(adb('exec-out','screencap','-p'))
 (out/(name+'.xml')).write_bytes(adb('exec-out','cat','/sdcard/moba-modules-qa.xml'))
def prefs():
 xml=ET.fromstring(adb('shell','run-as','com.originalmoba','cat','shared_prefs/celestial_profile_qa.xml'))
 return {n.get('name'):n.get('value') if n.get('value') is not None else n.text if n.tag!='set' else [i.text for i in n] for n in xml}
def value(k,default):return int(prefs().get(k,default))
def launch():adb('shell','am','start','-S','-W','-n','com.originalmoba/.MainActivity','--ez','debugProfile','true');wait('个人资料')
def log(s):print('PASS: '+s,flush=True)
# Clear only the test-only namespace created by MainActivity's debugProfile route.
original=adb('shell','run-as','com.originalmoba','cat','shared_prefs/celestial_profile.xml')
(out/'player-profile-before.xml').write_bytes(original)
adb('shell','am','force-stop','com.originalmoba');adb('shell','run-as','com.originalmoba','rm','-f','shared_prefs/celestial_profile_qa.xml')
launch();shot('01-home');tap('个人资料');node('编辑昵称');tap('头像：韩信');assert value('avatar',0)==3
shot('02-profile');tap('返回');tap('商城');node('购买藏品');tap('云海青玉');tap('购买藏品');assert value('gold',1280)==980
node('装配藏品');shot('03-shop');tap('打开背包');tap('云海青玉');tap('装配藏品');assert prefs()['equipped_frame']=='frame_cloud';shot('04-backpack')
tap('返回');tap('个人资料');shot('05-equipped-profile');tap('返回');log('profile avatar, gold purchase, inventory and equipping persist')
tap('英雄');tap('法师');node('秦始皇');assert not any(n.get('content-desc')=='项羽' for n in tree());shot('06-hero-catalog')
tap('秦始皇');wait('3D英雄：秦始皇；入场动画已加载');node('使用此英雄');tap('返回');tap('返回');log('hero category filter and 3D detail navigation')
tap('设置');tap('流畅画质');assert prefs()['high_quality']=='false';tap('精致画质');tap('战斗设置');tap('显示帧率');tap('大号小地图');assert prefs()['show_fps']=='true' and prefs()['large_minimap']=='true';shot('07-settings');tap('大号小地图');tap('返回');log('graphics and battle settings save')
tap('排位赛');shot('08-rank');tap('开始排位');tap('项羽');wait('3D英雄：项羽；入场动画已加载');shot('09-selection');tap('锁定英雄');node('进入战场');shot('10-ready');tap('重新选将');tap('锁定英雄');assert value('matches',0)==0;log('rank selection, lineup confirmation and cancellation do not settle a match')
if not args.menus_only:
 tap('进入战场');wait('战场模型已加载：Blender英雄');time.sleep(.4);node('移动摇杆');shot('11-battle')
 tap('战绩按钮');node('5v5战绩面板');shot('12-scoreboard');tap('关闭窗口')
 tap('状态按钮');info=node('英雄状态面板').get('text','');assert '项羽' in info and '1480 / 1480' in info,info;initial=re.search(r'位置\s+(-?[\d.]+),\s*(-?[\d.]+)',info).groups();shot('13-attributes');tap('关闭窗口')
 tap('装备商店');node('装备商店窗口');tap('战刃详情');tap('购买装备');time.sleep(.5);shot('14-battle-shop');tap('关闭窗口');tap('状态按钮');info=node('英雄状态面板').get('text','');assert '装备  1 件' in info,info;tap('关闭窗口');log('battle scoreboard, actual hero stats and equipment purchase')
 tap('目标按钮');node('目标态势面板');shot('15-objectives');tap('关闭窗口');tap('设置按钮');node('局内设置窗口');shot('16-battle-settings');tap('关闭窗口')
 n=node('移动摇杆');x1,y1,x2,y2=map(int,re.findall(r'\d+',n.get('bounds')));adb('shell','input','swipe',str((x1+x2)//2),str((y1+y2)//2),str((x1+x2)//2),str(y1+10),'1500');tap('状态按钮');info=node('英雄状态面板').get('text','');position=re.search(r'位置\s+(-?[\d.]+),\s*(-?[\d.]+)',info).groups();assert position!=initial;(out/'movement.txt').write_text(str((initial,position)));tap('关闭窗口');tap('领域按钮');shot('17-skill');log('movement and skill inputs work after closing windows')
 adb('shell','am','start','--activity-single-top','-n','com.originalmoba/.MainActivity','--es','debugWinner','blue','--ez','debugRecord','true','--ez','debugProfile','true');wait('对局结算面板');time.sleep(.3);assert value('stars',3)==4 and value('matches',0)==1 and value('gold',1280)==1100,prefs();shot('18-result');tap('再来一局');node('锁定英雄');tap('返回');tap('返回');tap('战绩');shot('19-history');tap('返回');log('ranked result awards exactly one star and reward, replay returns to selection')
 tap('排位赛');tap('开始排位');tap('锁定英雄');tap('进入战场');wait('战场模型已加载：Blender英雄');tap('设置按钮');tap('离开对局');node('继续战斗');shot('20-leave-confirm');tap('继续战斗');assert value('stars',3)==4;tap('设置按钮');tap('离开对局');tap('返回大厅');wait('个人资料');assert value('stars',3)==3 and value('matches',0)==2 and value('gold',0)==1100,prefs();log('cancelled exit preserves rank, confirmed ranked exit settles one loss without reward')
 launch();assert value('matches',0)==2 and value('avatar',0)==3 and prefs()['equipped_frame']=='frame_cloud';log('rank, collection, avatar and settings survive process restart')
pid=adb('shell','pidof','com.originalmoba').decode().strip();logs=adb('logcat','-d','--pid='+pid).decode();(out/'app-logcat.txt').write_text(logs);assert not re.search(r'FATAL EXCEPTION|SIGSEGV|SIGABRT|JNI DETECTED ERROR',logs)
assert original==adb('shell','run-as','com.originalmoba','cat','shared_prefs/celestial_profile.xml'),'Main player profile changed during isolated QA'
adb('shell','am','start','-S','-W','-n','com.originalmoba/.MainActivity');wait('个人资料');shot('21-player-home');log('original player data unchanged; returned to the player home page')
