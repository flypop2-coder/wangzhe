package com.originalmoba;

import java.util.ArrayList;
import java.util.Random;

/** Scene placement for artist-authored models edited/exported in Blender.
 * Trees and rocks sit on solid walls or outside the arena. Gameplay bushes use
 * the same rectangles as the map; this class does not introduce collision.
 */
final class ArenaNature {
    static final String[] ASSETS={"tree-canopy","tree-pine","rock-ridge","rock-moss",
        "bush-leafy","grass-tall","fern","flowers"};
    // Each placement is x, y, z, horizontal scale, vertical scale, yaw degrees.
    static final float[][][] PLACEMENTS=layout();
    private static float[][][] layout(){
        ArrayList<ArrayList<float[]>> groups=new ArrayList<>();
        for(int i=0;i<ASSETS.length;i++)groups.add(new ArrayList<>());
        Random r=new Random(20260909);
        for(int contour=0;contour<ArenaLayout.STROKES.length;contour++){
            float[][] points=ArenaLayout.STROKES[contour];float radius=ArenaLayout.RADII[contour],height=ArenaLayout.HEIGHTS[contour];
            boolean crescent=contour>=ArenaLayout.ROCK_STROKES;int sample=0;
            for(int edge=0;edge+1<points.length;edge++){
                float dx=points[edge+1][0]-points[edge][0],dz=points[edge+1][1]-points[edge][1];
                int steps=Math.max(1,(int)Math.ceil(Math.hypot(dx,dz)/(radius*1.15f)));
                for(int k=0;k<steps;k++,sample++){
                    float t=k/(float)steps,x=points[edge][0]+dx*t,z=points[edge][1]+dz*t;
                    if(!crescent || sample%3==0){
                        // Artist rock silhouettes stay within the shared solid strip.
                        add(groups,2+sample%2,x,-.12f,z,radius/2.2f,(crescent?1.4f:height)/2.6f*(.79f+r.nextFloat()*.19f),r);
                    }
                    float top=crescent?height*.80f:height*.70f;
                    if(sample%2==0)add(groups,4,x,top,z,.65f+radius*.12f,.40f,r);
                    if(sample%3==0)add(groups,6,x,top+.12f,z,.55f,.6f,r);
                    if(!crescent && sample%7==3)add(groups,0,x,.0f,z,.77f,.9f,r);
                }
            }
            float[] end=points[points.length-1];
            add(groups,3,end[0],-.06f,end[1],radius/2.2f,crescent?.8f:height/2.8f,r);
        }
        // Rock mass outside the traversable boundary replaces the uniform square fence.
        // The closest cliff face stays outside +/-112, matching the world clamp.
        for(int side=0;side<4;side++)for(int j=0;j<=56;j++){
            float along=-112+j*4,edge=115.8f;
            float x=side<2?(side==0?edge:-edge):along;
            float z=side>=2?(side==2?edge:-edge):along;
            add(groups,2+j%2,x,-.15f,z,1.6f,1.7f+r.nextFloat()*.6f,r);
            if(j%2==0)add(groups,4,x,3.8f,z,1.3f,.75f,r);
            if(j%4==1)add(groups,6,x,4.2f,z,1.0f,1.0f,r);
        }
        for(float[] patch:ArenaArt.BUSHES){
            int columns=Math.max(2,(int)(patch[2]/2.1f));
            int rows=Math.max(2,(int)(patch[3]/2.1f));
            for(int row=0;row<rows;row++)for(int col=0;col<columns;col++){
                // Leave a margin so the full foliage silhouette stays in the
                // gameplay rectangle, including the patches beside outer lanes.
                float x=patch[0]+((col+.5f)/columns-.5f)*(patch[2]-3f)+(r.nextFloat()-.5f)*.5f;
                float z=patch[1]+((row+.5f)/rows-.5f)*(patch[3]-3f)+(r.nextFloat()-.5f)*.5f;
                boolean shrub=(row*columns+col)%4==0;
                add(groups,shrub?4:5,x,.16f,z,shrub?1.05f:1.5f,.75f+r.nextFloat()*.3f,r);
            }
        }
        for(int side=0;side<4;side++)for(int j=0;j<32;j++){
            float edge=120+r.nextFloat()*22,along=-140+j*9+(r.nextFloat()-.5f)*6;
            float x=side<2?(side==0?edge:-edge):along;
            float z=side>=2?(side==2?edge:-edge):along;
            float scale=1.05f+r.nextFloat()*.42f;
            add(groups,(side+j)%3==0?1:0,x,.12f,z,scale,scale,r);
            if(j%2==0)add(groups,2+j%3%2,x-2,.1f,z+1,1.3f+r.nextFloat()*.45f,1.25f,r);
            if(j%3==0)add(groups,6,x+2,.14f,z-2,1.6f,1.2f,r);
        }
        float[][][] result=new float[ASSETS.length][][];
        for(int i=0;i<result.length;i++)result[i]=groups.get(i).toArray(new float[0][]);
        return result;
    }
    private static void add(ArrayList<ArrayList<float[]>> groups,int type,float x,float y,float z,float width,float height,Random random){
        groups.get(type).add(new float[]{x,y,z,width,height,random.nextFloat()*360});
    }
    static void draw(FilamentBattleScene scene,float playerX,float playerZ){
        for(int type=0;type<ASSETS.length;type++)for(float[] p:PLACEMENTS[type]){
            // Includes tall crowns and shadows beyond the camera's visible floor.
            if(Math.abs(p[0]-playerX)>76||Math.abs(p[2]-playerZ)>88)continue;
            scene.at(ASSETS[type],p[0],p[1],p[2],p[3],p[4],p[3],p[5],0xffffff,1);
        }
    }
}
