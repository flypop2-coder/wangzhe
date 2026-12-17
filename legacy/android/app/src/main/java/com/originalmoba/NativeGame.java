package com.originalmoba;

/** Thin Android binding over the Rust MOBA core. */
public final class NativeGame implements AutoCloseable {
    static {
        System.loadLibrary("moba_core");
    }

    private long handle;

    public NativeGame() {
        handle = nativeCreate();
    }

    public long handle() {
        return handle;
    }

    public void tick(float dt) {
        nativeTick(handle, dt);
    }

    public boolean moveEntity(int entityId, float dx, float dz) {
        return nativeMoveEntity(handle, entityId, dx, dz);
    }

    public boolean basicAttack(int sourceId, int targetId) {
        return nativeBasicAttack(handle, sourceId, targetId);
    }

    public int spawnStructure(int team, float x, float z, boolean core, float range, float attack, float hp) {
        return nativeSpawnStructure(handle, team, x, z, core, range, attack, hp);
    }

    public boolean castDash(int heroId, float dx, float dz) {
        return nativeCastDash(handle, heroId, dx, dz);
    }

    public boolean castField(int heroId) {
        return nativeCastField(handle, heroId);
    }

    public boolean castUltimate(int heroId, int targetId) {
        return nativeCastUltimate(handle, heroId, targetId);
    }

    public boolean recall(int heroId) {
        return nativeRecall(handle, heroId);
    }

    public boolean recover(int heroId) {
        return nativeRecover(handle, heroId);
    }

    public boolean buyItem(int heroId, int itemIndex) {
        return nativeBuyItem(handle, heroId, itemIndex);
    }

    public int entityCount() {
        return nativeEntityCount(handle);
    }

    public int entityGold(int entityId) {
        return nativeEntityGold(handle, entityId);
    }

    public int blueKills() {
        return nativeBlueKills(handle);
    }

    public int redKills() {
        return nativeRedKills(handle);
    }

    public int winnerCode() {
        return nativeWinnerCode(handle);
    }

    public int snapshotNumbersLen() {
        return nativeSnapshotNumbersLen(handle);
    }

    public int eventNumbersLen() {
        return nativeEventNumbersLen(handle);
    }

    public int writeSnapshotToPointer(long floatPtr, int floatCount) {
        return nativeWriteSnapshotNumbers(handle, floatPtr, floatCount);
    }

    public int writeSnapshot(float[] out) {
        return nativeWriteSnapshotArray(handle, out);
    }

    public int drainEventsToPointer(long floatPtr, int floatCount) {
        return nativeDrainEventNumbers(handle, floatPtr, floatCount);
    }

    public int drainEvents(float[] out) {
        return nativeDrainEventArray(handle, out);
    }

    public void setPlayerControlled(int entityId, boolean controlled) {
        nativeSetPlayerControlled(handle, entityId, controlled);
    }

    public void setAutoSpawnWaves(boolean enabled) {
        nativeSetAutoSpawnWaves(handle, enabled);
    }

    @Override
    public void close() {
        if (handle != 0) {
            nativeDestroy(handle);
            handle = 0;
        }
    }

    public boolean configureHero(int entityId, int style) { return nativeConfigureHero(handle, entityId, style); }
    private static native boolean nativeConfigureHero(long handle, int entityId, int style);

    public static native int nativeSnapshotStride();
    public static native int nativeEventStride();

    private static native long nativeCreate();
    private static native void nativeDestroy(long handle);
    private static native void nativeTick(long handle, float dt);
    private static native boolean nativeMoveEntity(long handle, int entityId, float dx, float dz);
    private static native boolean nativeSetPlayerControlled(long handle, int entityId, boolean controlled);
    private static native void nativeSetAutoSpawnWaves(long handle, boolean enabled);
    private static native boolean nativeBasicAttack(long handle, int sourceId, int targetId);
    private static native boolean nativeCastDash(long handle, int heroId, float dx, float dz);
    private static native boolean nativeCastField(long handle, int heroId);
    private static native boolean nativeCastUltimate(long handle, int heroId, int targetId);
    private static native int nativeSpawnStructure(long handle, int team, float x, float z, boolean core, float range, float attack, float hp);
    private static native int nativeEntityCount(long handle);
    private static native boolean nativeBuyItem(long handle, int heroId, int itemIndex);
    private static native boolean nativeRecall(long handle, int heroId);
    private static native boolean nativeRecover(long handle, int heroId);
    private static native int nativeEntityGold(long handle, int entityId);
    private static native int nativeBlueKills(long handle);
    private static native int nativeRedKills(long handle);
    private static native int nativeWinnerCode(long handle);
    private static native int nativeSnapshotNumbersLen(long handle);
    private static native int nativeEventNumbersLen(long handle);
    private static native int nativeWriteSnapshotNumbers(long handle, long floatPtr, int floatCount);
    private static native int nativeDrainEventNumbers(long handle, long floatPtr, int floatCount);
    private static native int nativeWriteSnapshotArray(long handle, float[] out);
    private static native int nativeDrainEventArray(long handle, float[] out);
}
