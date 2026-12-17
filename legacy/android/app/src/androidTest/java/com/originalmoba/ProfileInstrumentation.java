package com.originalmoba;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import java.io.DataInputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import org.json.JSONObject;
import org.json.JSONArray;

/** Runs on Android with an isolated preferences file; never touches the player's profile. */
public final class ProfileInstrumentation extends Instrumentation {
    private int checks;
    @Override public void onCreate(Bundle arguments){super.onCreate(arguments);start();}
    private void require(boolean condition,String message){if(!condition)throw new AssertionError(message);checks++;}
    @Override public void onStart(){
        Bundle result=new Bundle();
        SharedPreferences prefs=getTargetContext().getSharedPreferences("celestial_profile_instrumentation",Context.MODE_PRIVATE);
        prefs.edit().clear().commit();
        try {
            GameProfile p=new GameProfile(prefs);
            require(p.stars()==3,"initial rank");
            p.settle("rank-win",true,true,0,5,1,6);
            require(p.stars()==4&&p.matches()==1&&p.wins()==1,"rank win awards one star");
            p.settle("rank-win",true,true,0,5,1,6);
            require(p.stars()==4&&p.matches()==1,"same result is idempotent");
            p.settle("casual",false,false,1,1,3,4);
            require(p.stars()==4&&p.matches()==2,"casual match preserves rank");
            p.settle("rank-loss",false,true,2,2,4,1);
            require(p.stars()==3&&p.wins()==1,"rank loss removes one star");
            prefs.edit().putInt("stars",14).commit();p.settle("promotion",true,true,1,3,1,9);
            require(p.stars()==15&&p.rank().equals("秩序白银 III"),"rank promotion boundary");
            prefs.edit().putInt("stars",0).commit();p.settle("floor",false,true,0,0,3,0);
            require(p.stars()==0,"rank cannot become negative");
            p.hero(2);GameProfile restored=new GameProfile(prefs);
            require(restored.hero()==2&&restored.matches()==5&&restored.stars()==0,"profile reload");
            for(int i=0;i<12;i++)p.settle("history"+i,true,false,0,1,0,1);
            require(p.history().trim().split("\n").length==8,"bounded recent history");
            require(GameProfile.rankName(90).equals("最强王者"),"highest rank");
            NativeGame game=new NativeGame();
            try {
                require(game.configureHero(1,1),"JNI selected hero configuration");
                float[] snapshot=new float[192*NativeGame.nativeSnapshotStride()];int used=game.writeSnapshot(snapshot);
                require(used>0&&snapshot[0]==1&&snapshot[4]==760&&snapshot[16]==120,"configured hero reaches render snapshot");
                game.tick(.1f);require(!game.configureHero(1,0),"live hero cannot reset stats");
            }finally{game.close();}
            for(int hero=0;hero<HeroRoster.COUNT;hero++){
                p.hero(hero);require(new GameProfile(prefs).hero()==hero,"historical hero selection persists");
                int[] loaded=HeroRoster.matchHeroes(hero);
                require(loaded.length==3,"only three hero assets loaded per match");
                for(int id=1;id<=10;id++){
                    int rendered=HeroRoster.matchHero(hero,id);boolean found=false;
                    for(int loadedHero:loaded)found|=loadedHero==rendered;
                    require(found,"every spawned hero has a loaded Blender asset");
                }
                NativeGame historical=new NativeGame();
                try{
                    require(historical.configureHero(1,hero),"native roster accepts all hero IDs");
                    float[] snapshot=new float[192*NativeGame.nativeSnapshotStride()];historical.writeSnapshot(snapshot);
                    require(snapshot[4]==HeroRoster.HEALTH[hero],"displayed hero health matches Rust");
                }finally{historical.close();}
                try(DataInputStream input=new DataInputStream(getTargetContext().getAssets().open("heroes/"+HeroRoster.FILES[hero]+".glb"))){
                    byte[] header=new byte[20];input.readFully(header);
                    ByteBuffer bytes=ByteBuffer.wrap(header).order(ByteOrder.LITTLE_ENDIAN);
                    require(bytes.getInt(0)==0x46546c67&&bytes.getInt(4)==2,"valid GLB 2 hero asset");
                    int length=bytes.getInt(12);require(length>0&&length<4000000,"bounded GLB metadata");
                    byte[] json=new byte[length];input.readFully(json);
                    JSONObject gltf=new JSONObject(new String(json,StandardCharsets.UTF_8));
                    require(gltf.getJSONArray("skins").getJSONObject(0).getJSONArray("joints").length()>=53,"full Blender skin rig exported");
                    JSONArray actions=gltf.getJSONArray("animations");HashSet<String> names=new HashSet<>();
                    for(int i=0;i<actions.length();i++)names.add(actions.getJSONObject(i).getString("name"));
                    for(String required:new String[]{"Entrance","Idle","Walk","Attack"})require(names.contains(required),"required Blender action: "+required);
                    require(gltf.getJSONArray("meshes").length()>4,"authored body and costume meshes exported");
                }
            }
            prefs.edit().putInt("hero",99).commit();require(p.hero()==0,"invalid saved hero falls back safely");
            result.putString("stream","PASS: "+checks+" checks; ranking, persistence, eight native hero loadouts, and eight skinned Blender GLBs.\n");finish(Activity.RESULT_OK,result);
        }catch(Throwable t){result.putString("stream","FAIL: "+t+"\n");finish(Activity.RESULT_CANCELED,result);}
        finally{prefs.edit().clear().commit();}
    }
}
