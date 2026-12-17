package com.originalmoba;

import android.opengl.GLES20;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.Arrays;

/** Indexed-free mesh with baked normals and material colors. Uploaded once per GL context. */
final class RenderMesh {
    final FloatBuffer data;
    final int vertices;
    int buffer;
    RenderMesh(float[] values, int count) {
        vertices = count / 10;
        data = ByteBuffer.allocateDirect(count * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        data.put(values, 0, count).position(0);
    }
    void upload() {
        int[] ids = new int[1]; GLES20.glGenBuffers(1, ids, 0); buffer = ids[0];
        GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER, buffer);
        data.position(0);
        GLES20.glBufferData(GLES20.GL_ARRAY_BUFFER, vertices * 40, data, GLES20.GL_STATIC_DRAW);
    }
    static final class Builder {
        float[] values = new float[16384]; int size;
        float ox, oy, oz, rotation, scale = 1;
        Builder origin(float x,float y,float z,float yaw,float s) {ox=x;oy=y;oz=z;rotation=yaw;scale=s;return this;}
        void vertex(float x,float y,float z,float nx,float ny,float nz,int color,float shine) {
            if(size+10>values.length) values=Arrays.copyOf(values,values.length*2);
            float c=(float)Math.cos(rotation),s=(float)Math.sin(rotation);
            values[size++]=ox+(x*c+z*s)*scale; values[size++]=oy+y*scale; values[size++]=oz+(-x*s+z*c)*scale;
            values[size++]=nx*c+nz*s;values[size++]=ny;values[size++]=-nx*s+nz*c;
            values[size++]=((color>>16)&255)/255f;values[size++]=((color>>8)&255)/255f;values[size++]=(color&255)/255f;values[size++]=shine;
        }
        void tri(float[] a,float[] b,float[] c,int col,float spec) {
            float ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
            float nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=(float)Math.sqrt(nx*nx+ny*ny+nz*nz);if(l<.00001f)return;
            vertex(a[0],a[1],a[2],nx/l,ny/l,nz/l,col,spec);vertex(b[0],b[1],b[2],nx/l,ny/l,nz/l,col,spec);vertex(c[0],c[1],c[2],nx/l,ny/l,nz/l,col,spec);
        }
        void quad(float[] a,float[] b,float[] c,float[] d,int col,float spec) {tri(a,b,c,col,spec);tri(a,c,d,col,spec);}
        void box(float x,float y,float z,float w,float h,float d,int col,float spec) {
            float l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2;
            quad(new float[]{l,b,f},new float[]{r,b,f},new float[]{r,t,f},new float[]{l,t,f},col,spec);
            quad(new float[]{r,b,k},new float[]{l,b,k},new float[]{l,t,k},new float[]{r,t,k},col,spec);
            quad(new float[]{l,b,k},new float[]{l,b,f},new float[]{l,t,f},new float[]{l,t,k},col,spec);
            quad(new float[]{r,b,f},new float[]{r,b,k},new float[]{r,t,k},new float[]{r,t,f},col,spec);
            quad(new float[]{l,t,f},new float[]{r,t,f},new float[]{r,t,k},new float[]{l,t,k},col,spec);
            quad(new float[]{l,b,k},new float[]{r,b,k},new float[]{r,b,f},new float[]{l,b,f},col,spec);
        }
        void sphere(float x,float y,float z,float rx,float ry,float rz,int col,float spec,int segments,int rings) {
            for(int j=0;j<rings;j++)for(int i=0;i<segments;i++) {
                float u=i*2*(float)Math.PI/segments,v=j*(float)Math.PI/rings,du=2*(float)Math.PI/segments,dv=(float)Math.PI/rings;
                sphereVertex(x,y,z,rx,ry,rz,u,v,col,spec);sphereVertex(x,y,z,rx,ry,rz,u,v+dv,col,spec);sphereVertex(x,y,z,rx,ry,rz,u+du,v+dv,col,spec);
                sphereVertex(x,y,z,rx,ry,rz,u,v,col,spec);sphereVertex(x,y,z,rx,ry,rz,u+du,v+dv,col,spec);sphereVertex(x,y,z,rx,ry,rz,u+du,v,col,spec);
            }
        }
        void sphereVertex(float x,float y,float z,float rx,float ry,float rz,float u,float v,int c,float spec) {
            float nx=(float)(Math.sin(v)*Math.cos(u)),ny=(float)Math.cos(v),nz=(float)(Math.sin(v)*Math.sin(u));
            float ax=nx/rx,ay=ny/ry,az=nz/rz,l=(float)Math.sqrt(ax*ax+ay*ay+az*az);
            vertex(x+nx*rx,y+ny*ry,z+nz*rz,ax/l,ay/l,az/l,c,spec);
        }
        void cone(float x,float y,float z,float bottom,float top,float height,int col,float spec,int n) {
            for(int i=0;i<n;i++) {
                float a=i*2*(float)Math.PI/n,b=(i+1)*2*(float)Math.PI/n;
                float[] p={x+bottom*(float)Math.cos(a),y,z+bottom*(float)Math.sin(a)},q={x+bottom*(float)Math.cos(b),y,z+bottom*(float)Math.sin(b)},r={x+top*(float)Math.cos(b),y+height,z+top*(float)Math.sin(b)},s={x+top*(float)Math.cos(a),y+height,z+top*(float)Math.sin(a)};
                float slope=(bottom-top)/Math.max(.0001f,height),normalLen=(float)Math.sqrt(1+slope*slope);
                float nax=(float)Math.cos(a)/normalLen,naz=(float)Math.sin(a)/normalLen,nbx=(float)Math.cos(b)/normalLen,nbz=(float)Math.sin(b)/normalLen,ny=slope/normalLen;
                vertex(q[0],q[1],q[2],nbx,ny,nbz,col,spec);vertex(p[0],p[1],p[2],nax,ny,naz,col,spec);vertex(s[0],s[1],s[2],nax,ny,naz,col,spec);
                vertex(q[0],q[1],q[2],nbx,ny,nbz,col,spec);vertex(s[0],s[1],s[2],nax,ny,naz,col,spec);vertex(r[0],r[1],r[2],nbx,ny,nbz,col,spec);
                tri(new float[]{x,y+height,z},r,s,col,spec);tri(new float[]{x,y,z},p,q,col,spec);
            }
        }
        void ring(float x,float y,float z,float inner,float outer,int col,int n) {
            for(int i=0;i<n;i++) {
                float a=i*2*(float)Math.PI/n,b=(i+1)*2*(float)Math.PI/n;
                quad(new float[]{x+inner*(float)Math.cos(a),y,z+inner*(float)Math.sin(a)},new float[]{x+inner*(float)Math.cos(b),y,z+inner*(float)Math.sin(b)},new float[]{x+outer*(float)Math.cos(b),y,z+outer*(float)Math.sin(b)},new float[]{x+outer*(float)Math.cos(a),y,z+outer*(float)Math.sin(a)},col,-1);
            }
        }
        void beam(float ax,float ay,float az,float bx,float by,float bz,float radius,int col,float spec,int n) {
            float dx=bx-ax,dy=by-ay,dz=bz-az,l=(float)Math.sqrt(dx*dx+dy*dy+dz*dz);if(l<.0001)return;dx/=l;dy/=l;dz/=l;
            float ux=Math.abs(dy)>.95f?1:0,uy=0,uz=Math.abs(dy)>.95f?0:1;
            float vx=dy*uz-dz*uy,vy=dz*ux-dx*uz,vz=dx*uy-dy*ux,vl=(float)Math.sqrt(vx*vx+vy*vy+vz*vz);vx/=vl;vy/=vl;vz/=vl;
            ux=vy*dz-vz*dy;uy=vz*dx-vx*dz;uz=vx*dy-vy*dx;
            for(int i=0;i<n;i++) {
                float a=i*2*(float)Math.PI/n,b=(i+1)*2*(float)Math.PI/n;
                float ex=radius*(ux*(float)Math.cos(a)+vx*(float)Math.sin(a)),ey=radius*(uy*(float)Math.cos(a)+vy*(float)Math.sin(a)),ez=radius*(uz*(float)Math.cos(a)+vz*(float)Math.sin(a));
                float fx=radius*(ux*(float)Math.cos(b)+vx*(float)Math.sin(b)),fy=radius*(uy*(float)Math.cos(b)+vy*(float)Math.sin(b)),fz=radius*(uz*(float)Math.cos(b)+vz*(float)Math.sin(b));
                vertex(ax+ex,ay+ey,az+ez,ex/radius,ey/radius,ez/radius,col,spec);
                vertex(ax+fx,ay+fy,az+fz,fx/radius,fy/radius,fz/radius,col,spec);
                vertex(bx+fx,by+fy,bz+fz,fx/radius,fy/radius,fz/radius,col,spec);
                vertex(ax+ex,ay+ey,az+ez,ex/radius,ey/radius,ez/radius,col,spec);
                vertex(bx+fx,by+fy,bz+fz,fx/radius,fy/radius,fz/radius,col,spec);
                vertex(bx+ex,by+ey,bz+ez,ex/radius,ey/radius,ez/radius,col,spec);
            }
        }
        /** Elliptical profile loft with smooth normals, used for shaped cloth and fitted armor. */
        void loft(float x,float z,float[][] profile,int color,float shine,int segments,float fold) {
            for(int j=0;j<profile.length-1;j++)for(int i=0;i<segments;i++) {
                loftVertex(x,z,profile,j,i,segments,color,shine,fold);loftVertex(x,z,profile,j,i+1,segments,color,shine,fold);loftVertex(x,z,profile,j+1,i+1,segments,color,shine,fold);
                loftVertex(x,z,profile,j,i,segments,color,shine,fold);loftVertex(x,z,profile,j+1,i+1,segments,color,shine,fold);loftVertex(x,z,profile,j+1,i,segments,color,shine,fold);
            }
        }
        void loftVertex(float x,float z,float[][] p,int j,int i,int n,int color,float shine,float fold) {
            float a=i*2*(float)Math.PI/n,c=(float)Math.cos(a),s=(float)Math.sin(a),r=1+fold*(float)Math.cos(a*12);
            int lo=Math.max(0,j-1),hi=Math.min(p.length-1,j+1);float dy=Math.max(.001f,p[hi][0]-p[lo][0]);
            float dx=(p[hi][1]-p[lo][1])/dy,dz=(p[hi][2]-p[lo][2])/dy;
            float nx=c/p[j][1],nz=s/p[j][2],ny=-(dx/p[j][1]*c*c+dz/p[j][2]*s*s),length=(float)Math.sqrt(nx*nx+ny*ny+nz*nz);
            vertex(x+p[j][1]*c*r,p[j][0],z+p[j][2]*s*r,nx/length,ny/length,nz/length,color,shine);
        }
        /** Beveled, closed plate with a colored edge, unlike a flat decoration. */
        void plate(float[][] points,float z,float depth,int color,int rim,float shine) {
            float cx=0,cy=0,area=0;int count=points.length;
            for(int i=0;i<count;i++){cx+=points[i][0];cy+=points[i][1];float[] q=points[(i+1)%count];area+=points[i][0]*q[1]-q[0]*points[i][1];}cx/=count;cy/=count;
            for(int i=0;i<count;i++) {
                int a=area>0?i:count-1-i,b=area>0?(i+1)%count:(count-2-i+count)%count;
                float[] p=points[a],q=points[b],ip={cx+(p[0]-cx)*.88f,cy+(p[1]-cy)*.88f,z+depth},iq={cx+(q[0]-cx)*.88f,cy+(q[1]-cy)*.88f,z+depth};
                tri(new float[]{cx,cy,z+depth},ip,iq,color,shine);
                quad(new float[]{p[0],p[1],z},new float[]{q[0],q[1],z},iq,ip,rim,shine);
                quad(new float[]{p[0],p[1],z-depth*.45f},new float[]{q[0],q[1],z-depth*.45f},new float[]{q[0],q[1],z},new float[]{p[0],p[1],z},rim,shine);
                tri(new float[]{cx,cy,z-depth*.45f},new float[]{q[0],q[1],z-depth*.45f},new float[]{p[0],p[1],z-depth*.45f},color,shine);
            }
        }
        void append(RenderMesh mesh) {
            int count=mesh.vertices*10;
            if(size+count>values.length)values=Arrays.copyOf(values,Math.max(values.length*2,size+count));
            for(int i=0;i<count;i++)values[size++]=mesh.data.get(i);
        }
        RenderMesh build(){
            // Keep triangle winding consistent with supplied smooth normals, including glTF export.
            for(int i=0;i+30<=size;i+=30) {
                float ux=values[i+10]-values[i],uy=values[i+11]-values[i+1],uz=values[i+12]-values[i+2];
                float vx=values[i+20]-values[i],vy=values[i+21]-values[i+1],vz=values[i+22]-values[i+2];
                float dot=(uy*vz-uz*vy)*(values[i+3]+values[i+13]+values[i+23])+(uz*vx-ux*vz)*(values[i+4]+values[i+14]+values[i+24])+(ux*vy-uy*vx)*(values[i+5]+values[i+15]+values[i+25]);
                if(dot<0)for(int j=0;j<10;j++){float value=values[i+10+j];values[i+10+j]=values[i+20+j];values[i+20+j]=value;}
            }
            return new RenderMesh(values,size);
        }
    }
}
