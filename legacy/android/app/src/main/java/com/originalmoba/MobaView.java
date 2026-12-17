package com.originalmoba;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.TextView;

public final class MobaView extends FrameLayout implements AutoCloseable {
    private final FilamentBattleSurface surface;
    private final MobaRenderer renderer;
    private final TextView status;
    private final TextView combatLog;
    private final TextView deathNotice;
    private final BattlePanel windows;
    private final TextView scoreboard;
    private final TextView heroInspector;
    private final TextView objectivePanel;
    private final MiniMapView miniMap;
    private final Button scoreButton;
    private final Button inspectButton;
    private final Button objectiveButton;
    private final Button attackButton;
    private final Button dashButton;
    private final Button fieldButton;
    private final Button ultButton;
    private final Button recoverButton;
    private final Button recallButton;
    private final Button bladeButton;
    private final Button armorButton;
    private final Button bootsButton;
    private boolean closed;
    private boolean resultRecorded;
    private final int selectedHero;
    private BattleOverlay battleOverlay;
    private boolean miniMapLarge;
    private boolean combatLogVisible = false;
    private boolean scoreboardVisible;
    private boolean heroInspectorVisible;
    private boolean objectivePanelVisible;

    /** Debug switch that hides the sky backdrop. */
    void setNoSky(boolean hidden){renderer.noSky=hidden;}

    public MobaView(Context context) { this(context, 0); }

    public MobaView(Context context, int hero) {
        super(context);
        selectedHero = hero;
        setBackgroundColor(Color.rgb(5, 13, 21));
        renderer = new MobaRenderer(context);
        renderer.selectHero(hero);
        surface = new FilamentBattleSurface(context,renderer);
        addView(surface, new FrameLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));

        status = new TextView(context);
        status.setTextColor(Color.WHITE);
        status.setTextSize(11f);
        status.setBackgroundColor(0x77203740);
        status.setPadding(18, 10, 18, 10);
        status.setText("Original MOBA · Rust Core");
        status.setContentDescription("战斗状态栏");
        status.setVisibility(View.GONE);
        FrameLayout.LayoutParams statusParams = new FrameLayout.LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, Gravity.RIGHT | Gravity.TOP);
        statusParams.rightMargin = dp(20);
        statusParams.topMargin = dp(10);
        addView(status, statusParams);

        miniMap = new MiniMapView(context, renderer);
        miniMap.setContentDescription("小地图");
        miniMap.setOnClickListener(v -> toggleMiniMap());
        FrameLayout.LayoutParams mapParams = new FrameLayout.LayoutParams(dp(116), dp(116), Gravity.LEFT | Gravity.TOP);
        mapParams.leftMargin = dp(14);
        mapParams.topMargin = dp(12);
        addView(miniMap, mapParams);

        combatLog = new TextView(context);
        combatLog.setTextColor(0xffd9f3ff);
        combatLog.setTextSize(10f);
        combatLog.setMaxLines(6);
        combatLog.setLineSpacing(0f, 1.02f);
        combatLog.setBackgroundColor(0x8807111d);
        combatLog.setPadding(dp(10), dp(6), dp(10), dp(6));
        combatLog.setText(renderer.combatLogText());
        combatLog.setVisibility(View.GONE);
        combatLog.setContentDescription("战斗日志面板");
        combatLog.setOnClickListener(v -> toggleCombatLog());
        FrameLayout.LayoutParams logParams = new FrameLayout.LayoutParams(dp(224), LayoutParams.WRAP_CONTENT, Gravity.LEFT | Gravity.TOP);
        logParams.leftMargin = dp(18);
        logParams.topMargin = dp(147);
        addView(combatLog, logParams);

        deathNotice = new TextView(context);
        deathNotice.setTextColor(Color.WHITE);
        deathNotice.setTextSize(22f);
        deathNotice.setGravity(Gravity.CENTER);
        deathNotice.setBackgroundColor(0xaa090d16);
        deathNotice.setPadding(dp(22), dp(14), dp(22), dp(14));
        deathNotice.setContentDescription("复活倒计时");
        deathNotice.setVisibility(View.GONE);
        FrameLayout.LayoutParams deathParams = new FrameLayout.LayoutParams(dp(260), LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        addView(deathNotice, deathParams);

        scoreboard = new TextView(context);
        scoreboard.setTextColor(0xffe8f7ff);
        scoreboard.setTextSize(11f);
        scoreboard.setTypeface(android.graphics.Typeface.MONOSPACE);
        scoreboard.setLineSpacing(0f, 1.08f);
        scoreboard.setBackgroundColor(0xdd07111d);
        scoreboard.setPadding(dp(12), dp(10), dp(12), dp(10));
        scoreboard.setContentDescription("5v5战绩面板");
        scoreboard.setVisibility(View.GONE);
        scoreboard.setOnClickListener(v -> toggleScoreboard());
        FrameLayout.LayoutParams boardParams = new FrameLayout.LayoutParams(dp(420), LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        addView(scoreboard, boardParams);

        heroInspector = new TextView(context);
        heroInspector.setTextColor(0xffeafff4);
        heroInspector.setTextSize(11f);
        heroInspector.setTypeface(android.graphics.Typeface.MONOSPACE);
        heroInspector.setLineSpacing(0f, 1.08f);
        heroInspector.setBackgroundColor(0xdd071b14);
        heroInspector.setPadding(dp(12), dp(10), dp(12), dp(10));
        heroInspector.setContentDescription("英雄状态面板");
        heroInspector.setVisibility(View.GONE);
        heroInspector.setOnClickListener(v -> toggleHeroInspector());
        FrameLayout.LayoutParams inspectorParams = new FrameLayout.LayoutParams(dp(312), LayoutParams.WRAP_CONTENT, Gravity.LEFT | Gravity.CENTER_VERTICAL);
        inspectorParams.leftMargin = dp(18);
        addView(heroInspector, inspectorParams);

        objectivePanel = new TextView(context);
        objectivePanel.setTextColor(0xfffff2d8);
        objectivePanel.setTextSize(11f);
        objectivePanel.setTypeface(android.graphics.Typeface.MONOSPACE);
        objectivePanel.setLineSpacing(0f, 1.08f);
        objectivePanel.setBackgroundColor(0xdd20160a);
        objectivePanel.setPadding(dp(12), dp(10), dp(12), dp(10));
        objectivePanel.setContentDescription("目标态势面板");
        objectivePanel.setVisibility(View.GONE);
        objectivePanel.setOnClickListener(v -> toggleObjectivePanel());
        FrameLayout.LayoutParams objectiveParams = new FrameLayout.LayoutParams(dp(340), LayoutParams.WRAP_CONTENT, Gravity.RIGHT | Gravity.CENTER_VERTICAL);
        objectiveParams.rightMargin = dp(18);
        addView(objectivePanel, objectiveParams);

        JoystickView joystick = new JoystickView(context, renderer);
        joystick.setContentDescription("移动摇杆");
        FrameLayout.LayoutParams stickParams = new FrameLayout.LayoutParams(dp(132), dp(132), Gravity.LEFT | Gravity.BOTTOM);
        stickParams.leftMargin = dp(47);
        stickParams.bottomMargin = dp(30);
        addView(joystick, stickParams);

        attackButton = addButton(context, "普攻", MobaRenderer.ACTION_ATTACK, dp(24), dp(27), Gravity.RIGHT | Gravity.BOTTOM);
        dashButton = addButton(context, "位移", MobaRenderer.ACTION_DASH, dp(194), dp(24), Gravity.RIGHT | Gravity.BOTTOM);
        fieldButton = addButton(context, "领域", MobaRenderer.ACTION_FIELD, dp(154), dp(112), Gravity.RIGHT | Gravity.BOTTOM);
        ultButton = addButton(context, "终结", MobaRenderer.ACTION_ULT, dp(61), dp(152), Gravity.RIGHT | Gravity.BOTTOM);
        recoverButton = addButton(context, "恢复", MobaRenderer.ACTION_RECOVER, dp(332), dp(22), Gravity.RIGHT | Gravity.BOTTOM);
        recallButton = addButton(context, "回城", MobaRenderer.ACTION_RECALL, dp(408), dp(22), Gravity.RIGHT | Gravity.BOTTOM);
        bladeButton = addButton(context, "战刃", MobaRenderer.ACTION_BUY_BLADE, dp(18), dp(155), Gravity.LEFT | Gravity.TOP);
        armorButton = addButton(context, "战甲", MobaRenderer.ACTION_BUY_ARMOR, dp(76), dp(155), Gravity.LEFT | Gravity.TOP);
        bootsButton = addButton(context, "疾靴", MobaRenderer.ACTION_BUY_BOOTS, dp(134), dp(155), Gravity.LEFT | Gravity.TOP);
        scoreButton = addButton(context, "战绩", 0, dp(22), dp(50), Gravity.RIGHT | Gravity.TOP);
        scoreButton.setOnClickListener(v -> toggleScoreboard());
        inspectButton = addButton(context, "状态", 0, dp(89), dp(50), Gravity.RIGHT | Gravity.TOP);
        inspectButton.setOnClickListener(v -> toggleHeroInspector());
        objectiveButton = addButton(context, "目标", 0, dp(156), dp(50), Gravity.RIGHT | Gravity.TOP);
        objectiveButton.setOnClickListener(v -> toggleObjectivePanel());
        Button home = addButton(context, "大厅", 0, dp(223), dp(50), Gravity.RIGHT | Gravity.TOP);
        home.setText("设置");home.setContentDescription("设置按钮");home.setOnClickListener(v -> showSettings());
        battleOverlay = new BattleOverlay(context);
        addView(battleOverlay, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
        battleOverlay.setClickable(false);
        for (View panel : new View[]{deathNotice,scoreboard,heroInspector,objectivePanel}) { panel.setElevation(dp(24));panel.bringToFront(); }

        windows=new BattlePanel(context,renderer,selectedHero,()->heroInspectorText(renderer.heroHud()),this::objectivePanelText,this::applyMapSetting);
        addView(windows,new LayoutParams(-1,-1));windows.show(BattlePanel.Window.LOADING);applyMapSetting();
        Button shop=new Button(context);shop.setTextColor(Color.TRANSPARENT);shop.setBackgroundColor(Color.TRANSPARENT);shop.setContentDescription("装备商店");shop.setOnClickListener(v->windows.show(BattlePanel.Window.SHOP));
        FrameLayout.LayoutParams shopParams=new FrameLayout.LayoutParams(dp(159),dp(26));shopParams.leftMargin=dp(15);shopParams.topMargin=dp(129);addView(shop,shopParams);windows.bringToFront();

        post(new Runnable() {
            @Override
            public void run() {
                if (closed) return;
                MobaRenderer.HeroHud hud = renderer.heroHud();

                battleOverlay.invalidate();
                if (combatLogVisible) combatLog.setText(renderer.combatLogText());
                if(surface.battleReady())windows.finishLoading();
                refreshButtons(hud);windows.refresh();
                if (scoreboardVisible) scoreboard.setText(scoreboardText());
                if (heroInspectorVisible) heroInspector.setText(heroInspectorText(hud));
                if (objectivePanelVisible) objectivePanel.setText(objectivePanelText());
                postDelayed(this, 250);
            }
        });
    }

    public void setDebugWinner(String winner) {
        renderer.setDebugWinner(winner);
    }

    public void requestDebugObjective(String objective) {
        renderer.requestDebugObjective(objective);
    }

    public void requestDebugRespawn(String mode) {
        renderer.requestDebugRespawn(mode);
    }

    public void requestDebugBlockedSkill(String skill) {
        renderer.requestDebugBlockedSkill(skill);
    }

    private Button addButton(Context context, String label, int action, int horizontal, int vertical, int gravity) {
        Button button = action >= 1 && action <= 6 ? new SkillButton(context, action) : new Button(context);
        button.setText(label);
        button.setContentDescription(label + "按钮");
        button.setTextColor(0xffe5e7d8);
        button.setTextSize(action >= 7 ? 10f : 11f);
        button.setAllCaps(false);
        button.setPadding(0,0,0,0);
        if (action == 0 || action >= 7) {
            android.graphics.drawable.GradientDrawable background = new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM,new int[]{0xdd2e4b59,0xdd142c3c});
            background.setCornerRadius(dp(5));background.setStroke(dp(1),0x886f9caa);button.setBackground(background);
        }
        button.setOnClickListener(v -> {if(((MainActivity)getContext()).profile().setting("haptics",true))v.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);renderer.requestAction(action);});
        int size = action == 1 ? 96 : action >= 2 && action <= 4 ? 69 : action >= 5 && action <= 6 ? 49 : action >= 7 ? 49 : 57;
        FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(dp(size), dp(action == 0 ? 27 : action >= 7 ? 46 : size), gravity);
        if ((gravity & Gravity.RIGHT) == Gravity.RIGHT) params.rightMargin = horizontal;
        else params.leftMargin = horizontal;
        if ((gravity & Gravity.BOTTOM) == Gravity.BOTTOM) params.bottomMargin = vertical;
        else params.topMargin = vertical;
        addView(button, params);
        return button;
    }

    private void refreshButtons(MobaRenderer.HeroHud hud) {
        boolean alive = hud.alive;
        refreshMatchResult(hud);
        refreshDeathNotice(hud);
        boolean matchRunning = hud.winnerCode == 0;
        if (!matchRunning) {
            setActionButton(attackButton, "普攻", false);
            setActionButton(dashButton, "位移", false);
            setActionButton(fieldButton, "领域", false);
            setActionButton(ultButton, "终结", false);
            setActionButton(recoverButton, "恢复", false);
            setActionButton(recallButton, "回城", false);
            setShopButton(bladeButton, "战刃", 300, hud.gold, false);
            setShopButton(armorButton, "战甲", 280, hud.gold, false);
            setShopButton(bootsButton, "疾靴", 220, hud.gold, false);
            return;
        }
        boolean playable = alive;
        setCooldownButton(attackButton, "普攻", hud.attackCooldown, playable);
        attackButton.setEnabled(playable);
        setCooldownButton(dashButton, "位移", hud.dashCooldown, playable && hud.energy >= 22f);
        setCooldownButton(fieldButton, "领域", hud.fieldCooldown, playable && hud.energy >= 46f);
        setCooldownButton(ultButton, "终结", hud.ultCooldown, playable && hud.energy >= 86f);
        setActionButton(recoverButton, "恢复", playable);
        setActionButton(recallButton, "回城", playable);
        setShopButton(bladeButton, "战刃", 300, hud.gold, true);
        setShopButton(armorButton, "战甲", 280, hud.gold, true);
        setShopButton(bootsButton, "疾靴", 220, hud.gold, true);
    }

    private void refreshMatchResult(MobaRenderer.HeroHud hud) {
        if(hud.winnerCode==0||resultRecorded)return;
        resultRecorded=true;((MainActivity)getContext()).completeMatch(hud);windows.show(BattlePanel.Window.RESULT);
    }
    MobaRenderer.HeroHud currentHud(){return renderer.heroHud();}
    boolean closeWindow(){return windows.closeWindow();}
    private void showSettings(){windows.show(BattlePanel.Window.SETTINGS);}
    void showLeaveConfirmation(){windows.show(BattlePanel.Window.LEAVE);}
    private void applyMapSetting(){miniMapLarge=((MainActivity)getContext()).profile().setting("large_minimap",false);FrameLayout.LayoutParams params=(FrameLayout.LayoutParams)miniMap.getLayoutParams();params.width=dp(miniMapLarge?220:116);params.height=params.width;miniMap.setLayoutParams(params);}

    private void refreshDeathNotice(MobaRenderer.HeroHud hud) {
        if (hud.alive || hud.winnerCode != 0) {
            deathNotice.setVisibility(View.GONE);
            return;
        }
        deathNotice.setVisibility(View.VISIBLE);
        deathNotice.setText("复活中\n" + one(Math.max(0f, hud.respawnTimer)) + "s");
    }

    private void setCooldownButton(Button button, String label, float cooldown, boolean resourceReady) {
        boolean ready = cooldown <= 0.05f && resourceReady;
        if (!label.contentEquals(button.getText())) button.setText(label);
        if (button instanceof SkillButton) ((SkillButton)button).cooldownLabel=ready?"":cooldown>.05f?String.valueOf((int)Math.ceil(cooldown)):"能量";
        button.invalidate();
        button.setEnabled(ready);
        button.setAlpha(ready ? 1f : 0.48f);
    }

    private void setActionButton(Button button, String label, boolean enabled) {
        if (!label.contentEquals(button.getText())) button.setText(label);
        button.setEnabled(enabled);
        button.setAlpha(enabled ? 1f : 0.48f);
    }

    private void setShopButton(Button button, String label, int cost, float gold, boolean matchRunning) {
        boolean affordable = matchRunning && gold >= cost && renderer.heroHud().items < 6;
        String text = label + "\n" + cost;
        if (!text.contentEquals(button.getText())) button.setText(text);
        button.setEnabled(affordable);
        button.setAlpha(affordable ? 1f : 0.48f);
    }

    private String one(float value) {
        return String.valueOf(Math.round(value * 10f) / 10f);
    }

    private String timeText(float seconds) {
        int total = Math.max(0, Math.round(seconds));
        return String.format(java.util.Locale.US, "%02d:%02d", total / 60, total % 60);
    }

    private void toggleMiniMap() {
        miniMapLarge = !miniMapLarge;
        FrameLayout.LayoutParams params = (FrameLayout.LayoutParams) miniMap.getLayoutParams();
        params.width = dp(miniMapLarge ? 220 : 116);
        params.height = dp(miniMapLarge ? 220 : 116);
        miniMap.setLayoutParams(params);
    }

    private void toggleCombatLog() {
        combatLogVisible = !combatLogVisible;
        combatLog.setText(combatLogVisible ? renderer.combatLogText() : "战斗日志");
    }

    private void toggleScoreboard(){windows.show(BattlePanel.Window.SCORE);}
    private void toggleHeroInspector(){windows.show(BattlePanel.Window.STATS);}
    private void toggleObjectivePanel(){windows.show(BattlePanel.Window.OBJECTIVES);}

    private String heroInspectorText(MobaRenderer.HeroHud hud) {
        return HeroModels.NAMES[selectedHero]+" · "+HeroModels.TITLES[selectedHero]
                +"\n\n等级  "+hud.level+"    位置  "+one(hud.x)+", "+one(hud.z)
                +"\n生命  "+(int)hud.hp+" / "+(int)hud.maxHp
                +"\n能量  "+(int)hud.energy+" / "+(int)hud.maxEnergy
                +"\n经验  "+(int)hud.xp+" / "+(int)hud.xpNext
                +"\n\nK / D / A    "+(int)hud.kills+" / "+(int)hud.deaths+" / "+(int)hud.assists
                +"\n装备  "+(int)hud.items+" 件     金币  "+(int)hud.gold
                +"\n输出  "+(int)hud.damageDealt+"     承伤  "+(int)hud.damageTaken
                +"\n\n"+itemAdvice(hud)+"\n点击关闭";
    }

    private String heroStateText(MobaRenderer.HeroHud hud) {
        if (hud.winnerCode == 1) return "蓝方胜利";
        if (hud.winnerCode == 2) return "红方胜利";
        if (hud.respawnTimer > 0f || hud.state == 5) return "复活中 " + one(Math.max(0f, hud.respawnTimer)) + "s";
        if (!hud.alive || hud.state == 4) return "阵亡";
        return "存活";
    }

    private String scoreboardText() {
        return "5v5 战绩\n" + teamAdvantageText(readTeamStats()) + "\n" + compactScoreboardText();
    }

    private String objectivePanelText() {
        ObjectiveStats stats = readObjectiveStats();
        MobaRenderer.HeroHud hud = renderer.heroHud();
        return "目标态势"
                + "\n蓝塔 " + stats.blueTowersAlive + "/" + stats.blueTowersTotal
                + "  红塔 " + stats.redTowersAlive + "/" + stats.redTowersTotal
                + "\n蓝核心 " + percent(stats.blueCoreHpRatio)
                + "  红核心 " + percent(stats.redCoreHpRatio)
                + "\n低血目标 " + stats.lowestEnemyObjectiveLabel
                + " " + percent(stats.lowestEnemyObjectiveRatio)
                + "\n我方威胁 " + stats.lowestAllyObjectiveLabel
                + " " + percent(stats.lowestAllyObjectiveRatio)
                + "\n兵线压力 " + lanePressureText(stats)
                + "\n野区资源 " + jungleResourceText(stats)
                + "\n团战态势 " + teamFightText(stats)
                + "\n团战建议 " + teamFightAdvice(stats)
                + "\n视野态势 " + visionText(stats)
                + "\n视野建议 " + visionAdvice(stats)
                + "\n目标优先级 " + objectivePriorityText(stats)
                + "\n优先建议 " + objectivePriorityAdvice(stats)
                + "\n推塔建议 " + objectiveAdvice(stats)
                + "\n行动建议 " + actionAdvice(hud, stats);
    }

    private String resultObjectiveSituationText(MobaRenderer.HeroHud hud) {
        ObjectiveStats stats = readObjectiveStats();
        return "终局目标态势"
                + "\n蓝塔 " + stats.blueTowersAlive + "/" + stats.blueTowersTotal
                + "    红塔 " + stats.redTowersAlive + "/" + stats.redTowersTotal
                + "\n蓝核心 " + percent(stats.blueCoreHpRatio)
                + "    红核心 " + percent(stats.redCoreHpRatio)
                + "\n低血目标 " + stats.lowestEnemyObjectiveLabel
                + " " + percent(stats.lowestEnemyObjectiveRatio)
                + "    我方威胁 " + stats.lowestAllyObjectiveLabel
                + " " + percent(stats.lowestAllyObjectiveRatio)
                + "\n兵线压力 " + lanePressureText(stats)
                + "\n野区资源 " + jungleResourceText(stats)
                + "\n团战态势 " + teamFightText(stats)
                + "\n团战建议 " + teamFightAdvice(stats)
                + "\n视野态势 " + visionText(stats)
                + "\n视野建议 " + visionAdvice(stats)
                + "\n目标优先级 " + objectivePriorityText(stats)
                + "\n优先建议 " + objectivePriorityAdvice(stats)
                + "\n目标建议 " + objectiveAdvice(stats)
                + "\n行动建议 " + actionAdvice(hud, stats);
    }

    private ObjectiveStats readObjectiveStats() {
        int stride = NativeGame.nativeSnapshotStride();
        float[] snapshot = new float[192 * stride];
        int used = renderer.copySnapshot(snapshot);
        ObjectiveStats stats = new ObjectiveStats();
        float playerX = 0f;
        float playerZ = 0f;
        boolean foundPlayer = false;
        for (int i = 0; i + stride <= used; i += stride) {
            if ((int) snapshot[i] != 1) continue;
            playerX = snapshot[i + 10];
            playerZ = snapshot[i + 11];
            foundPlayer = true;
            break;
        }
        for (int i = 0; i + stride <= used; i += stride) {
            int kind = (int) snapshot[i + 1];
            int id = (int) snapshot[i];
            int team = (int) snapshot[i + 2];
            float hp = Math.max(0f, snapshot[i + 3]);
            float maxHp = Math.max(1f, snapshot[i + 4]);
            float ratio = hp / maxHp;
            boolean alive = hp > 0f;
            if (kind == 0) {
                if (team == 0) stats.blueHeroesTotal++;
                else if (team == 1) stats.redHeroesTotal++;
                if (alive) {
                    if (team == 0) stats.blueHeroesAlive++;
                    else if (team == 1) {
                        stats.redHeroesAlive++;
                        if (renderer.visibleToPlayer(kind, team, snapshot[i + 10], snapshot[i + 11])) stats.visibleEnemies++;
                        else stats.hiddenEnemies++;
                    }
                    if (foundPlayer && id != 1) {
                        float dx = snapshot[i + 10] - playerX;
                        float dz = snapshot[i + 11] - playerZ;
                        if (dx * dx + dz * dz <= 28f * 28f) {
                            if (team == 0) stats.nearbyAllies++;
                            else if (team == 1) stats.nearbyEnemies++;
                        }
                    }
                }
                continue;
            }
            if (kind == 1 && alive) {
                float x = snapshot[i + 10];
                float z = snapshot[i + 11];
                if (team == 0) {
                    stats.blueMinionsAlive++;
                    stats.blueLaneAdvanceSum += x - z;
                } else if (team == 1) {
                    stats.redMinionsAlive++;
                    stats.redLaneAdvanceSum += z - x;
                }
                continue;
            }
            if (kind == 4) {
                if (alive) {
                    boolean boss = maxHp >= 1500f;
                    if (boss) stats.bossesAlive++;
                    else stats.jungleAlive++;
                    if (ratio < stats.lowestNeutralRatio) {
                        stats.lowestNeutralRatio = ratio;
                        stats.lowestNeutralLabel = boss ? "Boss#" + id : "野怪#" + id;
                    }
                }
                continue;
            }
            if (kind != 2 && kind != 3) continue;
            if (kind == 2) {
                if (team == 0) {
                    stats.blueTowersTotal++;
                    if (alive) stats.blueTowersAlive++;
                } else if (team == 1) {
                    stats.redTowersTotal++;
                    if (alive) stats.redTowersAlive++;
                }
            } else if (kind == 3) {
                if (team == 0) stats.blueCoreHpRatio = ratio;
                else if (team == 1) stats.redCoreHpRatio = ratio;
            }
            String label = objectiveLabel(kind, team, id);
            if (team == 1 && alive && ratio < stats.lowestEnemyObjectiveRatio) {
                stats.lowestEnemyObjectiveRatio = ratio;
                stats.lowestEnemyObjectiveLabel = label;
            } else if (team == 0 && alive && ratio < stats.lowestAllyObjectiveRatio) {
                stats.lowestAllyObjectiveRatio = ratio;
                stats.lowestAllyObjectiveLabel = label;
            }
        }
        stats.normalize();
        return stats;
    }

    private String objectiveLabel(int kind, int team, int id) {
        String side = team == 0 ? "蓝" : team == 1 ? "红" : "中立";
        return side + (kind == 3 ? "核心" : "塔") + "#" + id;
    }

    private String objectiveAdvice(ObjectiveStats stats) {
        if (stats.redCoreHpRatio <= 0.35f) return "抱团压红核心";
        if (stats.lowestEnemyObjectiveRatio <= 0.35f) return "集火" + stats.lowestEnemyObjectiveLabel;
        if (stats.blueCoreHpRatio <= 0.35f) return "回防蓝核心";
        if (stats.lowestAllyObjectiveRatio <= 0.35f) return "保护" + stats.lowestAllyObjectiveLabel;
        if (stats.redTowersAlive < stats.blueTowersAlive) return "扩大外塔优势";
        return "清线后争夺外塔";
    }

    private String objectivePriorityText(ObjectiveStats stats) {
        return "推塔 " + objectivePushScore(stats)
                + " 野区 " + objectiveJungleScore(stats)
                + " 守家 " + objectiveDefenseScore(stats);
    }

    private String objectivePriorityAdvice(ObjectiveStats stats) {
        int push = objectivePushScore(stats);
        int jungle = objectiveJungleScore(stats);
        int defense = objectiveDefenseScore(stats);
        if (defense >= push && defense >= jungle && defense >= 45) return "先守家清线";
        if (push >= jungle && push >= 55) return "抱团推塔压核心";
        if (jungle >= 50) return "控野区资源";
        return "清线观察下一目标";
    }

    private int objectivePushScore(ObjectiveStats stats) {
        int score = 25;
        if (stats.redCoreHpRatio <= 0.35f) score += 35;
        else if (stats.lowestEnemyObjectiveRatio <= 0.35f) score += 24;
        if (stats.redTowersAlive < stats.blueTowersAlive) score += 16;
        if ("蓝方".equals(lanePressureLeader(stats))) score += 18;
        if (stats.blueHeroesAlive >= stats.redHeroesAlive) score += 8;
        return clampScore(score);
    }

    private int objectiveJungleScore(ObjectiveStats stats) {
        int score = 20;
        if (stats.lowestNeutralRatio <= 0.35f) score += 28;
        if (stats.bossesAlive > 0) score += 24;
        if (stats.jungleAlive >= 4) score += 12;
        if (stats.visibleEnemies >= 3 || stats.blueHeroesAlive > stats.redHeroesAlive) score += 10;
        return clampScore(score);
    }

    private int objectiveDefenseScore(ObjectiveStats stats) {
        int score = 18;
        if (stats.blueCoreHpRatio <= 0.35f) score += 38;
        else if (stats.lowestAllyObjectiveRatio <= 0.35f) score += 26;
        if ("红方".equals(lanePressureLeader(stats))) score += 18;
        if (stats.blueHeroesAlive < stats.redHeroesAlive) score += 14;
        if (stats.nearbyEnemies > stats.nearbyAllies) score += 8;
        return clampScore(score);
    }

    private int clampScore(int value) {
        return Math.max(0, Math.min(100, value));
    }

    private String lanePressureText(ObjectiveStats stats) {
        String leader = lanePressureLeader(stats);
        return "蓝兵 " + stats.blueMinionsAlive
                + "  红兵 " + stats.redMinionsAlive
                + "  前压 " + leader
                + "  建议 " + laneAdvice(stats, leader);
    }

    private String lanePressureLeader(ObjectiveStats stats) {
        float blueAdvance = stats.blueMinionsAlive > 0 ? stats.blueLaneAdvanceSum / stats.blueMinionsAlive : -220f;
        float redAdvance = stats.redMinionsAlive > 0 ? stats.redLaneAdvanceSum / stats.redMinionsAlive : -220f;
        float diff = blueAdvance - redAdvance;
        if (diff >= 18f) return "蓝方";
        if (diff <= -18f) return "红方";
        return "均势";
    }

    private String laneAdvice(ObjectiveStats stats, String leader) {
        if ("红方".equals(leader)) return "先清线守塔";
        if ("蓝方".equals(leader) && stats.redTowersAlive > 0) return "跟兵线磨塔";
        if ("蓝方".equals(leader)) return "带线压核心";
        return "补线后转目标";
    }

    private String jungleResourceText(ObjectiveStats stats) {
        return "小野 " + stats.jungleAlive
                + "  Boss " + stats.bossesAlive
                + "  低血 " + stats.lowestNeutralLabel + " " + percent(stats.lowestNeutralRatio)
                + "  建议 " + jungleAdvice(stats);
    }

    private String jungleAdvice(ObjectiveStats stats) {
        if (stats.lowestNeutralRatio <= 0.35f) return "收掉残血资源";
        if (stats.bossesAlive > 0 && stats.redTowersAlive < stats.blueTowersAlive) return "控Boss扩大优势";
        if (stats.bossesAlive > 0) return "清线后看Boss";
        if (stats.jungleAlive > 0) return "刷野补经济";
        return "等待刷新";
    }

    private String teamFightText(ObjectiveStats stats) {
        return "我方存活 " + stats.blueHeroesAlive + "/" + stats.blueHeroesTotal
                + "  敌方存活 " + stats.redHeroesAlive + "/" + stats.redHeroesTotal
                + "  身边 友" + stats.nearbyAllies + "/敌" + stats.nearbyEnemies;
    }

    private String teamFightAdvice(ObjectiveStats stats) {
        if (stats.blueHeroesAlive < stats.redHeroesAlive) return "等待队友复活";
        if (stats.nearbyEnemies >= 2 && stats.nearbyAllies == 0) return "避免孤身深入";
        if (stats.nearbyAllies >= stats.nearbyEnemies && stats.blueHeroesAlive >= stats.redHeroesAlive) return "可跟队压进";
        if (stats.nearbyEnemies > stats.nearbyAllies) return "先拉开等队友";
        return "清线后抱团";
    }

    private String visionText(ObjectiveStats stats) {
        return "可见敌方 " + stats.visibleEnemies + "/" + stats.redHeroesAlive
                + "  未露视野 " + stats.hiddenEnemies
                + "  身边敌方 " + stats.nearbyEnemies;
    }

    private String visionAdvice(ObjectiveStats stats) {
        if (stats.nearbyEnemies >= 2 && stats.nearbyAllies == 0) return "先撤到兵线或队友身边";
        if (stats.hiddenEnemies >= 3) return "先探草丛，避免盲进野区";
        if (stats.visibleEnemies >= 3 && stats.nearbyAllies >= 1) return "敌方露头，可跟队压资源";
        if (stats.visibleEnemies == 0) return "敌方未露头，保留位移探路";
        return "视野正常，清线后转目标";
    }

    private String statusWithActionAdvice(MobaRenderer.HeroHud hud) {
        return renderer.statusText() + "  行动建议 " + actionAdvice(hud, readObjectiveStats());
    }

    private String actionAdvice(MobaRenderer.HeroHud hud, ObjectiveStats stats) {
        if (hud.winnerCode == 1) return "复盘胜利节奏";
        if (hud.winnerCode == 2) return "复盘防守断点";
        if (!hud.alive || hud.respawnTimer > 0f || hud.state == 5) return "等待复活";
        float hpRatio = hud.maxHp > 0f ? hud.hp / hud.maxHp : 1f;
        float energyRatio = hud.maxEnergy > 0f ? hud.energy / hud.maxEnergy : 1f;
        if (stats.blueCoreHpRatio <= 0.35f || stats.lowestAllyObjectiveRatio <= 0.25f) return "回防核心";
        if (hpRatio <= 0.32f) return hud.gold >= 220f ? "回城补给并出装" : "回城补给";
        if (hud.gold >= 300f && hud.items < 3f) return "购买装备";
        if (stats.redCoreHpRatio <= 0.35f) return "压红核心";
        if (stats.lowestEnemyObjectiveRatio <= 0.35f) return "集火残血目标";
        if (hud.redBuffTimer > 0.5f && hud.blueBuffTimer > 0.5f) return "双Buff压节奏";
        if (hud.redBuffTimer > 0.5f) return "红Buff压血线";
        if (hud.blueBuffTimer > 0.5f) return "蓝Buff技能消耗";
        if (growthReadyRatio(hud) >= 0.82f) return "清线抢等级";
        if (hud.level <= 1 && growthReadyRatio(hud) < 0.5f) return "清线升二";
        if (stats.lowestNeutralRatio <= 0.35f) return "收割野区资源";
        if (energyRatio <= 0.28f) return "清线回能";
        if (hud.ultCooldown <= 0.05f && hud.energy >= 86f) return "抱团开终结";
        if (hud.fieldCooldown <= 0.05f && hud.energy >= 46f) return "领域控场";
        if (stats.blueHeroesAlive < stats.redHeroesAlive) return "等待队友复活";
        if (stats.nearbyEnemies >= 2 && stats.nearbyAllies == 0) return "避免孤身深入";
        if (stats.nearbyAllies >= 1 && stats.nearbyAllies >= stats.nearbyEnemies) return "跟队压进";
        String priority = objectivePriorityAdvice(stats);
        if ("抱团推塔压核心".equals(priority)) return "抱团推塔";
        if ("控野区资源".equals(priority)) return "控野区资源";
        if ("先守家清线".equals(priority)) return "守家清线";
        if (stats.bossesAlive > 0 && stats.redTowersAlive < stats.blueTowersAlive) return "控Boss扩大优势";
        if (stats.redTowersAlive < stats.blueTowersAlive) return "扩大推进优势";
        String laneLeader = lanePressureLeader(stats);
        if ("红方".equals(laneLeader)) return "清线守塔";
        if ("蓝方".equals(laneLeader)) return "带线推塔";
        return "清线推塔";
    }

    private String compactScoreboardText() {
        int stride = NativeGame.nativeSnapshotStride();
        float[] snapshot = new float[192 * stride];
        int used = renderer.copySnapshot(snapshot);
        StringBuilder blue = new StringBuilder("蓝方        K/D/A   金币 装备 输出/承伤\n");
        StringBuilder red = new StringBuilder("红方        K/D/A   金币 装备 输出/承伤\n");
        for (int i = 0; i + stride <= used; i += stride) {
            if ((int) snapshot[i + 1] != 0) continue;
            int id = (int) snapshot[i];
            String line = String.format(
                    java.util.Locale.US,
                    "#%-2d       %d/%d/%d   %4d  %d   %d/%d\n",
                    id,
                    (int) snapshot[i + 6],
                    (int) snapshot[i + 7],
                    (int) snapshot[i + 8],
                    (int) snapshot[i + 5],
                    stride > 9 ? (int) snapshot[i + 9] : 0,
                    stride > 25 ? (int) snapshot[i + 25] : 0,
                    stride > 26 ? (int) snapshot[i + 26] : 0);
            if ((int) snapshot[i + 2] == 0) blue.append(line);
            else if ((int) snapshot[i + 2] == 1) red.append(line);
        }
        return blue + "\n" + red;
    }

    private String resultScoreboardText() {
        int stride = NativeGame.nativeSnapshotStride();
        float[] snapshot = new float[192 * stride];
        int used = renderer.copySnapshot(snapshot);
        String[] blueRows = new String[5];
        String[] redRows = new String[5];
        int blueCount = 0;
        int redCount = 0;
        for (int i = 0; i + stride <= used; i += stride) {
            if ((int) snapshot[i + 1] != 0) continue;
            String line = String.format(
                    java.util.Locale.US,
                    "#%-2d %d/%d/%d 装%d %d/%d",
                    (int) snapshot[i],
                    (int) snapshot[i + 6],
                    (int) snapshot[i + 7],
                    (int) snapshot[i + 8],
                    stride > 9 ? (int) snapshot[i + 9] : 0,
                    stride > 25 ? (int) snapshot[i + 25] : 0,
                    stride > 26 ? (int) snapshot[i + 26] : 0);
            if ((int) snapshot[i + 2] == 0 && blueCount < blueRows.length) blueRows[blueCount++] = line;
            else if ((int) snapshot[i + 2] == 1 && redCount < redRows.length) redRows[redCount++] = line;
        }
        StringBuilder board = new StringBuilder("全场战绩\n")
                .append(teamAdvantageText(readTeamStats(snapshot, used, stride)))
                .append("\n蓝方 KDA 装备 输出/承伤     红方 KDA 装备 输出/承伤\n");
        int rowCount = Math.max(blueCount, redCount);
        for (int i = 0; i < rowCount; i++) {
            String blue = blueRows[i] == null ? "" : blueRows[i];
            String red = redRows[i] == null ? "" : redRows[i];
            board.append(String.format(java.util.Locale.US, "%-18s  %s\n", blue, red));
        }
        return board.toString().trim();
    }

    private String resultReviewText(MobaRenderer.HeroHud hud) {
        int stride = NativeGame.nativeSnapshotStride();
        float[] snapshot = new float[192 * stride];
        int used = renderer.copySnapshot(snapshot);
        TeamStats teamStats = readTeamStats(snapshot, used, stride);
        int playerTeam = 0;
        int playerGold = Math.round(hud.gold);
        int playerItems = Math.round(hud.items);
        int playerItemValue = Math.round(hud.itemValue);
        int playerKills = Math.round(hud.kills);
        int playerDeaths = Math.round(hud.deaths);
        int playerAssists = Math.round(hud.assists);
        int playerDamage = Math.round(hud.damageDealt);
        int playerDamageTaken = Math.round(hud.damageTaken);
        int bestId = 0;
        int bestTeam = 0;
        int bestKills = 0;
        int bestDeaths = 0;
        int bestAssists = 0;
        int bestImpact = Integer.MIN_VALUE;
        for (int i = 0; i + stride <= used; i += stride) {
            if ((int) snapshot[i + 1] != 0) continue;
            int id = (int) snapshot[i];
            int team = (int) snapshot[i + 2];
            int gold = (int) snapshot[i + 5];
            int kills = (int) snapshot[i + 6];
            int deaths = (int) snapshot[i + 7];
            int assists = (int) snapshot[i + 8];
            int items = stride > 9 ? (int) snapshot[i + 9] : 0;
            int damageDealt = stride > 25 ? (int) snapshot[i + 25] : 0;
            int damageTaken = stride > 26 ? (int) snapshot[i + 26] : 0;
            if (id == 1) {
                playerTeam = team;
                playerGold = gold;
                playerItems = items;
                playerKills = kills;
                playerDeaths = deaths;
                playerAssists = assists;
                playerDamage = damageDealt;
                playerDamageTaken = damageTaken;
            }
            int impact = kills * 320
                    + assists * 160
                    + Math.round(gold * 0.28f)
                    + Math.round(damageDealt * 0.08f)
                    + Math.round(damageTaken * 0.035f)
                    - deaths * 180;
            if (impact > bestImpact) {
                bestImpact = impact;
                bestId = id;
                bestTeam = team;
                bestKills = kills;
                bestDeaths = deaths;
                bestAssists = assists;
            }
        }
        int winningTeam = hud.winnerCode == 2 ? 1 : 0;
        int playerTeamKills = playerTeam == 0 ? hud.blueKills : hud.redKills;
        int playerTeamGold = playerTeam == 0 ? teamStats.blueGold : teamStats.redGold;
        int playerTeamDamage = playerTeam == 0 ? teamStats.blueDamage : teamStats.redDamage;
        int playerTeamDamageTaken = playerTeam == 0 ? teamStats.blueDamageTaken : teamStats.redDamageTaken;
        int killParticipation = playerTeamKills > 0 ? Math.round(((playerKills + playerAssists) * 100f) / playerTeamKills) : 0;
        int goldShare = percentShare(playerGold, playerTeamGold);
        int damageShare = percentShare(playerDamage, playerTeamDamage);
        int damageTakenShare = percentShare(playerDamageTaken, playerTeamDamageTaken);
        int playerEconomy = playerGold + playerItemValue;
        MobaRenderer.ReviewSignals reviewSignals = renderer.reviewSignals();
        String coachTags = coachTags(killParticipation, goldShare, damageShare, damageTakenShare, playerDeaths, playerItemValue, reviewSignals, playerTeam == winningTeam);
        String advice = coachAdvice(killParticipation, goldShare, damageShare, playerDeaths, playerItemValue, reviewSignals, playerTeam == winningTeam);
        String side = winningTeam == 0 ? "蓝方" : "红方";
        int goldLead = winningTeam == 0 ? teamStats.blueGold - teamStats.redGold : teamStats.redGold - teamStats.blueGold;
        int damageLead = winningTeam == 0 ? teamStats.blueDamage - teamStats.redDamage : teamStats.redDamage - teamStats.blueDamage;
        int itemLead = winningTeam == 0 ? teamStats.blueItems - teamStats.redItems : teamStats.redItems - teamStats.blueItems;
        String highlight = goldLead >= 600
                ? side + "经济领先 " + goldLead
                : itemLead >= 2
                ? side + "装备领先 " + itemLead
                : damageLead >= 800
                ? side + "输出压制 " + damageLead
                : side + "关键资源处理更稳";
        return "复盘摘要"
                + "\nMVP #" + bestId + " " + (bestTeam == 0 ? "蓝" : "红") + "方 " + bestKills + "/" + bestDeaths + "/" + bestAssists + " 影响 " + bestImpact
                + "\n团队经济 " + teamStats.blueGold + ":" + teamStats.redGold + "    团队装备 " + teamStats.blueItems + ":" + teamStats.redItems
                + "\n团队输出 " + teamStats.blueDamage + ":" + teamStats.redDamage + "    我的装备 " + playerItems
                + "\n我的经济 " + playerEconomy + "    装备价值 " + playerItemValue
                + "\n经济节奏 " + economyTempoText(playerGold, playerItemValue, playerItems)
                + "\n成长复盘 " + growthStateText(hud)
                + "\n成长建议 " + growthAdvice(hud)
                + "\n增益复盘 " + buffStateText(hud)
                + "\n增益建议 " + buffAdvice(hud)
                + "\nAI教练 " + coachTags
                + "\n参团 " + killParticipation + "% · 经济 " + goldShare + "% · 输出 " + damageShare + "% · 承伤 " + damageTakenShare + "%"
                + "\n" + highlight
                + "\n" + advice;
    }

    private TeamStats readTeamStats() {
        int stride = NativeGame.nativeSnapshotStride();
        float[] snapshot = new float[192 * stride];
        int used = renderer.copySnapshot(snapshot);
        return readTeamStats(snapshot, used, stride);
    }

    private TeamStats readTeamStats(float[] snapshot, int used, int stride) {
        TeamStats stats = new TeamStats();
        for (int i = 0; i + stride <= used; i += stride) {
            if ((int) snapshot[i + 1] != 0) continue;
            int team = (int) snapshot[i + 2];
            int gold = (int) snapshot[i + 5];
            int items = stride > 9 ? (int) snapshot[i + 9] : 0;
            int damageDealt = stride > 25 ? (int) snapshot[i + 25] : 0;
            int damageTaken = stride > 26 ? (int) snapshot[i + 26] : 0;
            if (team == 0) {
                stats.blueGold += gold;
                stats.blueItems += items;
                stats.blueDamage += damageDealt;
                stats.blueDamageTaken += damageTaken;
            } else if (team == 1) {
                stats.redGold += gold;
                stats.redItems += items;
                stats.redDamage += damageDealt;
                stats.redDamageTaken += damageTaken;
            }
        }
        return stats;
    }

    private String teamAdvantageText(TeamStats stats) {
        int blueEconomy = stats.blueGold + stats.blueItems * 300;
        int redEconomy = stats.redGold + stats.redItems * 300;
        int goldDiff = blueEconomy - redEconomy;
        int itemDiff = stats.blueItems - stats.redItems;
        int damageDiff = stats.blueDamage - stats.redDamage;
        String leader = Math.abs(goldDiff) >= 100 || Math.abs(itemDiff) > 0 || Math.abs(damageDiff) >= 300
                ? (goldDiff > 0 || (goldDiff == 0 && (itemDiff > 0 || damageDiff > 0)) ? "蓝方" : "红方")
                : "均势";
        return "团队差距 金币 " + signed(goldDiff)
                + " · 装备 " + signed(itemDiff)
                + " · 输出 " + signed(damageDiff)
                + " · 领先 " + leader;
    }

    private String signed(int value) {
        return value > 0 ? "+" + value : String.valueOf(value);
    }

    private String percent(float ratio) {
        return Math.round(Math.max(0f, Math.min(1f, ratio)) * 100f) + "%";
    }

    private int percentShare(int value, int total) {
        return total > 0 ? Math.round((value * 100f) / total) : 0;
    }

    private String affordableItemText(float gold) {
        StringBuilder items = new StringBuilder();
        appendAffordableItem(items, gold >= 300f ? "战刃" : null);
        appendAffordableItem(items, gold >= 280f ? "战甲" : null);
        appendAffordableItem(items, gold >= 220f ? "疾靴" : null);
        return items.length() == 0 ? "暂无" : items.toString();
    }

    private void appendAffordableItem(StringBuilder items, String item) {
        if (item == null) return;
        if (items.length() > 0) items.append('/');
        items.append(item);
    }

    private String buffStateText(MobaRenderer.HeroHud hud) {
        return "红Buff " + one(hud.redBuffTimer) + "s  蓝Buff " + one(hud.blueBuffTimer) + "s";
    }

    private String runtimeText(MobaRenderer.HeroHud hud) {
        return "FPS " + hud.fps
                + " 实体 " + hud.entityCount
                + " 快照 " + hud.snapshotCount
                + " 事件 " + hud.eventCount
                + " 战报 " + hud.timelineCount;
    }

    private String runtimeAdvice(MobaRenderer.HeroHud hud) {
        if (hud.fps > 0 && hud.fps < 28) return "降低特效并检查高频逻辑";
        if (hud.snapshotCount > 150 || hud.entityCount > 150) return "关注单位数量和绘制压力";
        if (hud.eventCount >= 12) return "团战事件密集，注意日志吞吐";
        if (hud.timelineCount >= 6) return "关键战报充足，可进入复盘";
        return "运行稳定，继续观察团战帧率";
    }

    private String roleEvaluationText(MobaRenderer.HeroHud hud, TeamStats stats) {
        int teamGold = stats.blueGold + stats.blueItems * 300;
        int teamDamage = stats.blueDamage;
        int teamDamageTaken = stats.blueDamageTaken;
        int economyShare = percentShare(Math.round(hud.gold + hud.itemValue), teamGold);
        int damageShare = percentShare(Math.round(hud.damageDealt), teamDamage);
        int takenShare = percentShare(Math.round(hud.damageTaken), teamDamageTaken);
        return "输出 " + damageShare + "% 承伤 " + takenShare + "% 经济 " + economyShare + "% " + roleTag(damageShare, takenShare, economyShare);
    }

    private String roleTag(int damageShare, int takenShare, int economyShare) {
        if (damageShare >= 30) return "输出核心";
        if (takenShare >= 30) return "前排承伤";
        if (economyShare >= 24) return "经济发育";
        if (damageShare >= 18 && takenShare >= 18) return "均衡参战";
        return "目标游走";
    }

    private String roleAdvice(MobaRenderer.HeroHud hud, TeamStats stats) {
        int teamGold = stats.blueGold + stats.blueItems * 300;
        int damageShare = percentShare(Math.round(hud.damageDealt), stats.blueDamage);
        int takenShare = percentShare(Math.round(hud.damageTaken), stats.blueDamageTaken);
        int economyShare = percentShare(Math.round(hud.gold + hud.itemValue), teamGold);
        if (damageShare >= 30) return "保持输出位，等队友开视野后进场";
        if (takenShare >= 30) return "先手承压后及时拉开等技能";
        if (economyShare >= 24) return "经济领先，优先带线转目标";
        if (hud.deaths >= 2f) return "减少孤身深入，补参团和视野";
        if (hud.assists + hud.kills <= 0f) return "靠近队友补参团";
        return "保持清线节奏，跟队拿目标";
    }

    private String growthStateText(MobaRenderer.HeroHud hud) {
        int xp = Math.max(0, Math.round(hud.xp));
        int xpNext = Math.max(1, Math.round(hud.xpNext));
        return "Lv." + Math.max(1, hud.level) + " 经验 " + xp + "/" + xpNext + " " + percent(growthReadyRatio(hud));
    }

    private float growthReadyRatio(MobaRenderer.HeroHud hud) {
        return hud.xpNext > 0f ? Math.max(0f, Math.min(1f, hud.xp / hud.xpNext)) : 0f;
    }

    private String growthAdvice(MobaRenderer.HeroHud hud) {
        float ratio = growthReadyRatio(hud);
        if (hud.level <= 1 && ratio < 0.5f) return "优先清线升二";
        if (ratio >= 0.82f) return "补一波经验抢等级";
        if (hud.level >= 4 && hud.ultCooldown <= 0.05f) return "等级成型，跟队打终结";
        if (hud.level >= 3) return "等级稳定，转线拿资源";
        return "清线补经验";
    }

    private String buffAdvice(MobaRenderer.HeroHud hud) {
        boolean red = hud.redBuffTimer > 0.5f;
        boolean blue = hud.blueBuffTimer > 0.5f;
        if (red && blue) return "双Buff在线，优先压线转目标";
        if (red) return "红Buff在线，普攻压低敌方血线";
        if (blue) return "蓝Buff在线，优先技能消耗";
        if (hud.energy < hud.maxEnergy * 0.35f) return "暂无Buff，先清线回能";
        return "暂无Buff，清线后争夺野区";
    }

    private String itemAdvice(MobaRenderer.HeroHud hud) {
        if (hud.items >= 3f) return "装备已成型，围绕目标推进";
        if (hud.gold >= 300f) return "优先战刃提升输出";
        if (hud.gold >= 280f) return "可补战甲提高容错";
        if (hud.gold >= 220f) return "可买疾靴加快转线";
        return "继续清线打野攒经济";
    }

    private String economyTempoText(int gold, int itemValue, int items) {
        int economy = gold + itemValue;
        String next = gold >= 300
                ? "可补战刃"
                : gold >= 280
                ? "可补战甲"
                : gold >= 220
                ? "可补疾靴"
                : "继续攒钱";
        String stage = items >= 3
                ? "成型"
                : itemValue >= 300
                ? "首件成型"
                : "待成型";
        return "总经济 " + economy + " · 装备价值 " + itemValue + " · " + stage + " · " + next;
    }

    private String coachTags(int killParticipation, int goldShare, int damageShare, int damageTakenShare, int deaths, int itemValue, MobaRenderer.ReviewSignals reviewSignals, boolean won) {
        StringBuilder tags = new StringBuilder();
        appendTag(tags, killParticipation >= 60 ? "高参团" : killParticipation < 35 ? "参团偏低" : null);
        appendTag(tags, goldShare >= 24 ? "经济核心" : null);
        appendTag(tags, itemValue >= 300 ? "装备成型" : null);
        appendTag(tags, damageShare >= 30 ? "输出核心" : null);
        appendTag(tags, damageTakenShare >= 30 ? "前排承压" : null);
        appendTag(tags, deaths >= 3 ? "阵亡偏多" : null);
        appendTag(tags, reviewSignals.blockedSkills > 0 ? "技能节奏需稳" : null);
        appendTag(tags, reviewSignals.recalls + reviewSignals.recovers > 0 ? "续航处理" : null);
        appendTag(tags, reviewSignals.deaths > 0 && reviewSignals.respawns > 0 ? "复活后重整" : null);
        appendTag(tags, reviewSignals.objectiveEvents >= 2 ? "目标参与" : null);
        if (tags.length() == 0) appendTag(tags, won ? "节奏稳定" : "等待机会");
        return tags.toString();
    }

    private void appendTag(StringBuilder tags, String tag) {
        if (tag == null) return;
        if (tags.length() > 0) tags.append(" / ");
        tags.append(tag);
    }

    private String coachAdvice(int killParticipation, int goldShare, int damageShare, int deaths, int itemValue, MobaRenderer.ReviewSignals reviewSignals, boolean won) {
        if (reviewSignals.blockedSkills > 0) return "建议：技能受阻后先调整站位和目标，再接控制或终结技能";
        if (reviewSignals.deaths > 0 && reviewSignals.respawns > 0) return "建议：复活后优先补状态和清线，再跟随队友争夺目标";
        if (deaths >= 3) return "建议：减少无视野交战，保留技能等队友到位";
        if (reviewSignals.recalls + reviewSignals.recovers > 0 && itemValue >= 300 && won) return "建议：续航和装备节奏已形成，回补后优先抱团推进";
        if (killParticipation < 35) return "建议：多跟随兵线转中立资源，提升参团率和地图影响";
        if (itemValue >= 300 && won) return "建议：装备成型后围绕强势期推进，优先换塔和中立资源";
        if (goldShare >= 24 && won) return "建议：经济领先时围绕优势路推进，压缩敌方野区";
        if (damageShare >= 30) return "建议：保持输出位置，等前排开视野后再进场收割";
        return won ? "建议：继续围绕优势路滚动推塔" : "建议：中段更早抱团换资源";
    }

    /** Save a PNG of the current battle frame for visual verification. */
    public void captureFrame(final java.io.File target){
        surface.captureFrame(new java.util.function.Consumer<android.graphics.Bitmap>(){
            public void accept(android.graphics.Bitmap bitmap){
                if(bitmap==null)return;
                try(java.io.OutputStream out=new java.io.FileOutputStream(target)){
                    boolean ok=bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG,100,out);
                    android.util.Log.i("MobaCapture","written="+ok+" bytes="+target.length());
                }catch(java.io.IOException error){android.util.Log.i("MobaCapture","write failed",error);}
            }
        });
    }

    public void resume() {
        if (closed) return;
        surface.onResume();
        renderer.resume();
    }

    public void pause() {
        renderer.pause();
        surface.onPause();
    }

    @Override
    public void close() {
        if (closed) return;
        closed = true;
        pause();
        surface.close();
        renderer.close();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().widthPixels / 1000f);
    }

    private final class SkillButton extends Button {
        private final Paint art = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final int action;
        private boolean holding;
        private String cooldownLabel="";
        private final Runnable repeatAttack = new Runnable(){public void run(){if(!holding||closed)return;renderer.requestAction(MobaRenderer.ACTION_ATTACK);postDelayed(this,120);}};
        @Override public boolean onTouchEvent(MotionEvent event){
            if(action!=1)return super.onTouchEvent(event);
            if(!isEnabled())return false;
            if(event.getActionMasked()==MotionEvent.ACTION_DOWN){holding=true;post(repeatAttack);setPressed(true);return true;}
            if(event.getActionMasked()==MotionEvent.ACTION_UP || event.getActionMasked()==MotionEvent.ACTION_CANCEL){holding=false;removeCallbacks(repeatAttack);setPressed(false);return true;}
            return true;
        }
        @Override protected void onDetachedFromWindow(){holding=false;removeCallbacks(repeatAttack);super.onDetachedFromWindow();}
        SkillButton(Context context,int action) {super(context);this.action=action;setBackgroundColor(Color.TRANSPARENT);}
        @Override protected void onDraw(Canvas canvas) {
            float cx=getWidth()*.5f,cy=getHeight()*.46f,r=getWidth()*.40f;
            int top=action==4?0xffb878cc:action==5?0xff79b88c:0xff779eb8;
            art.setShader(new android.graphics.RadialGradient(cx-r*.3f,cy-r*.4f,r*1.6f,top,0xff10283c,android.graphics.Shader.TileMode.CLAMP));
            art.setStyle(Paint.Style.FILL);canvas.drawCircle(cx,cy,r,art);art.setShader(null);
            art.setStyle(Paint.Style.STROKE);art.setStrokeWidth(dp(1));art.setColor(0xffc1b482);canvas.drawCircle(cx,cy,r,art);
            art.setColor(0x669de1e8);canvas.drawCircle(cx,cy,r-dp(3),art);art.setStrokeWidth(dp(2));art.setColor(0xffecedce);
            if(action==1 || action==2) {
                canvas.drawLine(cx-r*.35f,cy+r*.35f,cx+r*.35f,cy-r*.35f,art);
                canvas.drawLine(cx-r*.36f,cy+r*.08f,cx-r*.08f,cy+r*.36f,art);
                android.graphics.Path blade=new android.graphics.Path();blade.moveTo(cx-r*.04f,cy);blade.lineTo(cx+r*.38f,cy-r*.48f);blade.lineTo(cx+r*.24f,cy-r*.02f);canvas.drawPath(blade,art);
                if(action==2){canvas.drawLine(cx-r*.5f,cy-r*.2f,cx-r*.2f,cy-r*.5f,art);canvas.drawLine(cx-r*.42f,cy-r*.05f,cx-r*.1f,cy-r*.37f,art);}
            } else if(action==3 || action==4) {
                android.graphics.Path star=new android.graphics.Path();for(int i=0;i<8;i++){double a=i*Math.PI/4;float radius=i%2==0?r*.47f:r*.17f;float x=cx+(float)Math.cos(a)*radius,y=cy+(float)Math.sin(a)*radius;if(i==0)star.moveTo(x,y);else star.lineTo(x,y);}star.close();canvas.drawPath(star,art);if(action==3)canvas.drawCircle(cx,cy,r*.6f,art);
            } else if(action==5){canvas.drawLine(cx-r*.37f,cy,cx+r*.37f,cy,art);canvas.drawLine(cx,cy-r*.37f,cx,cy+r*.37f,art);}
            else {canvas.drawOval(cx-r*.45f,cy,cx+r*.45f,cy+r*.38f,art);canvas.drawLine(cx,cy+r*.10f,cx,cy-r*.45f,art);canvas.drawLine(cx,cy-r*.45f,cx-r*.2f,cy-r*.18f,art);canvas.drawLine(cx,cy-r*.45f,cx+r*.2f,cy-r*.18f,art);}
            art.setStyle(Paint.Style.FILL);art.setTypeface(android.graphics.Typeface.create("sans-serif-medium",0));art.setTextAlign(Paint.Align.CENTER);art.setTextSize(dp(10));art.setColor(0xffedf1e6);
            String[] parts=getText().toString().split("\n");canvas.drawText(parts[0],cx,getHeight()-dp(1),art);
            if(!cooldownLabel.isEmpty()){art.setColor(0xcc102334);canvas.drawCircle(cx,cy,r-dp(3),art);art.setColor(Color.WHITE);art.setTextSize(dp(21));canvas.drawText(cooldownLabel,cx,cy+dp(7),art);}
        }
    }

    private final class BattleOverlay extends View {
        private final Paint p=new Paint(3);
        BattleOverlay(Context context){super(context);}
        @Override protected void onDraw(Canvas c){
            MobaRenderer.HeroHud hud=renderer.heroHud();float s=getWidth()/1000f;c.save();c.scale(s,s);float h=getHeight()/s;
            p.setColor(0xb01a303e);c.drawRoundRect(823,9,987,34,3,3,p);p.setColor(0xffedf2e7);p.setTextSize(13);c.drawText(timeText(hud.matchTimeSeconds)+"   "+hud.blueKills+" : "+hud.redKills+(((MainActivity)getContext()).profile().setting("show_fps",false)?"   FPS "+hud.fps:""),832,27,p);
            p.setColor(0xc0172b38);c.drawRoundRect(350,h-45,528,h-8,6,6,p);
            p.setTextSize(12);p.setTypeface(android.graphics.Typeface.create("sans-serif-medium",0));p.setColor(0xffe6d5a4);c.drawText(HeroModels.NAMES[selectedHero]+"  Lv."+Math.max(1,hud.level),360,h-29,p);
            p.setColor(0xff354b4d);c.drawRoundRect(361,h-23,516,h-16,2,2,p);
            p.setColor(0xff87d4a4);c.drawRoundRect(361,h-23,361+155*Math.max(0,Math.min(1,hud.hp/Math.max(1,hud.maxHp))),h-16,2,2,p);
            p.setColor(0xff58bace);c.drawRect(361,h-13,361+155*Math.max(0,Math.min(1,hud.energy/Math.max(1,hud.maxEnergy))),h-11,p);
            p.setColor(0xcc132b3a);c.drawRoundRect(15,131,174,151,3,3,p);p.setTextSize(11);p.setColor(0xffecd395);c.drawText("金币  "+(int)hud.gold+"   ·   装备商店",22,145,p);
            p.setColor(0xffd1dccf);p.setTextSize(10);c.drawText("K / D / A   "+(int)hud.kills+" / "+(int)hud.deaths+" / "+(int)hud.assists,145,25,p);
            String notice=renderer.currentNotice();
            if(!notice.isEmpty()){p.setTextAlign(Paint.Align.CENTER);p.setTextSize(14);p.setColor(0xc5132a38);c.drawRoundRect(390,70,610,99,5,5,p);p.setColor(0xffeee1b5);c.drawText(notice,500,90,p);p.setTextAlign(Paint.Align.LEFT);}
            c.restore();
        }
    }

    private static final class TeamStats {
        int blueGold;
        int redGold;
        int blueItems;
        int redItems;
        int blueDamage;
        int redDamage;
        int blueDamageTaken;
        int redDamageTaken;
    }

    private static final class ObjectiveStats {
        int blueTowersAlive;
        int blueTowersTotal;
        int redTowersAlive;
        int redTowersTotal;
        int blueMinionsAlive;
        int redMinionsAlive;
        int blueHeroesAlive;
        int redHeroesAlive;
        int blueHeroesTotal;
        int redHeroesTotal;
        int nearbyAllies;
        int nearbyEnemies;
        int visibleEnemies;
        int hiddenEnemies;
        int jungleAlive;
        int bossesAlive;
        float blueLaneAdvanceSum;
        float redLaneAdvanceSum;
        float blueCoreHpRatio = 1f;
        float redCoreHpRatio = 1f;
        float lowestNeutralRatio = Float.MAX_VALUE;
        float lowestEnemyObjectiveRatio = Float.MAX_VALUE;
        float lowestAllyObjectiveRatio = Float.MAX_VALUE;
        String lowestNeutralLabel = "暂无";
        String lowestEnemyObjectiveLabel = "暂无";
        String lowestAllyObjectiveLabel = "暂无";

        void normalize() {
            if (lowestNeutralRatio == Float.MAX_VALUE) lowestNeutralRatio = 1f;
            if (lowestEnemyObjectiveRatio == Float.MAX_VALUE) lowestEnemyObjectiveRatio = 1f;
            if (lowestAllyObjectiveRatio == Float.MAX_VALUE) lowestAllyObjectiveRatio = 1f;
        }
    }

    private static final class JoystickView extends View {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final MobaRenderer renderer;
        private float knobX;
        private float knobY;

        JoystickView(Context context, MobaRenderer renderer) {
            super(context);
            this.renderer = renderer;
            setBackgroundColor(Color.TRANSPARENT);
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() * 0.5f;
            float cy = getHeight() * 0.5f;
            float radius = Math.min(getWidth(), getHeight()) * 0.44f;
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(0x333e6373);
            canvas.drawCircle(cx, cy, radius, paint);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(4f);
            paint.setColor(0xbbc5b77f);
            canvas.drawCircle(cx, cy, radius, paint);
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(0x997daebe);
            canvas.drawCircle(cx + knobX * radius * 0.72f, cy + knobY * radius * 0.72f, radius * 0.28f, paint);
        }

        @Override
        public boolean onTouchEvent(MotionEvent event) {
            if (event.getActionMasked() == MotionEvent.ACTION_UP || event.getActionMasked() == MotionEvent.ACTION_CANCEL) {
                knobX = 0f;
                knobY = 0f;
                renderer.setInput(0f, 0f);
                invalidate();
                return true;
            }
            float cx = getWidth() * 0.5f;
            float cy = getHeight() * 0.5f;
            float dx = event.getX() - cx;
            float dy = event.getY() - cy;
            float len = (float) Math.sqrt(dx * dx + dy * dy);
            if (len > 0.01f) {
                knobX = Math.max(-1f, Math.min(1f, dx / Math.max(1f, len)));
                knobY = Math.max(-1f, Math.min(1f, dy / Math.max(1f, len)));
                float force = Math.min(1f, len / (Math.min(getWidth(),getHeight())*.36f));
                renderer.setInput(knobX*force, knobY*force);
            }
            invalidate();
            return true;
        }
    }

    private static final class MiniMapView extends View {
        private static final int CAPACITY = 192 * NativeGame.nativeSnapshotStride();
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final MobaRenderer renderer;
        private final float[] snapshot = new float[CAPACITY];

        MiniMapView(Context context, MobaRenderer renderer) {
            super(context);
            this.renderer = renderer;
            setBackgroundColor(Color.TRANSPARENT);
        }

        private float downX,downY,touchX,touchY;
        private boolean panning;
        private final Runnable beginPan=()->{panning=true;panCamera();};
        private void panCamera(){renderer.previewCamera((touchX-10)/Math.max(1,getWidth()-20)*224-112,(touchY-10)/Math.max(1,getHeight()-20)*224-112);}
        @Override public boolean onTouchEvent(MotionEvent event){
            touchX=event.getX();touchY=event.getY();
            switch(event.getActionMasked()){
                case MotionEvent.ACTION_DOWN:downX=touchX;downY=touchY;panning=false;postDelayed(beginPan,220);return true;
                case MotionEvent.ACTION_MOVE:
                    if(!panning&&Math.hypot(touchX-downX,touchY-downY)>android.view.ViewConfiguration.get(getContext()).getScaledTouchSlop()){removeCallbacks(beginPan);panning=true;}
                    if(panning)panCamera();return true;
                case MotionEvent.ACTION_UP:removeCallbacks(beginPan);renderer.followPlayerCamera();if(!panning)performClick();panning=false;return true;
                case MotionEvent.ACTION_CANCEL:removeCallbacks(beginPan);renderer.followPlayerCamera();panning=false;return true;
                default:return true;
            }
        }
        @Override protected void onDetachedFromWindow(){removeCallbacks(beginPan);renderer.followPlayerCamera();super.onDetachedFromWindow();}

        @Override
        protected void onDraw(Canvas canvas) {
            float w = getWidth();
            float h = getHeight();
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(0xaa071019);
            canvas.drawRoundRect(0f, 0f, w, h, 18f, 18f, paint);
            paint.setColor(0xff365c50);
            canvas.drawRoundRect(10f, 10f, w - 10f, h - 10f, 14f, 14f, paint);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(4f);
            paint.setColor(0xbbc5b77f);
            canvas.drawRoundRect(0f, 0f, w, h, 18f, 18f, paint);
            paint.setStyle(Paint.Style.FILL);

            paint.setStyle(Paint.Style.STROKE);paint.setStrokeCap(Paint.Cap.ROUND);
            paint.setColor(0xff357584);paint.setStrokeWidth((w-20)*12/224f);
            canvas.drawLine(mapX(-105,w),mapY(-105,h),mapX(105,w),mapY(105,h),paint);
            paint.setColor(0xff213e46);
            for(int contour=0;contour<ArenaLayout.STROKES.length;contour++){
                float[][] points=ArenaLayout.STROKES[contour];paint.setStrokeWidth(ArenaLayout.RADII[contour]*2*(w-20)/224f);
                Path path=new Path();path.moveTo(mapX(points[0][0],w),mapY(points[0][1],h));
                for(int j=1;j<points.length;j++)path.lineTo(mapX(points[j][0],w),mapY(points[j][1],h));
                canvas.drawPath(path,paint);
            }
            paint.setStrokeCap(Paint.Cap.BUTT);paint.setStyle(Paint.Style.FILL);

            for (float[][] lane : LANES) {
                for (int i = 0; i + 1 < lane.length; i++) {
                    drawLane(canvas, w, h, lane[i][0], lane[i][1], lane[i + 1][0], lane[i + 1][1]);
                }
            }

            int used = renderer.copySnapshot(snapshot);
            int stride = NativeGame.nativeSnapshotStride();
            for (int i = 0; i + stride <= used; i += stride) {
                if (snapshot[i + 3] <= 0f) continue;
                int kind = (int) snapshot[i + 1];
                int team = (int) snapshot[i + 2];
                if (!renderer.visibleToPlayer(kind, team, snapshot[i + 10], snapshot[i + 11])) continue;
                float x = mapX(snapshot[i + 10], w);
                float y = mapY(snapshot[i + 11], h);
                float radius = kind == 0 ? 5.2f : kind == 1 ? 2.8f : kind == 4 ? 3.4f : 4.6f;
                paint.setColor(team == 0 ? 0xff42cfff : team == 1 ? 0xffff6464 : 0xff35e878);
                if (kind == 2 || kind == 3) canvas.drawRect(x - radius, y - radius, x + radius, y + radius, paint);
                else canvas.drawCircle(x, y, radius, paint);
            }
            postInvalidateDelayed(120);
        }

        private void drawLane(Canvas canvas, float w, float h, float x1, float z1, float x2, float z2) {
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(5f);
            paint.setColor(0xaa95b49a);
            canvas.drawLine(mapX(x1, w), mapY(z1, h), mapX(x2, w), mapY(z2, h), paint);
            paint.setStyle(Paint.Style.FILL);
        }

        private float mapX(float x, float width) {
            return 10f + ((x + 112f) / 224f) * (width - 20f);
        }

        private float mapY(float z, float height) {
            return 10f + ((z + 112f) / 224f) * (height - 20f);
        }

        private static final float[][][] LANES = {
                {{-96f, 96f}, {-96f, 0f}, {-96f, -96f}, {0f, -96f}, {96f, -96f}},
                {{-96f, 96f}, {-48f, 48f}, {0f, 0f}, {48f, -48f}, {96f, -96f}},
                {{-96f, 96f}, {0f, 96f}, {96f, 96f}, {96f, 0f}, {96f, -96f}},
        };
    }
}
