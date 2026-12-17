package com.originalmoba;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Exports the exact native hero geometry and articulated walk cycles as editable glTF 2.0 assets. */
public final class ExportHeroes {
    static String vector(float[] v){StringBuilder s=new StringBuilder("[");for(float value:v){if(s.length()>1)s.append(',');s.append(Float.toString(value));}return s.append(']').toString();}
    static void export(int hero,Path path)throws Exception {
        HeroModels h;
        try(java.io.InputStream in=Files.newInputStream(Path.of("android/app/src/main/assets/models/face-"+FaceAsset.FILES[hero]+".mesh"))){h=new HeroModels(hero,false,FaceAsset.read(in));}
        RenderMesh[] meshes={h.body,h.leftArm,h.rightArm,h.leftLeg,h.rightLeg,h.cape};
        String[] names={"Cuirass_Head_Hair","Left_Arm","Right_Arm_Weapon","Left_Leg","Right_Leg","Cape"};
        int bytes=0;for(RenderMesh m:meshes)bytes+=m.vertices*40;
        ByteBuffer binary=ByteBuffer.allocate(bytes+9*4+4*9*16).order(ByteOrder.LITTLE_ENDIAN);
        List<String> views=new ArrayList<>(),accessors=new ArrayList<>(),meshJson=new ArrayList<>();
        for(int i=0;i<meshes.length;i++){
            RenderMesh m=meshes[i];int offset=binary.position();
            float[] min={Float.POSITIVE_INFINITY,Float.POSITIVE_INFINITY,Float.POSITIVE_INFINITY},max={Float.NEGATIVE_INFINITY,Float.NEGATIVE_INFINITY,Float.NEGATIVE_INFINITY};
            for(int j=0;j<m.vertices;j++)for(int k=0;k<10;k++){float f=m.data.get(j*10+k);binary.putFloat(f);if(k<3){min[k]=Math.min(min[k],f);max[k]=Math.max(max[k],f);}}
            views.add("{\"buffer\":0,\"byteOffset\":"+offset+",\"byteLength\":"+(m.vertices*40)+",\"byteStride\":40,\"target\":34962}");
            for(int k=0;k<3;k++)accessors.add("{\"bufferView\":"+i+",\"byteOffset\":"+(k*12)+",\"componentType\":5126,\"count\":"+m.vertices+",\"type\":\"VEC3\""+(k==0?",\"min\":"+vector(min)+",\"max\":"+vector(max):"")+"}");
            meshJson.add("{\"name\":\""+names[i]+"\",\"primitives\":[{\"attributes\":{\"POSITION\":"+(i*3)+",\"NORMAL\":"+(i*3+1)+",\"COLOR_0\":"+(i*3+2)+"},\"material\":0}]}");
        }
        views.add("{\"buffer\":0,\"byteOffset\":"+binary.position()+",\"byteLength\":36}");for(int i=0;i<9;i++)binary.putFloat(i/8f);
        accessors.add("{\"bufferView\":6,\"componentType\":5126,\"count\":9,\"type\":\"SCALAR\",\"min\":[0],\"max\":[1]}");
        List<String> samplers=new ArrayList<>(),channels=new ArrayList<>();
        for(int limb=0;limb<4;limb++) {
            views.add("{\"buffer\":0,\"byteOffset\":"+binary.position()+",\"byteLength\":144}");
            for(int i=0;i<9;i++) {
                float angle=(float)Math.sin(i*Math.PI/4)*(limb%2==0?1:-1)*.43f,rz=limb<2?(limb==0?-.122f:.122f):0;
                float sx=(float)Math.sin(angle/2),cx=(float)Math.cos(angle/2),sz=(float)Math.sin(rz/2),cz=(float)Math.cos(rz/2);
                binary.putFloat(sx*cz).putFloat(-sx*sz).putFloat(cx*sz).putFloat(cx*cz);
            }
            accessors.add("{\"bufferView\":"+(7+limb)+",\"componentType\":5126,\"count\":9,\"type\":\"VEC4\"}");
            samplers.add("{\"input\":18,\"output\":"+(19+limb)+",\"interpolation\":\"LINEAR\"}");channels.add("{\"sampler\":"+limb+",\"target\":{\"node\":"+(2+limb)+",\"path\":\"rotation\"}}");
        }
        float widthScale=hero==1?.86f:hero==2?1.06f:1;
        String nodes="[{\"name\":\""+HeroModels.NAMES[hero]+"\",\"scale\":["+(.29f*widthScale)+",0.29,0.29],\"children\":[1,2,3,4,5,6]},"
            +"{\"name\":\"Body\",\"mesh\":0},"
            +"{\"name\":\"LeftShoulder\",\"mesh\":1,\"translation\":[-1.03,5.05,0]},"
            +"{\"name\":\"RightShoulder\",\"mesh\":2,\"translation\":[1.03,5.05,0]},"
            +"{\"name\":\"LeftHip\",\"mesh\":3,\"translation\":[-0.37,3,0]},"
            +"{\"name\":\"RightHip\",\"mesh\":4,\"translation\":[0.37,3,0]},"
            +"{\"name\":\"Cape\",\"mesh\":5}]";
        String json="{\"asset\":{\"version\":\"2.0\",\"generator\":\"Celestial Arena native hero exporter\"},\"scene\":0,\"scenes\":[{\"nodes\":[0]}],\"nodes\":"+nodes+",\"meshes\":["+String.join(",",meshJson)+"],\"materials\":[{\"name\":\"Vertex_Painted_Armor\",\"doubleSided\":true,\"pbrMetallicRoughness\":{\"metallicFactor\":0.25,\"roughnessFactor\":0.45}}],\"buffers\":[{\"byteLength\":"+binary.position()+"}],\"bufferViews\":["+String.join(",",views)+"],\"accessors\":["+String.join(",",accessors)+"],\"animations\":[{\"name\":\"Walk\",\"samplers\":["+String.join(",",samplers)+"],\"channels\":["+String.join(",",channels)+"]}]}";
        byte[] utf=json.getBytes(StandardCharsets.UTF_8);int padded=(utf.length+3)&~3,total=12+8+padded+8+binary.position();ByteBuffer glb=ByteBuffer.allocate(total).order(ByteOrder.LITTLE_ENDIAN);
        glb.putInt(0x46546c67).putInt(2).putInt(total).putInt(padded).putInt(0x4e4f534a).put(utf);while(glb.position()<20+padded)glb.put((byte)' ');
        glb.putInt(binary.position()).putInt(0x004e4942).put(binary.array(),0,binary.position());Files.write(path,glb.array());
        System.out.println(path+": "+(bytes/40)+" vertices, 6 mesh parts, articulated walk animation");
    }
    public static void main(String[] args)throws Exception {Path folder=Path.of(args[0]);Files.createDirectories(folder);String[] files={"lingxiao.glb","yueli.glb","chiyan.glb"};for(int i=0;i<3;i++)export(i,folder.resolve(files[i]));}
}
