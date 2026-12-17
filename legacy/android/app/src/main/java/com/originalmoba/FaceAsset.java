package com.originalmoba;

import android.content.Context;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Static geometry baked from the licensed anatomical mesh; no model downloads at runtime. */
final class FaceAsset {
    static final String[] FILES={"lingxiao","yueli","chiyan"};
    static RenderMesh load(Context context,int hero) {
        try(InputStream in=context.getAssets().open("models/face-"+FILES[hero]+".mesh")) { return read(in); }
        catch(IOException error) { throw new IllegalStateException("Cannot load hero face: "+FILES[hero],error); }
    }
    static RenderMesh read(InputStream input)throws IOException {
        DataInputStream in=new DataInputStream(input);
        if(in.readInt()!=0x51483031)throw new IOException("Unsupported face mesh format");
        int vertices=Integer.reverseBytes(in.readInt());
        if(vertices<3 || vertices>300000 || vertices%3!=0)throw new IOException("Invalid face mesh size");
        byte[] bytes=new byte[vertices*40];in.readFully(bytes);
        float[] values=new float[vertices*10];ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer().get(values);
        for(float value:values)if(Float.isNaN(value)||Float.isInfinite(value))throw new IOException("Non-finite mesh value");
        return new RenderMesh(values,values.length);
    }
}
