package com.originalmoba;

import java.util.Random;

final class ArenaArt {
    RenderMesh ground,river,tower,core,crystal,minion,beast;
    // Outer wall inner face coincides with the Rust world boundary at +/-112.
    // Interior shapes are shared in ArenaLayout, not this legacy rectangle list.
    static final float[][] WALLS={
        {0,-114.4f,228.8f,4.8f},{0,114.4f,228.8f,4.8f},{-114.4f,0,4.8f,228.8f},{114.4f,0,4.8f,228.8f}};
    static final float[][] BUSHES={{-72,-58,20,12},{-50,-70,16,10},{-80,22,18,12},{-24,54,22,12},{32,-52,22,12},{76,-24,18,12},{52,70,16,10},{72,58,20,12},{-104,64,16,10},{104,-64,16,10}};
    static final float[][][] LANES={{{-96,96},{-96,0},{-96,-96},{0,-96},{96,-96}},{{-96,96},{-48,48},{0,0},{48,-48},{96,-96}},{{-96,96},{0,96},{96,96},{96,0},{96,-96}}};
    void build() {build(true);}
    void build(boolean uploadGpu) {build(uploadGpu,true);}
    // The Filament terrain export omits placeholders replaced by Blender assets.
    void build(boolean uploadGpu,boolean includeLegacyNature) {build(uploadGpu,includeLegacyNature,true);}
    void build(boolean uploadGpu,boolean includeLegacyNature,boolean includeLegacyArchitecture) {
        Random random=new Random(2409);RenderMesh.Builder b=new RenderMesh.Builder();
        for(int x=-220;x<220;x+=8)for(int z=-220;z<220;z+=8) {
            groundVertex(b,x,z);groundVertex(b,x,z+8);groundVertex(b,x+8,z+8);
            groundVertex(b,x,z);groundVertex(b,x+8,z+8);groundVertex(b,x+8,z);
        }
        // River banks and shallow turquoise crossing.
        b.origin(0,0,0,(float)Math.PI/4,1);b.box(0,-.01f,0,14,.12f,312,0x526f66,.1f);b.origin(0,0,0,0,1);
        if(includeLegacyArchitecture)for(float[][] lane:LANES)for(int j=0;j+1<lane.length;j++) {
            float dx=lane[j+1][0]-lane[j][0],dz=lane[j+1][1]-lane[j][1],length=(float)Math.sqrt(dx*dx+dz*dz),yaw=(float)Math.atan2(dx,dz);
            int count=(int)(length/4);
            for(int k=0;k<count;k++) {
                float t=(k+.5f)/count,x=lane[j][0]+dx*t,z=lane[j][1]+dz*t;
                b.origin(x,0,z,yaw,1);
                int v=random.nextInt(12);b.box(0,.07f,0,8.6f,.18f,length/count,0x697b6b,.08f);
                for(int col=0;col<2;col++) b.box((col-.5f)*3.9f,.18f,0,3.73f,.13f,length/count-.19f,rgb(125+v,137+v,122+v),.12f);
                b.box(-4.2f,.27f,0,.24f,.18f,length/count-.1f,0xa5ad92,.25f);b.box(4.2f,.27f,0,.24f,.18f,length/count-.1f,0xa5ad92,.25f);
            }
        }
        b.origin(0,0,0,0,1);
        for(int s:new int[]{-1,1}) {
            b.origin(0,0,0,0,1);
            b.cone(-96*s,.30f,96*s,18,18,.25f,0x728780,.2f,64);
            b.ring(-96*s,.57f,96*s,15.2f,15.5f,0xc9ba83,72);
            b.ring(-96*s,.58f,96*s,12.4f,12.6f,0xc9ba83,72);
            b.ring(-105*s,.59f,105*s,5.0f,5.18f,s==1?0x66d4d8:0xec9182,64);
            for(int i=0;i<16;i++){float a=i*(float)Math.PI/8;b.origin(-96*s+14*(float)Math.cos(a),.6f,96*s+14*(float)Math.sin(a),-a,1);b.box(0,0,0,.55f,.08f,1.4f,0xbdba96,.2f);}
        }
        b.origin(0,0,0,0,1);
        if(includeLegacyArchitecture)for(float[] w:WALLS) {
            b.box(w[0],1.05f,w[1],w[2],2.1f,w[3],0x647975,.16f);
            b.box(w[0],2.2f,w[1],w[2]+.25f,.4f,w[3]+.25f,0x9baca0,.25f);
            int n=(int)(Math.max(w[2],w[3])/3);
            for(int j=0;j<n;j++) {
                float t=(j+.5f)/n-.5f,x=w[0]+(w[2]>w[3]?t*w[2]:0),z=w[1]+(w[3]>=w[2]?t*w[3]:0);
                if(includeLegacyNature)b.sphere(x,2.52f,z,1.3f,.3f,1.3f,0x467758,.03f,8,4);
                if(j%5==0){b.cone(x,2.42f,z,.55f,.4f,1.1f,0x92a793,.3f,8);b.sphere(x,3.62f,z,.27f,.42f,.27f,0x8cdbb8,-1,8,6);}
            }
        }
        if(includeLegacyNature) {
        // Legacy geometry retained only for the original exporter.
        for(float[] patch:BUSHES)for(int j=0;j<80;j++) {
            float x=patch[0]+(random.nextFloat()-.5f)*patch[2],z=patch[1]+(random.nextFloat()-.5f)*patch[3],height=.6f+random.nextFloat()*1.6f;
            b.cone(x,.22f,z,.4f,0,height,j%3==0?0x81a94d:0x4e8d50,.04f,5);
        }
        // Terrain dressing stays outside traversable lanes and around solid jungle walls.
        for(int j=0;j<100;j++) {
            float[] w=WALLS[random.nextInt(WALLS.length)];float x=w[0]+(random.nextFloat()-.5f)*w[2],z=w[1]+(random.nextFloat()-.5f)*w[3];
            if(j%4==0)tree(b,x,z,.7f+random.nextFloat()*.5f);
            else {b.sphere(x,1.1f,z,1.3f,1.1f,1.1f,0x778a80,.2f,7,5);}
        }
        for(int j=0;j<100;j++) {
            float x=random.nextFloat()*214-107,z=random.nextFloat()*214-107;
            if(Math.abs(x+z)<10||Math.abs(x-z)<8||Math.abs(x)>88||Math.abs(z)>88)continue;
            b.cone(x,0,z,.22f,0,.8f,0x629047,0,5);
            if(j%3==0)b.sphere(x,.77f,z,.17f,.12f,.17f,0xd5c781,.2f,6,4);
        }
        // Forest and layered rocks frame the arena beyond its outer walls.
        for(int j=0;j<160;j++) {
            float edge=119+random.nextFloat()*28,along=random.nextFloat()*290-145;
            int side=j%4;float x=side<2?(side==0?edge:-edge):along,z=side>=2?(side==2?edge:-edge):along;
            if(j%3==0){b.sphere(x,2.2f,z,3+random.nextFloat()*2,2.6f,3.1f,0x6b7e7e,.2f,7,5);}else tree(b,x,z,1.35f+random.nextFloat()*.9f);
        }
        }
        ground=b.build();if(uploadGpu)ground.upload();
        b=new RenderMesh.Builder();b.origin(0,0,0,(float)Math.PI/4,1);b.box(0,.1f,0,10,.12f,304,0x367d85,-3f);
        for(int i=-140;i<140;i+=5){b.box((i%3)*1.2f,.175f,i,2.5f,.025f,.08f,0x72bbc0,-1);}
        river=b.build();if(uploadGpu)river.upload();
        b=new RenderMesh.Builder();
        b.cone(0,0,0,3.5f,3.4f,.65f,0x708b8b,.4f,12);b.cone(0,.65f,0,3.1f,2.8f,.45f,0xc2c5ac,.6f,12);
        b.cone(0,1.1f,0,2.15f,1.48f,4.2f,0xa4b7b1,.5f,12);b.cone(0,5.3f,0,2.2f,2.0f,.55f,0xd2c092,.7f,12);
        for(int i=0;i<4;i++) {float a=i*(float)Math.PI/2,x=2.05f*(float)Math.cos(a),z=2.05f*(float)Math.sin(a);b.beam(x,1.2f,z,x*.65f,5.2f,z*.65f,.24f,0xcbb481,.7f,8);b.cone(x*.8f,5.5f,z*.8f,.35f,.15f,2.0f,0xcbb481,.7f,6);}
        b.ring(0,5.91f,0,1.6f,1.9f,0x78d4dc,48);tower=b.build();if(uploadGpu)tower.upload();
        b=new RenderMesh.Builder();b.cone(0,0,0,5.3f,5.1f,.6f,0x708586,.4f,16);b.cone(0,.6f,0,4.5f,3.7f,.6f,0xb6b79a,.5f,16);b.ring(0,1.22f,0,3.1f,3.6f,0xcead69,64);
        for(int i=0;i<6;i++){float a=i*(float)Math.PI/3,x=3.8f*(float)Math.cos(a),z=3.8f*(float)Math.sin(a);b.beam(x,1,z,x*.48f,4.8f,z*.48f,.25f,0xc4b47f,.8f,8);}
        core=b.build();if(uploadGpu)core.upload();
        b=new RenderMesh.Builder();b.cone(0,0,0,0,.9f,1.15f,0x56c4d3,.8f,6);b.cone(0,1.15f,0,.9f,0,2.0f,0x93edf0,.85f,6);crystal=b.build();if(uploadGpu)crystal.upload();
        b=new RenderMesh.Builder();b.cone(0,.55f,0,.44f,.57f,.85f,0xb2cad1,.7f,10);b.sphere(0,1.65f,0,.42f,.46f,.4f,0xd7d8c4,.7f,14,10);b.sphere(0,1.69f,.35f,.25f,.12f,.09f,0x253648,.2f,10,6);b.cone(0,2.03f,0,.1f,0,.4f,0xc9ad71,.5f,6);
        b.beam(-.2f,.65f,0,-.25f,.2f,.05f,.15f,0x344b59,.2f,8);b.beam(.2f,.65f,0,.25f,.2f,.1f,.15f,0x344b59,.2f,8);b.box(-.53f,1.08f,.3f,.5f,.85f,.16f,0x87a6ac,.5f);b.beam(.58f,.1f,.2f,.58f,2.1f,.2f,.045f,0x78694e,.3f,6);b.cone(.58f,2.1f,.2f,.13f,0,.35f,0xe1dac0,.8f,5);minion=b.build();if(uploadGpu)minion.upload();
        b=new RenderMesh.Builder();b.sphere(0,1.25f,0,1.02f,.73f,1.42f,0x777f89,.4f,16,10);b.sphere(0,1.82f,1.12f,.65f,.61f,.65f,0x919590,.3f,14,10);b.sphere(0,1.56f,1.68f,.37f,.28f,.48f,0xb3b2a3,.3f,12,8);
        for(int s:new int[]{-1,1}) {b.cone(s*.44f,2.19f,1.13f,.26f,0,.79f,0x646778,.4f,6);b.sphere(s*.34f,1.96f,1.65f,.09f,.08f,.05f,0xffcb55,-1,8,6);for(int q:new int[]{-1,1})b.beam(s*.7f,.96f,q*.91f,s*.77f,.15f,q*1.01f,.23f,0x636c77,.25f,8);}
        b.beam(0,1.24f,-1.12f,.4f,1.7f,-2.05f,.15f,0x77818b,.3f,10);beast=b.build();if(uploadGpu)beast.upload();
    }
    static void tree(RenderMesh.Builder b,float x,float z,float scale) {
        b.origin(x,2.3f,z,0,scale);b.cone(0,0,0,.3f,.15f,3.5f,0x625d49,.15f,8);
        b.sphere(0,3.5f,0,2.3f,1.5f,2.0f,0x35664e,.05f,10,6);b.sphere(-.7f,4.5f,.2f,1.7f,1.0f,1.5f,0x588e5e,.05f,10,6);b.sphere(.8f,3.9f,-.5f,1.8f,1.0f,1.4f,0x659663,.05f,10,6);b.origin(0,0,0,0,1);
    }
    static void groundVertex(RenderMesh.Builder b,float x,float z) {
        int v=(int)(8*Math.sin(x*.09f)+7*Math.cos(z*.11f)+4*Math.sin((x+z)*.19f));
        b.vertex(x,-.09f,z,0,1,0,rgb(64+v,94+v,62+v/2),-2f);
    }
    static int rgb(int r,int g,int b){return(r<<16)|(g<<8)|b;}
}
