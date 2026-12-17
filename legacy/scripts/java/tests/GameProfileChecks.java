package com.originalmoba;
import android.content.SharedPreferences;
import java.util.*;

/** Host JVM checks using Android's real SharedPreferences interface and isolated storage. */
public final class GameProfileChecks {
    static int checks;
    static void require(boolean condition,String message){if(!condition)throw new AssertionError(message);checks++;}
    public static void main(String[] args){
        MemoryPreferences prefs=new MemoryPreferences();GameProfile p=new GameProfile(prefs);
        require(p.stars()==3&&p.gold()==1280,"initial profile");
        require(p.nickname("韩信玩家")&&p.nickname().equals("韩信玩家"),"nickname saved");
        require(!p.nickname(" ")&&!p.nickname("abc\ndef")&&!p.nickname("一二三四五六七八九十一二三"),"invalid nickname rejected");
        CollectionItem jade=CollectionItem.ALL[0],expensive=CollectionItem.ALL[2];
        require(!p.equip(jade),"unowned item cannot be equipped");p.purchase(jade);
        require(p.gold()==980&&p.owns(jade),"purchase changes wallet and collection together");p.purchase(jade);
        require(p.gold()==980,"duplicate purchase does not charge twice");require(p.equip(jade)&&p.frameColor()==jade.color,"equipped cosmetic visible in profile");
        p.unequip(true);require(!p.equipped(jade),"unequip restores default");p.purchase(expensive);p.purchase(CollectionItem.ALL[3]);
        require(p.gold()==180&&!p.owns(CollectionItem.ALL[3]),"insufficient funds preserve state");
        prefs.edit().putInt("stars",14).commit();p.beginRanked("promotion",3);GameProfile.Settlement won=p.settle("promotion",true,true,3,8,2,4,125,false);
        require(won.promoted()&&p.rank().equals("秩序白银 III")&&p.stars()==15,"promotion across major tier");require(won.gold==120&&p.gold()==300,"match reward");
        p.settle("casual",true,false,6,9,0,7,210,false);int matches=p.matches(),gold=p.gold();p.settle("promotion",true,true,3,8,2,4,125,false);
        require(p.matches()==matches&&p.gold()==gold,"non-consecutive duplicate settlement rejected");require(p.stars()==15&&p.rankedMatches()==1,"casual does not affect ranked progress");
        p.beginRanked("interrupted",7);require(new GameProfile(prefs).recoverInterrupted(),"interrupted rank recovered");require(p.stars()==14&&p.streak()==0,"interrupted rank counts as loss");
        require(!p.recoverInterrupted()&&p.gold()==gold,"interruption settled once with no reward");
        prefs.edit().putInt("stars",0).commit();p.settle("floor",false,true,0,0,0,0);require(p.stars()==0,"rank floor");
        prefs.edit().putInt("stars",89).commit();p.settle("king",true,true,0,0,0,0);require(p.rank().equals("最强王者")&&GameProfile.starText(94).equals("王者 4 星"),"king promotion and star display");
        p.avatar(7);require(new GameProfile(prefs).avatar()==7,"avatar persists independently");p.hero(3);require(p.avatar()==7,"selecting hero does not replace chosen avatar");
        p.setSetting("show_fps",true);require(new GameProfile(prefs).setting("show_fps",false),"settings persist");
        for(int i=0;i<30;i++)p.settle("history-"+i,i%2==0,i%3==0,i%8,i,2,4,95,false);
        require(p.recent().size()==20&&p.history().trim().split("\n").length==8,"bounded current and legacy histories");
        require(p.recent().get(0).seconds==95&&p.recent().get(0).hero==5,"records retain actual match fields");
        prefs.edit().putInt("hero",999).putInt("avatar",-8).commit();require(p.hero()==0&&p.avatar()==0,"invalid saved hero IDs normalize");
        require(GameProfile.Match.decode("broken|data")==null,"malformed record ignored");
        System.out.println("PASS: "+checks+" profile checks; purchases, equipment, persistence, ranked promotion, forfeit and idempotent rewards");
    }
    static final class MemoryPreferences implements SharedPreferences {
        final Map<String,Object> data=new HashMap<>();
        public Map<String,?> getAll(){return new HashMap<>(data);} public String getString(String k,String d){return (String)data.getOrDefault(k,d);}
        @SuppressWarnings("unchecked") public Set<String> getStringSet(String k,Set<String>d){return new HashSet<>((Set<String>)data.getOrDefault(k,d));}
        public int getInt(String k,int d){return (Integer)data.getOrDefault(k,d);}public long getLong(String k,long d){return (Long)data.getOrDefault(k,d);}public float getFloat(String k,float d){return (Float)data.getOrDefault(k,d);}public boolean getBoolean(String k,boolean d){return (Boolean)data.getOrDefault(k,d);}public boolean contains(String k){return data.containsKey(k);}
        public void registerOnSharedPreferenceChangeListener(OnSharedPreferenceChangeListener l){}public void unregisterOnSharedPreferenceChangeListener(OnSharedPreferenceChangeListener l){}
        public Editor edit(){return new Editor(){final Map<String,Object> updates=new HashMap<>();final Set<String> removes=new HashSet<>();boolean clear;
            public Editor putString(String k,String v){updates.put(k,v);return this;}public Editor putStringSet(String k,Set<String>v){updates.put(k,new HashSet<>(v));return this;}public Editor putInt(String k,int v){updates.put(k,v);return this;}public Editor putLong(String k,long v){updates.put(k,v);return this;}public Editor putFloat(String k,float v){updates.put(k,v);return this;}public Editor putBoolean(String k,boolean v){updates.put(k,v);return this;}public Editor remove(String k){removes.add(k);return this;}public Editor clear(){clear=true;return this;}public void apply(){if(clear)data.clear();for(String k:removes)data.remove(k);data.putAll(updates);}public boolean commit(){apply();return true;}};}
    }
}
