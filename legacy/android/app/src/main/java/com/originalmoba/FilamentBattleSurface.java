package com.originalmoba;

import android.content.Context;
import android.view.Choreographer;
import android.view.Gravity;
import android.view.Surface;
import android.view.SurfaceView;
import android.widget.FrameLayout;
import android.widget.TextView;
import com.google.android.filament.Camera;
import com.google.android.filament.Engine;
import com.google.android.filament.EntityManager;
import com.google.android.filament.IndirectLight;
import com.google.android.filament.LightManager;
import com.google.android.filament.Renderer;
import com.google.android.filament.Scene;
import com.google.android.filament.SwapChain;
import com.google.android.filament.Texture;
import com.google.android.filament.Viewport;
import com.google.android.filament.android.UiHelper;
import com.google.android.filament.utils.HDRLoader;
import com.google.android.filament.utils.IBLPrefilterContext;
import com.google.android.filament.utils.Utils;

/** Owns the battle GPU resources and renders on the same thread as Android lifecycle callbacks. */
final class FilamentBattleSurface extends FrameLayout implements Choreographer.FrameCallback,AutoCloseable {
    static {Utils.INSTANCE.init();}
    private final SurfaceView texture;
    private final TextView loading;
    private final UiHelper ui=new UiHelper(UiHelper.ContextErrorPolicy.DONT_CHECK);
    private final Engine engine=Engine.create();
    private final Renderer renderer=engine.createRenderer();
    private final Scene scene=engine.createScene();
    private final com.google.android.filament.View renderView=engine.createView();
    private final int cameraEntity=EntityManager.get().create();
    private final Camera camera=engine.createCamera(cameraEntity);
    private final int[] lights=new int[2];
    private final IndirectLight fill;
    private final Texture reflections;
    private final FilamentBattleScene battle;
    private final MobaRenderer game;
    private SwapChain swapChain;
    private boolean resumed,closed,ready;
    private int profN;

    FilamentBattleSurface(Context context,MobaRenderer game){
        super(context);this.game=game;
        // Repeated paving, masonry and vegetation share geometry and materials.
        // Let Filament combine compatible primitives without reducing detail.
        engine.setAutomaticInstancingEnabled(true);
        android.util.Log.i("FilamentBattleSurface","Automatic instancing="+engine.isAutomaticInstancingEnabled());
        boolean highQuality=((MainActivity)context).profile().setting("high_quality",true);
        // A SurfaceView composites in a separate layer, so the battle view no
        // longer pays for a full-screen GPU readback every frame.
        texture=new SurfaceView(context);texture.setZOrderMediaOverlay(false);addView(texture,new LayoutParams(-1,-1));
        loading=new TextView(context);loading.setText("正在载入峡谷…");loading.setTextSize(20);
        loading.setTextColor(0xffe7dbb1);loading.setGravity(Gravity.CENTER);loading.setBackgroundColor(0xff10242c);
        addView(loading,new LayoutParams(-1,-1));
        // Filament expects aperture, shutter speed (seconds), then ISO.
        camera.setExposure(16f,1f/125f,100f);
        android.content.Intent tuning=((MainActivity)context).getIntent();
        if(tuning!=null&&tuning.hasExtra("dbgExposure")) {
            float ev=tuning.getFloatExtra("dbgExposure",0f);
            if(Float.isNaN(ev)||Float.isInfinite(ev))ev=0f;
            camera.setExposure(16f,1f/125f,100f*(float)Math.pow(2,Math.max(-4f,Math.min(4f,ev))));
        }

        renderView.setScene(scene);renderView.setCamera(camera);
        renderView.setAntiAliasing(com.google.android.filament.View.AntiAliasing.FXAA);
        com.google.android.filament.View.DynamicResolutionOptions resolution=new com.google.android.filament.View.DynamicResolutionOptions();
        resolution.enabled=true;resolution.minScale=highQuality?.75f:.60f;resolution.maxScale=1;
        renderView.setDynamicResolutionOptions(resolution);
        com.google.android.filament.View.FogOptions fog=new com.google.android.filament.View.FogOptions();
        // The fog is height-attenuated so it hugs the ground and lets the sky
        // dome and the distant ridge stay readable.
        fog.enabled=true;fog.distance=65;fog.density=.0026f;fog.maximumOpacity=.55f;
        fog.height=0;fog.heightFalloff=.05f;fog.color=new float[]{.42f,.56f,.60f};fog.fogColorFromIbl=false;
        renderView.setFogOptions(fog);
        com.google.android.filament.View.AmbientOcclusionOptions ao=new com.google.android.filament.View.AmbientOcclusionOptions();
        ao.enabled=highQuality;ao.radius=1.8f;ao.intensity=.85f;ao.power=1.4f;
        ao.quality=highQuality?com.google.android.filament.View.QualityLevel.HIGH:com.google.android.filament.View.QualityLevel.LOW;
        ao.upsampling=com.google.android.filament.View.QualityLevel.MEDIUM;
        renderView.setAmbientOcclusionOptions(ao);
        // ACES keeps the highlights of emissive crystals and skill effects from
        // clipping to flat white, which is what made the arena look washed out.
        renderView.setToneMapping(com.google.android.filament.View.ToneMapping.ACES);
        // Bloom gives the glowing crystals, runes and hit sparks real bleed.
        com.google.android.filament.View.BloomOptions bloom=new com.google.android.filament.View.BloomOptions();
        bloom.enabled=true;bloom.strength=.09f;bloom.threshold=true;bloom.highlight=1.05f;
        bloom.levels=6;bloom.resolution=0;bloom.blendMode=com.google.android.filament.View.BloomOptions.BlendMode.ADD;
        bloom.quality=highQuality?com.google.android.filament.View.QualityLevel.HIGH:com.google.android.filament.View.QualityLevel.MEDIUM;
        bloom.starburst=highQuality;bloom.chromaticAberration=highQuality?.012f:0f;
        renderView.setBloomOptions(bloom);
        Renderer.ClearOptions clear=new Renderer.ClearOptions();clear.clear=true;clear.clearColor=new double[]{0,0,0,1};renderer.setClearOptions(clear);
        reflections=loadReflections();
        fill=new IndirectLight.Builder().reflections(reflections).irradiance(1,new float[]{.58f,.65f,.75f}).intensity(23000).build(engine);
        scene.setIndirectLight(fill);
        LightManager.ShadowOptions shadows=new LightManager.ShadowOptions();
        shadows.mapSize=highQuality?2048:1024;shadows.shadowCascades=3;shadows.shadowFar=170;shadows.maxShadowDistance=170;shadows.stable=true;
        for(int i=0;i<lights.length;i++){
            lights[i]=EntityManager.get().create();
            new LightManager.Builder(LightManager.Type.DIRECTIONAL)
                .direction(i==0?-.6f:.7f,-1,i==0?-.45f:.5f)
                .color(i==0?1:.64f,i==0?.91f:.80f,i==0?.80f:1)
                .intensity(i==0?75000:12000).castShadows(i==0&&highQuality).shadowOptions(shadows).build(engine,lights[i]);
            scene.addEntity(lights[i]);
        }
        battle=new FilamentBattleScene(context,engine,scene,camera,highQuality,game.heroesForMatch());game.attachScene(battle);
        if(tuning!=null&&tuning.hasExtra("dbgSky"))battle.setSkyVisible(tuning.getFloatExtra("dbgSky",1f)>0);
        ui.setRenderCallback(new UiHelper.RendererCallback(){
            public void onNativeWindowChanged(Surface surface){
                if(swapChain!=null)engine.destroySwapChain(swapChain);
                swapChain=engine.createSwapChain(surface,ui.getSwapChainFlags());
            }
            public void onDetachedFromSurface(){
                if(swapChain!=null){engine.destroySwapChain(swapChain);engine.flushAndWait();swapChain=null;}
            }
            public void onResized(int width,int height){
                renderView.setViewport(new Viewport(0,0,width,height));game.surfaceSize(width,height);engine.flushAndWait();
            }
        });
        ui.attachTo(texture);
    }
    private Texture loadReflections(){
        Texture equirect=HDRLoader.INSTANCE.createTexture(engine,FilamentBattleScene.readAsset(getContext(),"environments/studio_small_09_1k.hdr"),new HDRLoader.Options());
        if(equirect==null)throw new IllegalStateException("Invalid battle lighting environment");
        IBLPrefilterContext context=new IBLPrefilterContext(engine);
        IBLPrefilterContext.EquirectangularToCubemap convert=new IBLPrefilterContext.EquirectangularToCubemap(context);
        IBLPrefilterContext.SpecularFilter filter=new IBLPrefilterContext.SpecularFilter(context);
        Texture cubemap=convert.run(equirect),result=filter.run(cubemap);
        engine.flushAndWait();filter.destroy();convert.destroy();context.destroy();engine.destroyTexture(cubemap);engine.destroyTexture(equirect);
        return result;
    }
    void onResume(){if(resumed||closed)return;resumed=true;game.resume();Choreographer.getInstance().postFrameCallback(this);}
    /** Capture the live battle surface; used by the visual verification tooling. */
    void captureFrame(java.util.function.Consumer<android.graphics.Bitmap> sink){
        if(!ready)return;
        final android.graphics.Bitmap bitmap=android.graphics.Bitmap.createBitmap(
            Math.max(1,texture.getWidth()),Math.max(1,texture.getHeight()),android.graphics.Bitmap.Config.ARGB_8888);
        // The SurfaceView overload copies from the view's own surface, which
        // works even while the holder surface is still being created.
        android.view.PixelCopy.request(texture,bitmap,new android.view.PixelCopy.OnPixelCopyFinishedListener(){
            public void onPixelCopyFinished(int result){
                android.util.Log.i("MobaCapture","PixelCopy result="+result+" size="+bitmap.getWidth()+"x"+bitmap.getHeight());
                sink.accept(result==android.view.PixelCopy.SUCCESS?bitmap:null);
            }
        },new android.os.Handler(android.os.Looper.getMainLooper()));
    }
    void onPause(){resumed=false;game.pause();Choreographer.getInstance().removeFrameCallback(this);}
    boolean battleReady(){return ready;}
    @Override public void doFrame(long frameTime){
        if(!resumed||closed)return;
        if(ui.isReadyToRender()&&swapChain!=null){
            if(!ready&&battle.updateLoads()){
                ready=true;loading.setVisibility(GONE);game.resume();
                texture.setContentDescription("战场模型已加载：Blender英雄");
                android.util.Log.i("FilamentBattleSurface","Arena and Blender heroes ready");
            }
            if(ready){
                long a=System.nanoTime();
                game.frame();
                long b=System.nanoTime();
                if(renderer.beginFrame(swapChain,frameTime)){renderer.render(renderView);renderer.endFrame();}
                long c=System.nanoTime();
                profN++;
                if(profN%60==0)android.util.Log.i("MobaProfile","doFrame game="+(b-a)/1000+" render="+(c-b)/1000+" total="+(c-a)/1000+" us");
            }
        }
        Choreographer.getInstance().postFrameCallback(this);
    }
    @Override public void close(){
        if(closed)return;onPause();closed=true;ui.detach();battle.close();
        engine.destroyIndirectLight(fill);engine.destroyTexture(reflections);
        for(int light:lights){engine.destroyEntity(light);EntityManager.get().destroy(light);}
        engine.destroyRenderer(renderer);engine.destroyView(renderView);engine.destroyScene(scene);
        engine.destroyCameraComponent(cameraEntity);EntityManager.get().destroy(cameraEntity);engine.destroy();
    }
    @Override protected void onDetachedFromWindow(){close();super.onDetachedFromWindow();}
}
