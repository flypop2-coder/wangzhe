package com.originalmoba;

/** Original articulated hero meshes shared by the lobby turntable and the live arena. */
final class HeroModels {
    static final String[] NAMES=HeroRoster.NAMES,TITLES=HeroRoster.TITLES,ROLES=HeroRoster.ROLES,LORE=HeroRoster.LORE;
    static final int[] ACCENTS=HeroRoster.ACCENTS;
    final RenderMesh body,leftArm,rightArm,leftLeg,rightLeg,cape;
    private static final int GOLD=0xcfab62, LIGHT=0xf4e6be, SKIN=0xe6bda0, HAIR=0x182a3a;
    HeroModels(int style, boolean enemy, RenderMesh face) {
        int fabric=style==0?0x184958:style==1?0x514275:0x822e31;
        int armor=style==0?0xc6d9de:style==1?0xeee4d6:0x394b5e;
        int gem=enemy?0xff604f:style==0?0x43e4ec:style==1?0xbb88ff:0xffa343;
        RenderMesh.Builder b=new RenderMesh.Builder();
        // Fitted torso, articulated lamellar waist and carved breastplate.
        b.loft(0,0,new float[][]{{2.72f,.56f,.33f},{3.1f,.58f,.34f},{3.5f,.66f,.39f},{3.9f,.77f,.42f},{4.2f,.79f,.38f},{4.46f,.64f,.3f},{4.67f,.28f,.22f}},fabric,.22f,48,.018f);
        b.plate(new float[][]{{0,4.58f},{-.64f,4.4f},{-.73f,4.02f},{-.37f,3.63f},{0,3.51f},{.37f,3.63f},{.73f,4.02f},{.64f,4.4f}},.48f,.12f,armor,GOLD,.48f);
        for(int side:new int[]{-1,1}) {
            for(int j=0;j<26;j++) {
                float a=j*.20f,an=(j+1)*.20f,r=.16f*(1-j/35f),rn=.16f*(1-(j+1)/35f);
                b.beam(side*(.34f+r*(float)Math.cos(a)),4.13f+r*(float)Math.sin(a),.617f,side*(.34f+rn*(float)Math.cos(an)),4.13f+rn*(float)Math.sin(an),.617f,.012f,GOLD,.6f,6);
            }
            b.beam(side*.10f,4.45f,.635f,side*.46f,4.34f,.635f,.016f,LIGHT,.4f,6);
            b.beam(side*.10f,3.76f,.637f,side*.34f,3.86f,.637f,.016f,GOLD,.6f,6);
            b.sphere(side*.58f,4.19f,.607f,.023f,.025f,.012f,LIGHT,.65f,8,6);
        }
        for(int j=0;j<4;j++)b.loft(0,0,new float[][]{{2.97f+j*.14f,.61f+j*.014f,.35f+j*.017f},{3.07f+j*.14f,.63f+j*.014f,.36f+j*.017f}},armor,.48f,36,0);
        b.loft(0,0,new float[][]{{2.79f,.65f,.41f},{2.95f,.65f,.41f}},GOLD,.62f,40,0);
        b.plate(new float[][]{{0,3.05f},{-.18f,2.87f},{0,2.68f},{.18f,2.87f}},.46f,.07f,gem,GOLD,.45f);
        for(int side:new int[]{-1,1}) {
            b.sphere(side*1.01f,4.57f,-.04f,.50f,.20f,.40f,armor,.44f,24,12);
            for(int j=0;j<3;j++) {
                float x=side*(.91f+j*.09f),y=4.62f-j*.13f;
                b.plate(new float[][]{{x-side*.29f,y+.10f},{x-side*.31f,y-.10f},{x+side*.35f,y-.22f},{x+side*.40f,y+.06f}},.31f-j*.035f,.075f,armor,GOLD,.47f);
            }
            b.plate(new float[][]{{side*.48f,2.77f},{side*.54f,2.03f},{side*.85f,1.79f},{side*.98f,2.62f}},.30f,.07f,armor,GOLD,.45f);
        }
        for(int side:new int[]{-1,1}) {
            b.quad(new float[]{side*.08f,2.75f,.54f},new float[]{side*.50f,2.75f,.45f},new float[]{side*.67f,1.12f,.46f},new float[]{side*.17f,1.28f,.62f},fabric,.22f);
            b.beam(side*.17f,1.28f,.625f,side*.67f,1.12f,.47f,.022f,GOLD,.6f,6);
            b.beam(side*.08f,2.74f,.55f,side*.17f,1.28f,.625f,.016f,GOLD,.6f,6);
        }
        // Authored facial anatomy, skin coloration and fitted eyes share the same mobile vertex layout.
        b.cone(0,4.68f,0,.20f,.22f,.43f,SKIN,.1f,24);
        b.cone(0,4.65f,-.04f,.38f,.33f,.23f,armor,.6f,24);
        b.append(face);
        b.sphere(0,5.82f,-.13f,.395f,.35f,.315f,style==1?0xddd8e8:HAIR,.36f,32,20);
        // Swept side-part hair with tapered, sculpted locks.
        int hairColor=style==1?0xe1d9e8:HAIR;
        b.sphere(-.09f,5.98f,.12f,.34f,.18f,.23f,hairColor,.30f,24,14);
        for(int i=0;i<8;i++) {
            float x=-.34f+i*.087f;
            b.tri(new float[]{x-.05f,5.98f,.25f},new float[]{x+.05f,5.96f,.29f},new float[]{x+.11f,5.76f+Math.abs(i-3)*.025f,.34f},hairColor,.3f);
        }
        b.sphere(0,6.12f,-.07f,.23f,.22f,.20f,style==1?0xded6eb:HAIR,.4f,18,12);
        b.cone(0,6.0f,-.07f,.24f,.19f,.16f,GOLD,.9f,16);
        b.sphere(0,4.20f,.65f,.105f,.22f,.052f,gem,-1,12,10);
        if(style==0) {
            b.beam(-.62f,4.4f,.30f,.48f,3.25f,.52f,.052f,LIGHT,.7f,8);
            // Floating jade sword fins on each pauldron.
            for(int s:new int[]{-1,1})for(int j=0;j<3;j++)
                b.plate(new float[][]{{s*(1.02f+j*.12f),4.64f},{s*(1.17f+j*.12f),4.59f},{s*(1.36f+j*.16f),5.12f+j*.08f},{s*(1.20f+j*.14f),5.02f+j*.08f}},-.22f,.035f,armor,GOLD,.6f);
        } else if(style==1) {
            for(int s:new int[]{-1,1}) {
                b.beam(s*.36f,5.97f,.06f,s*.53f,6.53f,.02f,.051f,GOLD,.9f,6);
                b.sphere(s*.52f,6.52f,.02f,.075f,.13f,.065f,gem,-1,12,8);
            }
            b.cone(0,.63f,-.07f,.92f,.56f,2.1f,fabric,.35f,24);
            for(int j=0;j<12;j++) {
                float a=j*(float)Math.PI/6;
                b.beam(.57f*(float)Math.cos(a),2.72f,.57f*(float)Math.sin(a),.94f*(float)Math.cos(a),.63f,.94f*(float)Math.sin(a),.022f,GOLD,.6f,6);
            }
            for(int s:new int[]{-1,1}) b.beam(s*.34f,5.65f,-.33f,s*.43f,3.92f,-.46f,.17f,0xd5cddd,.35f,12);
        } else {
            for(int s:new int[]{-1,1}) {
                b.beam(s*.30f,5.9f,-.04f,s*.58f,6.5f,-.20f,.08f,GOLD,.8f,6);
                for(int j=0;j<4;j++) b.beam(s*1.0f,4.62f,-.15f,s*(1.7f+j*.14f),4.93f+j*.12f,-.46f,.073f,j%2==0?0xb7412e:GOLD,.7f,6);
            }
        }
        body=b.build();
        leftArm=arm(-1,style,armor,fabric,gem);rightArm=arm(1,style,armor,fabric,gem);
        leftLeg=leg(-1,armor,fabric);rightLeg=leg(1,armor,fabric);
        b=new RenderMesh.Builder();
        for(int j=0;j<16;j++)for(int i=0;i<12;i++) {
            float v=j/16f,u=i/12f;
            b.quad(cloth(u,v),cloth(u+1/12f,v),cloth(u+1/12f,v+1/16f),cloth(u,v+1/16f),i==0||i==11||j==15?GOLD:fabric,.22f);
        }
        cape=b.build();
        proportions(body,0,0);proportions(cape,0,0);
        proportions(leftArm,4.44f,5.05f);proportions(rightArm,4.44f,5.05f);
        proportions(leftLeg,2.48f,3f);proportions(rightLeg,2.48f,3f);
    }
    private static float height(float y) {
        if(y<=2.48f)return y*(3f/2.48f);
        if(y<=4.44f)return 3f+(y-2.48f)*(2.05f/1.96f);
        if(y<=5.05f)return 5.05f+(y-4.44f)*(.35f/.61f);
        return 5.4f+(y-5.05f)*.9f;
    }
    private static void proportions(RenderMesh mesh,float oldPivot,float newPivot) {
        for(int i=0;i<mesh.vertices;i++) {
            int v=i*10;float y=mesh.data.get(v+1)+oldPivot;
            mesh.data.put(v+1,height(y)-newPivot);
            float slope=y<=2.48f?3f/2.48f:y<=4.44f?2.05f/1.96f:y<=5.05f?.35f/.61f:.9f;
            float nx=mesh.data.get(v+3),ny=mesh.data.get(v+4)/slope,nz=mesh.data.get(v+5),length=(float)Math.sqrt(nx*nx+ny*ny+nz*nz);
            mesh.data.put(v+3,nx/length);mesh.data.put(v+4,ny/length);mesh.data.put(v+5,nz/length);
        }
    }
    static float[] cloth(float u,float v){return new float[]{(u-.5f)*(1.5f+v*.8f),4.65f-v*3.4f,-.50f-v*.73f+(float)Math.cos(u*Math.PI*8)*.11f*v};}
    private RenderMesh arm(int side,int style,int armor,int fabric,int gem) {
        RenderMesh.Builder b=new RenderMesh.Builder();
        // Origin is the shoulder pivot. Slightly bent elbows and modeled gauntlets.
        b.beam(0,0,0,side*.14f,-.86f,.08f,.23f,fabric,.25f,16);
        b.sphere(side*.14f,-.89f,.08f,.24f,.25f,.25f,armor,.75f,16,10);
        b.loft(side*.09f,.20f,new float[][]{{-1.59f,.17f,.15f},{-1.38f,.24f,.22f},{-1.08f,.255f,.20f},{-.91f,.21f,.19f}},armor,.47f,32,0);
        b.plate(new float[][]{{side*.09f,-.94f},{side*.09f-.20f,-1.24f},{side*.09f-.13f,-1.55f},{side*.09f+.13f,-1.55f},{side*.09f+.20f,-1.24f}},.415f,.05f,armor,GOLD,.54f);
        b.loft(side*.09f,.20f,new float[][]{{-1.61f,.185f,.165f},{-1.52f,.19f,.18f}},GOLD,.60f,28,0);
        b.sphere(side*.06f,-1.70f,.38f,.16f,.22f,.17f,SKIN,.2f,14,10);
        for(int i=0;i<4;i++) b.beam(side*.06f-.10f+i*.066f,-1.72f,.50f,side*.06f-.10f+i*.066f,-1.88f,.43f,.035f,SKIN,.15f,6);
        if(side==1) {
            if(style==1) {
                b.beam(.05f,-3.8f,.4f,.05f,1.25f,.4f,.067f,GOLD,.9f,12);
                b.sphere(.05f,1.40f,.4f,.27f,.36f,.27f,gem,-1,20,14);
                for(int s:new int[]{-1,1}) b.beam(.05f+s*.31f,1.27f,.4f,.05f+s*.14f,1.94f,.4f,.04f,GOLD,.9f,8);
            } else if(style==2) {
                b.beam(.12f,-3.9f,.4f,.12f,2.0f,.4f,.072f,0x4c2c2c,.4f,12);
                b.cone(.12f,1.9f,.4f,.26f,0,1.07f,LIGHT,.9f,4);
                b.beam(-.3f,1.82f,.4f,.55f,1.82f,.4f,.045f,GOLD,.85f,8);
            } else {
                b.beam(.06f,-1.44f,.4f,.06f,-2.08f,.4f,.075f,HAIR,.6f,12);
                b.beam(-.34f,-2.01f,.40f,.46f,-2.01f,.40f,.07f,GOLD,.9f,12);
                b.quad(new float[]{-.13f,-2.07f,.40f},new float[]{.06f,-4.17f,.45f},new float[]{.24f,-2.07f,.40f},new float[]{.06f,-2.02f,.54f},0xd8edf0,.95f);
                b.tri(new float[]{-.13f,-2.07f,.4f},new float[]{.06f,-2.02f,.26f},new float[]{.06f,-4.17f,.45f},0x709da8,.85f);
                b.beam(.06f,-2.16f,.53f,.06f,-3.87f,.47f,.016f,gem,-1,6);
            }
        }
        return b.build();
    }
    private RenderMesh leg(int side,int armor,int fabric) {
        RenderMesh.Builder b=new RenderMesh.Builder();
        b.beam(0,0,0,side*.05f,-1.0f,.03f,.27f,fabric,.15f,16);
        b.plate(new float[][]{{side*.05f,-.72f},{side*.05f-.27f,-.99f},{side*.05f-.13f,-1.32f},{side*.05f+.13f,-1.32f},{side*.05f+.27f,-.99f}},.23f,.08f,armor,GOLD,.48f);
        b.loft(side*.06f,.03f,new float[][]{{-2.18f,.16f,.16f},{-1.93f,.20f,.19f},{-1.58f,.24f,.20f},{-1.19f,.23f,.20f}},armor,.45f,36,0);
        b.beam(side*.06f,-1.17f,.25f,side*.06f,-2.0f,.21f,.045f,GOLD,.9f,8);
        b.box(side*.06f,-2.32f,.22f,.44f,.13f,.75f,0x1b2d39,.2f);
        b.sphere(side*.06f,-2.20f,.18f,.235f,.18f,.36f,0x243a47,.3f,24,12);
        b.plate(new float[][]{{side*.06f-.21f,-2.18f},{side*.06f-.20f,-2.30f},{side*.06f+.20f,-2.30f},{side*.06f+.21f,-2.18f}},.52f,.09f,armor,GOLD,.43f);
        b.cone(side*.06f,-2.15f,.03f,.22f,.22f,.10f,GOLD,.8f,16);
        return b.build();
    }
    void upload(){body.upload();leftArm.upload();rightArm.upload();leftLeg.upload();rightLeg.upload();cape.upload();}
}
