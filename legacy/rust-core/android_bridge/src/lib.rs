//! Android native bridge for the original MOBA game core.
//!
//! This crate exports JNI-compatible symbols without depending on Android UI.
//! Kotlin/Java should treat the returned pointer as an opaque native handle.

use game_core::{GameWorld, JungleReward, Team, Vec2, EVENT_STRIDE, SNAPSHOT_STRIDE};
use jni::objects::JFloatArray;
use std::ffi::c_void;

type JNIEnv = *mut c_void;
type JClass = *mut c_void;
type JLong = i64;
type JFloat = f32;
type JInt = i32;
type JBoolean = u8;

fn world_from_handle<'a>(handle: JLong) -> Option<&'a mut GameWorld> {
    if handle == 0 {
        None
    } else {
        unsafe { (handle as *mut GameWorld).as_mut() }
    }
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeCreate(
    _env: JNIEnv,
    _class: JClass,
) -> JLong {
    Box::into_raw(Box::new(GameWorld::new())) as JLong
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeDestroy(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
) {
    if handle != 0 {
        unsafe {
            drop(Box::from_raw(handle as *mut GameWorld));
        }
    }
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeTick(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    dt: JFloat,
) {
    if let Some(world) = world_from_handle(handle) {
        world.tick(dt.max(0.0));
    }
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeMoveEntity(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    entity_id: JInt,
    dx: JFloat,
    dz: JFloat,
) -> JBoolean {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.move_entity(entity_id as u32, Vec2::new(dx, dz)) as JBoolean
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeSetPlayerControlled(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    entity_id: JInt,
    controlled: JBoolean,
) -> JBoolean {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.set_player_controlled(entity_id as u32, controlled != 0) as JBoolean
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeSetAutoSpawnWaves(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    enabled: JBoolean,
) {
    if let Some(world) = world_from_handle(handle) {
        world.set_auto_spawn_waves(enabled != 0);
    }
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeBasicAttack(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    source_id: JInt,
    target_id: JInt,
) -> JBoolean {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.basic_attack(source_id as u32, target_id as u32) as JBoolean
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeCastDash(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    hero_id: JInt,
    dx: JFloat,
    dz: JFloat,
) -> JBoolean {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.cast_dash(hero_id as u32, Vec2::new(dx, dz)) as JBoolean
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeCastField(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    hero_id: JInt,
) -> JBoolean {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.cast_field(hero_id as u32) as JBoolean
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeCastUltimate(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    hero_id: JInt,
    target_id: JInt,
) -> JBoolean {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.cast_ultimate(hero_id as u32, target_id as u32) as JBoolean
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeSpawnMinion(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    team: JInt,
    x: JFloat,
    z: JFloat,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.spawn_minion(team_from_i32(team), Vec2::new(x, z)) as JInt
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeSpawnStructure(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    team: JInt,
    x: JFloat,
    z: JFloat,
    core: JBoolean,
    range: JFloat,
    attack: JFloat,
    hp: JFloat,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    if core != 0 {
        world.spawn_core(team_from_i32(team), Vec2::new(x, z), range, attack, hp) as JInt
    } else {
        world.spawn_tower(team_from_i32(team), Vec2::new(x, z), range, attack, hp) as JInt
    }
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeSpawnJungle(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    x: JFloat,
    z: JFloat,
    radius: JFloat,
    hp: JFloat,
    attack: JFloat,
    reward: JInt,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.spawn_jungle(Vec2::new(x, z), radius, hp, attack, reward_from_i32(reward)) as JInt
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeEntityCount(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.entities.len() as JInt
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeSnapshotStride(
    _env: JNIEnv,
    _class: JClass,
) -> JInt {
    SNAPSHOT_STRIDE as JInt
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeEventStride(
    _env: JNIEnv,
    _class: JClass,
) -> JInt {
    EVENT_STRIDE as JInt
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeSnapshotNumbersLen(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.snapshot_numbers_len() as JInt
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeEventNumbersLen(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.event_numbers_len() as JInt
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeBlueKills(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.blue_kills() as JInt
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeRedKills(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.red_kills() as JInt
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeWinnerCode(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.winner_code() as JInt
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeWriteSnapshotNumbers(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    out_ptr: JLong,
    out_len: JInt,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    if out_ptr == 0 || out_len <= 0 {
        return 0;
    }
    let out = unsafe { std::slice::from_raw_parts_mut(out_ptr as *mut JFloat, out_len as usize) };
    world.write_snapshot_numbers(out) as JInt
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeDrainEventNumbers(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    out_ptr: JLong,
    out_len: JInt,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    if out_ptr == 0 || out_len <= 0 {
        return 0;
    }
    let out = unsafe { std::slice::from_raw_parts_mut(out_ptr as *mut JFloat, out_len as usize) };
    world.drain_events_numbers_into(out) as JInt
}

#[no_mangle]
pub extern "system" fn Java_com_originalmoba_NativeGame_nativeWriteSnapshotArray(
    env: jni::JNIEnv,
    _class: jni::objects::JClass,
    handle: JLong,
    out: JFloatArray,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    let Ok(len) = env.get_array_length(&out) else {
        return 0;
    };
    if len <= 0 {
        return 0;
    }
    let mut values = vec![0.0; len as usize];
    let used = world.write_snapshot_numbers(&mut values);
    if env
        .set_float_array_region(&out, 0, &values[..used])
        .is_err()
    {
        return 0;
    }
    used as JInt
}

#[no_mangle]
pub extern "system" fn Java_com_originalmoba_NativeGame_nativeDrainEventArray(
    env: jni::JNIEnv,
    _class: jni::objects::JClass,
    handle: JLong,
    out: JFloatArray,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    let Ok(len) = env.get_array_length(&out) else {
        return 0;
    };
    if len <= 0 {
        return 0;
    }
    let mut values = vec![0.0; len as usize];
    let used = world.drain_events_numbers_into(&mut values);
    if env
        .set_float_array_region(&out, 0, &values[..used])
        .is_err()
    {
        return 0;
    }
    used as JInt
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeBuyItem(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    hero_id: JInt,
    item_index: JInt,
) -> JBoolean {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.buy_item_index(hero_id as u32, item_index.max(0) as usize) as JBoolean
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeRecall(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    hero_id: JInt,
) -> JBoolean {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.recall(hero_id as u32) as JBoolean
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeRecover(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    hero_id: JInt,
) -> JBoolean {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.recover(hero_id as u32) as JBoolean
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeEntityGold(
    _env: JNIEnv,
    _class: JClass,
    handle: JLong,
    entity_id: JInt,
) -> JInt {
    let Some(world) = world_from_handle(handle) else {
        return 0;
    };
    world.entity_gold(entity_id as u32) as JInt
}

fn team_from_i32(value: JInt) -> Team {
    match value {
        1 => Team::Red,
        2 => Team::Neutral,
        _ => Team::Blue,
    }
}

fn reward_from_i32(value: JInt) -> JungleReward {
    match value {
        1 => JungleReward::SmallHeal,
        2 => JungleReward::BlueBuff,
        3 => JungleReward::RedBuff,
        4 => JungleReward::HealthBoss,
        5 => JungleReward::AttackBoss,
        _ => JungleReward::None,
    }
}

#[no_mangle]
pub extern "C" fn Java_com_originalmoba_NativeGame_nativeConfigureHero(
    _env: JNIEnv, _class: JClass, handle: JLong, entity_id: JInt, style: JInt,
) -> JBoolean {
    let Some(world) = world_from_handle(handle) else { return 0; };
    let Ok(style) = u8::try_from(style) else { return 0; };
    world.configure_hero(entity_id as u32, style) as JBoolean
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn jni_configures_all_playable_heroes_without_wrapping_invalid_ids() {
        let mut world = GameWorld::new();
        let handle = (&mut world as *mut GameWorld) as JLong;
        let null = std::ptr::null_mut();
        for (style, max_hp) in [900.0, 760.0, 1150.0, 940.0, 1240.0, 860.0, 1480.0, 1020.0].into_iter().enumerate() {
            assert_eq!(Java_com_originalmoba_NativeGame_nativeConfigureHero(null, null, handle, 1, style as JInt), 1);
            assert_eq!(world.entities.iter().find(|entity| entity.id == 1).unwrap().stats.max_hp, max_hp);
        }
        for invalid in [-1, 8, 255, 256, 65539] {
            assert_eq!(Java_com_originalmoba_NativeGame_nativeConfigureHero(null, null, handle, 1, invalid), 0);
            assert_eq!(world.entities.iter().find(|entity| entity.id == 1).unwrap().stats.max_hp, 1020.0);
        }
    }
}
