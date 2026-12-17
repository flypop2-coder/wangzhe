package com.originalmoba;

import android.content.Context;
import android.content.SharedPreferences;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

final class GameProfile {
    final SharedPreferences prefs;
    GameProfile(Context context){this(context.getSharedPreferences("celestial_profile",Context.MODE_PRIVATE));}
    GameProfile(SharedPreferences prefs){this.prefs=prefs;}
    int hero(){return HeroRoster.normalize(prefs.getInt("hero",0));}
    void hero(int hero){prefs.edit().putInt("hero",HeroRoster.normalize(hero)).apply();}
    int avatar(){return HeroRoster.normalize(prefs.getInt("avatar",hero()));}
    void avatar(int hero){prefs.edit().putInt("avatar",HeroRoster.normalize(hero)).apply();}
    String nickname(){return prefs.getString("nickname","云海旅人");}
    boolean nickname(String name){String value=name==null?"":name.trim();if(value.isEmpty()||value.codePointCount(0,value.length())>12||value.codePoints().anyMatch(Character::isISOControl))return false;prefs.edit().putString("nickname",value).apply();return true;}
    int stars(){return Math.max(0,prefs.getInt("stars",3));}
    int matches(){return Math.max(0,prefs.getInt("matches",0));}
    int wins(){return Math.max(0,prefs.getInt("wins",0));}
    int rankedMatches(){return prefs.getInt("ranked_matches",0);}
    int rankedWins(){return prefs.getInt("ranked_wins",0);}
    int streak(){return prefs.getInt("ranked_streak",0);}
    int bestStars(){return Math.max(stars(),prefs.getInt("best_stars",stars()));}
    int gold(){return Math.max(0,prefs.getInt("gold",1280));}
    int level(){return Math.min(30,1+matches()/3);}
    String winRate(){return matches()==0?"—":Math.round(wins()*100f/matches())+"%";}
    String rankedWinRate(){return rankedMatches()==0?"—":Math.round(rankedWins()*100f/rankedMatches())+"%";}
    String rank(){return rankName(stars());}
    static String rankName(int stars){int value=Math.max(0,stars);String[] names={"倔强青铜","秩序白银","荣耀黄金","尊贵铂金","永恒钻石","至尊星耀","最强王者"};return names[Math.min(6,value/15)]+(value<90?" "+new String[]{"III","II","I"}[(value%15)/5]:"");}
    static String starText(int stars){return stars>=90?"王者 "+(stars-90)+" 星":(Math.max(0,stars)%5)+" / 5 星";}
    String promotionText(){return stars()>=90?"继续积累王者星数":"再获 "+(5-stars()%5)+" 星晋级 "+rankName(stars()+5-stars()%5);}
    boolean setting(String key,boolean fallback){return prefs.getBoolean(key,fallback);}
    void setSetting(String key,boolean enabled){prefs.edit().putBoolean(key,enabled).apply();}
    Set<String> collection(){return new HashSet<>(prefs.getStringSet("collection",new HashSet<>()));}
    boolean owns(CollectionItem item){return item!=null&&collection().contains(item.id);}
    synchronized String purchase(CollectionItem item){
        if(item==null||CollectionItem.find(item.id)!=item)return "商品不存在";
        if(owns(item))return "已拥有，无需重复购买";
        if(gold()<item.price)return "金币不足，完成对局可获得金币";
        Set<String> owned=collection();owned.add(item.id);
        prefs.edit().putInt("gold",gold()-item.price).putStringSet("collection",owned).apply();
        return "已获得「"+item.name+"」，可在背包装配";
    }
    boolean equip(CollectionItem item){if(!owns(item))return false;prefs.edit().putString(item.frame()?"equipped_frame":"equipped_title",item.id).apply();return true;}
    void unequip(boolean frame){prefs.edit().remove(frame?"equipped_frame":"equipped_title").apply();}
    boolean equipped(CollectionItem item){return item!=null&&item.id.equals(prefs.getString(item.frame()?"equipped_frame":"equipped_title",""));}
    String title(){CollectionItem item=CollectionItem.find(prefs.getString("equipped_title",""));return owns(item)?item.name:"初入云海";}
    int frameColor(){CollectionItem item=CollectionItem.find(prefs.getString("equipped_frame",""));return owns(item)?item.color:0xffd5b779;}
    String history(){return prefs.getString("history","");}
    List<Match> recent(){List<Match> list=new ArrayList<>();for(String row:prefs.getString("match_records","").split("\n")){Match match=Match.decode(row);if(match!=null)list.add(match);}return list;}
    void beginRanked(String id,int hero){prefs.edit().putString("pending_ranked",id).putInt("pending_hero",HeroRoster.normalize(hero)).apply();}
    void cancelPending(){prefs.edit().remove("pending_ranked").remove("pending_hero").apply();}
    boolean recoverInterrupted(){String id=prefs.getString("pending_ranked","");if(id.isEmpty())return false;settle(id,false,true,prefs.getInt("pending_hero",hero()),0,0,0,0,true);return true;}
    synchronized Settlement settle(String id,boolean won,boolean ranked,int hero,int kills,int deaths,int assists){return settle(id,won,ranked,hero,kills,deaths,assists,0,false);}
    synchronized Settlement settle(String id,boolean won,boolean ranked,int hero,int kills,int deaths,int assists,int seconds,boolean abandoned){
        if(id==null||id.isEmpty()||id.contains("\n")||id.contains("|"))throw new IllegalArgumentException("Invalid match ID");
        String ledger=prefs.getString("completed_matches","");
        if(id.equals(prefs.getString("last_match",""))||("\n"+ledger).contains("\n"+id+"\n"))return new Settlement(stars(),stars(),0,false);
        int before=stars(),after=Math.max(0,before+(ranked?(won?1:-1):0)),reward=abandoned?0:won?120:60;
        Match match=new Match(System.currentTimeMillis(),HeroRoster.normalize(hero),won,ranked,Math.max(0,kills),Math.max(0,deaths),Math.max(0,assists),Math.max(0,seconds),before,after,reward,abandoned);
        SharedPreferences.Editor edit=prefs.edit().putString("last_match",id).putString("completed_matches",bounded(id+"\n"+ledger,64))
            .putInt("stars",after).putInt("best_stars",Math.max(bestStars(),after)).putInt("matches",matches()+1).putInt("wins",wins()+(won?1:0))
            .putInt("gold",gold()+reward).putString("history",bounded(match.summary()+"\n"+history(),8)).putString("match_records",bounded(match.encode()+"\n"+prefs.getString("match_records",""),20))
            .putInt("total_kills",prefs.getInt("total_kills",0)+match.kills).putInt("total_deaths",prefs.getInt("total_deaths",0)+match.deaths).putInt("total_assists",prefs.getInt("total_assists",0)+match.assists);
        if(ranked)edit.putInt("ranked_matches",rankedMatches()+1).putInt("ranked_wins",rankedWins()+(won?1:0)).putInt("ranked_streak",won?streak()+1:0);
        if(id.equals(prefs.getString("pending_ranked","")))edit.remove("pending_ranked").remove("pending_hero");
        edit.apply();return new Settlement(before,after,reward,true);
    }
    private static String bounded(String value,int limit){StringBuilder out=new StringBuilder();int count=0;for(String row:value.split("\n")){if(row.isEmpty())continue;if(count++>=limit)break;out.append(row).append('\n');}return out.toString();}
    static final class Settlement {
        final int before,after,gold;final boolean recorded;
        Settlement(int before,int after,int gold,boolean recorded){this.before=before;this.after=after;this.gold=gold;this.recorded=recorded;}
        String change(){return after>before?"胜利 +1 星":after<before?"失利 -1 星":"星数不变";}
        boolean promoted(){return after>before&&before<90&&after/5>before/5;}
    }
    static final class Match {
        final long timestamp;final int hero,kills,deaths,assists,seconds,before,after,reward;final boolean won,ranked,abandoned;
        Match(long t,int h,boolean w,boolean r,int k,int d,int a,int s,int b,int n,int g,boolean quit){timestamp=t;hero=h;won=w;ranked=r;kills=k;deaths=d;assists=a;seconds=s;before=b;after=n;reward=g;abandoned=quit;}
        String date(){return new SimpleDateFormat("MM/dd HH:mm",Locale.CHINA).format(new Date(timestamp));}
        String summary(){return date()+"    "+HeroRoster.NAMES[hero]+"    "+(ranked?"排位":"对战")+"    "+(abandoned?"中途退出":won?"胜利":"失利")+"    "+kills+" / "+deaths+" / "+assists;}
        String encode(){return timestamp+"|"+hero+"|"+won+"|"+ranked+"|"+kills+"|"+deaths+"|"+assists+"|"+seconds+"|"+before+"|"+after+"|"+reward+"|"+abandoned;}
        static Match decode(String value){try{String[] p=value.split("\\|");if(p.length!=12)return null;return new Match(Long.parseLong(p[0]),HeroRoster.normalize(Integer.parseInt(p[1])),Boolean.parseBoolean(p[2]),Boolean.parseBoolean(p[3]),Integer.parseInt(p[4]),Integer.parseInt(p[5]),Integer.parseInt(p[6]),Integer.parseInt(p[7]),Integer.parseInt(p[8]),Integer.parseInt(p[9]),Integer.parseInt(p[10]),Boolean.parseBoolean(p[11]));}catch(NumberFormatException e){return null;}}
    }
}
