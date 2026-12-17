package com.originalmoba;

import android.opengl.GLSurfaceView;
import javax.microedition.khronos.egl.EGL10;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.egl.EGLDisplay;

/** Prefer four-sample antialiasing, retaining 24-bit depth on devices without MSAA. */
final class GameEglConfig implements GLSurfaceView.EGLConfigChooser {
    @Override public EGLConfig chooseConfig(EGL10 egl,EGLDisplay display) {
        for(int samples:new int[]{4,0}) {
            int[] attrs={EGL10.EGL_RED_SIZE,8,EGL10.EGL_GREEN_SIZE,8,EGL10.EGL_BLUE_SIZE,8,EGL10.EGL_ALPHA_SIZE,0,EGL10.EGL_DEPTH_SIZE,24,EGL10.EGL_RENDERABLE_TYPE,4,0x3032,samples>0?1:0,0x3031,samples,EGL10.EGL_NONE};
            int[] count=new int[1];
            if(egl.eglChooseConfig(display,attrs,null,0,count) && count[0]>0){EGLConfig[] configs=new EGLConfig[count[0]];egl.eglChooseConfig(display,attrs,configs,configs.length,count);return configs[0];}
        }
        throw new IllegalStateException("A 24-bit OpenGL ES 2 depth buffer is required");
    }
}
