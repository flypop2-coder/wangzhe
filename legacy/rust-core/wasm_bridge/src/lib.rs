use game_core::{GameWorld, JungleReward, Team, Vec2, EVENT_STRIDE, SNAPSHOT_STRIDE};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct WasmGameCore {
    world: GameWorld,
}

#[wasm_bindgen]
impl WasmGameCore {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            world: GameWorld::new(),
        }
    }

    pub fn tick(&mut self, dt: f32) {
        self.world.tick(dt.max(0.0));
    }

    pub fn move_entity(&mut self, entity_id: u32, dx: f32, dz: f32) -> bool {
        self.world.move_entity(entity_id, Vec2::new(dx, dz))
    }

    pub fn set_player_controlled(&mut self, entity_id: u32, controlled: bool) -> bool {
        self.world.set_player_controlled(entity_id, controlled)
    }

    pub fn clear_non_heroes(&mut self) {
        self.world.clear_non_heroes();
    }

    pub fn set_auto_spawn_waves(&mut self, enabled: bool) {
        self.world.set_auto_spawn_waves(enabled);
    }

    pub fn spawn_minion(&mut self, team: u32, x: f32, z: f32) -> u32 {
        self.world
            .spawn_minion(team_from_u32(team), Vec2::new(x, z))
    }

    pub fn spawn_structure(
        &mut self,
        team: u32,
        x: f32,
        z: f32,
        core: bool,
        range: f32,
        attack: f32,
        hp: f32,
    ) -> u32 {
        if core {
            self.world
                .spawn_core(team_from_u32(team), Vec2::new(x, z), range, attack, hp)
        } else {
            self.world
                .spawn_tower(team_from_u32(team), Vec2::new(x, z), range, attack, hp)
        }
    }

    pub fn spawn_jungle(
        &mut self,
        x: f32,
        z: f32,
        radius: f32,
        hp: f32,
        attack: f32,
        reward: u32,
    ) -> u32 {
        self.world
            .spawn_jungle(Vec2::new(x, z), radius, hp, attack, reward_from_u32(reward))
    }

    pub fn basic_attack(&mut self, source_id: u32, target_id: u32) -> bool {
        self.world.basic_attack(source_id, target_id)
    }

    pub fn deal_damage(&mut self, source_id: u32, target_id: u32, damage: f32) -> bool {
        self.world.deal_damage(source_id, target_id, damage)
    }

    pub fn area_damage(&mut self, source_id: u32, x: f32, z: f32, radius: f32, damage: f32) -> u32 {
        self.world
            .area_damage(source_id, Vec2::new(x, z), radius, damage)
    }

    pub fn tower_attack(&mut self, tower_id: u32) -> u32 {
        self.world.tower_attack(tower_id)
    }

    pub fn buy_item(&mut self, hero_id: u32, item_index: usize) -> bool {
        self.world.buy_item_index(hero_id, item_index)
    }

    pub fn recall(&mut self, hero_id: u32) -> bool {
        self.world.recall(hero_id)
    }

    pub fn recover(&mut self, hero_id: u32) -> bool {
        self.world.recover(hero_id)
    }

    pub fn cast_dash(&mut self, hero_id: u32, dx: f32, dz: f32) -> bool {
        self.world.cast_dash(hero_id, Vec2::new(dx, dz))
    }

    pub fn cast_field(&mut self, hero_id: u32) -> bool {
        self.world.cast_field(hero_id)
    }

    pub fn cast_ultimate(&mut self, hero_id: u32, target_id: u32) -> bool {
        self.world.cast_ultimate(hero_id, target_id)
    }

    pub fn entity_count(&self) -> usize {
        self.world.entities.len()
    }

    pub fn entity_gold(&self, entity_id: u32) -> u32 {
        self.world.entity_gold(entity_id)
    }

    pub fn entity_hp(&self, entity_id: u32) -> f32 {
        self.world.entity_hp(entity_id)
    }

    pub fn snapshot_summary(&self) -> String {
        self.world.snapshot_summary()
    }

    pub fn snapshot_numbers(&self) -> Vec<f32> {
        self.world.snapshot_numbers()
    }

    pub fn snapshot_stride(&self) -> usize {
        SNAPSHOT_STRIDE
    }

    pub fn event_stride(&self) -> usize {
        EVENT_STRIDE
    }

    pub fn snapshot_numbers_len(&self) -> usize {
        self.world.snapshot_numbers_len()
    }

    pub fn event_numbers_len(&self) -> usize {
        self.world.event_numbers_len()
    }

    pub fn blue_kills(&self) -> u32 {
        self.world.blue_kills()
    }

    pub fn red_kills(&self) -> u32 {
        self.world.red_kills()
    }

    pub fn winner_code(&self) -> u32 {
        self.world.winner_code()
    }

    pub fn drain_events_numbers(&mut self) -> Vec<f32> {
        self.world.drain_events_numbers()
    }
}

fn team_from_u32(value: u32) -> Team {
    match value {
        1 => Team::Red,
        2 => Team::Neutral,
        _ => Team::Blue,
    }
}

fn reward_from_u32(value: u32) -> JungleReward {
    match value {
        1 => JungleReward::SmallHeal,
        2 => JungleReward::BlueBuff,
        3 => JungleReward::RedBuff,
        4 => JungleReward::HealthBoss,
        5 => JungleReward::AttackBoss,
        _ => JungleReward::None,
    }
}

impl Default for WasmGameCore {
    fn default() -> Self {
        Self::new()
    }
}
