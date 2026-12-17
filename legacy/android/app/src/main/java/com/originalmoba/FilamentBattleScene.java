package com.originalmoba;

import android.content.Context;
import android.opengl.Matrix;
import com.google.android.filament.*;
import com.google.android.filament.gltfio.*;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;

/** One depth-tested scene for the arena and the same skinned Blender heroes as the lobby. */
final class FilamentBattleScene implements AutoCloseable {
    private final Context context;
    private final Engine engine;
    private final Scene scene;
    private final Camera camera;
    private final boolean highQuality;
    private final UbershaderProvider materials;
    private final AssetLoader loader;
    private final Map<String,Pool> pools=new LinkedHashMap<>();
    private final Pool[] heroes=new Pool[HeroRoster.COUNT];
    private final Actor[] actors=new Actor[11];
    private final float[] transform=new float[16];
    private boolean ready,closed;

    FilamentBattleScene(Context context,Engine engine,Scene scene,Camera camera,boolean highQuality,int[] matchHeroes){
        this.context=context;this.engine=engine;this.scene=scene;this.camera=camera;this.highQuality=highQuality;
        materials=new UbershaderProvider(engine);loader=new AssetLoader(engine,materials,EntityManager.get());
        add("ground",1);add("river",1);add("tower",32);add("core",4);add("particle",384);
        // Skill bursts and hit sparks use their own pool so a burst of impacts
        // can never exhaust the shared particle budget.
        add("fx-particle",768);
        add("tower-runes",32);add("tower-crystal",32);
        add("core-runes",4);add("core-crystal",4);add("core-orbit",4);
        // Dedicated effect meshes so a burst of skill impacts never starves
        // the base core of its rune ring.
        add("effect-runes",48);
        addAnimated("minion",192);addAnimated("beast",64);add("shadow",256);add("selection",96);add("health",384);
        // The backdrop fills the horizon that used to be an empty clear colour.
        add("sky-dome",1);add("far-ridge",1);add("cloud-ring",1);
        for(int i=0;i<ArenaArchitecture.ASSETS.length;i++)add(ArenaArchitecture.ASSETS[i],ArenaArchitecture.PLACEMENTS[i].length);
        for(int i=0;i<ArenaNature.ASSETS.length;i++)add(ArenaNature.ASSETS[i],ArenaNature.PLACEMENTS[i].length);
        for(int hero:matchHeroes)if(heroes[hero]==null)heroes[hero]=new Pool("heroes/"+HeroRoster.FILES[hero]+".glb",10,true);
    }
    private void add(String name,int capacity){if(capacity==0)return;pools.put(name,new Pool("arena/"+name+".glb",capacity,false));}
    private void addAnimated(String name,int capacity){if(capacity==0)return;pools.put(name,new Pool("arena/"+name+".glb",capacity,true));}
    static ByteBuffer readAsset(Context context,String path){
        try(InputStream in=context.getAssets().open(path)){
            byte[] bytes=new byte[in.available()];int offset=0,read;
            while(offset<bytes.length&&(read=in.read(bytes,offset,bytes.length-offset))>0)offset+=read;
            if(offset!=bytes.length)throw new IllegalStateException("Incomplete asset: "+path);
            ByteBuffer buffer=ByteBuffer.allocateDirect(bytes.length).order(ByteOrder.nativeOrder());buffer.put(bytes).flip();return buffer;
        }catch(Exception e){throw new IllegalStateException("Unable to load "+path,e);}
    }
    boolean updateLoads(){
        if(ready)return true;
        boolean complete=true;
        // Parse at most one GLB per frame, so the loading view remains responsive.
        boolean started=false;
        for(Pool p:pools.values()){
            if(p.asset==null){if(started){complete=false;continue;}p.startLoad();started=true;}
            complete=p.updateLoad()&&complete;
        }
        for(Pool p:heroes){
            if(p==null)continue;
            if(p.asset==null){if(started){complete=false;continue;}p.startLoad();started=true;}
            complete=p.updateLoad()&&complete;
        }
        ready=complete;return ready;
    }
    /**
     * Draw the sky dome, distant ridge and cloud ring.
     *
     * The dome is re-centred on the camera every frame so it never clips,
     * while the ridge and clouds follow at a slower rate to fake parallax.
     */
    /** Developer toggle used to confirm the sky dome actually reaches the screen. */
    void setSkyVisible(boolean visible){skyVisible=visible;}
    void backdrop(float cameraX,float cameraZ,float time){
        Pool dome=pools.get("sky-dome");
        if(dome!=null&&dome.drawables[0]!=null){
            Drawable drawable=dome.drawable(0);
            if(!drawable.backdropPrepared){
                drawable.cullFront();drawable.backdropPrepared=true;
            }
            drawable.visible(skyVisible);
            Matrix.setIdentityM(transform,0);
            Matrix.translateM(transform,0,cameraX,0f,cameraZ);
            Matrix.scaleM(transform,0,1f,1f,1f);
            drawable.transform(transform);
        }
        Pool ridge=pools.get("far-ridge");
        if(ridge!=null&&ridge.drawables[0]!=null){
            Drawable drawable=ridge.drawable(0);
            drawable.visible(true);
            Matrix.setIdentityM(transform,0);
            // The ridge drifts slowly so distant land feels far away.
            Matrix.translateM(transform,0,cameraX*.55f,0f,cameraZ*.55f);
            Matrix.rotateM(transform,0,time*1.1f,0f,1f,0f);
            drawable.transform(transform);
        }
        Pool clouds=pools.get("cloud-ring");
        if(clouds!=null&&clouds.drawables[0]!=null){
            Drawable drawable=clouds.drawable(0);
            drawable.visible(true);
            Matrix.setIdentityM(transform,0);
            Matrix.translateM(transform,0,cameraX*.3f,0f,cameraZ*.3f);
            Matrix.rotateM(transform,0,time*.6f,0f,1f,0f);
            drawable.transform(transform);
        }
    }
    void camera(float ex,float ey,float ez,float tx,float ty,float tz,float fov,float aspect,float haze){
        camera.lookAt(ex,ey,ez,tx,ty,tz,0,1,0);// The sky dome is 380 units wide, so the far plane has to reach past it
        // or the dome is clipped away and the horizon turns black.
        camera.setProjection(fov,aspect,1,900,Camera.Fov.VERTICAL);
    }
    void begin(){
        for(Pool p:pools.values()){p.cursor=0;java.util.Arrays.fill(p.unitDrawn,false);}
        for(Actor actor:actors)if(actor!=null)actor.drawn=false;
    }
    /** Pools that are always on screen and must survive the per-frame hide pass. */
    private boolean backdropPool(String name){return name.equals("sky-dome")||name.equals("far-ridge")||name.equals("cloud-ring");}
    void end(){
        for(Pool p:pools.values()){
            if(backdropPool(p.path.substring(p.path.lastIndexOf('/')+1,p.path.length()-4)))continue;
            int limit=Math.min(p.previousCount,p.drawables.length);
            for(int i=Math.min(p.cursor,p.drawables.length);i<limit;i++)if(p.drawables[i]!=null)p.drawables[i].visible(false);
            p.previousCount=Math.min(p.cursor,p.drawables.length);
        }
        for(Actor actor:actors)if(actor!=null&&!actor.drawn)actor.drawable.visible(false);
        // Units are addressed by a stable slot, so they need their own
        // visibility bookkeeping instead of the sequential cursor.
        for(Pool p:pools.values()){
            // The backdrop is not placed through the unit cursor, so it must
            // not be swept by the per-frame hide pass either.
            if(backdropPool(p.path.substring(p.path.lastIndexOf('/')+1,p.path.length()-4)))continue;
            for(int i=0;i<p.drawables.length;i++)
                if(!p.unitDrawn[i]&&p.drawables[i]!=null)p.drawables[i].visible(false);
        }
    }
    void at(String mesh,float x,float y,float z,float sx,float sy,float sz,float yaw,int tint,float alpha){
        Pool pool=pools.get(mesh);if(pool==null)throw new IllegalArgumentException(mesh);
        // Reuse the oldest slot instead of crashing the battle when a burst of
        // effects outruns the pool budget.
        int slot=pool.cursor<pool.instances.length?pool.cursor++:pool.cursor%pool.instances.length;
        pool.unitDrawn[slot]=true; // Sequential scenery also participates in the visibility sweep.
        Drawable drawable=pool.drawable(slot);
        drawable.visible(true);drawable.tint(tint,alpha);
        Matrix.setIdentityM(transform,0);Matrix.translateM(transform,0,x,y,z);Matrix.rotateM(transform,0,yaw,0,1,0);
        Matrix.scaleM(transform,0,Math.max(.0001f,sx),Math.max(.0001f,sy),Math.max(.0001f,sz));drawable.transform(transform);
    }
    void hero(int id,int style,int team,float x,float y,float z,float yaw,float scale,float time,float move,boolean attack,float cooldown){
        if(id<1||id>=actors.length)return;
        Actor actor=actors[id];
        if(actor==null){actor=new Actor(heroes[HeroRoster.normalize(style)].drawable(id-1));actors[id]=actor;}
        actor.drawn=true;actor.drawable.visible(true);actor.animate(time,move,attack,cooldown);
        Matrix.setIdentityM(transform,0);Matrix.translateM(transform,0,x,y,z);Matrix.rotateM(transform,0,yaw,0,1,0);
        float size=scale*3.55f;Matrix.scaleM(transform,0,size,size,size);actor.drawable.transform(transform);
    }
    /** Draw an animated unit and drive its skeleton from movement and attack. */
    void unit(String mesh,int slot,float x,float y,float z,float yaw,float scale,
              float time,float movement,boolean attacking,int tint,float alpha){
        Pool pool=pools.get(mesh);if(pool==null)throw new IllegalArgumentException(mesh);
        int index=slot%pool.instances.length;
        Drawable drawable=pool.drawable(index);
        pool.unitDrawn[index]=true;
        Unit unit=pool.units[index];
        if(unit==null){unit=new Unit(drawable);pool.units[index]=unit;}
        drawable.visible(true);drawable.tint(tint,alpha);
        unit.animate(time,movement,attacking,0f);
        Matrix.setIdentityM(transform,0);Matrix.translateM(transform,0,x,y,z);Matrix.rotateM(transform,0,yaw,0,1,0);
        Matrix.scaleM(transform,0,Math.max(.0001f,scale),Math.max(.0001f,scale),Math.max(.0001f,scale));
        drawable.transform(transform);
    }
    void shadow(float x,float z,float radius){
        if(highQuality)return;
        at("shadow",x,.30f,z,radius,1,radius*.72f,0,0xffffff,.22f);
    }
    void health(float x,float y,float z,float ratio,int team,float width){
        at("health",x,y,z,width,.24f,.13f,0,0x17282d,1);
        float amount=Math.max(0,Math.min(1,ratio));if(amount==0)return;
        at("health",x-width*(1-amount)*.48f,y+.035f,z+.045f,width*.94f*amount,.13f,.15f,0,team==0?0x7cea98:team==1?0xff706b:0xebc261,1);
    }
    private boolean skyVisible=true;
    private final class Pool {
        FilamentAsset asset;
        final FilamentInstance[] instances;
        final Animator[] animators;
        final Drawable[] drawables;
        ResourceLoader resources;
        final int[] readyEntities=new int[256];
        final String path;
        final boolean skinned;
        int cursor,previousCount;
        // Animated units own their instance so each entity can run its own
        // skeleton; the static cursor pool is reserved for scenery.
        int unitCursor;
        boolean loaded;
        // Per-instance animation state, indexed like the instance array.
        final float[] lastX=new float[512],lastZ=new float[512];
        final boolean[] seen=new boolean[512];
        final float[] moveBlend=new float[512];
        final boolean[] attacking=new boolean[512];
        final float[] attackClock=new float[512];
        final Unit[] units;
        boolean[] unitDrawn;
        Pool(String path,int capacity,boolean skinned){
            this.path=path;this.skinned=skinned;instances=new FilamentInstance[capacity];drawables=new Drawable[capacity];
            animators=new Animator[capacity];unitDrawn=new boolean[capacity];units=new Unit[capacity];
        }
        void startLoad(){
            resources=new ResourceLoader(engine,true);
            asset=loader.createInstancedAsset(readAsset(context,path),instances);
            if(asset==null)throw new IllegalStateException("Invalid glTF: "+path);
            resources.asyncBeginLoad(asset);
            RenderableManager rm=engine.getRenderableManager();
            for(int entity:asset.getRenderableEntities())rm.setLayerMask(rm.getInstance(entity),0xff,0);
            for(int i=0;i<instances.length;i++){
                if(skinned)animators[i]=instances[i].getAnimator();
                for(int entity:instances[i].getEntities())if(rm.hasComponent(entity))rm.setLayerMask(rm.getInstance(entity),0xff,0);
            }
        }
        boolean updateLoad(){
            if(loaded)return true;
            resources.asyncUpdateLoad();int count;
            while((count=asset.popRenderables(readyEntities))>0){
                int[] batch=new int[count];System.arraycopy(readyEntities,0,batch,0,count);scene.addEntities(batch);
            }
            if(resources.asyncGetLoadProgress()<1)return false;
            loaded=true;
            // Add every secondary instance only after all of its textures are available.
            for(FilamentInstance instance:instances)scene.addEntities(instance.getEntities());
            if(skinned){
                Animator a=animators[0];
                android.util.Log.i("FilamentBattleScene","Loaded "+path+" joints="+instances[0].getJointCountAt(0)+" animations="+a.getAnimationCount());
            }else{
                android.util.Log.i("FilamentBattleScene","Loaded "+path+" instances="+instances.length);
            }
            asset.releaseSourceData();return true;
        }
        Drawable drawable(int index){
            if(drawables[index]==null)drawables[index]=new Drawable(instances[index],animators[index],
                !path.endsWith("/health.glb")&&!path.endsWith("/selection.glb")&&!path.endsWith("/shadow.glb")&&!path.endsWith("/particle.glb")&&!path.endsWith("/fx-particle.glb")&&!path.endsWith("/river.glb")&&!path.endsWith("/tower-runes.glb")&&!path.endsWith("/core-runes.glb")&&!path.endsWith("/effect-runes.glb")&&!path.endsWith("/core-orbit.glb")
                // The backdrop must never cast shadows; a 380 unit dome would
                // darken the entire battlefield.
                &&!path.endsWith("/sky-dome.glb")&&!path.endsWith("/far-ridge.glb")&&!path.endsWith("/cloud-ring.glb"));
            return drawables[index];
        }
        void close(){
            if(asset==null){if(resources!=null)resources.destroy();return;}
            for(FilamentInstance instance:instances)scene.removeEntities(instance.getEntities());
            resources.asyncCancelLoad();scene.removeEntities(asset.getEntities());loader.destroyAsset(asset);
            for(Drawable d:drawables)if(d!=null)for(MaterialInstance m:d.privateMaterials)engine.destroyMaterialInstance(m);
            resources.destroy();
        }
    }
    private final class Drawable {
        final FilamentInstance instance;
        final int root;
        final int[] renderables;
        final Animator animator;
        final ArrayList<MaterialInstance> privateMaterials=new ArrayList<>();
        final ArrayList<Boolean> teamMaterials=new ArrayList<>();
        boolean visible,customized,backdropPrepared;
        int previousTint;
        float previousAlpha=-1;
        Drawable(FilamentInstance instance,Animator animator,boolean shadows){
            this.instance=instance;root=engine.getTransformManager().getInstance(instance.getRoot());
            this.animator=animator;
            ArrayList<Integer> list=new ArrayList<>();RenderableManager rm=engine.getRenderableManager();
            for(int entity:instance.getEntities())if(rm.hasComponent(entity)){
                int component=rm.getInstance(entity);list.add(component);rm.setCastShadows(component,highQuality&&shadows);rm.setReceiveShadows(component,highQuality&&shadows);
            }
            renderables=new int[list.size()];for(int i=0;i<list.size();i++)renderables[i]=list.get(i);
        }
        void transform(float[] matrix){engine.getTransformManager().setTransform(root,matrix);}
        /** Flip the culling so an inward-facing dome is visible from inside.

            The dome is authored as an upper hemisphere whose normals point
            inward, so the camera sees its inner surface.
         */
        void cullFront(){
            for(int component:renderables){
                MaterialInstance material=engine.getRenderableManager().getMaterialInstanceAt(component,0);
                if(material==null)continue;
                MaterialInstance copy=MaterialInstance.duplicate(material,"Battle instance");
                // The dome shell carries inward-facing normals, so ordinary
                // back-face culling already keeps only the visible inner wall.
                copy.setCullingMode(Material.CullingMode.BACK);
                engine.getRenderableManager().setMaterialInstanceAt(component,0,copy);
                privateMaterials.add(copy);
            }
        }
        void visible(boolean enabled){
            if(visible==enabled)return;visible=enabled;
            for(int component:renderables)engine.getRenderableManager().setLayerMask(component,0xff,enabled?1:0);
        }
        void tint(int color,float alpha){
            if(!customized&&color==0xffffff&&alpha==1)return;
            if(!customized){
                RenderableManager rm=engine.getRenderableManager();
                for(int component:renderables)for(int p=0;p<rm.getPrimitiveCount(component);p++){
                    MaterialInstance copy=MaterialInstance.duplicate(rm.getMaterialInstanceAt(component,p),"Battle instance");
                    rm.setMaterialInstanceAt(component,p,copy);privateMaterials.add(copy);
                    // Units carry several materials; only the faction cloth is
                    // recoloured so metal, skin and glow keep their own look.
                    teamMaterials.add(copy.getMaterial().getName().contains("Cloth"));
                }
                // A model without faction cloth (the beasts) is tinted wholly.
                if(!teamMaterials.contains(Boolean.TRUE))teamMaterials.clear();
                customized=true;
            }
            if(previousTint==color&&previousAlpha==alpha)return;previousTint=color;previousAlpha=alpha;
            for(int i=0;i<privateMaterials.size();i++){
                MaterialInstance material=privateMaterials.get(i);
                if(!material.getMaterial().hasParameter("baseColorFactor"))continue;
                // Leave untouched parts exactly as the artist authored them.
                if(!teamMaterials.isEmpty()&&!teamMaterials.get(i))continue;
                material.setParameter("baseColorFactor",linear((color>>16)&255),linear((color>>8)&255),linear(color&255),Math.max(0,Math.min(1,alpha)));
            }
        }
    }
    private static float linear(int value){float c=value/255f;return c<=.04045f?c/12.92f:(float)Math.pow((c+.055f)/1.055f,2.4);}
    /** A single animated battlefield unit, bound to one glTF instance. */
    private static final class Unit {
        final Drawable drawable;
        final Animator animator;
        final int idle,walk,attack;
        int current=-1,previous=-1;
        float started,previousSample,attackStarted=-100,transitionTime;
        boolean wasAttacking;
        Unit(Drawable drawable){
            this.drawable=drawable;animator=drawable.animator;
            int iIdle=-1,iWalk=-1,iAttack=-1;
            for(int i=0;i<animator.getAnimationCount();i++){
                String name=animator.getAnimationName(i);
                if(name.equals("Idle"))iIdle=i;if(name.equals("Walk"))iWalk=i;if(name.equals("Attack"))iAttack=i;
            }
            if(iIdle<0||iWalk<0||iAttack<0)throw new IllegalStateException("Unit combat clips are missing");
            idle=iIdle;walk=iWalk;attack=iAttack;
        }
        void animate(float time,float movement,boolean isAttacking,float cooldown){
            if(isAttacking&&!wasAttacking||cooldown>0.05f)attackStarted=time;
            wasAttacking=isAttacking;
            int next=time-attackStarted<animator.getAnimationDuration(attack)?attack:movement>.12f?walk:idle;
            if(next!=current){previous=current;current=next;started=time;transitionTime=time;}
            float duration=Math.max(.01f,animator.getAnimationDuration(current));
            float sample=current==attack?Math.min(duration,time-attackStarted):(time-started)*(current==walk?1.55f:1)%duration;
            animator.applyAnimation(current,Math.max(0,sample));
            float blend=Math.min(1,(time-transitionTime)/.10f);
            if(previous>=0&&blend<1)animator.applyCrossFade(previous,previousSample,blend);
            animator.updateBoneMatrices();if(blend>=1)previousSample=sample;
        }
    }

    private static final class Actor {
        final Drawable drawable;
        final Animator animator;
        final int idle,walk,attack;
        boolean drawn,wasAttacking;
        int current=-1,previous=-1;
        float started,previousSample,previousCooldown,attackStarted=-100,transitionTime;
        Actor(Drawable drawable){
            this.drawable=drawable;animator=drawable.animator;
            int iIdle=-1,iWalk=-1,iAttack=-1;
            for(int i=0;i<animator.getAnimationCount();i++){
                String name=animator.getAnimationName(i);
                if(name.equals("Idle"))iIdle=i;if(name.equals("Walk"))iWalk=i;if(name.equals("Attack"))iAttack=i;
            }
            if(iIdle<0||iWalk<0||iAttack<0)throw new IllegalStateException("Blender combat clips are missing");
            idle=iIdle;walk=iWalk;attack=iAttack;
        }
        void animate(float time,float movement,boolean attacking,float cooldown){
            if(attacking&&!wasAttacking||cooldown>previousCooldown+.03f)attackStarted=time;
            wasAttacking=attacking;previousCooldown=cooldown;
            float attackDuration=animator.getAnimationDuration(attack);
            int next=time-attackStarted<attackDuration?attack:movement>.12f?walk:idle;
            if(next!=current){previous=current;current=next;started=time;transitionTime=time;}
            float duration=Math.max(.01f,animator.getAnimationDuration(current));
            float sample=current==attack?Math.min(duration,time-attackStarted):(time-started)*(current==walk?1.9f:1)%duration;
            animator.applyAnimation(current,Math.max(0,sample));
            float blend=Math.min(1,(time-transitionTime)/.10f);
            if(previous>=0&&blend<1)animator.applyCrossFade(previous,previousSample,blend);
            animator.updateBoneMatrices();if(blend>=1)previousSample=sample;
        }
    }
    @Override public void close(){
        if(closed)return;closed=true;for(Pool p:pools.values())p.close();for(Pool p:heroes)if(p!=null)p.close();
        loader.destroy();materials.destroyMaterials();materials.destroy();
    }
}
