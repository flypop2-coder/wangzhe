package com.originalmoba;

public final class MobaRenderer implements AutoCloseable {
    public static final int ACTION_ATTACK = 1;
    public static final int ACTION_DASH = 2;
    public static final int ACTION_FIELD = 3;
    public static final int ACTION_ULT = 4;
    public static final int ACTION_RECOVER = 5;
    public static final int ACTION_RECALL = 6;
    public static final int ACTION_BUY_BLADE = 7;
    public static final int ACTION_BUY_ARMOR = 8;
    public static final int ACTION_BUY_BOOTS = 9;

    private static final int SNAPSHOT_CAPACITY = 192 * NativeGame.nativeSnapshotStride();
    private static final float WORLD_HALF = 112f;
    // Keep aligned with Web visionRuntimeConfig.bushRevealRadius until runtime config is shared with Android.
    private static final float BUSH_REVEAL_RADIUS = 18f;

    private final NativeGame game = new NativeGame();
    private final float[] snapshot = new float[SNAPSHOT_CAPACITY];
    private final float[] sharedSnapshot = new float[SNAPSHOT_CAPACITY];
    private final float[] events = new float[128 * 9];
    private final float[] effectX = new float[64];
    private final float[] effectZ = new float[64];
    private final float[] effectRadius = new float[64];
    private final float[] effectR = new float[64];
    private final float[] effectG = new float[64];
    private final float[] effectB = new float[64];
    private final float[] effectLife = new float[64];
    private final String[] combatLog = new String[8];
    private final String[] keyTimeline = new String[8];
    private int effectCursor;
    private int combatLogSize;
    private int keyTimelineSize;
    private FilamentBattleScene graphics;
    /** Debug switch that hides the sky backdrop, used to isolate render issues. */
    boolean noSky;
    private float aspect = 2.22f;
    private final float[] lastX = new float[2048], lastZ = new float[2048], facing = new float[2048];
    // Per-entity hit flash: the model briefly brightens when it takes damage.
    private final float[] lastHp = new float[2048];
    private final float[] hitFlash = new float[2048];
    private final boolean[] hpSeen = new boolean[2048];
    private final boolean[] actorSeen = new boolean[2048];
    private int selectedHero;
    public void selectHero(int hero) {
        selectedHero = HeroRoster.normalize(hero);
        for(int id=1;id<=10;id++)game.configureHero(id,HeroRoster.matchHero(selectedHero,id));
    }
    int[] heroesForMatch(){return HeroRoster.matchHeroes(selectedHero);}

    private long lastFrameNanos;
    private long fpsWindowNanos;
    private int fpsFrames;
    private int fps;
    private volatile boolean running = true;
    private float inputX;
    private float inputZ;
    private float noticeTimer;
    private float matchTimeSeconds;
    private float playerX = -106f;
    private float playerZ = 106f;
    private float playerMoveSpeed=HeroRoster.SPEED[0];
    private volatile float[] cameraPreview;
    private float cameraX=-106f,cameraZ=106f;
    private String noticeText = "";
    private volatile int pendingAction;
    private volatile int pendingDebugObjective;
    private volatile int pendingDebugRespawn;
    private volatile boolean debugRespawnHold;
    private volatile int debugWinnerCode;
    private volatile String statusText = "Original MOBA · Rust Core";
    private volatile String combatTempoHint = "等待关键事件";
    private volatile String combatLogText = "战斗日志\n节奏提示 等待关键事件\nRust Core 已启动";
    private volatile int sharedSnapshotUsed;
    private volatile int lastSnapshotEntityCount;
    private volatile int lastDrainedEventCount;
    private volatile int killEventCount;
    private volatile int objectiveEventCount;
    private volatile int economyEventCount;
    private volatile int skillEventCount;
    private volatile int blockedSkillEventCount;
    private volatile int recallEventCount;
    private volatile int recoverEventCount;
    private volatile int playerDeathReviewCount;
    private volatile int playerRespawnReviewCount;
    private volatile int destroyedTowerCount;
    private volatile int destroyedCoreCount;
    private volatile int localPlayerItemValue;
    private volatile int locallyLoggedBuyItem = -1;
    private volatile int combatTempoPriority;
    private volatile String pinnedEconomyLine;
    private volatile String pinnedObjectiveLine;
    private volatile String pinnedSurvivalLine;
    private volatile String pinnedSustainLine;
    private volatile String lastSkillLine;
    private volatile String lastBlockedSkillLine;
    private volatile String lastSurvivalLine;
    private volatile String lastSustainLine;
    private int profFrames;
    private boolean playerLifecycleInitialized;
    private boolean playerWasAlive;
    private boolean playerWasRespawning;
    private final HeroHud heroHud = new HeroHud();

    public MobaRenderer(android.content.Context context) {
        game.setPlayerControlled(1, true);
    }

    void previewCamera(float x,float z){cameraPreview=new float[]{Math.max(-107,Math.min(107,x)),Math.max(-107,Math.min(107,z))};}
    void followPlayerCamera(){cameraPreview=null;}

    public synchronized void setInput(float x, float z) {
        inputX = x;
        inputZ = z;
    }

    public void requestAction(int action) {
        pendingAction = action;
    }

    public void setDebugWinner(String winner) {
        int previous = debugWinnerCode;
        if ("blue".equalsIgnoreCase(winner)) debugWinnerCode = 1;
        else if ("red".equalsIgnoreCase(winner)) debugWinnerCode = 2;
        else debugWinnerCode = 0;
        if (debugWinnerCode != 0 && debugWinnerCode != previous) objectiveEventCount++;
        if (debugWinnerCode == 1) pushKeyCombatLog("调试结算 蓝方胜利");
        else if (debugWinnerCode == 2) pushKeyCombatLog("调试结算 红方胜利");
    }

    public void requestDebugObjective(String objective) {
        if ("tower".equalsIgnoreCase(objective)) pendingDebugObjective = 1;
        else if ("core".equalsIgnoreCase(objective)) pendingDebugObjective = 2;
    }

    public void requestDebugRespawn(String mode) {
        if ("player".equalsIgnoreCase(mode)) pendingDebugRespawn = 1;
        else if ("resume".equalsIgnoreCase(mode)) {
            debugRespawnHold = false;
        }
    }

    public void requestDebugBlockedSkill(String skill) {
        if ("dash".equalsIgnoreCase(skill) || "位移".equals(skill)) {
            recordBlockedSkillEvent("位移");
            setNotice("技能不可用或无目标");
        } else if ("field".equalsIgnoreCase(skill) || "领域".equals(skill)) {
            recordBlockedSkillEvent("领域");
            setNotice("技能不可用或无目标");
        } else if ("ultimate".equalsIgnoreCase(skill) || "ult".equalsIgnoreCase(skill) || "终结".equals(skill)) {
            recordBlockedSkillEvent("终结");
            setNotice("技能不可用或无目标");
        }
    }

    public String statusText() {
        return statusText;
    }

    public String combatLogText() {
        return combatLogText;
    }

    public String resultTempoText() {
        return "节奏解读 " + combatTempoHint;
    }

    public synchronized String resultTimelineText() {
        if (keyTimelineSize == 0) return "关键战报\n暂无关键事件";
        StringBuilder builder = new StringBuilder("关键战报");
        String pinnedEconomy = pinnedEconomyLine != null ? pinnedEconomyLine : latestTimelinePrefix("购买 ");
        String pinnedObjective = pinnedObjectiveLine != null ? pinnedObjectiveLine : latestObjectiveTimelineLine();
        String pinnedSurvival = pinnedSurvivalLine != null ? pinnedSurvivalLine : latestSurvivalTimelineLine();
        String pinnedSustain = pinnedSustainLine != null ? pinnedSustainLine : latestSustainTimelineLine();
        int written = 0;
        if (pinnedEconomy != null) {
            builder.append('\n').append(pinnedEconomy);
            written++;
        }
        if (pinnedObjective != null && !pinnedObjective.equals(pinnedEconomy)) {
            builder.append('\n').append(pinnedObjective);
            written++;
        }
        if (pinnedSurvival != null && !pinnedSurvival.equals(pinnedEconomy) && !pinnedSurvival.equals(pinnedObjective)) {
            builder.append('\n').append(pinnedSurvival);
            written++;
        }
        if (pinnedSustain != null && !pinnedSustain.equals(pinnedEconomy) && !pinnedSustain.equals(pinnedObjective) && !pinnedSustain.equals(pinnedSurvival)) {
            builder.append('\n').append(pinnedSustain);
            written++;
        }
        for (int i = 0; i < keyTimelineSize && written < 5; i++) {
            if (keyTimeline[i].equals(pinnedEconomy) || keyTimeline[i].equals(pinnedObjective) || keyTimeline[i].equals(pinnedSurvival) || keyTimeline[i].equals(pinnedSustain)) continue;
            builder.append('\n').append(keyTimeline[i]);
            written++;
        }
        return builder.toString();
    }

    private String latestTimelinePrefix(String prefix) {
        for (int i = 0; i < keyTimelineSize; i++) {
            if (keyTimeline[i].startsWith(prefix)) return keyTimeline[i];
        }
        return null;
    }

    private String latestObjectiveTimelineLine() {
        for (int i = 0; i < keyTimelineSize; i++) {
            if (keyTimeline[i].startsWith("防御塔摧毁 ") || keyTimeline[i].startsWith("核心摧毁 ")) return keyTimeline[i];
        }
        return null;
    }

    private String latestSustainTimelineLine() {
        for (int i = 0; i < keyTimelineSize; i++) {
            if (keyTimeline[i].equals("回城完成") || keyTimeline[i].equals("恢复完成")) return keyTimeline[i];
        }
        return null;
    }

    private String latestSurvivalTimelineLine() {
        for (int i = 0; i < keyTimelineSize; i++) {
            if (keyTimeline[i].equals("阵亡 我方英雄") || keyTimeline[i].equals("复活完成")) return keyTimeline[i];
        }
        return null;
    }

    public String resultEventSummaryText() {
        return "关键事件 击杀 " + killEventCount + " · 目标 " + objectiveEventCount + " · 经济 " + economyEventCount;
    }

    public String resultObjectiveSummaryText() {
        return "目标复盘 防御塔 " + destroyedTowerCount + " · 核心 " + destroyedCoreCount;
    }

    public String resultSkillSummaryText() {
        String latest = lastSkillLine != null ? " · 最近 " + lastSkillLine : "";
        return "技能复盘 释放 " + skillEventCount + latest;
    }

    public String resultSkillRhythmText() {
        String latest = lastBlockedSkillLine != null ? " · 最近受阻 " + lastBlockedSkillLine : "";
        return "技能节奏 成功 " + skillEventCount + " · 受阻 " + blockedSkillEventCount + latest;
    }

    public String resultSustainSummaryText() {
        String latest = lastSustainLine != null ? " · 最近 " + lastSustainLine : "";
        return "续航复盘 回城 " + recallEventCount + " · 恢复 " + recoverEventCount + latest;
    }

    public String resultSurvivalSummaryText() {
        String latest = lastSurvivalLine != null ? " · 最近 " + lastSurvivalLine : "";
        return "生存复盘 阵亡 " + playerDeathReviewCount + " · 复活 " + playerRespawnReviewCount + latest;
    }

    public synchronized ReviewSignals reviewSignals() {
        return new ReviewSignals(this);
    }

    public synchronized int copySnapshot(float[] out) {
        int count = Math.min(sharedSnapshotUsed, out.length);
        System.arraycopy(sharedSnapshot, 0, out, 0, count);
        return count;
    }

    public synchronized HeroHud heroHud() {
        return new HeroHud(heroHud);
    }

    public void resume() {
        running = true;
        lastFrameNanos = 0;
    }

    public void pause() {
        running = false;
    }

    void attachScene(FilamentBattleScene scene) { graphics=scene; }

    void surfaceSize(int width,int height) { aspect=width/(float)Math.max(1,height); }

    void frame() {
        float dt = frameDt();
        if (running && !debugRespawnHold && winnerCode()==0) {
            if (winnerCode() == 0) matchTimeSeconds += dt;
            float x;
            float z;
            synchronized (this) {
                x = inputX;
                z = inputZ;
            }
            if (heroHud.alive && (x != 0f || z != 0f)) {
                float speed = playerMoveSpeed;
                game.moveEntity(1, x * speed * dt, z * speed * dt);
            }
            processPendingAction(x, z);
            processPendingDebugObjective();
            processPendingDebugRespawn();
            if (!debugRespawnHold) game.tick(dt);
            updateEffects(dt);
            consumeEvents();
            noticeTimer = Math.max(0f, noticeTimer - dt);
        }

        int used = game.writeSnapshot(snapshot);
        int winner = winnerCode();
        int snapshotEntityCount = strideSafeCount(used, NativeGame.nativeSnapshotStride());
        synchronized (this) {
            sharedSnapshotUsed = Math.min(used, sharedSnapshot.length);
            System.arraycopy(snapshot, 0, sharedSnapshot, 0, sharedSnapshotUsed);
            lastSnapshotEntityCount = snapshotEntityCount;
            heroHud.winnerCode = winner;
            heroHud.matchTimeSeconds = matchTimeSeconds;
            heroHud.blueKills = game.blueKills();
            heroHud.redKills = game.redKills();
            heroHud.fps = fps;
            heroHud.entityCount = game.entityCount();
            heroHud.snapshotCount = lastSnapshotEntityCount;
            heroHud.eventCount = lastDrainedEventCount;
            heroHud.timelineCount = keyTimelineSize;
        }
        int stride = NativeGame.nativeSnapshotStride();
        float heroX = -106f;
        float heroZ = 106f;
        for (int i = 0; i + stride <= used; i += stride) {
            if ((int) snapshot[i] == 1) {
                heroX = snapshot[i + 10];
                heroZ = snapshot[i + 11];
                synchronized (this) {
                    heroHud.gold = snapshot[i + 5];
                    heroHud.items = snapshot[i + 9];
                    heroHud.itemValue = localPlayerItemValue;
                    heroHud.hp = snapshot[i + 3];
                    heroHud.maxHp = snapshot[i + 4];
                    heroHud.kills = snapshot[i + 6];
                    heroHud.deaths = snapshot[i + 7];
                    heroHud.assists = snapshot[i + 8];
                    heroHud.x = snapshot[i + 10];
                    heroHud.z = snapshot[i + 11];
                    heroHud.attackCooldown = snapshot[i + 17];
                    heroHud.dashCooldown = snapshot[i + 18];
                    heroHud.fieldCooldown = snapshot[i + 19];
                    heroHud.ultCooldown = snapshot[i + 20];
                    heroHud.level = (int) snapshot[i + 21];
                    heroHud.xp = stride > 22 ? snapshot[i + 22] : 0f;
                    heroHud.xpNext = stride > 23 ? snapshot[i + 23] : 1f;
                    heroHud.blueBuffTimer = stride > 13 ? snapshot[i + 13] : 0f;
                    heroHud.redBuffTimer = stride > 14 ? snapshot[i + 14] : 0f;
                    heroHud.energy = snapshot[i + 15];
                    heroHud.maxEnergy = snapshot[i + 16];
                    heroHud.state = (int) snapshot[i + 12];
                    heroHud.respawnTimer = snapshot[i + 24];
                    heroHud.damageDealt = stride > 25 ? snapshot[i + 25] : 0f;
                    heroHud.damageTaken = stride > 26 ? snapshot[i + 26] : 0f;
                    playerMoveSpeed = stride > 29 ? snapshot[i + 29] : HeroRoster.SPEED[selectedHero];
                    heroHud.alive = snapshot[i + 3] > 0f && heroHud.state != 4 && heroHud.state != 5;
                    updatePlayerLifecycleReview(heroHud.alive, heroHud.state == 5 || heroHud.respawnTimer > 0f);
                }
                break;
            }
        }
        playerX = heroX;
        playerZ = heroZ;

        float[] preview=cameraPreview;cameraX=preview==null?heroX:preview[0];cameraZ=preview==null?heroZ:preview[1];
        // A shallower pitch and a wider lens put the horizon inside the
        // frustum, so the sky dome, the far ridge and the cloud ring are
        // actually visible above the battlefield.
        graphics.camera(cameraX, 40f, cameraZ + 46f, cameraX, 13f, cameraZ - 24f, 56f, aspect, .45f);
        long t0=System.nanoTime();
        graphics.begin();
        long t1=System.nanoTime();


        long t2=System.nanoTime();
        // The horizon backdrop is drawn first so everything else sits in front.
        graphics.at("ground", 0, 0, 0, 1, 1, 1, 0, 0xffffff, 1);
        graphics.at("river", 0, 0, 0, 1, 1, 1, 0, 0xffffff, 1);
        if(!noSky)graphics.backdrop(cameraX,cameraZ,matchTimeSeconds);
        ArenaArchitecture.draw(graphics,cameraX,cameraZ);
        long t3=System.nanoTime();
        ArenaNature.draw(graphics,cameraX,cameraZ);
        long t4=System.nanoTime();
        for (int i = 0; i + stride <= used; i += stride) drawDetailedEntity(i, dt);
        if (heroHud.alive) graphics.at("selection", heroX, .63f, heroZ, 2.5f, 1, 2.5f, 0, 0xffffff, .8f);
        for (int i = 0; i < effectLife.length; i++) {
            if (effectLife[i] <= 0f) continue;
            float life = effectLife[i];
            float age = 1f - life;                 // 0 at spawn, 1 at the end
            float r = effectRadius[i] * (1.1f - life * .5f);
            int tint = 0xff000000 | ((int)(effectR[i]*255)<<16) | ((int)(effectG[i]*255)<<8) | (int)(effectB[i]*255);
            // Shockwave ring: expands and thins as it dies.
            float ringAlpha = Math.min(.95f, life * 2.2f);
            graphics.at("selection", effectX[i], .69f, effectZ[i], r, 1, r, matchTimeSeconds*35, tint, ringAlpha);
            // A second, slower ring reads as a lingering shockwave.
            graphics.at("selection", effectX[i], .66f, effectZ[i], r * .62f, 1, r * .62f, -matchTimeSeconds*24, tint, ringAlpha * .55f);
            // Counter-rotating rune band on the ground.
            graphics.at("effect-runes", effectX[i], .70f, effectZ[i], r * .9f, 1, r * .9f, matchTimeSeconds*55, tint, ringAlpha * .45f);
            // Rising sparks that arc outward and fade.
            for (int j=0;j<9;j++) {
                float angle=j*0.6981f+matchTimeSeconds*1.6f+i;
                float spread=r*(.45f+age*.75f);
                float lift=.35f+age*2.6f;
                graphics.at("fx-particle", effectX[i]+(float)Math.cos(angle)*spread, lift, effectZ[i]+(float)Math.sin(angle)*spread,
                    .075f*(1f-age*.5f), .22f*(1f-age*.5f), .075f*(1f-age*.5f), 0, tint, Math.min(1,life*2.4f));
            }
            // Central flash that pops on the first frames of the impact.
            float flash = Math.max(0f, 1f - age * 4.5f);
            if (flash > 0f) {
                graphics.at("fx-particle", effectX[i], .55f + age * 1.1f, effectZ[i],
                    .35f + age * .9f, .35f + age * .9f, .35f + age * .9f, matchTimeSeconds*40, 0xffffffff, flash * .95f);
                graphics.at("fx-particle", effectX[i], .5f, effectZ[i],
                    r * .5f, .06f, r * .5f, matchTimeSeconds*40, tint, flash * .8f);
            }
        }
        long t5=System.nanoTime();
        graphics.end();
        long t6=System.nanoTime();
        statusText = heroStatus(used, stride);
        profFrames++;
        if(profFrames%60==0)android.util.Log.i("MobaProfile","begin="+(t1-t0)/1000+" beginAt="+(t2-t1)/1000+" arch="+(t3-t2)/1000+" nature="+(t4-t3)/1000+" ents="+(t5-t4)/1000+" end="+(t6-t5)/1000+" snap="+(t2-t0)/1000+" us");
    }

    private String heroStatus(int used, int stride) {
        String match = winnerCode() == 1 ? " 蓝方胜利" : winnerCode() == 2 ? " 红方胜利" : "";
        for (int i = 0; i + stride <= used; i += stride) {
            if ((int) snapshot[i] == 1) {
                String notice = noticeTimer > 0f && !noticeText.isEmpty() ? "  " + noticeText : "";
                String respawn = snapshot[i + 24] > 0f ? "  复活 " + one(snapshot[i + 24]) : "";
                return "FPS " + fps
                        + "  实体 " + game.entityCount()
                        + "  调试 快照 " + lastSnapshotEntityCount + " 事件 " + lastDrainedEventCount + " 战报 " + keyTimelineSize
                        + "  续航 " + recallEventCount + "/" + recoverEventCount
                        + "  Lv." + (int) snapshot[i + 21]
                        + "  金币 " + (int) snapshot[i + 5]
                        + "  装备 " + (int) snapshot[i + 9]
                        + "  HP " + (int) snapshot[i + 3] + "/" + (int) snapshot[i + 4]
                        + "  能量 " + (int) snapshot[i + 15] + "/" + (int) snapshot[i + 16]
                        + "  增益 红" + one(stride > 14 ? snapshot[i + 14] : 0f) + "/蓝" + one(stride > 13 ? snapshot[i + 13] : 0f)
                        + "  CD " + one(snapshot[i + 18]) + "/" + one(snapshot[i + 19]) + "/" + one(snapshot[i + 20])
                        + "  击杀 " + game.blueKills() + "/" + game.redKills()
                        + match
                        + respawn
                        + notice;
            }
        }
        return "FPS " + fps
                + "  实体 " + game.entityCount()
                + "  调试 快照 " + lastSnapshotEntityCount + " 事件 " + lastDrainedEventCount + " 战报 " + keyTimelineSize
                + "  续航 " + recallEventCount + "/" + recoverEventCount
                + "  蓝/红 " + game.blueKills() + "/" + game.redKills() + match;
    }

    private int strideSafeCount(int used, int stride) {
        return stride > 0 ? used / stride : 0;
    }

    private int winnerCode() {
        return debugWinnerCode != 0 ? debugWinnerCode : game.winnerCode();
    }

    private String one(float value) {
        return String.valueOf(Math.round(value * 10f) / 10f);
    }

    private void consumeEvents() {
        int used = game.drainEvents(events);
        int stride = NativeGame.nativeEventStride();
        lastDrainedEventCount = strideSafeCount(used, stride);
        for (int i = 0; i + stride <= used; i += stride) {
            int kind = (int) events[i];
            int sourceId = (int) events[i + 1];
            int targetId = (int) events[i + 2];
            int damage = Math.round(events[i + 3]);
            boolean killed = events[i + 4] > 0f;
            float radius = Math.max(1.8f, events[i + 7]);
            if (kind == 1) addEffect(events[i + 5], events[i + 6], 1.8f, 0.35f, 0.85f, 1f);
            else if (kind == 2) {
                addEffect(events[i + 5], events[i + 6], radius, 1f, 0.22f, 0.18f);
                int targetKind = entityKind(targetId);
                if (killed && (targetKind == 2 || targetKind == 3)) {
                    recordObjectiveEvent(targetKind, (targetKind == 3 ? "核心摧毁 " : "防御塔摧毁 ") + label(sourceId) + " -> " + label(targetId));
                    continue;
                }
                if (killed && targetKind == 0) killEventCount++;
                if (killed || sourceId == 1 || targetId == 1) {
                    String line = (killed ? "击败 " : "伤害 ") + label(sourceId) + " -> " + label(targetId) + " " + damage;
                    if (killed) pushKeyCombatLog(line);
                    else pushCombatLog(line);
                }
            }
            else if (kind == 3) {
                addEffect(events[i + 5], events[i + 6], radius, 0.3f, 0.9f, 1f);
                if (sourceId == 1) recordSkillEvent("位移");
            }
            else if (kind == 4) {
                addEffect(events[i + 5], events[i + 6], radius, 1f, 0.82f, 0.22f);
                if (sourceId == 1) recordSkillEvent("领域");
            }
            else if (kind == 5) {
                addEffect(events[i + 5], events[i + 6], radius, 0.72f, 0.26f, 1f);
                if (sourceId == 1) recordSkillEvent("终结");
            }
            else if (kind == 6 || kind == 7 || kind == 8) {
                addEffect(events[i + 5], events[i + 6], radius, 0.25f, 1f, 0.45f);
                if (sourceId == 1) {
                    if (kind == 6) recordSustainEvent("回城", "回城完成");
                    else if (kind == 7) recordSustainEvent("恢复", "恢复完成");
                    else pushCombatLog("英雄升级");
                }
            }
            else if (kind == 9) {
                pushKeyCombatLog("核心摧毁，胜负已定");
            }
            else if (kind == 10) {
                int itemIndex = (int) events[i + 8];
                if (sourceId == 1 && locallyLoggedBuyItem == itemIndex) {
                    locallyLoggedBuyItem = -1;
                    addEffect(events[i + 5], events[i + 6], radius, 0.25f, 1f, 0.45f);
                    continue;
                }
                economyEventCount++;
                String itemName = itemName(itemIndex);
                if (sourceId == 1) {
                    localPlayerItemValue += damage;
                    pushEconomyCombatLog("购买 " + itemName + " 消耗 " + damage);
                }
                addEffect(events[i + 5], events[i + 6], radius, 0.25f, 1f, 0.45f);
            }
        }
    }

    private void processPendingDebugObjective() {
        int objective = pendingDebugObjective;
        if (objective == 0) return;
        pendingDebugObjective = 0;
        int targetId = firstEnemyStructureId(objective == 2);
        if (targetId == 0) {
            pushCombatLog("目标调试失败 未找到目标");
            return;
        }
        recordObjectiveEvent(objective == 2 ? 3 : 2, (objective == 2 ? "核心摧毁 " : "防御塔摧毁 ") + label(1) + " -> " + label(targetId));
        pushKeyCombatLog("目标调试触发 " + label(targetId));
    }

    private void processPendingDebugRespawn() {
        int mode = pendingDebugRespawn;
        if (mode == 0) return;
        pendingDebugRespawn = 0;
        int towerId = game.spawnStructure(1, playerX, playerZ, false, 8.0f, 1200.0f, 1.0f);
        if (towerId != 0 && game.basicAttack(towerId, 1)) {
            debugRespawnHold = true;
            pushKeyCombatLog("复活调试触发 " + label(1));
        } else {
            pushCombatLog("复活调试失败");
        }
    }

    private synchronized void pushKeyCombatLog(String line) {
        pushTimelineLine(line);
        pushCombatLog(line);
    }

    private synchronized void recordObjectiveEvent(int targetKind, String line) {
        objectiveEventCount++;
        if (targetKind == 3) destroyedCoreCount++;
        else destroyedTowerCount++;
        pinnedObjectiveLine = line;
        pushKeyCombatLog(line);
    }

    private synchronized void pushEconomyCombatLog(String line) {
        pinnedEconomyLine = line;
        pushKeyCombatLog(line);
    }

    private synchronized void recordSkillEvent(String skillName) {
        skillEventCount++;
        lastSkillLine = skillName;
        pushKeyCombatLog("释放 " + skillName);
    }

    private synchronized void recordBlockedSkillEvent(String skillName) {
        blockedSkillEventCount++;
        lastBlockedSkillLine = skillName;
        pushCombatLog("技能受阻 " + skillName);
    }

    private synchronized void recordSustainEvent(String sustainName, String line) {
        if ("回城".equals(sustainName)) recallEventCount++;
        else if ("恢复".equals(sustainName)) recoverEventCount++;
        lastSustainLine = sustainName;
        pinnedSustainLine = line;
        pushKeyCombatLog(line);
    }

    private synchronized void updatePlayerLifecycleReview(boolean alive, boolean respawning) {
        if (!playerLifecycleInitialized) {
            playerLifecycleInitialized = true;
            playerWasAlive = alive;
            playerWasRespawning = respawning;
            return;
        }
        if (respawning && !playerWasRespawning) {
            playerDeathReviewCount++;
            lastSurvivalLine = "阵亡";
            pinnedSurvivalLine = "阵亡 我方英雄";
            pushKeyCombatLog(pinnedSurvivalLine);
        } else if (alive && !playerWasAlive && playerWasRespawning) {
            playerRespawnReviewCount++;
            lastSurvivalLine = "复活";
            pinnedSurvivalLine = "复活完成";
            pushKeyCombatLog(pinnedSurvivalLine);
        }
        playerWasAlive = alive;
        playerWasRespawning = respawning;
    }

    private void pushTimelineLine(String line) {
        int limit = Math.min(keyTimeline.length - 1, keyTimelineSize);
        for (int i = limit; i > 0; i--) keyTimeline[i] = keyTimeline[i - 1];
        keyTimeline[0] = line;
        if (keyTimelineSize < keyTimeline.length) keyTimelineSize++;
    }

    private synchronized void pushCombatLog(String line) {
        int nextTempoPriority = tempoPriorityForLine(line);
        if (nextTempoPriority > combatTempoPriority || (nextTempoPriority >= 4 && nextTempoPriority == combatTempoPriority)) {
            combatTempoHint = tempoHintForLine(line);
            combatTempoPriority = nextTempoPriority;
        }
        int limit = Math.min(combatLog.length - 1, combatLogSize);
        for (int i = limit; i > 0; i--) combatLog[i] = combatLog[i - 1];
        combatLog[0] = line;
        if (combatLogSize < combatLog.length) combatLogSize++;
        StringBuilder builder = new StringBuilder("战斗日志\n节奏提示 ").append(combatTempoHint);
        for (int i = 0; i < combatLogSize; i++) {
            builder.append('\n').append(combatLog[i]);
        }
        combatLogText = builder.toString();
    }

    private int tempoPriorityForLine(String line) {
        if (line.startsWith("购买 ")) return 4;
        if (line.startsWith("技能受阻 ")) return 4;
        if (line.startsWith("复活")) return 4;
        if (line.startsWith("回城")) return 4;
        if (line.startsWith("恢复")) return 4;
        if (line.startsWith("目标调试触发 ")) return 4;
        if (line.startsWith("复活调试触发 ")) return 4;
        if (line.startsWith("核心摧毁 ") || line.startsWith("核心摧毁，")) return 3;
        if (line.startsWith("防御塔摧毁 ")) return 3;
        if (line.startsWith("释放 ")) return 3;
        if (line.startsWith("阵亡 ")) return 3;
        if (line.startsWith("英雄升级")) return 3;
        if (line.startsWith("击败 ") || line.startsWith("伤害 ")) return 1;
        return 2;
    }

    private String tempoHintForLine(String line) {
        if (line.startsWith("购买 ")) return "经济更新，装备成型后转线争目标";
        if (line.startsWith("防御塔摧毁 ")) return "目标突破，跟兵线扩大视野";
        if (line.startsWith("核心摧毁 ") || line.startsWith("核心摧毁，")) return "核心告破，复盘最后一波推进";
        if (line.startsWith("释放 ")) return "技能已释放，观察冷却后再接团";
        if (line.startsWith("技能受阻 ")) return "技能受阻，先调整站位和目标";
        if (line.startsWith("阵亡 ")) return "阵亡进入复活节奏，避免继续接团";
        if (line.startsWith("复活")) return "复活完成，先补状态再回正面";
        if (line.startsWith("回城")) return "回城补给，准备下一波推进";
        if (line.startsWith("恢复")) return "恢复已用，短时间可继续压线";
        if (line.startsWith("击败 ")) return "击杀产生人数差，可转目标";
        if (line.startsWith("伤害 ")) return "发生换血，关注血量和回补";
        if (line.startsWith("目标调试触发 ")) return "目标事件已记录，可检查复盘链路";
        if (line.startsWith("复活调试触发 ")) return "复活链路已触发，等待倒计时";
        if (line.startsWith("英雄升级")) return "等级提升，技能窗口更强";
        return "关键事件更新，观察下一目标";
    }

    private String label(int entityId) {
        if (entityId == 1) return "我方英雄";
        if (entityId >= 2 && entityId <= 5) return "蓝方英雄";
        if (entityId >= 6 && entityId <= 10) return "红方英雄";
        int kind = entityKind(entityId);
        int team = entityTeam(entityId);
        if (kind == 2) return (team == 0 ? "蓝方" : team == 1 ? "红方" : "") + "防御塔";
        if (kind == 3) return (team == 0 ? "蓝方" : team == 1 ? "红方" : "") + "核心";
        if (kind == 4) return "野怪";
        return "#" + entityId;
    }

    private int firstEnemyStructureId(boolean core) {
        int used = game.writeSnapshot(snapshot);
        int stride = NativeGame.nativeSnapshotStride();
        int expectedKind = core ? 3 : 2;
        for (int i = 0; i + stride <= used; i += stride) {
            if ((int) snapshot[i + 1] == expectedKind && (int) snapshot[i + 2] == 1 && snapshot[i + 3] > 0f) {
                return (int) snapshot[i];
            }
        }
        return 0;
    }

    private int entityKind(int entityId) {
        int used = game.writeSnapshot(snapshot);
        int stride = NativeGame.nativeSnapshotStride();
        for (int i = 0; i + stride <= used; i += stride) {
            if ((int) snapshot[i] == entityId) return (int) snapshot[i + 1];
        }
        return -1;
    }

    private int entityTeam(int entityId) {
        int used = game.writeSnapshot(snapshot);
        int stride = NativeGame.nativeSnapshotStride();
        for (int i = 0; i + stride <= used; i += stride) {
            if ((int) snapshot[i] == entityId) return (int) snapshot[i + 2];
        }
        return -1;
    }

    private void addEffect(float x, float z, float radius, float r, float g, float b) {
        int index = effectCursor++ % effectLife.length;
        effectX[index] = x;
        effectZ[index] = z;
        effectRadius[index] = radius;
        effectR[index] = r;
        effectG[index] = g;
        effectB[index] = b;
        // Longer life lets the layered shockwave, runes and sparks play out.
        effectLife[index] = 0.85f;
    }

    private void updateEffects(float dt) {
        for (int i = 0; i < effectLife.length; i++) effectLife[i] = Math.max(0f, effectLife[i] - dt);
    }

    private void processPendingAction(float x, float z) {
        int action = pendingAction;
        if (action == 0) return;
        pendingAction = 0;
        int target = nearestEnemyId(1, action == ACTION_ULT ? 14f : HeroRoster.RANGE[selectedHero]);
        boolean accepted = false;
        if (action == ACTION_ATTACK && target != 0) accepted = game.basicAttack(1, target);
        else if (action == ACTION_DASH) {
            if (x==0f && z==0f) { x=(float)Math.sin(Math.toRadians(facing[1]));z=(float)Math.cos(Math.toRadians(facing[1])); }
            accepted = game.castDash(1, x, z);
        }
        else if (action == ACTION_FIELD) accepted = game.castField(1);
        else if (action == ACTION_ULT && target != 0) accepted = game.castUltimate(1, target);
        else if (action == ACTION_RECOVER) accepted = game.recover(1);
        else if (action == ACTION_RECALL) accepted = game.recall(1);
        else if (action == ACTION_BUY_BLADE) accepted = buyItem(0, "战刃", 300);
        else if (action == ACTION_BUY_ARMOR) accepted = buyItem(1, "战甲", 280);
        else if (action == ACTION_BUY_BOOTS) accepted = buyItem(2, "疾靴", 220);
        if (action >= ACTION_BUY_BLADE) {
            setNotice(accepted ? "装备已购买" : "金币不足或无法购买");
        } else if (action == ACTION_RECOVER) {
            setNotice(accepted ? "恢复已触发" : "恢复不可用");
        } else if (action == ACTION_RECALL) {
            setNotice(accepted ? "回城已触发" : "回城不可用");
        } else if (action != 0) {
            if (!accepted && isSkillAction(action)) recordBlockedSkillEvent(skillActionName(action));
            setNotice(accepted ? "技能已释放" : "技能不可用或无目标");
        }
    }

    private boolean isSkillAction(int action) {
        return action == ACTION_DASH || action == ACTION_FIELD || action == ACTION_ULT;
    }

    private String skillActionName(int action) {
        if (action == ACTION_DASH) return "位移";
        if (action == ACTION_FIELD) return "领域";
        if (action == ACTION_ULT) return "终结";
        return "技能";
    }

    private boolean buyItem(int index, String name, int cost) {
        boolean accepted = game.buyItem(1, index);
        if (accepted) {
            economyEventCount++;
            locallyLoggedBuyItem = index;
            localPlayerItemValue += cost;
            pushEconomyCombatLog("购买 " + name + " 消耗 " + cost);
        } else {
            pushCombatLog("购买失败 " + name);
        }
        return accepted;
    }

    private String itemName(int index) {
        if (index == 0) return "战刃";
        if (index == 1) return "战甲";
        if (index == 2) return "疾靴";
        return "装备";
    }

    public String currentNotice() { return noticeTimer>0?noticeText:""; }

    private void setNotice(String text) {
        noticeText = text;
        noticeTimer = 2f;
    }

    private int nearestEnemyId(int heroId, float range) {
        int used = game.writeSnapshot(snapshot);
        int stride = NativeGame.nativeSnapshotStride();
        float hx = 0f;
        float hz = 0f;
        int heroTeam = 0;
        boolean foundHero = false;
        for (int i = 0; i + stride <= used; i += stride) {
            if ((int) snapshot[i] == heroId) {
                hx = snapshot[i + 10];
                hz = snapshot[i + 11];
                heroTeam = (int) snapshot[i + 2];
                foundHero = true;
                break;
            }
        }
        if (!foundHero) return 0;
        int bestId = 0;
        float best = range * range;
        for (int i = 0; i + stride <= used; i += stride) {
            int id = (int) snapshot[i];
            int team = (int) snapshot[i + 2];
            int kind = (int) snapshot[i + 1];
            int state = (int) snapshot[i + 12];
            if (id == heroId || !canTarget(0, heroTeam, kind, team) || snapshot[i + 3] <= 0f || state == 4 || state == 5) continue;
            float dx = snapshot[i + 10] - hx;
            float dz = snapshot[i + 11] - hz;
            float d = dx * dx + dz * dz;
            if (d < best) {
                best = d;
                bestId = id;
            }
        }
        return bestId;
    }

    private boolean canTarget(int sourceKind, int sourceTeam, int targetKind, int targetTeam) {
        if (sourceTeam == targetTeam) return false;
        if (sourceTeam == 2) return targetKind == 0 && targetTeam != 2;
        if (targetTeam == 2) return sourceKind == 0;
        return true;
    }

    private float frameDt() {
        long now = System.nanoTime();
        float dt = 1f / 60f;
        if (lastFrameNanos != 0) dt = Math.min(0.033f, (now - lastFrameNanos) / 1_000_000_000f);
        lastFrameNanos = now;
        fpsFrames++;
        if (fpsWindowNanos == 0L) fpsWindowNanos = now;
        long elapsed = now - fpsWindowNanos;
        if (elapsed >= 500_000_000L) {
            fps = Math.round(fpsFrames * 1_000_000_000f / elapsed);
            fpsFrames = 0;
            fpsWindowNanos = now;
        }
        return dt;
    }

    private void drawDetailedEntity(int i, float dt) {
        int id=(int)snapshot[i], kind=(int)snapshot[i+1], team=(int)snapshot[i+2], state=(int)snapshot[i+12];
        float hp=snapshot[i+3],maxHp=Math.max(1,snapshot[i+4]),x=snapshot[i+10],z=snapshot[i+11];
        if(hp<=0 || state==4 || state==5 || !visibleToPlayer(kind,team,x,z))return;
        if(Math.abs(x-cameraX)>70 || Math.abs(z-cameraZ)>80)return;
        int slot=Math.floorMod(id,2048);
        float dx=x-lastX[slot],dz=z-lastZ[slot],distance=(float)Math.sqrt(dx*dx+dz*dz);
        if(!actorSeen[slot]) {facing[slot]=team==0?155:-25;actorSeen[slot]=true;distance=0;}
        else if(distance>.006f) {float target=(float)Math.toDegrees(Math.atan2(dx,dz));float delta=(target-facing[slot]+540)%360-180;facing[slot]+=delta*Math.min(1,dt*14);}
        lastX[slot]=x;lastZ[slot]=z;
        // Track the health change so a damaged model can flash for a moment.
        if(hpSeen[slot]&&lastHp[slot]>hp+.01f)hitFlash[slot]=1f;
        lastHp[slot]=hp;hpSeen[slot]=true;
        hitFlash[slot]=Math.max(0f,hitFlash[slot]-dt*3.6f);
        float flash=hitFlash[slot];
        if(kind==0) {
            graphics.shadow(x,z,1.9f);
            int hero=HeroRoster.matchHero(selectedHero,id);
            graphics.hero(id,hero,team,x,.42f,z,facing[slot],.85f,matchTimeSeconds+id*.27f,Math.min(1,distance/Math.max(.001f,dt*8)),state==2||state==3,snapshot[i+17]);
            if(flash>0f){
                // Sparks fly off the model on impact so the hit reads clearly.
                for(int j=0;j<4;j++){
                    float a=j*1.5708f+matchTimeSeconds*3f+id;
                    graphics.at("fx-particle",x+(float)Math.cos(a)*.5f,1.1f+flash*.5f,z+(float)Math.sin(a)*.5f,
                        .07f,.09f,.07f,0,0xffe08a,flash*.9f);
                }
            }
            graphics.health(x,Math.max(6.5f,HeroRoster.MODEL_HEIGHT[hero]*3.55f*.85f+.95f),z,hp/maxHp,team,3.6f);
        } else if(kind==1) {
            graphics.shadow(x,z,.9f);
            // The authored minion rig now walks, idles and thrusts its spear, so
            // the unit animates from its own movement and attack state.
            graphics.unit("minion",slot,x,0f,z,facing[slot],1f,matchTimeSeconds+id*.31f,
                distance>0?1f:0f,state==2||state==3,team==0?0xb5e6ff:0xffb5a9,1f);
            graphics.health(x,2.9f,z,hp/maxHp,team,1.8f);
        } else if(kind==2 || kind==3) {
            boolean core=kind==3;
            graphics.shadow(x,z,core?5:3.6f);
            graphics.at(core?"core":"tower",x,.25f,z,1,1,1,0,0xffffff,1);
            int factionColor=team==0?0x6bd6ff:0xff6c58;
            graphics.at(core?"core-runes":"tower-runes",x,.25f,z,1,1,1,0,factionColor,1);
            if(core) {
                // Pivot offsets match the editable Blender master. The crystal
                // cluster and astrolabe turn independently above the stonework.
                float bob=(float)Math.sin(matchTimeSeconds*1.45f+id)*.18f;
                float pulse=1+(float)Math.sin(matchTimeSeconds*1.8f+id)*.025f;
                graphics.at("core-crystal",x,2.85f+bob,z,1,1,1,matchTimeSeconds*20,team==0?0x80e3ff:0xff7c71,1);
                graphics.at("core-orbit",x,5.55f+bob*.5f,z,pulse,pulse,pulse,-matchTimeSeconds*14,factionColor,1);
            } else {
                graphics.at("tower-crystal",x,5.8f+(float)Math.sin(matchTimeSeconds*1.6f+id)*.15f,z,.9f,.9f,.9f,matchTimeSeconds*24,team==0?0xb7f9ff:0xff7c71,1);
            }
            graphics.health(x,core?9.8f:9.2f,z,hp/maxHp,team,core?6:4.8f);
        } else {
            float scale=maxHp>2000?1.9f:1;
            graphics.shadow(x,z,1.8f*scale);
            graphics.unit("beast",slot,x,.10f,z,facing[slot]+(float)Math.sin(matchTimeSeconds)*5,scale,
                matchTimeSeconds+id*.47f,distance>0?1f:0f,state==2||state==3,
                maxHp>2000?0xbab0e9:0xc5d6b9,1f);
            graphics.health(x,3.4f*scale,z,hp/maxHp,2,3.1f*scale);
        }
    }

    public boolean visibleToPlayer(int kind, int team, float x, float z) {
        if (team != 1 || kind != 0) return true;
        if (!insideGrass(x, z)) return true;
        float dx = x - playerX;
        float dz = z - playerZ;
        return dx * dx + dz * dz <= BUSH_REVEAL_RADIUS * BUSH_REVEAL_RADIUS || sameGrassPatch(playerX, playerZ, x, z);
    }

    private boolean sameGrassPatch(float ax, float az, float bx, float bz) {
        for (float[] grass : GRASS_PATCHES) {
            if (insideGrassPatch(ax, az, grass) && insideGrassPatch(bx, bz, grass)) return true;
        }
        return false;
    }

    private boolean insideGrass(float x, float z) {
        for (float[] grass : GRASS_PATCHES) {
            if (insideGrassPatch(x, z, grass)) return true;
        }
        return false;
    }

    private boolean insideGrassPatch(float x, float z, float[] grass) {
        return Math.abs(x - grass[0]) <= grass[2] * 0.5f && Math.abs(z - grass[1]) <= grass[3] * 0.5f;
    }

    public static final class HeroHud {
        public float gold;
        public float items;
        public float itemValue;
        public float hp;
        public float maxHp;
        public float kills;
        public float deaths;
        public float assists;
        public float damageDealt;
        public float damageTaken;
        public float x;
        public float z;
        public float attackCooldown;
        public float dashCooldown;
        public float fieldCooldown;
        public float ultCooldown;
        public float blueBuffTimer;
        public float redBuffTimer;
        public float energy;
        public float maxEnergy;
        public float matchTimeSeconds;
        public int blueKills;
        public int redKills;
        public int level;
        public float xp;
        public float xpNext;
        public int fps;
        public int entityCount;
        public int snapshotCount;
        public int eventCount;
        public int timelineCount;
        public int state;
        public int winnerCode;
        public float respawnTimer;
        public boolean alive;

        HeroHud() {
            alive = true;
        }

        HeroHud(HeroHud other) {
            gold = other.gold;
            items = other.items;
            itemValue = other.itemValue;
            hp = other.hp;
            maxHp = other.maxHp;
            kills = other.kills;
            deaths = other.deaths;
            assists = other.assists;
            damageDealt = other.damageDealt;
            damageTaken = other.damageTaken;
            x = other.x;
            z = other.z;
            attackCooldown = other.attackCooldown;
            dashCooldown = other.dashCooldown;
            fieldCooldown = other.fieldCooldown;
            ultCooldown = other.ultCooldown;
            blueBuffTimer = other.blueBuffTimer;
            redBuffTimer = other.redBuffTimer;
            energy = other.energy;
            maxEnergy = other.maxEnergy;
            matchTimeSeconds = other.matchTimeSeconds;
            blueKills = other.blueKills;
            redKills = other.redKills;
            level = other.level;
            xp = other.xp;
            xpNext = other.xpNext;
            fps = other.fps;
            entityCount = other.entityCount;
            snapshotCount = other.snapshotCount;
            eventCount = other.eventCount;
            timelineCount = other.timelineCount;
            state = other.state;
            winnerCode = other.winnerCode;
            respawnTimer = other.respawnTimer;
            alive = other.alive;
        }
    }

    public static final class ReviewSignals {
        public final int skillCasts;
        public final int blockedSkills;
        public final int recalls;
        public final int recovers;
        public final int deaths;
        public final int respawns;
        public final int objectiveEvents;
        public final int economyEvents;

        private ReviewSignals(MobaRenderer renderer) {
            skillCasts = renderer.skillEventCount;
            blockedSkills = renderer.blockedSkillEventCount;
            recalls = renderer.recallEventCount;
            recovers = renderer.recoverEventCount;
            deaths = renderer.playerDeathReviewCount;
            respawns = renderer.playerRespawnReviewCount;
            objectiveEvents = renderer.objectiveEventCount;
            economyEvents = renderer.economyEventCount;
        }
    }

    @Override
    public void close() {
        game.close();
    }

    private static final float[][] GRASS_PATCHES = {
            {-72f, -58f, 20f, 12f, 22f}, {-50f, -70f, 16f, 10f, -18f}, {-80f, 22f, 18f, 12f, -12f},
            {-24f, 54f, 22f, 12f, 16f}, {32f, -52f, 22f, 12f, 16f}, {76f, -24f, 18f, 12f, -12f},
            {52f, 70f, 16f, 10f, -18f}, {72f, 58f, 20f, 12f, 22f}, {-104f, 64f, 16f, 10f, 0f}, {104f, -64f, 16f, 10f, 0f},
    };

}
