package com.originalmoba;

/** Local cosmetics purchased with earned game gold. */
final class CollectionItem {
    static final CollectionItem[] ALL={
        new CollectionItem("frame_cloud","云海青玉","头像框",300,0xff73d9d0,"青玉与云纹围绕头像，装配后显示在大厅和个人主页。"),
        new CollectionItem("frame_ember","赤羽流金","头像框",480,0xffffaa76,"暖金边框与赤羽徽记，适合钟爱冲锋的旅人。"),
        new CollectionItem("frame_imperial","玄金帝阙","头像框",800,0xffe1bf73,"深色金边的珍藏头像框，突出你的个人名片。"),
        new CollectionItem("title_sword","剑指云海","称号",360,0xff8fcee9,"装配后，在大厅和个人主页中展示「剑指云海」。"),
        new CollectionItem("title_wind","御风行者","称号",480,0xffa5ddbb,"装配后，在大厅和个人主页中展示「御风行者」。"),
        new CollectionItem("title_stars","星河旅人","称号",320,0xffb8a8ed,"装配后，在大厅和个人主页中展示「星河旅人」。")
    };
    final String id,name,category,description;final int price,color;
    CollectionItem(String id,String name,String category,int price,int color,String description){this.id=id;this.name=name;this.category=category;this.price=price;this.color=color;this.description=description;}
    static CollectionItem find(String id){for(CollectionItem item:ALL)if(item.id.equals(id))return item;return null;}
    boolean frame(){return id.startsWith("frame_");}
}
