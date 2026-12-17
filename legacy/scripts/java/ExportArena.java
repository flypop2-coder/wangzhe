package com.originalmoba;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Converts the existing arena meshes to standard glTF for the shared renderer. */
public final class ExportArena {
    static float linear(float c){return c<=.04045f?c/12.92f:(float)Math.pow((c+.055f)/1.055f,2.4);}
    static String vector(float[] values){StringBuilder s=new StringBuilder("[");for(float v:values){if(s.length()>1)s.append(',');s.append(v);}return s.append(']').toString();}
    static int material(float value){return value< -2.5f?4:value< -1.5f?3:value<0?2:value>.54f?1:0;}
    static void export(String name,RenderMesh mesh,Path destination)throws Exception{
        Map<Integer,List<Integer>> groups=new LinkedHashMap<>();
        boolean particle=name.equals("particle");
        for(int v=0;v<mesh.vertices;v+=3)groups.computeIfAbsent(particle?2:material(mesh.data.get(v*10+9)),k->new ArrayList<>()).add(v);
        byte[] grass=groups.containsKey(3)?Files.readAllBytes(Path.of("android/app/src/main/assets/art/meadow-ground.png")):new byte[0];
        ByteBuffer binary=ByteBuffer.allocate(mesh.vertices*44+grass.length+4).order(ByteOrder.LITTLE_ENDIAN);
        List<String> views=new ArrayList<>(),accessors=new ArrayList<>(),primitives=new ArrayList<>();
        for(Map.Entry<Integer,List<Integer>> group:groups.entrySet()){
            int start=binary.position(),count=group.getValue().size()*3,view=views.size(),accessor=accessors.size();
            float[] min={Float.POSITIVE_INFINITY,Float.POSITIVE_INFINITY,Float.POSITIVE_INFINITY};
            float[] max={Float.NEGATIVE_INFINITY,Float.NEGATIVE_INFINITY,Float.NEGATIVE_INFINITY};
            for(int triangle:group.getValue())for(int corner=0;corner<3;corner++){
                int v=(triangle+corner)*10;
                for(int k=0;k<6;k++){float f=mesh.data.get(v+k);binary.putFloat(f);if(k<3){min[k]=Math.min(min[k],f);max[k]=Math.max(max[k],f);}}
                // The meadow group is textured; its legacy vertex tint would
                // darken the grass texture into mud, so it stays neutral.
                boolean meadow=group.getKey()==3&&!particle;
                for(int k=6;k<9;k++)binary.putFloat(meadow?1f:(particle?1:linear(mesh.data.get(v+k))));
                binary.putFloat(mesh.data.get(v)*.047f).putFloat(mesh.data.get(v+2)*.047f);
            }
            views.add("{\"buffer\":0,\"byteOffset\":"+start+",\"byteLength\":"+(count*44)+",\"byteStride\":44,\"target\":34962}");
            for(int k=0;k<4;k++)accessors.add("{\"bufferView\":"+view+",\"byteOffset\":"+(k==3?36:k*12)+",\"componentType\":5126,\"count\":"+count+",\"type\":\""+(k==3?"VEC2":"VEC3")+"\""+(k==0?",\"min\":"+vector(min)+",\"max\":"+vector(max):"")+"}");
            primitives.add("{\"attributes\":{\"POSITION\":"+accessor+",\"NORMAL\":"+(accessor+1)+",\"COLOR_0\":"+(accessor+2)+",\"TEXCOORD_0\":"+(accessor+3)+"},\"material\":"+group.getKey()+"}");
        }
        int grassView=views.size();
        if(grass.length>0){views.add("{\"buffer\":0,\"byteOffset\":"+binary.position()+",\"byteLength\":"+grass.length+"}");binary.put(grass);}
        while(binary.position()%4!=0)binary.put((byte)0);
        boolean blended=name.equals("selection")||name.equals("shadow")||particle;
        String[] mats={
            "{\"name\":\"Matte\",\"doubleSided\":true,\"pbrMetallicRoughness\":{\"metallicFactor\":0,\"roughnessFactor\":0.85}}",
            "{\"name\":\"Polished\",\"doubleSided\":true,\"pbrMetallicRoughness\":{\"metallicFactor\":0.45,\"roughnessFactor\":0.35}}",
            "{\"name\":\"Luminous\",\"doubleSided\":true,"+(blended?"\"alphaMode\":\"BLEND\",":"")+"\"extensions\":{\"KHR_materials_unlit\":{}},\"pbrMetallicRoughness\":{\"metallicFactor\":0,\"roughnessFactor\":1}}",
            "{\"name\":\"Meadow\",\"doubleSided\":true,\"pbrMetallicRoughness\":{\"metallicFactor\":0,\"roughnessFactor\":0.95"+(grass.length>0?",\"baseColorTexture\":{\"index\":0}":"")+"}}",
            "{\"name\":\"River\",\"doubleSided\":true,\"pbrMetallicRoughness\":{\"metallicFactor\":0.35,\"roughnessFactor\":0.25}}"
        };
        String json="{\"asset\":{\"version\":\"2.0\",\"generator\":\"Existing ArenaArt geometry conversion\"},\"extras\":{\"source\":\"ArenaArt.java legacy environment\",\"artPolishPending\":true},\"extensionsUsed\":[\"KHR_materials_unlit\"],\"scene\":0,\"scenes\":[{\"nodes\":[0]}],\"nodes\":[{\"name\":\""+name+"\",\"mesh\":0}],\"meshes\":[{\"name\":\""+name+"\",\"primitives\":["+String.join(",",primitives)+"]}],\"materials\":["+String.join(",",mats)+"],\"buffers\":[{\"byteLength\":"+binary.position()+"}],\"bufferViews\":["+String.join(",",views)+"],\"accessors\":["+String.join(",",accessors)+"]"+(grass.length>0?",\"images\":[{\"bufferView\":"+grassView+",\"mimeType\":\"image/png\"}],\"samplers\":[{\"magFilter\":9729,\"minFilter\":9987,\"wrapS\":10497,\"wrapT\":10497}],\"textures\":[{\"source\":0,\"sampler\":0}]":"")+"}";
        byte[] utf=json.getBytes(StandardCharsets.UTF_8);int padded=(utf.length+3)&~3,total=28+padded+binary.position();
        ByteBuffer glb=ByteBuffer.allocate(total).order(ByteOrder.LITTLE_ENDIAN);glb.putInt(0x46546c67).putInt(2).putInt(total).putInt(padded).putInt(0x4e4f534a).put(utf);
        while(glb.position()<20+padded)glb.put((byte)' ');
        glb.putInt(binary.position()).putInt(0x004e4942).put(binary.array(),0,binary.position());Files.write(destination.resolve(name+".glb"),glb.array());
        System.out.println(name+": "+mesh.vertices+" vertices, "+groups.size()+" materials");
    }
    public static void main(String[] args)throws Exception{
        Path destination=Path.of(args[0]);Files.createDirectories(destination);ArenaArt arena=new ArenaArt();
        boolean terrainOnly=args.length>1&&args[1].equals("--terrain-only");
        for(String authored:new String[]{"tower","core","road-a","road-b","road-junction","wall-module","wall-pillar"}){
            Path current=destination.resolve(authored+".glb");
            if(terrainOnly||!Files.exists(current))continue;
            byte[] bytes=Files.readAllBytes(current);
            if(bytes.length>=20){
                int length=ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).getInt(12);
                if(length>=0&&length<=bytes.length-20&&(authored.startsWith("road-")||authored.startsWith("wall-")||new String(bytes,20,length,StandardCharsets.UTF_8).contains("Blender graphical Edit Mode")))
                    throw new IllegalStateException("This folder contains the Blender-authored "+authored+". Use --terrain-only for ground and the corresponding Blender source exporter for this model.");
            }
        }
        arena.build(false,!terrainOnly,!terrainOnly);
        // Selective export cannot overwrite artist-authored models in this folder.
        if(terrainOnly){export("ground",arena.ground,destination);return;}
        export("ground",arena.ground,destination);export("river",arena.river,destination);export("tower",arena.tower,destination);export("core",arena.core,destination);export("crystal",arena.crystal,destination);export("minion",arena.minion,destination);export("beast",arena.beast,destination);
        export("particle",arena.crystal,destination);
        RenderMesh.Builder b=new RenderMesh.Builder();b.ring(0,0,0,0,1,0x0d2224,48);export("shadow",b.build(),destination);
        b=new RenderMesh.Builder();b.ring(0,0,0,.94f,1,0x72eeec,64);export("selection",b.build(),destination);
        b=new RenderMesh.Builder();b.box(0,0,0,1,1,1,0xffffff,-1);export("health",b.build(),destination);
    }
}
