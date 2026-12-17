package com.originalmoba;

import android.content.Context;
import android.graphics.BitmapFactory;
import android.opengl.Matrix;
import android.view.Choreographer;
import android.view.Surface;
import android.view.TextureView;
import android.widget.FrameLayout;
import android.widget.ImageView;
import com.google.android.filament.*;
import com.google.android.filament.android.UiHelper;
import com.google.android.filament.gltfio.*;
import com.google.android.filament.utils.Utils;
import com.google.android.filament.utils.HDRLoader;
import com.google.android.filament.utils.IBLPrefilterContext;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Loads editable Blender exports, including authored skinning, materials and animation. */
final class HeroShowcase extends FrameLayout implements Choreographer.FrameCallback {
    static { Utils.INSTANCE.init(); }
    private static final String[] FILES=HeroRoster.FILES;
    private final TextureView texture;
    private final UiHelper ui=new UiHelper(UiHelper.ContextErrorPolicy.DONT_CHECK);
    private final Engine engine=Engine.create();
    private final Renderer renderer=engine.createRenderer();
    private final Scene scene=engine.createScene();
    private final com.google.android.filament.View renderView=engine.createView();
    private final int cameraEntity=EntityManager.get().create();
    private final Camera camera=engine.createCamera(cameraEntity);
    private final UbershaderProvider materials=new UbershaderProvider(engine);
    private final AssetLoader loader=new AssetLoader(engine,materials,EntityManager.get());
    private final ResourceLoader resources=new ResourceLoader(engine,true);
    private final int[] lights=new int[3],readyEntities=new int[128];
    private final float[] transform=new float[16];
    private final float[] jointWorld=new float[16],cameraView=new float[16],projection=new float[16],viewProjection=new float[16],worldPoint=new float[4],clipPoint=new float[4];
    private final double[] cameraProjection=new double[16];
    private final IndirectLight fill;
    private final Texture reflections;
    private SwapChain swapChain;
    private FilamentAsset asset;
    private Animator animator;
    private boolean resumed,closed,loaded;
    private int renderables;
    private int hero,entrance=-1,idle=-1;
    private int leftHand,rightHand,weaponTip;
    private long entered;
    private float yaw=-18;

    HeroShowcase(Context context,int initialHero) {
        super(context);
        ImageView background=new ImageView(context);background.setScaleType(ImageView.ScaleType.FIT_XY);
        try(InputStream in=context.getAssets().open("art/celestial-citadel.png")){background.setImageBitmap(BitmapFactory.decodeStream(in));}
        catch(Exception e){throw new IllegalStateException("Lobby art missing",e);}
        addView(background,new LayoutParams(-1,-1));
        texture=new TextureView(context);texture.setOpaque(false);addView(texture,new LayoutParams(1,1));
        camera.setExposure(16,1f/125,100);camera.lookAt(0,.95,4.4,0,.92,0,0,1,0);
        renderView.setScene(scene);renderView.setCamera(camera);
        renderView.setBlendMode(com.google.android.filament.View.BlendMode.TRANSLUCENT);
        renderView.setAntiAliasing(com.google.android.filament.View.AntiAliasing.FXAA);
        Renderer.ClearOptions clear=new Renderer.ClearOptions();clear.clear=true;clear.clearColor=new double[]{0,0,0,0};renderer.setClearOptions(clear);
        reflections=loadStudioReflections();
        fill=new IndirectLight.Builder().reflections(reflections).irradiance(1,new float[]{.58f,.65f,.75f}).intensity(25000).build(engine);scene.setIndirectLight(fill);
        float[][] directions={{-.6f,-1,-.7f},{.8f,-.3f,-.4f},{0,-.5f,1}};
        float[][] colors={{1,.88f,.74f},{.63f,.80f,1},{.5f,.78f,1}};
        for(int i=0;i<lights.length;i++){
            lights[i]=EntityManager.get().create();
            new LightManager.Builder(LightManager.Type.DIRECTIONAL).direction(directions[i][0],directions[i][1],directions[i][2])
                .color(colors[i][0],colors[i][1],colors[i][2]).intensity(i==0?65000:18000).castShadows(i==0).build(engine,lights[i]);scene.addEntity(lights[i]);
        }
        ui.setOpaque(false);
        ui.setRenderCallback(new UiHelper.RendererCallback(){
            public void onNativeWindowChanged(Surface surface){if(swapChain!=null)engine.destroySwapChain(swapChain);swapChain=engine.createSwapChain(surface,ui.getSwapChainFlags());}
            public void onDetachedFromSurface(){if(swapChain!=null){engine.destroySwapChain(swapChain);engine.flushAndWait();swapChain=null;}}
            public void onResized(int w,int h){renderView.setViewport(new Viewport(0,0,w,h));camera.setProjection(30,w/(double)Math.max(1,h),.05,30,Camera.Fov.VERTICAL);engine.flushAndWait();}
        });
        ui.attachTo(texture);selectHero(initialHero);
    }
    private Texture loadStudioReflections(){
        try(InputStream in=getContext().getAssets().open("environments/studio_small_09_1k.hdr")){
            byte[] data=new byte[in.available()];int cursor=0,read;
            while(cursor<data.length&&(read=in.read(data,cursor,data.length-cursor))>0)cursor+=read;
            if(cursor!=data.length)throw new IllegalStateException("Incomplete HDR environment");
            ByteBuffer buffer=ByteBuffer.allocateDirect(data.length).order(ByteOrder.nativeOrder());buffer.put(data).flip();
            Texture equirect=HDRLoader.INSTANCE.createTexture(engine,buffer,new HDRLoader.Options());
            if(equirect==null)throw new IllegalStateException("Invalid HDR environment");
            IBLPrefilterContext context=new IBLPrefilterContext(engine);
            IBLPrefilterContext.EquirectangularToCubemap convert=new IBLPrefilterContext.EquirectangularToCubemap(context);
            IBLPrefilterContext.SpecularFilter filter=new IBLPrefilterContext.SpecularFilter(context);
            Texture cubemap=convert.run(equirect),result=filter.run(cubemap);
            engine.flushAndWait();filter.destroy();convert.destroy();context.destroy();
            engine.destroyTexture(cubemap);engine.destroyTexture(equirect);
            return result;
        }catch(Exception e){throw new IllegalStateException("Showcase environment failed to load",e);}
    }
    @Override protected void onMeasure(int widthSpec,int heightSpec){
        int w=MeasureSpec.getSize(widthSpec),h=MeasureSpec.getSize(heightSpec);
        LayoutParams p=(LayoutParams)texture.getLayoutParams();p.width=(int)(w*.62f);p.height=(int)(h*.90f);p.leftMargin=(int)(w*.025f);p.topMargin=(int)(h*.045f);
        super.onMeasure(widthSpec,heightSpec);
    }
    void selectHero(int selected){
        hero=HeroRoster.normalize(selected);yaw=-18;loaded=false;entered=0;entrance=idle=-1;renderables=0;
        camera.lookAt(0,hero>=3?1.28:.95,4.4,0,.94,0,0,1,0);
        resources.asyncCancelLoad();resources.evictResourceData();
        if(asset!=null){scene.removeEntities(asset.getEntities());loader.destroyAsset(asset);asset=null;}
        try(InputStream in=getContext().getAssets().open("heroes/"+FILES[hero]+".glb")){
            byte[] data=new byte[in.available()];int cursor=0,read;while(cursor<data.length && (read=in.read(data,cursor,data.length-cursor))>0)cursor+=read;
            if(cursor!=data.length)throw new IllegalStateException("Incomplete hero asset");
            ByteBuffer buffer=ByteBuffer.allocateDirect(data.length).order(ByteOrder.nativeOrder());buffer.put(data).flip();
            asset=loader.createAsset(buffer);if(asset==null)throw new IllegalStateException("Invalid glTF hero");
            resources.asyncBeginLoad(asset);
            animator=asset.getInstance().getAnimator();
            leftHand=asset.getFirstEntityByName("hand_l");rightHand=asset.getFirstEntityByName("hand_r");weaponTip=asset.getFirstEntityByName("VFX_WeaponTip");
            for(int i=0;i<animator.getAnimationCount();i++){String name=animator.getAnimationName(i);if(name.startsWith("Entrance"))entrance=i;if(name.startsWith("Idle"))idle=i;}
            asset.releaseSourceData();
        }catch(Exception e){throw new IllegalStateException("Blender hero failed to load: "+FILES[hero],e);}
    }
    void rotate(float delta){yaw+=delta;}
    void presentationVisible(boolean visible){texture.setVisibility(visible?VISIBLE:INVISIBLE);}
    void replay(){if(loaded)entered=System.nanoTime();}
    float entranceTime(){return entered==0?0:Math.max(0,(System.nanoTime()-entered)/1e9f);}
    boolean isHeroReady(){return loaded;}
    /** Pixel coordinates in this layout, projected from the animated glTF bone. */
    boolean effectAnchor(boolean castHand,boolean tip,float lift,float[] out){
        int entity=tip?weaponTip:castHand?leftHand:rightHand;
        if(!loaded||closed||entity==0||texture.getWidth()==0||texture.getHeight()==0)return false;
        TransformManager tm=engine.getTransformManager();int instance=tm.getInstance(entity);if(instance==0)return false;
        tm.getWorldTransform(instance,jointWorld);camera.getViewMatrix(cameraView);camera.getProjectionMatrix(cameraProjection);
        for(int i=0;i<16;i++)projection[i]=(float)cameraProjection[i];
        Matrix.multiplyMM(viewProjection,0,projection,0,cameraView,0);
        worldPoint[0]=jointWorld[12];worldPoint[1]=jointWorld[13]+lift;worldPoint[2]=jointWorld[14];worldPoint[3]=1;
        Matrix.multiplyMV(clipPoint,0,viewProjection,0,worldPoint,0);
        if(clipPoint[3]<=0)return false;
        out[0]=texture.getLeft()+(clipPoint[0]/clipPoint[3]*.5f+.5f)*texture.getWidth();
        out[1]=texture.getTop()+(.5f-clipPoint[1]/clipPoint[3]*.5f)*texture.getHeight();
        return Float.isFinite(out[0])&&Float.isFinite(out[1]);
    }
    void resume(){if(resumed||closed)return;resumed=true;Choreographer.getInstance().postFrameCallback(this);}
    void pause(){resumed=false;Choreographer.getInstance().removeFrameCallback(this);}
    @Override public void doFrame(long frameTime){
        if(!resumed||closed)return;
        resources.asyncUpdateLoad();int count;
        while((count=asset.popRenderables(readyEntities))>0){int[] batch=new int[count];System.arraycopy(readyEntities,0,batch,0,count);scene.addEntities(batch);renderables+=count;}
        if(!loaded && resources.asyncGetLoadProgress()>=1){loaded=true;entered=System.nanoTime();android.util.Log.i("HeroShowcase","Loaded "+FILES[hero]+" renderables="+renderables+" animations="+animator.getAnimationCount()+" bounds="+java.util.Arrays.toString(asset.getBoundingBox().getCenter())+" half="+java.util.Arrays.toString(asset.getBoundingBox().getHalfExtent()));texture.setContentDescription("3D英雄："+HeroModels.NAMES[hero]+"；入场动画已加载");}
        if(loaded){
            float t=entranceTime(),duration=entrance<0?0:animator.getAnimationDuration(entrance);
            if(entrance>=0 && t<duration)animator.applyAnimation(entrance,t);
            else if(idle>=0)animator.applyAnimation(idle,(t-duration)%Math.max(.01f,animator.getAnimationDuration(idle)));
            else if(entrance>=0)animator.applyAnimation(entrance,Math.max(0,duration-.001f));
            animator.updateBoneMatrices();
            float arrive=1-Math.min(1,t/.8f);arrive*=arrive;
            boolean caster=HeroRoster.EFFECTS[hero]==1;
            Matrix.setIdentityM(transform,0);Matrix.translateM(transform,0,0,caster?arrive*.13f:0,0);
            Matrix.rotateM(transform,0,yaw+arrive*(caster?60:-40),0,1,0);
            float scale=HeroRoster.SHOWCASE_SCALE[hero];Matrix.scaleM(transform,0,scale,scale,scale);
            engine.getTransformManager().setTransform(engine.getTransformManager().getInstance(asset.getRoot()),transform);
        }
        if(ui.isReadyToRender() && swapChain!=null && renderer.beginFrame(swapChain,frameTime)){renderer.render(renderView);renderer.endFrame();}
        Choreographer.getInstance().postFrameCallback(this);
    }
    @Override protected void onDetachedFromWindow(){
        pause();if(!closed){ui.detach();resources.asyncCancelLoad();if(asset!=null)loader.destroyAsset(asset);loader.destroy();resources.destroy();materials.destroyMaterials();materials.destroy();
            engine.destroyIndirectLight(fill);engine.destroyTexture(reflections);for(int light:lights){engine.destroyEntity(light);EntityManager.get().destroy(light);}
            engine.destroyRenderer(renderer);engine.destroyView(renderView);engine.destroyScene(scene);engine.destroyCameraComponent(cameraEntity);EntityManager.get().destroy(cameraEntity);engine.destroy();closed=true;}
        super.onDetachedFromWindow();
    }
}
