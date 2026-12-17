package com.originalmoba;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import java.util.UUID;

public final class MainActivity extends Activity {
    private MobaView view;
    private LobbyView lobby;
    private GameProfile profile;
    private int selectedHero;
    private boolean ranked;
    private boolean debugMatch;
    private String matchId;
    private GameProfile.Settlement settlement;
    private boolean matchComplete,isolatedQA;
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        boolean developerBuild=(getApplicationInfo().flags&android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE)!=0;
        isolatedQA=getIntent().getBooleanExtra("debugProfile",false)&&developerBuild;
        profile=isolatedQA
            ?new GameProfile(getSharedPreferences("celestial_profile_qa",MODE_PRIVATE)):new GameProfile(this);
        boolean recovered=profile.recoverInterrupted();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        immersive();
        if(developerBuild&&(getIntent().hasExtra("debugWinner") || getIntent().getBooleanExtra("debugBattle",false))) {
            debugMatch=true;startMatch(profile.hero(),false);applyDebug(getIntent());
        } else if(developerBuild&&getIntent().hasExtra("debugCapture")) {
            // Capture straight into a battle so a frame can be grabbed on launch.
            debugMatch=true;startMatch(profile.hero(),false);applyDebug(getIntent());
        } else {showLobby();if(recovered)android.widget.Toast.makeText(this,"上次未完成的排位已按失利结算",android.widget.Toast.LENGTH_LONG).show();}
    }
    private void immersive(){getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_STABLE);}
    @Override public void onWindowFocusChanged(boolean focused){super.onWindowFocusChanged(focused);if(focused)immersive();}
    public void showLobby(){
        if(view!=null){view.close();view=null;}
        if(lobby!=null)lobby.pause();
        lobby=new LobbyView(this,profile);setContentView(lobby);lobby.resume();debugMatch=false;
    }
    public void startMatch(int hero,boolean ranked){
        selectedHero=hero;this.ranked=ranked;matchId=UUID.randomUUID().toString();matchComplete=false;settlement=null;
        if(lobby!=null){lobby.pause();lobby=null;}
        if(view!=null)view.close();
        view=new MobaView(this,hero);setContentView(view);view.resume();
        if(ranked&&!debugMatch)profile.beginRanked(matchId,hero);
    }
    GameProfile profile(){return profile;}
    boolean rankedMatch(){return ranked;}
    boolean previewMatch(){return debugMatch;}
    GameProfile.Settlement settlement(){return settlement;}
    void completeMatch(MobaRenderer.HeroHud hud){
        if(matchComplete)return;matchComplete=true;
        if(debugMatch){profile.cancelPending();settlement=new GameProfile.Settlement(profile.stars(),profile.stars(),0,false);}
        else settlement=profile.settle(matchId,hud.winnerCode==1,ranked,selectedHero,(int)hud.kills,(int)hud.deaths,(int)hud.assists,(int)hud.matchTimeSeconds,false);
    }
    String resultRankText(){return debugMatch?"演示对局 · 不计入战绩":ranked?profile.rank()+"  ·  "+GameProfile.starText(profile.stars()):"5v5 对战 · 不影响段位";}
    public void restartMatch(){boolean queue=ranked;showLobby();lobby.openQueue(queue);}
    void showHistory(){showLobby();lobby.show(LobbyView.Page.HISTORY);}
    void leaveMatch(){if(view!=null&&!matchComplete&&ranked&&!debugMatch){MobaRenderer.HeroHud hud=view.currentHud();profile.settle(matchId,false,true,selectedHero,(int)hud.kills,(int)hud.deaths,(int)hud.assists,(int)hud.matchTimeSeconds,true);}showLobby();}
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        if((getApplicationInfo().flags&android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE)==0)return;
        if(!(intent.hasExtra("debugWinner")||intent.hasExtra("debugObjective")||intent.hasExtra("debugRespawn")||intent.hasExtra("debugBlockedSkill")||intent.hasExtra("debugCapture")||intent.getBooleanExtra("debugBattle",false)))return;
        intent.putExtra("debugProfile",isolatedQA);setIntent(intent);
        if(view==null){debugMatch=true;startMatch(profile.hero(),false);}applyDebug(intent);
    }
    private void applyDebug(Intent intent){
        if(view==null)return;
        // Debug switch that hides the sky backdrop so render problems in the
        // dome can be isolated from the rest of the scene.
        view.setNoSky(intent.getBooleanExtra("mobaNoSky",false));
        if(intent.hasExtra("debugCapture")){
            // Save a battle frame to the app cache so tooling can inspect it.
            // Give the renderer a couple of frames so the capture is not blank.
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new Runnable(){
                public void run(){
                    if(view==null)return;
                    final java.io.File target=new java.io.File(getCacheDir(),"battle-capture.png");
                    view.captureFrame(target);
                    android.util.Log.i("MobaCapture","capture requested -> "+target.getAbsolutePath());
                }
            },600);
        }
        if(intent.hasExtra("debugWinner")){debugMatch=!(isolatedQA&&intent.getBooleanExtra("debugRecord",false));view.setDebugWinner(intent.getStringExtra("debugWinner"));}
        if(intent.hasExtra("debugObjective"))view.requestDebugObjective(intent.getStringExtra("debugObjective"));
        if(intent.hasExtra("debugRespawn"))view.requestDebugRespawn(intent.getStringExtra("debugRespawn"));
        if(intent.hasExtra("debugBlockedSkill"))view.requestDebugBlockedSkill(intent.getStringExtra("debugBlockedSkill"));
    }
    @Override protected void onResume(){super.onResume();if(view!=null)view.resume();if(lobby!=null)lobby.resume();}
    @Override protected void onPause(){if(view!=null)view.pause();if(lobby!=null)lobby.pause();super.onPause();}
    @Override protected void onDestroy(){if(view!=null)view.close();if(lobby!=null)lobby.pause();super.onDestroy();}
    @Override public void onBackPressed(){
        if(view!=null){if(view.closeWindow())return;if(matchComplete){showLobby();return;}view.showLeaveConfirmation();}
        else if(lobby==null || !lobby.back())super.onBackPressed();
    }
}
