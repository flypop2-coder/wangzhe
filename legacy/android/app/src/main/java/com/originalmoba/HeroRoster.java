package com.originalmoba;

/** Stable saved-game IDs and authored Blender assets for playable heroes. */
final class HeroRoster {
    static final String[] FILES={"lingxiao","yueli","chiyan","hanxin","liubang","xiaohe","xiangyu","qinshihuang"};
    static final String[] NAMES={"凌霄","月璃","赤焰","韩信","刘邦","萧何","项羽","秦始皇"};
    static final String[] TITLES={"苍穹剑卫","星月术师","烈羽龙将","国士兵仙","汉家雄主","谋国柱石","西楚霸王","千古一帝"};
    static final String[] ROLES={"战士 / 突进","法师 / 控场","战士 / 爆发","战士 / 突进","战士 / 守护","法师 / 控场","战士 / 爆发","法师 / 统御"};
    static final String[] LORE={
        "以剑为誓，守望云海之上的万家灯火。","星河流转之处，皆是她的领域。","长枪挑破夜幕，赤羽燃尽长空。",
        "银锋破阵，胸中自有万千兵势。","长剑开山河，赤帜聚四方。","执卷观大势，落子定乾坤。","山河为阵，霸王一怒震九霄。","玄衣临天下，金阙映山河。"};
    static final int[] ACCENTS={0xff6edfe3,0xffb6a0ff,0xffffaa70,0xff7ee4ee,0xffffbf75,0xff7ce4bd,0xffff7b53,0xffe9c15d};
    // 0: sword trail, 1: hand constellation, 2: weapon impact.
    static final int[] EFFECTS={0,1,2,0,0,1,2,1};
    static final int[] HEALTH={900,760,1150,940,1240,860,1480,1020};
    static final int[] ATTACK={78,64,88,84,76,66,96,74};
    static final float[] RANGE={8.4f,14f,9f,8.8f,8.2f,14f,9.2f,13f};
    static final float[] SPEED={12f,11.8f,10.8f,12.8f,10.9f,11.6f,10.3f,11.2f};
    static final float[] SHOWCASE_SCALE={1,1,1,1.06f,1,1,.92f,.94f};
    static final float[] MODEL_HEIGHT={1.7f,1.7f,1.8f,1.7f,1.81f,1.82f,2.08f,2.08f};
    static final String[][] SKILLS={
        {"破阵 · 位移","星域 · 控场","天陨 · 终结"}, {"月步 · 位移","星域 · 控场","天陨 · 终结"},
        {"烈羽 · 突进","炎域 · 控场","龙陨 · 终结"}, {"剑影 · 突进","兵势 · 控场","破阵 · 终结"},
        {"冲阵 · 突进","汉域 · 控场","汉威 · 终结"}, {"轻步 · 位移","经纬 · 控场","谋断 · 终结"},
        {"冲锋 · 突进","霸域 · 控场","破军 · 终结"}, {"巡天 · 位移","帝域 · 控场","归一 · 终结"}};
    static final int COUNT=FILES.length;
    static int normalize(int hero){return hero>=0&&hero<COUNT?hero:0;}
    static int matchHero(int selected,int entityId){return entityId==1?normalize(selected):(normalize(selected)+Math.floorMod(entityId-1,3))%COUNT;}
    static int[] matchHeroes(int selected){int first=normalize(selected);return new int[]{first,(first+1)%COUNT,(first+2)%COUNT};}
    static String stats(int hero){return "生命 "+HEALTH[hero]+"   攻击 "+ATTACK[hero]+"   射程 "+RANGE[hero];}
    private HeroRoster(){}
}
