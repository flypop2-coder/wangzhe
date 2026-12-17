package com.originalmoba;

import android.content.Context;
import android.graphics.*;
import android.view.MotionEvent;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import java.util.ArrayList;
import java.util.List;
import java.io.InputStream;

final class LobbyView extends FrameLayout {
    enum Page { HOME,RANK,COLLECTION,HERO,SELECT,READY,PREPARE,HISTORY,SETTINGS,PROFILE,SHOP,BAG }
    private Page page=Page.HOME;
    private final HeroShowcase surface;
    private final Overlay overlay;
    private final GameProfile profile;
    private final List<View> hotspots=new ArrayList<>();
    private boolean ranked=true;
    private int selected,category,collectionSelection,historyPage;
    private String notice="";
    private final int GOLD=0xffd5b779,WHITE=0xffeef2ed,MUTED=0xff9db3bf;
    LobbyView(Context context,GameProfile profile) {
        super(context);this.profile=profile;selected=profile.hero();setBackgroundColor(0xff0b1e2d);
        surface=new HeroShowcase(context,selected);addView(surface,new LayoutParams(-1,-1));
        overlay=new Overlay(context);addView(overlay,new LayoutParams(-1,-1));post(this::rebuild);
    }
    private boolean presentation(){return page==Page.HOME||page==Page.RANK||page==Page.HERO||page==Page.SELECT;}
    void resume(){if(presentation())surface.resume();}
    void pause(){surface.pause();}
    void openQueue(boolean rank){ranked=rank;show(Page.SELECT);}
    boolean back(){if(page==Page.HOME)return false;if(page==Page.READY)show(Page.SELECT);else if(page==Page.SELECT)show(ranked?Page.RANK:Page.HOME);else if(page==Page.HERO)show(Page.COLLECTION);else show(Page.HOME);return true;}
    void show(Page p){page=p;category=0;historyPage=0;notice="";surface.presentationVisible(presentation());if(presentation())surface.resume();else surface.pause();if(p==Page.HERO||p==Page.SELECT)surface.replay();if(p==Page.BAG){for(int i=0;i<CollectionItem.ALL.length;i++)if(profile.owns(CollectionItem.ALL[i])){collectionSelection=i;break;}}rebuild();overlay.invalidate();}
    private void choose(int i){if(selected==i)surface.replay();else surface.selectHero(i);selected=i;profile.hero(i);overlay.invalidate();}
    private void feedback(String value){notice=value;android.widget.Toast.makeText(getContext(),value,android.widget.Toast.LENGTH_SHORT).show();rebuild();overlay.invalidate();}
    private List<Integer> visibleItems(){List<Integer> out=new ArrayList<>();for(int i=0;i<CollectionItem.ALL.length;i++){CollectionItem item=CollectionItem.ALL[i];if(page==Page.BAG&&!profile.owns(item))continue;if(category==1&&!item.frame()||category==2&&item.frame())continue;out.add(i);}return out;}
    private List<Integer> visibleHeroes(){List<Integer> out=new ArrayList<>();for(int i=0;i<HeroRoster.COUNT;i++)if(category==0||category==1&&HeroRoster.ROLES[i].startsWith("战士")||category==2&&HeroRoster.ROLES[i].startsWith("法师"))out.add(i);return out;}
    private List<GameProfile.Match> visibleMatches(){List<GameProfile.Match> out=new ArrayList<>();for(GameProfile.Match match:profile.recent())if(category==0||category==1&&match.ranked||category==2&&!match.ranked)out.add(match);return out;}
    private void filter(int value){category=value;historyPage=0;List<Integer> items=visibleItems();if(!items.isEmpty()&&!items.contains(collectionSelection))collectionSelection=items.get(0);rebuild();overlay.invalidate();}
    private void editNickname(){
        android.widget.EditText input=new android.widget.EditText(getContext());input.setSingleLine(true);input.setText(profile.nickname());input.selectAll();input.setHint("1–12 个字符");
        android.app.AlertDialog dialog=new android.app.AlertDialog.Builder(getContext()).setTitle("编辑昵称").setView(input).setNegativeButton("取消",null).setPositiveButton("保存",null).create();
        dialog.setOnShowListener(d->dialog.getButton(android.app.AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{if(profile.nickname(input.getText().toString())){dialog.dismiss();feedback("昵称已保存");}else input.setError("请输入 1–12 个字符，不含换行");}));dialog.show();
    }
    private void rebuild() {
        for(View v:hotspots)removeView(v);hotspots.clear();if(getWidth()==0)return;
        if(page!=Page.HOME)hit("返回",38,25,170,66,this::back);
        if(presentation())hit("重播入场",page==Page.HOME?605:764,571,169,56,surface::replay);
        if(page==Page.HOME){
            hit("个人资料",48,20,385,78,()->show(Page.PROFILE));hit("设置",1474,22,85,70,()->show(Page.SETTINGS));
            hit("排位赛",800,532,390,82,()->{ranked=true;show(Page.RANK);});hit("5v5 对战",1205,532,310,82,()->openQueue(false));
            hit("商城",1360,150,160,95,()->show(Page.SHOP));hit("背包",1360,261,160,95,()->show(Page.BAG));
            String[] names={"英雄","备战","战绩","收藏商城","我的背包"};Page[] pages={Page.COLLECTION,Page.PREPARE,Page.HISTORY,Page.SHOP,Page.BAG};
            for(int i=0;i<names.length;i++){final Page target=pages[i];hit(names[i],290+i*228,652,204,56,()->show(target));}
        }else if(page==Page.RANK){hit("开始排位",1020,559,448,72,()->show(Page.SELECT));hit("排位规则",1020,640,448,42,()->show(Page.PREPARE));}
        else if(page==Page.HERO||page==Page.SELECT){
            for(int i=0;i<HeroRoster.COUNT;i++){final int n=i;hit(HeroRoster.NAMES[i],991+(i%4)*130,354+(i/4)*91,124,82,()->choose(n));}
            hit(page==Page.SELECT?"锁定英雄":"使用此英雄",1005,580,472,72,()->{profile.hero(selected);show(page==Page.SELECT?Page.READY:Page.HOME);});
        }else if(page==Page.READY){hit("重新选将",414,607,300,66,()->show(Page.SELECT));hit("进入战场",884,607,300,66,()->((MainActivity)getContext()).startMatch(selected,ranked));}
        else if(page==Page.COLLECTION){
            categoryHits(new String[]{"全部英雄","战士","法师"});List<Integer> heroes=visibleHeroes();for(int i=0;i<heroes.size();i++){final int n=heroes.get(i);hit(HeroRoster.NAMES[n],312+(i%4)*295,155+(i/4)*246,272,222,()->{choose(n);show(Page.HERO);});}
        }else if(page==Page.PROFILE){
            hit("编辑昵称",1214,199,226,51,this::editNickname);hit("查看战绩",54,253,180,65,()->show(Page.HISTORY));hit("查看英雄",54,337,180,65,()->show(Page.COLLECTION));hit("装扮收藏",54,421,180,65,()->show(Page.BAG));
            for(int i=0;i<HeroRoster.COUNT;i++){final int n=i;hit("头像："+HeroRoster.NAMES[i],326+i*137,578,116,92,()->{profile.avatar(n);feedback("头像已更换");});}
        }else if(page==Page.SHOP||page==Page.BAG){
            categoryHits(new String[]{"全部藏品","头像框","称号"});List<Integer> items=visibleItems();for(int i=0;i<items.size();i++){final int n=items.get(i);hit(CollectionItem.ALL[n].name,310+(i%3)*230,166+(i/3)*228,209,202,()->{collectionSelection=n;notice="";rebuild();overlay.invalidate();});}
            if(items.isEmpty())hit("前往商城",582,425,300,64,()->show(Page.SHOP));
            else {CollectionItem item=CollectionItem.ALL[collectionSelection];hit(page==Page.SHOP&&!profile.owns(item)?"购买藏品":profile.equipped(item)?"卸下藏品":"装配藏品",1062,561,404,68,()->{if(page==Page.SHOP&&!profile.owns(item))feedback(profile.purchase(item));else if(profile.equipped(item)){profile.unequip(item.frame());feedback("已恢复默认装扮");}else if(profile.equip(item))feedback("已装配「"+item.name+"」");});}
            hit(page==Page.SHOP?"打开背包":"打开商城",1104,650,340,44,()->show(page==Page.SHOP?Page.BAG:Page.SHOP));
        }else if(page==Page.SETTINGS){
            categoryHits(new String[]{"图像设置","战斗设置"});
            if(category==0){hit("精致画质",925,220,220,62,()->setSetting("high_quality",true));hit("流畅画质",1160,220,220,62,()->setSetting("high_quality",false));hit("界面动效",1150,386,230,58,()->toggleSetting("reduce_motion",false));}
            else {hit("显示帧率",1150,220,230,58,()->toggleSetting("show_fps",false));hit("触感反馈",1150,353,230,58,()->toggleSetting("haptics",true));hit("大号小地图",1150,486,230,58,()->toggleSetting("large_minimap",false));}
        }else if(page==Page.PREPARE)hit("选择英雄",1060,589,390,69,()->show(Page.COLLECTION));
        else if(page==Page.HISTORY){categoryHits(new String[]{"全部对局","排位赛记录","5v5 对战记录"});int size=visibleMatches().size();if(historyPage>0)hit("上一页",1004,647,190,48,()->{historyPage--;rebuild();overlay.invalidate();});if((historyPage+1)*6<size)hit("下一页",1244,647,190,48,()->{historyPage++;rebuild();overlay.invalidate();});}
        overlay.setContentDescription(page==Page.PROFILE?"个人资料："+profile.nickname()+"；"+profile.rank()+"；"+profile.matches()+"场；胜率"+profile.winRate():page==Page.RANK?"排位赛："+profile.rank()+"；"+GameProfile.starText(profile.stars())+"；"+profile.promotionText():page==Page.SHOP||page==Page.BAG?"金币 "+profile.gold()+"；拥有藏品 "+profile.collection().size()+"；"+notice:overlay.pageTitle());
    }
    private void categoryHits(String[] names){for(int i=0;i<names.length;i++){final int n=i;hit(names[i],52,156+i*91,189,70,()->filter(n));}}
    private void setSetting(String key,boolean value){profile.setSetting(key,value);rebuild();overlay.invalidate();}
    private void toggleSetting(String key,boolean fallback){setSetting(key,!profile.setting(key,fallback));}
    private float scale(){return Math.min(getWidth()/1600f,getHeight()/720f);}
    private float offsetX(){return(getWidth()-1600*scale())*.5f;}
    private float offsetY(){return(getHeight()-720*scale())*.5f;}
    private void hit(String title,int x,int y,int w,int h,Runnable action){Button button=new Button(getContext());button.setText(title);button.setContentDescription(title);button.setTextColor(Color.TRANSPARENT);button.setBackgroundColor(Color.TRANSPARENT);button.setOnClickListener(v->{if(profile.setting("haptics",true))v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);action.run();});LayoutParams lp=new LayoutParams(Math.round(w*scale()),Math.round(h*scale()));lp.leftMargin=Math.round(offsetX()+x*scale());lp.topMargin=Math.round(offsetY()+y*scale());addView(button,lp);hotspots.add(button);}
    @Override protected void onSizeChanged(int w,int h,int ow,int oh){super.onSizeChanged(w,h,ow,oh);post(this::rebuild);}
    final class Overlay extends View {
        final Paint p=new Paint(3);float downX;final long started=System.nanoTime();
        final float[] anchor=new float[2],trailX=new float[22],trailY=new float[22],trailTime=new float[22];
        int trailCount,trailHero=-1;float lastEntrance=-1;
        final Bitmap[] portraits=new Bitmap[HeroRoster.COUNT];
        Overlay(Context c){super(c);for(int i=0;i<HeroRoster.COUNT;i++){
            try(InputStream in=c.getAssets().open("heroes/portraits/"+HeroRoster.FILES[i]+".png")){
                BitmapFactory.Options options=new BitmapFactory.Options();options.inSampleSize=4;
                portraits[i]=BitmapFactory.decodeStream(in,null,options);
            }catch(Exception e){android.util.Log.w("LobbyView","Portrait unavailable: "+HeroRoster.FILES[i],e);}
        }}
        void text(Canvas c,String text,float x,float y,float size,int color,boolean serif){p.setShader(null);p.setColor(color);p.setStyle(Paint.Style.FILL);p.setTextSize(size);p.setTypeface(serif?Typeface.create("serif",Typeface.NORMAL):Typeface.create("sans-serif",Typeface.NORMAL));c.drawText(text,x,y,p);}
        void line(Canvas c,float x1,float y1,float x2,float y2,int color){p.setShader(null);p.setStyle(Paint.Style.STROKE);p.setColor(color);p.setStrokeWidth(1.2f);c.drawLine(x1,y1,x2,y2,p);p.setStyle(Paint.Style.FILL);}
        void panel(Canvas c,float x,float y,float w,float h,int start,int end){p.setStyle(Paint.Style.FILL);p.setColor(Color.WHITE);p.setShader(new LinearGradient(x,y,x+w,y+h,start,end,Shader.TileMode.CLAMP));c.drawRoundRect(x,y,x+w,y+h,4,4,p);p.setShader(null);p.setColor(0x557997a6);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(1);c.drawRoundRect(x,y,x+w,y+h,4,4,p);p.setStyle(Paint.Style.FILL);}
        void goldButton(Canvas c,String label,float x,float y,float w,float h){panel(c,x,y,w,h,0xffe0c58b,0xffa8884f);text(c,label,x+w/2-pTextWidth(label,25)/2,y+h/2+9,25,0xff26323b,false);line(c,x+6,y+6,x+w-6,y+6,0x99fff1cf);}
        float pTextWidth(String s,int size){p.setTextSize(size);p.setTypeface(Typeface.create("sans-serif",0));return p.measureText(s);}
        @Override protected void onDraw(Canvas c) {
            super.onDraw(c);float sc=scale();if(sc<=0)return;c.save();c.translate(offsetX(),offsetY());c.scale(sc,sc);
            if(!presentation()){p.setShader(new LinearGradient(0,0,1600,720,0xf00b2441,0xf01b405d,Shader.TileMode.CLAMP));p.setColor(Color.WHITE);c.drawRect(0,0,1600,720,p);p.setShader(null);}
            p.setColor(Color.WHITE);p.setShader(new LinearGradient(0,0,0,140,0xbb061426,0x00061426,Shader.TileMode.CLAMP));c.drawRect(0,0,1600,145,p);
            p.setColor(Color.WHITE);p.setShader(new LinearGradient(0,610,0,720,0x00081725,0xee071525,Shader.TileMode.CLAMP));c.drawRect(0,610,1600,720,p);p.setShader(null);
            if(presentation()&&!profile.setting("reduce_motion",false))entranceEffect(c);
            if(page==Page.HOME) {
                portrait(c,profile.avatar(),57,23,59,69);activeBorder(c,55,21,63,73,profile.frameColor());text(c,profile.nickname(),137,52,24,WHITE,false);text(c,profile.title()+"  ·  Lv. "+profile.level(),138,81,14,GOLD,false);
            } else {text(c,"‹",42,69,48,GOLD,false);text(c,"返回",87,60,24,WHITE,false);text(c,pageTitle(),228,61,22,GOLD,false);}
            text(c,"✦  "+profile.gold(),1160,57,20,GOLD,false);text(c,"S01  云海启明",1325,57,17,WHITE,false);if(page==Page.HOME)text(c,"⚙",1501,66,35,MUTED,false);
            line(c,38,108,1562,108,0x3387a3ab);
            // The left-hand hero is rendered live below this overlay.
            if(presentation()) {
                text(c,"C E L E S T I A L   A R E N A",62,157,12,0xffa5c5d0,false);
                text(c,"云阙",60,216,48,WHITE,true);text(c,"逐星之战",65,247,18,GOLD,false);
                text(c,HeroModels.TITLES[selected],76,526,18,GOLD,false);text(c,HeroModels.NAMES[selected],70,584,49,WHITE,true);
                text(c,"拖动英雄 · 360° 展示",76,616,13,0xffbed0d5,false);
                text(c,"↻ 重播入场",page==Page.HOME?623:782,606,17,GOLD,false);
            }
            if(page==Page.HOME)home(c);else if(page==Page.RANK)rank(c);else if(page==Page.HERO||page==Page.SELECT)heroes(c);else if(page==Page.COLLECTION)collection(c);else if(page==Page.PROFILE)profilePage(c);else if(page==Page.SHOP||page==Page.BAG)shopAndBag(c);else if(page==Page.SETTINGS)settings(c);else if(page==Page.HISTORY)historyPage(c);else if(page==Page.READY)ready(c);else info(c);
            float t=(System.nanoTime()-started)/1e9f;
            for(int i=0;i<(presentation()&&!profile.setting("reduce_motion",false)?18:0);i++){float x=(i*131+23)%1560,y=160+(i*59+t*(3+i%4))%410;p.setColor((30+(int)(Math.sin(t+i)*20))<<24|0xefd59f);c.drawCircle(x,y,1.5f+i%2,p);}
            c.restore();if(presentation()&&!profile.setting("reduce_motion",false))postInvalidateDelayed(33);
        }
        String pageTitle(){switch(page){case RANK:return "排位赛";case HERO:return "英雄殿堂";case SELECT:return "出征 · 选择英雄";case PREPARE:return "战术备战";case HISTORY:return "对战记录";case SETTINGS:return "设置";case PROFILE:return "个人主页";case COLLECTION:return "英雄图鉴";case SHOP:return "商城";case BAG:return "背包";case READY:return "出征准备";default:return "";}}
        void home(Canvas c){
            text(c,"S01  /  云海启明",1030,194,16,GOLD,false);text(c,"逐星而上",1028,248,39,WHITE,true);text(c,"集结你的英雄，征战云海峡谷",1032,283,17,MUTED,false);
            panel(c,1360,150,160,95,0xde325977,0xf013304b);centered(c,"商城",1440,190,24,WHITE);centered(c,"云海藏品",1440,222,15,GOLD);
            panel(c,1360,261,160,95,0xde31536c,0xf013304b);centered(c,"背包",1440,301,24,WHITE);centered(c,profile.collection().size()+" 件收藏",1440,333,15,GOLD);
            panel(c,1040,367,480,125,0xc4244964,0xe8153048);emblem(c,1102,426,42,true);text(c,profile.rank(),1170,417,23,WHITE,true);text(c,profile.promotionText(),1171,452,16,GOLD,false);
            goldButton(c,"排 位  /  RANKED",800,532,390,82);panel(c,1205,532,310,82,0xee2d6a90,0xff173e5e);centered(c,"5v5 对战",1360,565,25,WHITE);centered(c,"人机练习 · 熟悉峡谷",1360,595,14,MUTED);
            line(c,64,641,1536,641,0x557d999f);text(c,"本地模式",77,687,16,MUTED,false);String[] names={"英雄","备战","战绩","商城","背包"};for(int i=0;i<names.length;i++){text(c,"◇",311+i*228,691,27,GOLD,false);text(c,names[i],356+i*228,689,23,WHITE,false);}
        }
        void rank(Canvas c){
            panel(c,979,135,554,559,0xdd153a53,0xf30a2036);centered(c,"S01 · 云海启明",1250,179,19,GOLD);emblem(c,1250,277,85,true);centered(c,profile.rank(),1250,393,29,WHITE);
            if(profile.stars()<90){for(int i=0;i<5;i++)text(c,"★",1140+i*46,434,28,i<profile.stars()%5?GOLD:0xff496272,false);}else centered(c,GameProfile.starText(profile.stars()),1250,434,26,GOLD);
            centered(c,profile.promotionText(),1250,468,17,MUTED);stat(c,String.valueOf(profile.rankedMatches()),"排位场次",1099,509);stat(c,profile.rankedWinRate(),"排位胜率",1250,509);stat(c,String.valueOf(profile.streak()),"当前连胜",1404,509);
            goldButton(c,"开始排位",1020,559,448,72);centered(c,"本地 5v5 人机  ·  升降星规则  ›",1247,666,16,MUTED);
        }
        void heroes(Canvas c){
            panel(c,969,136,565,552,0xce0b2137,0xee0b2034);text(c,page==Page.SELECT?(ranked?"排位赛 · 确认出战":"5v5 · 确认出战"):"英雄殿堂",1005,180,18,GOLD,false);
            text(c,HeroModels.NAMES[selected],1004,232,40,WHITE,true);text(c,HeroModels.ROLES[selected],1220,228,20,GOLD,false);text(c,HeroModels.LORE[selected],1006,267,16,MUTED,false);
            String[] skill=HeroRoster.SKILLS[selected];for(int i=0;i<3;i++){circleIcon(c,1037+i*159,304,20,i);text(c,skill[i],1003+i*159,338,15,WHITE,false);}
            for(int i=0;i<HeroRoster.COUNT;i++){
                float x=991+(i%4)*130,y=354+(i/4)*91;
                panel(c,x,y,124,82,i==selected?0xff466170:0xff1a3248,0xff102435);
                if(portraits[i]!=null){p.setColor(Color.WHITE);p.setShader(null);p.setStyle(Paint.Style.FILL);
                    Bitmap portrait=portraits[i];c.drawBitmap(portrait,new Rect(0,0,portrait.getWidth(),portrait.getHeight()),new RectF(x+5,y+6,x+50,y+69),p);
                }else emblem(c,x+27,y+37,18,false);
                text(c,HeroModels.NAMES[i],x+55,y+34,17,i==selected?GOLD:WHITE,true);
                text(c,HeroModels.TITLES[i],x+54,y+59,11,MUTED,false);
                if(i==selected){line(c,x+5,y+78,x+119,y+78,GOLD);}
            }
            text(c,HeroRoster.stats(selected)+(page==Page.SELECT?"  ·  AI 队友 ×4":""),1008,552,16,MUTED,false);
            goldButton(c,page==Page.SELECT?"锁定英雄":"使用此英雄",1005,580,472,72);
        }
        void info(Canvas c) {
            panel(c,280,140,1235,523,0xee0b2034,0xf50c2238);text(c,pageTitle(),330,205,35,WHITE,true);
            if(page==Page.HISTORY){
                text(c,profile.matches()+" 场对战     "+profile.wins()+" 场胜利",1000,203,22,GOLD,false);
                String history=profile.history();if(history.isEmpty())text(c,"暂无对战记录。前往峡谷，书写你的第一场胜利。",340,314,22,MUTED,false);
                String[] rows=history.split("\n");for(int i=0;i<Math.min(8,rows.length);i++){text(c,rows[i],340,285+i*44,21,i==0?WHITE:MUTED,false);line(c,337,301+i*44,1450,301+i*44,0x224c7086);}
            } else if(page==Page.PREPARE){
                String[] rows={"胜利目标     沿三条兵线推进，摧毁敌方核心。","操作方式     左侧摇杆移动；右侧普攻、位移、领域与终结。","装备选择     战刃 +24 攻击；战甲 +220 生命；疾靴提升移速。","资源争夺     清线获取经济，击败野怪获得增益。","排位规则     本地人机排位，胜利 +1 星，失利 -1 星；0 星不再扣除。","中途退出     排位退出或进程中断按失利结算；每 5 星晋一小段。"};for(int i=0;i<rows.length;i++)text(c,rows[i],338,268+i*47,20,i%2==0?WHITE:MUTED,false);goldButton(c,"选择英雄",1060,589,390,69);
            } else {
                text(c,"画面品质",340,276,25,WHITE,false);text(c,profile.prefs.getBoolean("high_quality",true)?"精致 · 实时光照 / 金属高光 / 实时阴影":"流畅 · 实时光照 / 关闭实时阴影",650,276,21,GOLD,false);
                text(c,"显示模式",340,347,25,WHITE,false);text(c,"横屏沉浸 · 自适应屏幕",650,347,21,MUTED,false);
                text(c,"游戏模式",340,418,25,WHITE,false);text(c,"离线单机，AI 队友与对手；段位保存在本机",650,418,21,MUTED,false);
                text(c,"版本",340,489,25,WHITE,false);text(c,"云阙 · 逐星之战   0.5.1",650,489,21,MUTED,false);
                text(c,"画质设置将在下一场对局生效。",340,592,19,MUTED,false);goldButton(c,"切换画质",1070,554,340,70);
            }
        }
        void sidebar(Canvas c,String[] labels){
            panel(c,28,125,232,577,0xf20a2037,0xf5142e49);
            for(int i=0;i<labels.length;i++){float y=156+i*91;if(i==category){panel(c,47,y,196,70,0xff245e86,0xff183d61);line(c,238,y+9,238,y+61,0xff7fe1ed);}text(c,labels[i],79,y+44,23,i==category?WHITE:MUTED,false);}
        }
        void portrait(Canvas c,int hero,float x,float y,float w,float h){
            p.setShader(null);p.setStyle(Paint.Style.FILL);p.setColor(0xff17354d);c.drawRect(x,y,x+w,y+h,p);
            Bitmap bitmap=portraits[hero];if(bitmap!=null){float sourceRatio=bitmap.getWidth()/(float)bitmap.getHeight(),ratio=w/h;int sw=bitmap.getWidth(),sh=bitmap.getHeight();if(sourceRatio>ratio)sw=Math.round(sh*ratio);else sh=Math.round(sw/ratio);Rect source=new Rect((bitmap.getWidth()-sw)/2,0,(bitmap.getWidth()+sw)/2,sh);p.setColor(Color.WHITE);c.drawBitmap(bitmap,source,new RectF(x,y,x+w,y+h),p);}else{emblem(c,x+w/2,y+h*.43f,Math.min(w,h)*.29f,false);text(c,HeroRoster.NAMES[hero],x+w/2-pTextWidth(HeroRoster.NAMES[hero],18)/2,y+h*.83f,18,WHITE,false);}
        }
        void centered(Canvas c,String value,float x,float y,int size,int color){text(c,value,x-pTextWidth(value,size)/2,y,size,color,false);}
        void wrap(Canvas c,String value,float x,float y,float width,int size,int color){StringBuilder row=new StringBuilder();float baseline=y;for(int i=0;i<value.length();){int cp=value.codePointAt(i);String next=new String(Character.toChars(cp));if(pTextWidth(row+next,size)>width&&row.length()>0){text(c,row.toString(),x,baseline,size,color,false);row.setLength(0);baseline+=size*1.65f;}row.append(next);i+=Character.charCount(cp);}if(row.length()>0)text(c,row.toString(),x,baseline,size,color,false);}
        void activeBorder(Canvas c,float x,float y,float w,float h,int color){p.setShader(null);p.setColor(color);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2.5f);c.drawRoundRect(x,y,x+w,y+h,4,4,p);p.setStyle(Paint.Style.FILL);}
        void stat(Canvas c,String value,String label,float x,float y){centered(c,value,x,y,32,WHITE);centered(c,label,x,y+32,16,MUTED);}
        void collection(Canvas c){
            sidebar(c,new String[]{"全部英雄","战士","法师"});text(c,"英雄图鉴",314,138,20,GOLD,false);text(c,"已拥有 8 / 8  ·  点击查看模型与技能",1118,138,16,MUTED,false);
            List<Integer> heroes=visibleHeroes();for(int i=0;i<heroes.size();i++){int hero=heroes.get(i);float x=312+(i%4)*295,y=155+(i/4)*246;panel(c,x,y,272,222,0xff284d68,0xff10283e);portrait(c,hero,x+3,y+3,266,162);p.setShader(new LinearGradient(x,y+108,x,y+174,0,0xee071b2b,Shader.TileMode.CLAMP));c.drawRect(x+3,y+108,x+269,y+174,p);p.setShader(null);text(c,HeroRoster.NAMES[hero],x+18,y+187,25,WHITE,true);text(c,HeroRoster.ROLES[hero].split(" / ")[0],x+204,y+185,16,GOLD,false);text(c,HeroRoster.TITLES[hero],x+19,y+211,14,MUTED,false);if(hero==selected)activeBorder(c,x,y,272,222,GOLD);}
            text(c,"所有英雄均可出战  ·  熟悉技能后前往峡谷",314,686,16,MUTED,false);
        }
        void profilePage(Canvas c){
            sidebar(c,new String[]{"个人主页","查看战绩","查看英雄","装扮收藏"});
            panel(c,300,150,1230,247,0xee24496a,0xee122f4a);portrait(c,profile.avatar(),329,186,137,161);activeBorder(c,327,184,141,165,profile.frameColor());
            text(c,profile.nickname(),507,240,37,WHITE,true);text(c,"Lv. "+profile.level()+"   ·   "+profile.title(),510,278,20,GOLD,false);text(c,"云海峡谷  /  本地玩家",510,313,17,MUTED,false);
            panel(c,1214,199,226,51,0xff285578,0xff173953);centered(c,"编辑昵称",1327,232,19,WHITE);
            emblem(c,999,274,65,true);centered(c,profile.rank(),999,358,22,GOLD);centered(c,GameProfile.starText(profile.stars()),999,382,15,MUTED);
            panel(c,300,420,1230,110,0xee102e47,0xee10283e);
            stat(c,String.valueOf(profile.matches()),"对局场次",455,464);stat(c,profile.winRate(),"总胜率",744,464);stat(c,String.valueOf(profile.wins()),"获胜场次",1024,464);stat(c,String.valueOf(profile.collection().size()),"拥有藏品",1310,464);
            text(c,"更换头像",323,566,20,GOLD,false);text(c,"选用你钟爱的英雄",1190,566,16,MUTED,false);
            for(int i=0;i<HeroRoster.COUNT;i++){float x=326+i*137;portrait(c,i,x,578,70,88);text(c,HeroRoster.NAMES[i],x+76,617,13,WHITE,false);if(i==profile.avatar())activeBorder(c,x-2,576,74,92,profile.frameColor());}
        }
        void itemIcon(Canvas c,CollectionItem item,float x,float y,float radius){
            p.setShader(new RadialGradient(x,y,radius*1.5f,0x884787a9,0,Shader.TileMode.CLAMP));p.setColor(Color.WHITE);c.drawCircle(x,y,radius*1.5f,p);p.setShader(null);
            if(item.frame()){portrait(c,profile.avatar(),x-radius*.6f,y-radius*.72f,radius*1.2f,radius*1.44f);activeBorder(c,x-radius*.69f,y-radius*.81f,radius*1.38f,radius*1.62f,item.color);p.setColor(item.color);for(int side:new int[]{-1,1}){Path gem=new Path();gem.moveTo(x+side*radius*.91f,y);gem.lineTo(x+side*radius*.68f,y-radius*.21f);gem.lineTo(x+side*radius*.55f,y);gem.lineTo(x+side*radius*.68f,y+radius*.21f);gem.close();c.drawPath(gem,p);}}else{panel(c,x-radius*1.4f,y-radius*.36f,radius*2.8f,radius*.72f,0xff244d70,0xff10283f);line(c,x-radius*1.35f,y-radius*.36f,x+radius*1.35f,y-radius*.36f,item.color);line(c,x-radius*1.35f,y+radius*.36f,x+radius*1.35f,y+radius*.36f,item.color);centered(c,item.name,x,y+7,22,item.color);emblem(c,x,y-radius*.79f,radius*.3f,false);}
        }
        void shopAndBag(Canvas c){
            sidebar(c,new String[]{"全部藏品","头像框","称号"});boolean bag=page==Page.BAG;List<Integer> items=visibleItems();
            text(c,bag?"我的收藏  ·  "+profile.collection().size()+" 件":"云海藏品  /  永久装扮",310,143,20,GOLD,false);
            if(items.isEmpty()){emblem(c,725,284,65,false);centered(c,"背包中还没有这类藏品",730,389,26,WHITE);goldButton(c,"前往商城",582,425,300,64);text(c,"完成对局可赚取金币，用于兑换喜欢的装扮。",513,532,17,MUTED,false);return;}
            for(int i=0;i<items.size();i++){CollectionItem item=CollectionItem.ALL[items.get(i)];float x=310+(i%3)*230,y=166+(i/3)*228;panel(c,x,y,209,202,0xff234a66,0xff10283e);itemIcon(c,item,x+104,y+75,51);centered(c,item.name,x+104,y+155,22,WHITE);centered(c,profile.equipped(item)?"使用中":profile.owns(item)?"已拥有":item.price+" 金币",x+104,y+184,16,profile.owns(item)?0xff86dacb:GOLD);if(items.get(i)==collectionSelection)activeBorder(c,x,y,209,202,GOLD);}
            CollectionItem item=CollectionItem.ALL[collectionSelection];panel(c,1033,166,487,474,0xee163951,0xf30c263d);itemIcon(c,item,1277,283,90);centered(c,item.name,1277,424,31,WHITE);centered(c,"永久 · "+item.category,1277,456,17,item.color);wrap(c,item.description,1075,493,399,16,MUTED);
            String action=!bag&&!profile.owns(item)?"购买  ·  "+item.price+" 金币":profile.equipped(item)?"卸下装扮":"立即装配";goldButton(c,action,1062,561,404,68);centered(c,bag?"前往商城  ›":"查看背包  ›",1274,679,19,GOLD);
            text(c,notice.isEmpty()?"金币来自对局奖励  ·  装扮不改变英雄战斗属性":notice,310,674,16,notice.isEmpty()?MUTED:0xff91e2c8,false);
        }
        void settingChoice(Canvas c,String label,float x,float y,float w,boolean active){panel(c,x,y,w,62,active?0xff327daf:0xff18364f,active?0xff245577:0xff10283f);if(active)activeBorder(c,x,y,w,62,0xff73d3ea);centered(c,label,x+w/2,y+39,22,active?WHITE:MUTED);}
        void settings(Canvas c){
            sidebar(c,new String[]{"图像设置","战斗设置"});panel(c,298,149,1238,543,0xe614344f,0xf00d263c);
            if(category==0){text(c,"画面品质",361,258,27,WHITE,false);text(c,"下一场对局生效",362,296,17,MUTED,false);boolean high=profile.setting("high_quality",true);settingChoice(c,"精致",925,220,220,high);settingChoice(c,"流畅",1160,220,220,!high);text(c,high?"实时阴影 · 高分辨率渲染":"关闭实时阴影 · 降低渲染开销",929,317,17,GOLD,false);line(c,345,350,1480,350,0x33578ca9);text(c,"界面动效",361,423,27,WHITE,false);text(c,"控制大厅装饰光效与背景微动",362,462,17,MUTED,false);settingChoice(c,profile.setting("reduce_motion",false)?"关闭":"开启",1150,386,230,!profile.setting("reduce_motion",false));}
            else{String[] labels={"显示帧率","触感反馈","大号小地图"},details={"在战斗状态栏显示性能读数","点击界面与技能按钮时提供轻微反馈","开局使用更大的地图视图，也可在局内切换"},keys={"show_fps","haptics","large_minimap"};for(int i=0;i<3;i++){float y=220+i*133;text(c,labels[i],361,y+38,27,WHITE,false);text(c,details[i],362,y+78,17,MUTED,false);boolean active=profile.setting(keys[i],i==1);settingChoice(c,active?"开启":"关闭",1150,y,230,active);if(i<2)line(c,345,y+109,1480,y+109,0x33578ca9);}}
            text(c,"云阙 · 逐星之战  "+versionName()+"    |    设置自动保存到本机",355,650,16,MUTED,false);
        }
        String versionName(){try{return getContext().getPackageManager().getPackageInfo(getContext().getPackageName(),0).versionName;}catch(Exception e){return "";}}
        void historyPage(Canvas c){
            sidebar(c,new String[]{"全部对局","排位赛记录","5v5 对战记录"});text(c,"最近对局",320,154,25,WHITE,true);text(c,profile.matches()+" 场  ·  "+profile.wins()+" 胜  ·  胜率 "+profile.winRate(),1050,154,20,GOLD,false);
            List<GameProfile.Match> matches=visibleMatches();if(matches.isEmpty()){centered(c,"暂无该类型的对战记录",895,321,29,WHITE);centered(c,"完成一场对局后，将在这里记录结果和段位变化。",895,370,19,MUTED);if(profile.recent().isEmpty()&&!profile.history().isEmpty())wrap(c,profile.history().replace('\n',' '),339,430,1110,17,MUTED);return;}
            for(int i=0;i<6&&historyPage*6+i<matches.size();i++){GameProfile.Match match=matches.get(historyPage*6+i);float y=181+i*73;panel(c,312,y,1213,64,match.won?0xd9244e65:0xd941344a,0xed10283f);portrait(c,match.hero,327,y+5,47,54);text(c,HeroRoster.NAMES[match.hero],393,y+27,20,WHITE,true);text(c,match.ranked?"本地排位":"5v5 对战",393,y+50,13,MUTED,false);text(c,match.abandoned?"中途退出":match.won?"胜利":"失利",632,y+38,23,match.won?0xff81decc:0xffe2a2a2,false);text(c,match.kills+" / "+match.deaths+" / "+match.assists,809,y+38,23,WHITE,false);text(c,match.ranked?(match.after>match.before?"+1 星":match.after<match.before?"−1 星":"星数不变"):"金币 +"+match.reward,1085,y+37,20,GOLD,false);text(c,match.date(),1307,y+28,16,MUTED,false);text(c,String.format(java.util.Locale.US,"%02d:%02d",match.seconds/60,match.seconds%60),1362,y+50,15,MUTED,false);}
            text(c,"最近 20 场  ·  第 "+(historyPage+1)+" / "+Math.max(1,(matches.size()+5)/6)+" 页",326,680,16,MUTED,false);if(historyPage>0)settingChoice(c,"上一页",1004,640,190,false);if((historyPage+1)*6<matches.size())settingChoice(c,"下一页",1244,640,190,false);
        }
        void ready(Canvas c){
            centered(c,ranked?"排位赛 · 阵容确认":"5v5 · 阵容确认",800,153,28,WHITE);centered(c,"云海峡谷  ·  本地人机对战",800,184,17,MUTED);
            for(int team=0;team<2;team++){float y=220+team*175;for(int slot=0;slot<5;slot++){int entity=team*5+slot+1,hero=HeroRoster.matchHero(selected,entity);float x=215+slot*239;panel(c,x,y,218,141,team==0?0xff245775:0xff62394a,0xff102940);portrait(c,hero,x+12,y+13,72,90);text(c,HeroRoster.NAMES[hero],x+96,y+44,23,WHITE,true);text(c,HeroRoster.ROLES[hero].split(" / ")[0],x+96,y+73,16,GOLD,false);text(c,entity==1?profile.nickname():"AI "+(team==0?"队友 ":"对手 ")+(slot+1),x+13,y+128,16,entity==1?GOLD:MUTED,false);if(entity==1)activeBorder(c,x,y,218,141,GOLD);}}
            centered(c,"VS",800,384,25,GOLD);centered(c,"确认后载入战场，四名 AI 队友将与你一起推进兵线。",800,574,17,MUTED);
            settingChoice(c,"重新选将",414,607,300,false);goldButton(c,"进入战场",884,607,300,66);
        }
        void circleIcon(Canvas c,float x,float y,float r,int type){p.setColor(Color.WHITE);p.setShader(new RadialGradient(x-r*.2f,y-r*.4f,r*1.5f,0xff547e92,0xff152c43,Shader.TileMode.CLAMP));c.drawCircle(x,y,r,p);p.setShader(null);p.setStyle(Paint.Style.STROKE);p.setColor(GOLD);p.setStrokeWidth(1.2f);c.drawCircle(x,y,r,p);p.setStyle(Paint.Style.FILL);text(c,type==0?"↗":type==1?"✧":"✦",x-r*.53f,y+r*.47f,r*1.2f,WHITE,false);}
        void emblem(Canvas c,float x,float y,float r,boolean winged) {
            if(winged)for(int s:new int[]{-1,1})for(int i=0;i<5;i++) {
                Path path=new Path();path.moveTo(x+s*r*.24f,y+r*.28f);path.lineTo(x+s*r*(1.2f-i*.10f),y-r*(.60f-i*.23f));path.lineTo(x+s*r*(.92f-i*.12f),y+r*(.12f+i*.14f));path.close();p.setColor(Color.WHITE);p.setShader(new LinearGradient(x,y-r,x,y+r,0xffe7d59b,0xff8d713f,Shader.TileMode.CLAMP));c.drawPath(path,p);p.setShader(null);
            }
            Path shield=new Path();shield.moveTo(x,y-r*.87f);shield.lineTo(x+r*.54f,y-r*.35f);shield.lineTo(x+r*.45f,y+r*.36f);shield.lineTo(x,y+r*.84f);shield.lineTo(x-r*.45f,y+r*.36f);shield.lineTo(x-r*.54f,y-r*.35f);shield.close();p.setColor(Color.WHITE);p.setShader(new LinearGradient(x-r,y-r,x+r,y+r,0xffeed89f,0xff8d7148,Shader.TileMode.CLAMP));c.drawPath(shield,p);p.setShader(null);
            c.save();c.scale(.80f,.80f,x,y);p.setColor(Color.WHITE);p.setShader(new LinearGradient(x,y-r,x,y+r,0xff78baca,0xff233e64,Shader.TileMode.CLAMP));c.drawPath(shield,p);p.setShader(null);c.restore();
            Path gem=new Path();gem.moveTo(x,y-r*.57f);gem.lineTo(x+r*.25f,y);gem.lineTo(x,y+r*.47f);gem.lineTo(x-r*.25f,y);gem.close();p.setColor(0xffcde9e3);c.drawPath(gem,p);line(c,x,y-r*.56f,x,y+r*.45f,GOLD);
        }
        void entranceEffect(Canvas c){
            float t=surface.entranceTime();if(!surface.isHeroReady()||t>3.2f)return;
            if(trailHero!=selected||t<lastEntrance){trailCount=0;trailHero=selected;}
            lastEntrance=t;
            float envelope=(float)Math.sin(Math.min(1,t/3.2f)*Math.PI),cx=538,cy=606;
            int effect=HeroRoster.EFFECTS[selected],rgb=HeroRoster.ACCENTS[selected]&0xffffff;
            p.setStyle(Paint.Style.STROKE);p.setShader(null);
            for(int ring=0;ring<3;ring++){
                float radius=60+ring*27+t*19;p.setColor(((int)(envelope*(145-ring*27)))<<24|rgb);p.setStrokeWidth(2.5f-ring*.5f);
                c.drawOval(cx-radius,cy-radius*.25f,cx+radius,cy+radius*.25f,p);
            }
            if(effect==1){
                if(surface.effectAnchor(true,false,.13f,anchor)){
                    float x=(anchor[0]-offsetX())/scale(),y=(anchor[1]-offsetY())/scale();
                    float power=envelope*Math.min(1,t/.55f);
                    glow(c,x,y,65,power*.6f,rgb);glow(c,x,y,21,power,0xf0eaff);
                    p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2);
                    p.setColor(((int)(power*205))<<24|rgb);
                    for(int ring=0;ring<2;ring++){
                        c.save();c.rotate(t*75+ring*90,x,y);c.drawOval(x-57,y-23,x+57,y+23,p);c.restore();
                    }
                    for(int i=0;i<7;i++){
                        double a=i*Math.PI*2/7+t*1.8;float sx=x+(float)Math.cos(a)*65,sy=y+(float)Math.sin(a)*45;
                        line(c,sx-4,sy,sx+4,sy,((int)(power*220))<<24|0xeae2ff);
                        line(c,sx,sy-4,sx,sy+4,((int)(power*220))<<24|0xeae2ff);
                    }
                }
            }else if(surface.effectAnchor(false,true,0,anchor)){
                float x=(anchor[0]-offsetX())/scale(),y=(anchor[1]-offsetY())/scale();
                if(trailCount==trailX.length){System.arraycopy(trailX,1,trailX,0,trailCount-1);System.arraycopy(trailY,1,trailY,0,trailCount-1);System.arraycopy(trailTime,1,trailTime,0,trailCount-1);trailCount--;}
                trailX[trailCount]=x;trailY[trailCount]=y;trailTime[trailCount++]=t;
                p.setStrokeCap(Paint.Cap.ROUND);p.setStyle(Paint.Style.STROKE);p.setShader(null);
                for(int i=1;i<trailCount;i++){
                    float fade=Math.max(0,1-(t-trailTime[i])/.55f)*envelope;
                    for(int pass=0;pass<3;pass++){
                        p.setStrokeWidth((pass==0?18:pass==1?7:2)*fade);
                        p.setColor(((int)(fade*(pass==0?28:pass==1?105:235)))<<24|(pass==2?0xeefcff:rgb));
                        c.drawLine(trailX[i-1],trailY[i-1],trailX[i],trailY[i],p);
                    }
                }
                p.setStrokeCap(Paint.Cap.BUTT);glow(c,x,y,effect==2?38:20,envelope*.8f,rgb);
                if(effect==2&&t>1.68f){
                    float burst=Math.min(1,(t-1.68f)/.9f),radius=45+burst*185;
                    p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(5*(1-burst)+1);p.setColor(((int)((1-burst)*190))<<24|rgb);
                    c.drawOval(cx-radius,cy-radius*.23f,cx+radius,cy+radius*.23f,p);
                }
            }
            p.setStyle(Paint.Style.FILL);
            for(int i=0;i<42;i++){
                float phase=(i*.6180339f+t*(effect==2?.71f:.36f))%1,angle=i*2.4f+t;
                float x=cx+(float)Math.cos(angle)*(55+phase*120),y=cy-phase*420;
                int color=((int)((1-phase)*envelope*205))<<24|rgb;float radius=effect==2?3+i%4:2+i%3;
                p.setShader(new RadialGradient(x,y,radius*3,color,0,Shader.TileMode.CLAMP));c.drawCircle(x,y,radius*3,p);p.setShader(null);
            }
        }
        void glow(Canvas c,float x,float y,float radius,float opacity,int rgb){
            p.setStyle(Paint.Style.FILL);p.setColor(Color.WHITE);
            p.setShader(new RadialGradient(x,y,radius,new int[]{((int)(opacity*220))<<24|rgb,((int)(opacity*75))<<24|rgb,0},new float[]{0,.35f,1},Shader.TileMode.CLAMP));
            c.drawCircle(x,y,radius,p);p.setShader(null);
        }
        @Override public boolean onTouchEvent(MotionEvent e){if(e.getActionMasked()==MotionEvent.ACTION_DOWN){downX=e.getX();return true;}if(presentation()&&e.getActionMasked()==MotionEvent.ACTION_MOVE){surface.rotate((e.getX()-downX)*.27f);downX=e.getX();return true;}return true;}
    }
}
