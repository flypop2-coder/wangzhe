package com.originalmoba;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.opengl.GLES20;
import android.opengl.GLUtils;
import android.opengl.Matrix;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;

/** Shared directional light, hemisphere fill, specular material, rim light and distance haze. */
final class SceneGraphics {
    final float[] projection=new float[16],view=new float[16],model=new float[16];
    private final float[] vp=new float[16],mvp=new float[16],root=new float[16];
    private int program,pos,norm,col,uModel,uMvp,uEye,uTint,uAlpha,uFog;
    private int backgroundProgram,texture,groundTexture;
    private FloatBuffer backdrop;
    private float eyeX,eyeY,eyeZ;
    private float fog;
    private int shadowFbo,shadowTexture,shadowProgram,shadowPosition,shadowMvp,commandCount;
    private final RenderMesh[] commandMesh=new RenderMesh[1024];
    private final float[][] commandModel=new float[1024][16];
    private final float[] lightView=new float[16],lightProjection=new float[16],lightVP=new float[16];
    private boolean recordShadows;
    void enableShadows() {
        int[] id=new int[1];GLES20.glGenTextures(1,id,0);shadowTexture=id[0];GLES20.glBindTexture(GLES20.GL_TEXTURE_2D,shadowTexture);
        GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D,0,GLES20.GL_RGBA,1536,1536,0,GLES20.GL_RGBA,GLES20.GL_UNSIGNED_BYTE,null);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_MIN_FILTER,GLES20.GL_NEAREST);GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_MAG_FILTER,GLES20.GL_NEAREST);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_WRAP_S,GLES20.GL_CLAMP_TO_EDGE);GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_WRAP_T,GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glGenFramebuffers(1,id,0);shadowFbo=id[0];GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER,shadowFbo);GLES20.glFramebufferTexture2D(GLES20.GL_FRAMEBUFFER,GLES20.GL_COLOR_ATTACHMENT0,GLES20.GL_TEXTURE_2D,shadowTexture,0);
        GLES20.glGenRenderbuffers(1,id,0);GLES20.glBindRenderbuffer(GLES20.GL_RENDERBUFFER,id[0]);GLES20.glRenderbufferStorage(GLES20.GL_RENDERBUFFER,GLES20.GL_DEPTH_COMPONENT16,1536,1536);GLES20.glFramebufferRenderbuffer(GLES20.GL_FRAMEBUFFER,GLES20.GL_DEPTH_ATTACHMENT,GLES20.GL_RENDERBUFFER,id[0]);
        if(GLES20.glCheckFramebufferStatus(GLES20.GL_FRAMEBUFFER)!=GLES20.GL_FRAMEBUFFER_COMPLETE)throw new IllegalStateException("Shadow framebuffer unavailable");
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER,0);
        shadowProgram=program("uniform mat4 uMvp;attribute vec3 a;void main(){gl_Position=uMvp*vec4(a,1.);}","precision highp float;void main(){vec4 color=fract(gl_FragCoord.z*vec4(16777216.,65536.,256.,1.));color-=color.xxyz*vec4(0.,.00390625,.00390625,.00390625);gl_FragColor=color;}");
        shadowPosition=GLES20.glGetAttribLocation(shadowProgram,"a");shadowMvp=GLES20.glGetUniformLocation(shadowProgram,"uMvp");commandCount=0;
    }
    // Reuse previous-frame transforms so the shadow pass never advances gameplay or animation twice.
    void shadowFrame(float x,float z,int width,int height) {
        Matrix.orthoM(lightProjection,0,-74,74,-74,74,1,260);Matrix.setLookAtM(lightView,0,x-72,120,z+60,x,0,z,0,1,0);Matrix.multiplyMM(lightVP,0,lightProjection,0,lightView,0);
        GLES20.glEnable(GLES20.GL_POLYGON_OFFSET_FILL);GLES20.glPolygonOffset(2,4);GLES20.glDisable(GLES20.GL_DITHER);GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER,shadowFbo);GLES20.glViewport(0,0,1536,1536);GLES20.glClearColor(1,1,1,1);GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT|GLES20.GL_DEPTH_BUFFER_BIT);GLES20.glUseProgram(shadowProgram);GLES20.glEnable(GLES20.GL_DEPTH_TEST);GLES20.glDisable(GLES20.GL_BLEND);GLES20.glEnableVertexAttribArray(shadowPosition);
        for(int i=0;i<commandCount;i++) {
            RenderMesh mesh=commandMesh[i];GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER,mesh.buffer);GLES20.glVertexAttribPointer(shadowPosition,3,GLES20.GL_FLOAT,false,40,0);Matrix.multiplyMM(mvp,0,lightVP,0,commandModel[i],0);GLES20.glUniformMatrix4fv(shadowMvp,1,false,mvp,0);GLES20.glDrawArrays(GLES20.GL_TRIANGLES,0,mesh.vertices);
        }
        GLES20.glDisableVertexAttribArray(shadowPosition);GLES20.glDisable(GLES20.GL_POLYGON_OFFSET_FILL);GLES20.glEnable(GLES20.GL_DITHER);GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER,0);GLES20.glViewport(0,0,width,height);commandCount=0;recordShadows=true;
    }
    final HeroModels[][] heroes=new HeroModels[2][3];
    RenderMesh shadow,selection,health;
    void init(Context context) {
        program=program(VERTEX,FRAGMENT);
        pos=GLES20.glGetAttribLocation(program,"aPosition");norm=GLES20.glGetAttribLocation(program,"aNormal");col=GLES20.glGetAttribLocation(program,"aColor");
        uModel=GLES20.glGetUniformLocation(program,"uModel");uMvp=GLES20.glGetUniformLocation(program,"uMvp");uEye=GLES20.glGetUniformLocation(program,"uEye");uTint=GLES20.glGetUniformLocation(program,"uTint");uAlpha=GLES20.glGetUniformLocation(program,"uAlpha");uFog=GLES20.glGetUniformLocation(program,"uFog");
        for(int h=0;h<3;h++){RenderMesh face=FaceAsset.load(context,h);for(int t=0;t<2;t++){heroes[t][h]=new HeroModels(h,t==1,face);heroes[t][h].upload();}}
        RenderMesh.Builder b=new RenderMesh.Builder();b.ring(0,0,0,0,1,0x0d2224,48);shadow=b.build();shadow.upload();
        b=new RenderMesh.Builder();b.ring(0,0,0,.94f,1,0x72eeec,64);selection=b.build();selection.upload();
        b=new RenderMesh.Builder();b.box(0,0,0,1,1,1,0xffffff,-1);health=b.build();health.upload();
        GLES20.glEnable(GLES20.GL_DEPTH_TEST);GLES20.glDisable(GLES20.GL_CULL_FACE);
    }
    void camera(float ex,float ey,float ez,float tx,float ty,float tz,float fov,float aspect,float haze) {
        eyeX=ex;eyeY=ey;eyeZ=ez;fog=haze;
        Matrix.perspectiveM(projection,0,fov,aspect,1f,420);
        Matrix.setLookAtM(view,0,ex,ey,ez,tx,ty,tz,0,1,0);
        Matrix.multiplyMM(vp,0,projection,0,view,0);
    }
    void begin() {
        GLES20.glUseProgram(program);
        GLES20.glActiveTexture(GLES20.GL_TEXTURE2);GLES20.glBindTexture(GLES20.GL_TEXTURE_2D,shadowTexture);GLES20.glUniform1i(GLES20.glGetUniformLocation(program,"uShadow"),2);
        GLES20.glUniform1f(GLES20.glGetUniformLocation(program,"uShadowEnabled"),shadowFbo!=0?1:0);GLES20.glUniformMatrix4fv(GLES20.glGetUniformLocation(program,"uLight"),1,false,lightVP,0);
        GLES20.glEnable(GLES20.GL_DEPTH_TEST);GLES20.glDisable(GLES20.GL_CULL_FACE);
        GLES20.glEnableVertexAttribArray(pos);GLES20.glEnableVertexAttribArray(norm);GLES20.glEnableVertexAttribArray(col);
        GLES20.glActiveTexture(GLES20.GL_TEXTURE1);GLES20.glBindTexture(GLES20.GL_TEXTURE_2D,groundTexture);GLES20.glUniform1i(GLES20.glGetUniformLocation(program,"uGround"),1);
        GLES20.glUniform1f(GLES20.glGetUniformLocation(program,"uTime"),(System.nanoTime()%1000000000000L)/1e9f);
        GLES20.glUniform3f(uEye,eyeX,eyeY,eyeZ);GLES20.glUniform1f(uFog,fog);
    }
    void draw(RenderMesh mesh,float[] transform,int tint,float alpha) {
        if(recordShadows && alpha==1 && mesh!=health && commandCount<commandMesh.length){commandMesh[commandCount]=mesh;System.arraycopy(transform,0,commandModel[commandCount],0,16);commandCount++;}
        GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER,mesh.buffer);
        GLES20.glVertexAttribPointer(pos,3,GLES20.GL_FLOAT,false,40,0);GLES20.glVertexAttribPointer(norm,3,GLES20.GL_FLOAT,false,40,12);GLES20.glVertexAttribPointer(col,4,GLES20.GL_FLOAT,false,40,24);
        Matrix.multiplyMM(mvp,0,vp,0,transform,0);GLES20.glUniformMatrix4fv(uMvp,1,false,mvp,0);GLES20.glUniformMatrix4fv(uModel,1,false,transform,0);
        GLES20.glUniform4f(uTint,((tint>>16)&255)/255f,((tint>>8)&255)/255f,(tint&255)/255f,1);GLES20.glUniform1f(uAlpha,alpha);
        if(alpha<1){GLES20.glEnable(GLES20.GL_BLEND);GLES20.glBlendFunc(GLES20.GL_SRC_ALPHA,GLES20.GL_ONE_MINUS_SRC_ALPHA);GLES20.glDepthMask(false);}
        GLES20.glDrawArrays(GLES20.GL_TRIANGLES,0,mesh.vertices);
        if(alpha<1){GLES20.glDisable(GLES20.GL_BLEND);GLES20.glDepthMask(true);}
    }
    void at(RenderMesh mesh,float x,float y,float z,float sx,float sy,float sz,float yaw,int tint,float alpha) {
        Matrix.setIdentityM(model,0);Matrix.translateM(model,0,x,y,z);Matrix.rotateM(model,0,yaw,0,1,0);Matrix.scaleM(model,0,sx,sy,sz);draw(mesh,model,tint,alpha);
    }
    void hero(int style,int team,float x,float y,float z,float yaw,float scale,float time,float move,float attack) {
        HeroModels h=heroes[team==1?1:0][Math.floorMod(style,3)];
        float walk=(float)Math.sin(time*10)*28*move,bob=(float)Math.sin(time*2)*.025f+Math.abs(walk)*.0016f;
        Matrix.setIdentityM(root,0);Matrix.translateM(root,0,x,y+bob,z);Matrix.rotateM(root,0,yaw,0,1,0);Matrix.scaleM(root,0,scale*(style==1?.86f:style==2?1.06f:1),scale,scale);
        draw(h.body,root,0xffffff,1);
        part(h.leftArm,-1.03f,5.05f,0,walk*.65f,0,-7,0xffffff);
        part(h.rightArm,1.03f,5.05f,0,-walk*.65f-attack*65,attack*24,7,0xffffff);
        part(h.leftLeg,-.37f,3f,0,-walk,0,0,0xffffff);part(h.rightLeg,.37f,3f,0,walk,0,0,0xffffff);
        part(h.cape,0,0,0,3+(float)Math.sin(time*2.4f)*2+move*9,0,(float)Math.sin(time*1.6f)*1.2f,0xffffff);
    }
    void part(RenderMesh mesh,float x,float y,float z,float rx,float ry,float rz,int tint) {
        System.arraycopy(root,0,model,0,16);Matrix.translateM(model,0,x,y,z);Matrix.rotateM(model,0,rx,1,0,0);Matrix.rotateM(model,0,ry,0,1,0);Matrix.rotateM(model,0,rz,0,0,1);draw(mesh,model,tint,1);
    }
    void shadow(float x,float z,float r) {at(shadow,x,.05f,z,r,1,r*.72f,0,0xffffff,.22f);at(shadow,x,.06f,z,r*.67f,1,r*.48f,0,0xffffff,.22f);}
    void health(float x,float y,float z,float ratio,int team,float width) {
        at(health,x,y,z,width,.24f,.13f,0,0x17282d,1);
        float amount=Math.max(0,Math.min(1,ratio));
        at(health,x-width*(1-amount)*.48f,y+.035f,z+.045f,width*.94f*amount,.13f,.15f,0,team==0?0x7cea98:team==1?0xff706b:0xebc261,1);
    }
    void loadGround(Context context) {
        try(InputStream in=context.getAssets().open("art/meadow-ground.png")) {
            Bitmap decoded=BitmapFactory.decodeStream(in),bitmap=Bitmap.createScaledBitmap(decoded,1024,1024,true);
            int[] id=new int[1];GLES20.glGenTextures(1,id,0);groundTexture=id[0];GLES20.glBindTexture(GLES20.GL_TEXTURE_2D,groundTexture);
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_MIN_FILTER,GLES20.GL_LINEAR_MIPMAP_LINEAR);GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_MAG_FILTER,GLES20.GL_LINEAR);
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_WRAP_S,GLES20.GL_REPEAT);GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_WRAP_T,GLES20.GL_REPEAT);
            GLUtils.texImage2D(GLES20.GL_TEXTURE_2D,0,bitmap,0);GLES20.glGenerateMipmap(GLES20.GL_TEXTURE_2D);bitmap.recycle();if(decoded!=bitmap)decoded.recycle();
        }catch(Exception e){throw new IllegalStateException("Terrain art missing",e);}
    }
    void loadBackdrop(Context context) {
        try(InputStream in=context.getAssets().open("art/celestial-citadel.png")) {
            Bitmap bitmap=BitmapFactory.decodeStream(in);int[] id=new int[1];GLES20.glGenTextures(1,id,0);texture=id[0];
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D,texture);GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_MIN_FILTER,GLES20.GL_LINEAR);GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_MAG_FILTER,GLES20.GL_LINEAR);GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_WRAP_S,GLES20.GL_CLAMP_TO_EDGE);GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_WRAP_T,GLES20.GL_CLAMP_TO_EDGE);GLUtils.texImage2D(GLES20.GL_TEXTURE_2D,0,bitmap,0);bitmap.recycle();
        }catch(Exception e){throw new IllegalStateException("Lobby art missing",e);}
        backgroundProgram=program("attribute vec2 a;varying vec2 uv;void main(){uv=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}","precision mediump float;varying vec2 uv;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,uv);}");
        backdrop=ByteBuffer.allocateDirect(48).order(ByteOrder.nativeOrder()).asFloatBuffer();backdrop.put(new float[]{-1,-1,1,-1,1,1,-1,-1,1,1,-1,1}).position(0);
    }
    void backdrop() {
        GLES20.glDisable(GLES20.GL_DEPTH_TEST);GLES20.glUseProgram(backgroundProgram);GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER,0);int a=GLES20.glGetAttribLocation(backgroundProgram,"a");GLES20.glEnableVertexAttribArray(a);GLES20.glVertexAttribPointer(a,2,GLES20.GL_FLOAT,false,8,backdrop);GLES20.glActiveTexture(GLES20.GL_TEXTURE0);GLES20.glBindTexture(GLES20.GL_TEXTURE_2D,texture);GLES20.glUniform1i(GLES20.glGetUniformLocation(backgroundProgram,"t"),0);GLES20.glDrawArrays(GLES20.GL_TRIANGLES,0,6);GLES20.glDisableVertexAttribArray(a);GLES20.glEnable(GLES20.GL_DEPTH_TEST);
    }
    static int program(String v,String f) {int p=GLES20.glCreateProgram();GLES20.glAttachShader(p,shader(GLES20.GL_VERTEX_SHADER,v));GLES20.glAttachShader(p,shader(GLES20.GL_FRAGMENT_SHADER,f));GLES20.glLinkProgram(p);int[] ok=new int[1];GLES20.glGetProgramiv(p,GLES20.GL_LINK_STATUS,ok,0);if(ok[0]==0)throw new IllegalStateException(GLES20.glGetProgramInfoLog(p));return p;}
    static int shader(int type,String s){int id=GLES20.glCreateShader(type);GLES20.glShaderSource(id,s);GLES20.glCompileShader(id);int[] ok=new int[1];GLES20.glGetShaderiv(id,GLES20.GL_COMPILE_STATUS,ok,0);if(ok[0]==0)throw new IllegalStateException(GLES20.glGetShaderInfoLog(id));return id;}
    static final String VERTEX="uniform mat4 uMvp,uModel,uLight;varying vec4 shadowPos;attribute vec3 aPosition,aNormal;attribute vec4 aColor;varying vec3 n,p;varying vec4 c;void main(){p=(uModel*vec4(aPosition,1.)).xyz;n=normalize(mat3(uModel)*aNormal);c=aColor;shadowPos=uLight*vec4(p,1.);gl_Position=uMvp*vec4(aPosition,1.);}";
    static final String FRAGMENT="precision highp float;varying vec3 n,p;varying vec4 c;varying vec4 shadowPos;uniform vec3 uEye;uniform vec4 uTint;uniform float uAlpha,uFog,uTime;uniform sampler2D uGround,uShadow;uniform float uShadowEnabled;float shadowDepth(vec2 uv){return dot(texture2D(uShadow,uv),vec4(.0000000596046,.000015258789,.00390625,1.));}void main(){vec3 N=normalize(n);vec3 L=normalize(vec3(-.6,1.,.5));vec3 V=normalize(uEye-p);float d=max(dot(N,L),0.);float hemi=N.y*.5+.5;vec3 ambient=mix(vec3(.23,.31,.33),vec3(.53,.65,.70),hemi);vec3 base=c.rgb;if(c.a< -2.5)base=vec3(.16,.43,.48)+sin(p.x*.62+p.z*.38+uTime)*.035;else if(c.a< -1.5)base=texture2D(uGround,p.xz*.047).rgb*vec3(.97,1.12,1.07);vec3 sc=shadowPos.xyz/shadowPos.w*.5+.5;float visibility=1.;if(uShadowEnabled>.5&&sc.x>0.&&sc.x<1.&&sc.y>0.&&sc.y<1.){float bias=.004;float shade=0.;for(int ix=0;ix<2;ix++)for(int iy=0;iy<2;iy++)shade+=step(sc.z-bias,shadowDepth(sc.xy+(vec2(float(ix),float(iy))-.5)/1536.));visibility=.36+shade*.16;}vec3 color=base*uTint.rgb*(ambient+vec3(1.,.89,.71)*d*.72*visibility);float spec=pow(max(dot(N,normalize(L+V)),0.),42.)*max(c.a,0.);color+=vec3(1.,.94,.81)*spec*.65;float rim=pow(1.-max(dot(N,V),0.),3.)*.16; color+=vec3(.40,.72,.80)*rim*max(c.a,0.);if(c.a<0. && c.a> -1.5)color=c.rgb*uTint.rgb;float haze=smoothstep(65.,190.,distance(uEye,p))*uFog;color=mix(color,vec3(.32,.47,.48),haze);gl_FragColor=vec4(color,uAlpha);}";
}
