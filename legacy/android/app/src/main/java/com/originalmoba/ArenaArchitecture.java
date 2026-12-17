package com.originalmoba;

import java.util.ArrayList;

/** Placement of Blender paving and masonry modules; no runtime mesh generation. */
final class ArenaArchitecture {
    static final String[] ASSETS={"road-a","road-b","road-junction","wall-module","wall-pillar","ruin-crescent"};
    // x, y, z, scale X, scale Y, scale Z, yaw; all dimensions come from the GLBs.
    static final float[][][] PLACEMENTS=layout();
    private static float[][][] layout(){
        ArrayList<ArrayList<float[]>> groups=new ArrayList<>();
        for(int i=0;i<ASSETS.length;i++)groups.add(new ArrayList<>());
        ArrayList<float[]> corners=new ArrayList<>();
        for(float[][] lane:ArenaArt.LANES)for(int i=1;i+1<lane.length;i++){
            float ax=lane[i][0]-lane[i-1][0],az=lane[i][1]-lane[i-1][1];
            float bx=lane[i+1][0]-lane[i][0],bz=lane[i+1][1]-lane[i][1];
            if(Math.abs(ax*bz-az*bx)>1){
                corners.add(lane[i]);
                add(groups,2,lane[i][0],.055f,lane[i][1],1,1,1,0);
            }
        }
        int segment=0;
        for(float[][] lane:ArenaArt.LANES)for(int i=0;i+1<lane.length;i++,segment++){
            float dx=lane[i+1][0]-lane[i][0],dz=lane[i+1][1]-lane[i][1];
            float length=(float)Math.hypot(dx,dz),yaw=(float)Math.toDegrees(Math.atan2(dx,dz));
            int count=(int)Math.ceil(length/4);float step=length/count;
            for(int k=0;k<count;k++){
                float t=(k+.5f)/count,x=lane[i][0]+dx*t,z=lane[i][1]+dz*t;
                // The existing circular base floor covers these inner sections.
                if(Math.hypot(x+96,z-96)<17 || Math.hypot(x-96,z+96)<17)continue;
                boolean atCorner=false;
                for(float[] corner:corners)if(Math.hypot(x-corner[0],z-corner[1])<3.6){atCorner=true;break;}
                if(atCorner)continue;
                add(groups,(segment+k)%2,x,.055f,z,1,1,step/4,yaw+(k%4<2?0:180));
            }
        }
        // Short masonry runs survive near each base; the remaining boundary is
        // a continuous rock cliff dressed by ArenaNature, not a repeated fence.
        for(int sign:new int[]{-1,1})for(int j=0;j<4;j++){
            float along=sign*(84+j*8);
            add(groups,3,along,-.08f,-sign*114.4f,1.09f,1,1,90);
            add(groups,3,sign*114.4f,-.08f,-along,1.09f,1,1,0);
        }
        for(float[] arc:ArenaLayout.ARCS){
            float scale=arc[2]/5.1f;
            add(groups,5,arc[0],-.05f,arc[1],scale,arc[4]/4,scale,-arc[3]);
        }
        float[][][] result=new float[ASSETS.length][][];
        for(int i=0;i<result.length;i++)result[i]=groups.get(i).toArray(new float[0][]);
        return result;
    }
    private static void add(ArrayList<ArrayList<float[]>> groups,int type,float x,float y,float z,float sx,float sy,float sz,float yaw){
        groups.get(type).add(new float[]{x,y,z,sx,sy,sz,yaw});
    }
    static void draw(FilamentBattleScene scene,float playerX,float playerZ){
        for(int type=0;type<ASSETS.length;type++)for(float[] p:PLACEMENTS[type]){
            if(Math.abs(p[0]-playerX)>80 || Math.abs(p[2]-playerZ)>92)continue;
            scene.at(ASSETS[type],p[0],p[1],p[2],p[3],p[4],p[5],p[6],0xffffff,1);
        }
    }
}
