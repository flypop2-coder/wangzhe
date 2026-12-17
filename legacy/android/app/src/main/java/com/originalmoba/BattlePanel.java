package com.originalmoba;

import android.content.Context;
import android.graphics.*;
import android.view.View;
import android.view.HapticFeedbackConstants;
import android.widget.Button;
import android.widget.FrameLayout;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.Supplier;

/** In-match windows share one modal layer, so their controls cannot overlap. */
final class BattlePanel extends FrameLayout {
    enum Window { SHOP,SCORE,STATS,OBJECTIVES,SETTINGS,LEAVE,RESULT,LOADING }
    private final MainActivity activity;
    private final MobaRenderer game;
    private final GameProfile profile;
    private final int hero;
    private final Supplier<String> inspector,objectives;
    private final Runnable mapSettings;
    private final Art art;
    private final List<View> buttons=new ArrayList<>();
    private final int stride=NativeGame.nativeSnapshotStride();
    private final float[] snapshot=new float[192*stride];
    private final Bitmap[] portraits=new Bitmap[HeroRoster.COUNT];
    private Window window=Window.SCORE;
    private int item,tab,used;
    private Button purchase;
    private static final String[] ITEM_NAMES={"战刃","战甲","疾靴"};
    private static final int[] COST={300,280,220};
    private static final String[] BONUS={"+24 物理攻击","+220 最大生命","+1.7 移动速度"};
    private static final String[] DETAIL={"提高普攻和攻击相关技能的伤害，适合需要持续输出的英雄。","同时增加最大生命与当前生命，帮助前排承受更多伤害。","提高移动速度，帮助转线、支援与拉开距离。"};
    BattlePanel(Context context,MobaRenderer game,int hero,Supplier<String> inspector,Supplier<String> objectives,Runnable mapSettings){
        super(context);activity=(MainActivity)context;profile=activity.profile();this.game=game;this.hero=hero;this.inspector=inspector;this.objectives=objectives;this.mapSettings=mapSettings;
        setClickable(true);setElevation(60*getResources().getDisplayMetrics().density);art=new Art(context);addView(art,new LayoutParams(-1,-1));
        for(int i=0;i<HeroRoster.COUNT;i++)try(InputStream input=context.getAssets().open("heroes/portraits/"+HeroRoster.FILES[i]+".png")){BitmapFactory.Options options=new BitmapFactory.Options();options.inSampleSize=4;portraits[i]=BitmapFactory.decodeStream(input,null,options);}catch(Exception ignored){}
        setVisibility(GONE);
    }
    void show(Window value){window=value;tab=0;art.setContentDescription(value==Window.STATS?"英雄状态面板":value==Window.OBJECTIVES?"目标态势面板":value==Window.RESULT?"对局结算面板":null);setVisibility(VISIBLE);game.setInput(0,0);bringToFront();rebuild();refresh();}
    boolean closeWindow(){if(getVisibility()!=VISIBLE||window==Window.RESULT||window==Window.LOADING)return false;setVisibility(GONE);return true;}
    boolean loading(){return getVisibility()==VISIBLE&&window==Window.LOADING;}
    void finishLoading(){if(loading())setVisibility(GONE);}
    void refresh(){if(getVisibility()!=VISIBLE)return;used=game.copySnapshot(snapshot);MobaRenderer.HeroHud hud=game.heroHud();if(purchase!=null)purchase.setEnabled(hud.winnerCode==0&&hud.gold>=COST[item]&&hud.items<6);art.invalidate();
    }
    @Override protected void onSizeChanged(int w,int h,int ow,int oh){super.onSizeChanged(w,h,ow,oh);post(this::rebuild);}
    private float scale(){return Math.min(getWidth()/1600f,getHeight()/720f);}
    private float ox(){return (getWidth()-1600*scale())/2;}
    private float oy(){return (getHeight()-720*scale())/2;}
    private Button hit(String name,int x,int y,int w,int h,Runnable action){Button b=new Button(getContext());b.setText(name);b.setContentDescription(name);b.setTextColor(Color.TRANSPARENT);b.setBackgroundColor(Color.TRANSPARENT);b.setOnClickListener(v->{if(profile.setting("haptics",true))v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);action.run();});LayoutParams lp=new LayoutParams(Math.round(w*scale()),Math.round(h*scale()));lp.leftMargin=Math.round(ox()+x*scale());lp.topMargin=Math.round(oy()+y*scale());addView(b,lp);buttons.add(b);return b;}
    private void rebuild(){for(View b:buttons)removeView(b);buttons.clear();purchase=null;if(getWidth()==0)return;
        setContentDescription(window==Window.RESULT?"结算窗口":window==Window.SCORE?"5v5战绩面板":window==Window.STATS?"英雄属性窗口":window==Window.SHOP?"装备商店窗口":window==Window.LOADING?"战场载入窗口":window==Window.LEAVE?"离开对局窗口":window==Window.SETTINGS?"局内设置窗口":"目标态势窗口");
        if(window==Window.RESULT){hit("返回大厅",968,586,380,64,activity::showLobby);hit("再来一局",540,586,380,64,activity::restartMatch);hit("查看战绩",274,594,210,48,activity::showHistory);return;}
        if(window==Window.LOADING)return;
        if(window==Window.LEAVE){hit("继续战斗",490,452,275,64,()->setVisibility(GONE));hit("返回大厅",834,452,275,64,activity::leaveMatch);return;}
        hit("关闭窗口",1431,57,74,65,()->setVisibility(GONE));
        if(window==Window.SHOP){String[] names={"推荐","攻击","防御","移动"};for(int i=0;i<4;i++){final int n=i;hit(names[i],84,167+i*96,164,68,()->{tab=n;if(n>0)item=n-1;rebuild();refresh();});}for(int i=0;i<3;i++){if(tab>0&&tab!=i+1)continue;final int n=i;hit(ITEM_NAMES[i]+"详情",322+i*222,192,188,236,()->{item=n;rebuild();refresh();});}purchase=hit("购买装备",1120,509,315,70,()->{game.requestAction(MobaRenderer.ACTION_BUY_BLADE+item);purchase.setEnabled(false);});}
        else if(window==Window.SCORE||window==Window.STATS){hit("战绩页",84,166,164,69,()->show(Window.SCORE));hit("属性页",84,260,164,69,()->show(Window.STATS));}
        else if(window==Window.SETTINGS){hit("图像设置",84,166,164,69,()->{tab=0;rebuild();refresh();});hit("战斗设置",84,260,164,69,()->{tab=1;rebuild();refresh();});if(tab==0){hit("精致画质",917,211,222,61,()->setting("high_quality",true));hit("流畅画质",1166,211,222,61,()->setting("high_quality",false));hit("显示帧率",1150,359,235,60,()->setting("show_fps",!profile.setting("show_fps",false)));}else{hit("触感反馈",1150,211,235,60,()->setting("haptics",!profile.setting("haptics",true)));hit("大号小地图",1150,359,235,60,()->{setting("large_minimap",!profile.setting("large_minimap",false));mapSettings.run();});}hit("离开对局",1061,581,337,63,()->show(Window.LEAVE));}
    }
    private void setting(String key,boolean value){profile.setSetting(key,value);refresh();}
    private int row(int entity){for(int i=0;i+stride<=used;i+=stride)if((int)snapshot[i]==entity)return i;return -1;}
    private int slots(int offset){return offset>=0&&stride>27?(int)snapshot[offset+27]:0;}
    private String time(float seconds){int value=Math.max(0,(int)seconds);return String.format(Locale.US,"%02d:%02d",value/60,value%60);}
    final class Art extends View {
        final Paint p=new Paint(3);final int WHITE=0xffeaf4f5,GOLD=0xffdfbd79,MUTED=0xffa0b7cb;
        Art(Context context){super(context);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);}
        @Override public void onInitializeAccessibilityNodeInfo(android.view.accessibility.AccessibilityNodeInfo info){
            super.onInitializeAccessibilityNodeInfo(info);info.setClassName("android.widget.TextView");
            MobaRenderer.HeroHud hud=game.heroHud();
            if(window==Window.STATS)info.setText(inspector.get());
            else if(window==Window.OBJECTIVES)info.setText(objectives.get());
            else if(window==Window.RESULT)info.setText((hud.winnerCode==1?"VICTORY 胜利":"DEFEAT 失利")+"；"+activity.resultRankText());
            else if(window==Window.SHOP)info.setText("局内金币 "+(int)hud.gold+"；装备 "+(int)hud.items+" / 6；"+ITEM_NAMES[item]+"；"+BONUS[item]);
        }
        void text(Canvas c,String value,float x,float y,int size,int color){p.setShader(null);p.setStyle(Paint.Style.FILL);p.setColor(color);p.setTextSize(size);p.setTypeface(Typeface.create("sans-serif",0));c.drawText(value,x,y,p);}
        void center(Canvas c,String value,float x,float y,int size,int color){p.setTextSize(size);p.setTypeface(Typeface.create("sans-serif",0));text(c,value,x-p.measureText(value)/2,y,size,color);}
        void panel(Canvas c,float x,float y,float w,float h,int a,int b){p.setStyle(Paint.Style.FILL);p.setColor(Color.WHITE);p.setShader(new LinearGradient(x,y,x+w,y+h,a,b,Shader.TileMode.CLAMP));c.drawRoundRect(x,y,x+w,y+h,5,5,p);p.setShader(null);p.setStyle(Paint.Style.STROKE);p.setColor(0x775f99b9);p.setStrokeWidth(1);c.drawRoundRect(x,y,x+w,y+h,5,5,p);p.setStyle(Paint.Style.FILL);}
        void button(Canvas c,String value,float x,float y,float w,float h,boolean gold){panel(c,x,y,w,h,gold?0xffd7b879:0xff28668c,gold?0xff97723c:0xff173c59);center(c,value,x+w/2,y+h/2+9,23,gold?0xff182c3b:WHITE);}
        void line(Canvas c,float x,float y,float x2,float y2,int color){p.setShader(null);p.setColor(color);p.setStrokeWidth(1.2f);c.drawLine(x,y,x2,y2,p);}
        void wrap(Canvas c,String value,float x,float y,int width,int size,int color){StringBuilder current=new StringBuilder();p.setTextSize(size);for(char ch:value.toCharArray()){if(ch=='\n'||p.measureText(current.toString()+ch)>width){text(c,current.toString(),x,y,size,color);y+=size*1.6f;current.setLength(0);if(ch=='\n')continue;}current.append(ch);}text(c,current.toString(),x,y,size,color);}
        void portrait(Canvas c,int hero,float x,float y,float size){p.setShader(null);p.setColor(0xff285779);c.drawRect(x,y,x+size,y+size,p);Bitmap image=portraits[hero];if(image!=null){p.setColor(Color.WHITE);int crop=Math.min(image.getWidth(),image.getHeight());c.drawBitmap(image,new Rect(0,0,crop,crop),new RectF(x,y,x+size,y+size),p);}else center(c,HeroRoster.NAMES[hero].substring(0,1),x+size/2,y+size*.65f,(int)(size*.4f),GOLD);}
        void icon(Canvas c,int index,float x,float y,float r){int color=index==0?0xfff3b782:index==1?0xff94cce1:0xff90d4ca;p.setShader(new RadialGradient(x-r*.2f,y-r*.3f,r*1.3f,0xff3a728c,0xff142b42,Shader.TileMode.CLAMP));p.setColor(Color.WHITE);c.drawCircle(x,y,r,p);p.setShader(null);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2);p.setColor(color);c.drawCircle(x,y,r,p);p.setStrokeWidth(4);if(index==0){c.drawLine(x-r*.48f,y+r*.49f,x+r*.47f,y-r*.5f,p);c.drawLine(x-r*.42f,y+r*.13f,x-r*.1f,y+r*.45f,p);}else if(index==1){Path shield=new Path();shield.moveTo(x,y-r*.58f);shield.lineTo(x+r*.45f,y-r*.28f);shield.lineTo(x+r*.31f,y+r*.3f);shield.lineTo(x,y+r*.6f);shield.lineTo(x-r*.31f,y+r*.3f);shield.lineTo(x-r*.45f,y-r*.28f);shield.close();c.drawPath(shield,p);}else{Path boot=new Path();boot.moveTo(x-r*.2f,y-r*.56f);boot.lineTo(x+r*.34f,y-r*.56f);boot.lineTo(x+r*.15f,y+r*.22f);boot.lineTo(x+r*.45f,y+r*.42f);boot.lineTo(x-r*.42f,y+r*.42f);boot.close();c.drawPath(boot,p);}p.setStyle(Paint.Style.FILL);}
        void tab(Canvas c,String label,int index,int active){float y=166+index*96;if(index==active)panel(c,84,y,164,68,0xff357fa8,0xff1b4c72);center(c,label,166,y+44,23,index==active?WHITE:MUTED);}
        @Override protected void onDraw(Canvas c){super.onDraw(c);float s=scale();if(s<=0)return;c.drawColor(0x99071423);c.save();c.translate(ox(),oy());c.scale(s,s);MobaRenderer.HeroHud hud=game.heroHud();
            if(window==Window.RESULT){result(c,hud);c.restore();return;}if(window==Window.LEAVE){leave(c);c.restore();return;}if(window==Window.LOADING){panel(c,302,222,996,265,0xf4244d69,0xf20c263e);center(c,"正在载入云海峡谷",800,302,34,WHITE);center(c,"英雄 · 环境 · 战场资源",800,357,20,MUTED);center(c,"守住兵线，先推塔再进攻核心",800,426,18,GOLD);c.restore();return;}
            panel(c,70,55,1460,614,0xe61d4867,0xf00a2034);panel(c,72,123,197,544,0xdd123752,0xdd0c253d);line(c,72,121,1528,121,0xff4384a3);center(c,"×",1468,104,45,WHITE);
            String title=window==Window.SHOP?"装备商店":window==Window.SCORE?"对局战绩":window==Window.STATS?"英雄属性":window==Window.OBJECTIVES?"目标态势":"设置";text(c,title,111,98,27,WHITE);text(c,time(hud.matchTimeSeconds)+"   "+hud.blueKills+" : "+hud.redKills,1132,98,23,GOLD);
            switch(window){case SHOP:shop(c,hud);break;case SCORE:score(c,hud);break;case STATS:stats(c,hud);break;case OBJECTIVES:objectives(c,hud);break;case SETTINGS:settings(c);break;default:break;}c.restore();}
        void shop(Canvas c,MobaRenderer.HeroHud hud){String[] names={"推荐","攻击","防御","移动"};for(int i=0;i<4;i++)tab(c,names[i],i,tab);text(c,"金币 "+(int)hud.gold,315,164,23,GOLD);text(c,"基础装备",677,164,19,MUTED);
            for(int i=0;i<3;i++){if(tab>0&&tab!=i+1)continue;float x=322+i*222;panel(c,x,192,188,236,i==item?0xff315f7a:0xdd173b54,0xdd0d293f);icon(c,i,x+94,266,53);center(c,ITEM_NAMES[i],x+94,353,25,WHITE);center(c,COST[i]+" 金币",x+94,392,20,GOLD);}
            panel(c,1057,150,432,447,0xaa214863,0xdd0e293e);icon(c,item,1268,237,53);center(c,ITEM_NAMES[item],1268,330,32,WHITE);center(c,BONUS[item],1268,370,23,GOLD);wrap(c,DETAIL[item],1092,418,362,18,MUTED);button(c,hud.items>=6?"装备栏已满":hud.gold<COST[item]?"金币不足":"购买 · "+COST[item],1120,509,315,70,hud.items<6&&hud.gold>=COST[item]);
            text(c,"已装备 "+(int)hud.items+" / 6",317,488,20,WHITE);int equipped=slots(row(1));for(int i=0;i<6;i++){float x=353+i*112;int code=(equipped>>(i*2))&3;if(code>0)icon(c,code-1,x,555,38);else{p.setShader(null);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2);p.setColor(0xff41687e);c.drawCircle(x,555,38,p);p.setStyle(Paint.Style.FILL);center(c,"+",x,565,28,0xff41687e);}}text(c,"属性可叠加  ·  最多 6 件装备",319,635,17,MUTED);
        }
        void score(Canvas c,MobaRenderer.HeroHud hud){tab(c,"战绩",0,0);tab(c,"属性",1,0);int blue=0,red=0;for(int i=0;i+stride<=used;i+=stride){if((int)snapshot[i+1]!=0)continue;if((int)snapshot[i+2]==0)blue+=(int)snapshot[i+5];else red+=(int)snapshot[i+5];}
            panel(c,292,139,594,51,0xcc2d7194,0xcc194261);panel(c,903,139,594,51,0xcc945565,0xcc50293c);text(c,"我方  "+hud.blueKills+"     金币 "+blue,318,173,23,WHITE);text(c,"敌方  "+hud.redKills+"     金币 "+red,928,173,23,WHITE);
            for(int team=0;team<2;team++){int count=0;for(int i=0;i+stride<=used;i+=stride){if((int)snapshot[i+1]!=0||(int)snapshot[i+2]!=team)continue;float x=292+team*611,y=207+count++*81;int id=(int)snapshot[i],selected=HeroRoster.matchHero(hero,id);panel(c,x,y,594,74,id==1?0xdd306384:0xaa18394f,0xb8112c40);portrait(c,selected,x+11,y+8,54);text(c,HeroRoster.NAMES[selected],x+78,y+29,20,WHITE);text(c,id==1?profile.nickname():"AI "+(team==0?"队友":"对手"),x+78,y+56,14,id==1?GOLD:MUTED);text(c,(int)snapshot[i+6]+" / "+(int)snapshot[i+7]+" / "+(int)snapshot[i+8],x+270,y+30,21,WHITE);text(c,String.valueOf((int)snapshot[i+5]),x+494,y+30,20,GOLD);int equipment=slots(i);for(int n=0;n<6;n++){int code=(equipment>>(n*2))&3;if(code>0)icon(c,code-1,x+287+n*47,y+56,13);else{p.setColor(0x77446981);c.drawCircle(x+287+n*47,y+56,12,p);}}}}
            text(c,"K / D / A   ·   当前金币   ·   六格装备",320,645,17,MUTED);
        }
        void stats(Canvas c,MobaRenderer.HeroHud hud){tab(c,"战绩",0,1);tab(c,"属性",1,1);portrait(c,hero,325,164,112);text(c,HeroRoster.NAMES[hero]+"  ·  Lv."+hud.level,465,211,31,WHITE);text(c,HeroRoster.ROLES[hero],467,252,21,GOLD);int row=row(1);String[] labels={"生命值","能量","攻击力","移动速度","射程","累计输出"};String[] values={(int)hud.hp+" / "+(int)hud.maxHp,(int)hud.energy+" / "+(int)hud.maxEnergy,row<0?"—":String.valueOf((int)snapshot[row+28]),row<0?"—":String.format(Locale.US,"%.1f",snapshot[row+29]),row<0?"—":String.format(Locale.US,"%.1f",snapshot[row+30]),String.valueOf((int)hud.damageDealt)};for(int i=0;i<6;i++){float x=322+(i%3)*380,y=313+(i/3)*122;panel(c,x,y,354,98,0xbb24506c,0xdd102d44);text(c,labels[i],x+24,y+31,18,MUTED);text(c,values[i],x+24,y+74,29,WHITE);}text(c,"装备与等级增长已计入当前属性",325,605,18,GOLD);}
        void objectives(Canvas c,MobaRenderer.HeroHud hud){tab(c,"峡谷目标",0,0);int[] towers=new int[2],minions=new int[2],alive=new int[2];float[] cores={0,0};int neutral=0;for(int i=0;i+stride<=used;i+=stride){int team=(int)snapshot[i+2],kind=(int)snapshot[i+1];boolean living=snapshot[i+3]>0;if(team>=0&&team<2){if(kind==2&&living)towers[team]++;if(kind==1&&living)minions[team]++;if(kind==0&&living)alive[team]++;if(kind==3)cores[team]=snapshot[i+3]/Math.max(1,snapshot[i+4]);}if(kind==4&&living)neutral++;}for(int team=0;team<2;team++){float x=323+team*580;panel(c,x,166,548,213,team==0?0xcc265c78:0xcc784854,0xdd122d43);text(c,team==0?"我方防线":"敌方防线",x+27,212,28,WHITE);text(c,"核心生命 "+Math.round(cores[team]*100)+"%",x+27,253,23,GOLD);text(c,"防御塔 "+towers[team]+" / 9    存活英雄 "+alive[team]+" / 5",x+27,297,22,WHITE);text(c,"兵线单位 "+minions[team],x+27,343,20,MUTED);}text(c,"野区存活目标  "+neutral,327,425,24,GOLD);int y=473;for(String row:objectives.get().split("\n")){if(row.startsWith("推塔建议")||row.startsWith("行动建议")||row.startsWith("团战建议")){wrap(c,row,327,y,1080,20,WHITE);y+=53;}}}
        void settings(Canvas c){tab(c,"图像",0,tab);tab(c,"战斗",1,tab);if(tab==0){text(c,"画面品质",348,250,27,WHITE);button(c,"精致",917,211,222,61,profile.setting("high_quality",true));button(c,"流畅",1166,211,222,61,!profile.setting("high_quality",true));text(c,"画质设置下一场对局生效",350,298,17,MUTED);text(c,"显示帧率",348,398,27,WHITE);button(c,profile.setting("show_fps",false)?"开启":"关闭",1150,359,235,60,profile.setting("show_fps",false));}else{text(c,"触感反馈",348,250,27,WHITE);button(c,profile.setting("haptics",true)?"开启":"关闭",1150,211,235,60,profile.setting("haptics",true));text(c,"大号小地图",348,398,27,WHITE);button(c,profile.setting("large_minimap",false)?"开启":"关闭",1150,359,235,60,profile.setting("large_minimap",false));}text(c,"打开窗口时对局仍在进行，请留意战场。",348,539,18,MUTED);button(c,"离开对局",1061,581,337,63,false);}
        void leave(Canvas c){panel(c,373,184,854,368,0xf1244d68,0xfa0b243a);center(c,"返回大厅",800,258,34,WHITE);center(c,"当前对局尚未结束",800,322,24,GOLD);center(c,activity.rankedMatch()&&!activity.previewMatch()?"排位退出将按失利结算，扣除 1 星（最低 0 星）。":"返回后将结束本次对局。",800,372,20,MUTED);button(c,"继续战斗",490,452,275,64,false);button(c,"返回大厅",834,452,275,64,true);}
        void result(Canvas c,MobaRenderer.HeroHud hud){boolean won=hud.winnerCode==1;GameProfile.Settlement change=activity.settlement();panel(c,185,62,1230,607,0xf0274c66,0xfa091f35);center(c,won?"胜 利   VICTORY":"失 利   DEFEAT",800,144,51,won?GOLD:0xffaabfd4);center(c,activity.resultRankText(),800,197,23,WHITE);line(c,240,225,1360,225,0x99669bb4);portrait(c,hero,267,269,149);text(c,HeroRoster.NAMES[hero],455,309,34,WHITE);text(c,(int)hud.kills+" / "+(int)hud.deaths+" / "+(int)hud.assists,457,366,38,GOLD);text(c,"K / D / A",459,402,17,MUTED);
            panel(c,877,257,450,185,0xcc214664,0xdd123149);center(c,activity.previewMatch()?"演示结果":activity.rankedMatch()&&change!=null?change.change():"完成对局",1102,313,31,GOLD);center(c,change!=null&&change.promoted()?"段位晋级 · "+profile.rank():"金币奖励 +"+(change==null?0:change.gold),1102,364,23,WHITE);center(c,"当前金币 "+profile.gold(),1102,407,18,MUTED);
            String[] labels={"对局时长","最终比分","输出伤害","承受伤害"},values={time(hud.matchTimeSeconds),hud.blueKills+" : "+hud.redKills,String.valueOf((int)hud.damageDealt),String.valueOf((int)hud.damageTaken)};for(int i=0;i<4;i++){float x=393+i*275;center(c,values[i],x,496,28,WHITE);center(c,labels[i],x,530,17,MUTED);}button(c,"再来一局",540,586,380,64,false);button(c,"返回大厅",968,586,380,64,true);center(c,"查看战绩 ›",379,627,20,GOLD);}
    }
}
