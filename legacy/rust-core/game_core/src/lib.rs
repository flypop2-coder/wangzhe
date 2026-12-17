//! Original MOBA game core.
//!
//! This crate is intentionally platform-free: no rendering, no Android APIs,
//! no Three.js concepts. It is designed to be shared by clients, servers,
//! replay tools, and native bridges.

mod arena_layout;

pub type EntityId = u32;

pub const SNAPSHOT_STRIDE: usize = 31;
pub const EVENT_STRIDE: usize = 9;
pub const MAX_ENTITIES_HINT: usize = 192;
pub const MAX_EVENTS_HINT: usize = 512;
const ASSIST_WINDOW_SECONDS: f32 = 6.0;
const LANE_PATHS: [[(f32, f32); 5]; 3] = [
    [
        (-96.0, 96.0),
        (-96.0, 0.0),
        (-96.0, -96.0),
        (0.0, -96.0),
        (96.0, -96.0),
    ],
    [
        (-96.0, 96.0),
        (-48.0, 48.0),
        (0.0, 0.0),
        (48.0, -48.0),
        (96.0, -96.0),
    ],
    [
        (-96.0, 96.0),
        (0.0, 96.0),
        (96.0, 96.0),
        (96.0, 0.0),
        (96.0, -96.0),
    ],
];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Team {
    Blue,
    Red,
    Neutral,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum EntityKind {
    Hero,
    Minion,
    Tower,
    Core,
    Jungle,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Vec2 {
    pub x: f32,
    pub z: f32,
}

impl Vec2 {
    pub const ZERO: Self = Self { x: 0.0, z: 0.0 };

    pub fn new(x: f32, z: f32) -> Self {
        Self { x, z }
    }

    pub fn distance(self, other: Self) -> f32 {
        let dx = self.x - other.x;
        let dz = self.z - other.z;
        (dx * dx + dz * dz).sqrt()
    }

    pub fn normalized(self) -> Self {
        let len = (self.x * self.x + self.z * self.z).sqrt();
        if len <= 0.0001 {
            Self::ZERO
        } else {
            Self::new(self.x / len, self.z / len)
        }
    }

    pub fn add(self, other: Self) -> Self {
        Self::new(self.x + other.x, self.z + other.z)
    }

    pub fn sub(self, other: Self) -> Self {
        Self::new(self.x - other.x, self.z - other.z)
    }

    pub fn scale(self, value: f32) -> Self {
        Self::new(self.x * value, self.z * value)
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Stats {
    pub hp: f32,
    pub max_hp: f32,
    pub energy: f32,
    pub max_energy: f32,
    pub attack: f32,
    pub speed: f32,
    pub attack_range: f32,
    pub attack_cooldown: f32,
}

impl Stats {
    pub fn hero() -> Self {
        Self {
            hp: 900.0,
            max_hp: 900.0,
            energy: 100.0,
            max_energy: 100.0,
            attack: 78.0,
            speed: 12.0,
            attack_range: 8.4,
            attack_cooldown: 0.26,
        }
    }

    pub fn minion() -> Self {
        Self {
            hp: 230.0,
            max_hp: 230.0,
            energy: 0.0,
            max_energy: 0.0,
            attack: 27.0,
            speed: 4.25,
            attack_range: 1.75,
            attack_cooldown: 1.05,
        }
    }

    pub fn jungle(hp: f32, attack: f32) -> Self {
        Self {
            hp,
            max_hp: hp,
            energy: 0.0,
            max_energy: 0.0,
            attack,
            speed: 0.0,
            attack_range: 2.3,
            attack_cooldown: 1.35,
        }
    }

    pub fn tower(range: f32, attack: f32, hp: f32) -> Self {
        Self {
            hp,
            max_hp: hp,
            energy: 0.0,
            max_energy: 0.0,
            attack,
            speed: 0.0,
            attack_range: range,
            attack_cooldown: 1.15,
        }
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Kda {
    pub kills: u16,
    pub deaths: u16,
    pub assists: u16,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Item {
    pub id: &'static str,
    pub name: &'static str,
    pub cost: u32,
    pub attack_bonus: i16,
    pub hp_bonus: i16,
    pub speed_bonus_centipoints: i16,
}

pub const ITEMS: &[Item] = &[
    Item {
        id: "blade",
        name: "战刃",
        cost: 300,
        attack_bonus: 24,
        hp_bonus: 0,
        speed_bonus_centipoints: 0,
    },
    Item {
        id: "armor",
        name: "战甲",
        cost: 280,
        attack_bonus: 0,
        hp_bonus: 220,
        speed_bonus_centipoints: 0,
    },
    Item {
        id: "boots",
        name: "疾靴",
        cost: 220,
        attack_bonus: 0,
        hp_bonus: 0,
        speed_bonus_centipoints: 170,
    },
];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ActionState {
    Idle,
    Moving,
    Attacking,
    Casting,
    Dead,
    Respawning,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum JungleReward {
    None,
    SmallHeal,
    BlueBuff,
    RedBuff,
    HealthBoss,
    AttackBoss,
}

#[derive(Clone, Debug)]
pub struct Entity {
    pub id: EntityId,
    pub kind: EntityKind,
    pub team: Team,
    pub pos: Vec2,
    pub radius: f32,
    pub stats: Stats,
    pub spawn_pos: Vec2,
    pub state: ActionState,
    pub player_controlled: bool,
    pub action_timer: f32,
    pub attack_timer: f32,
    pub skill1_timer: f32,
    pub skill2_timer: f32,
    pub skill3_timer: f32,
    pub respawn_timer: f32,
    pub blue_buff_timer: f32,
    pub red_buff_timer: f32,
    pub jungle_reward: JungleReward,
    pub level: u16,
    pub xp: u32,
    pub xp_next: u32,
    pub gold: u32,
    pub kda: Kda,
    pub damage_dealt: f32,
    pub damage_taken: f32,
    pub items: Vec<&'static str>,
    pub lane: u8,
    pub waypoint: u8,
}

impl Entity {
    pub fn alive(&self) -> bool {
        self.stats.hp > 0.0
            && self.state != ActionState::Dead
            && self.state != ActionState::Respawning
    }
}

#[derive(Clone, Debug)]
pub struct Wall {
    pub start: Vec2,
    pub end: Vec2,
    pub radius: f32,
}

#[derive(Clone, Debug)]
pub struct CombatEvent {
    pub kind: CombatEventKind,
    pub source: EntityId,
    pub target: EntityId,
    pub damage: f32,
    pub killed: bool,
    pub pos: Vec2,
    pub radius: f32,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct DamageContribution {
    pub target: EntityId,
    pub source: EntityId,
    pub time: f32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CombatEventKind {
    Attack,
    Damage,
    Dash,
    Field,
    Ultimate,
    Recall,
    Recover,
    LevelUp,
    Victory,
    BuyItem,
}

#[derive(Clone, Debug)]
pub struct GameWorld {
    pub next_id: EntityId,
    pub size: Vec2,
    pub entities: Vec<Entity>,
    pub walls: Vec<Wall>,
    pub events: Vec<CombatEvent>,
    pub damage_contributions: Vec<DamageContribution>,
    pub time: f32,
    pub wave_timer: f32,
    pub auto_spawn_waves: bool,
    pub blue_kills: u16,
    pub red_kills: u16,
    pub winner: Option<Team>,
}

impl Default for GameWorld {
    fn default() -> Self {
        let mut world = Self {
            next_id: 1,
            size: Vec2::new(224.0, 224.0),
            entities: Vec::new(),
            walls: Vec::new(),
            events: Vec::with_capacity(MAX_EVENTS_HINT),
            damage_contributions: Vec::new(),
            time: 0.0,
            wave_timer: 0.0,
            auto_spawn_waves: true,
            blue_kills: 0,
            red_kills: 0,
            winner: None,
        };
        world.seed_default_match();
        world
    }
}

impl GameWorld {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn seed_default_match(&mut self) {
        let blue_spawns = [
            Vec2::new(-106.0, 106.0),
            Vec2::new(-102.0, 104.0),
            Vec2::new(-107.0, 100.0),
            Vec2::new(-99.0, 107.0),
            Vec2::new(-105.0, 101.0),
        ];
        let red_spawns = [
            Vec2::new(106.0, -106.0),
            Vec2::new(102.0, -104.0),
            Vec2::new(107.0, -100.0),
            Vec2::new(99.0, -107.0),
            Vec2::new(105.0, -101.0),
        ];
        for pos in blue_spawns {
            self.spawn_hero(Team::Blue, pos);
        }
        for pos in red_spawns {
            self.spawn_hero(Team::Red, pos);
        }
        self.set_player_controlled(1, true);
        self.seed_default_structures();
        self.seed_default_jungle();
        self.seed_default_walls();
        self.spawn_lane_wave();
    }

    fn seed_default_structures(&mut self) {
        let defs = [
            (Team::Blue, -96.0, -56.0, false, 28.0, 82.0, 1200.0),
            (Team::Blue, -96.0, -4.0, false, 30.0, 88.0, 1450.0),
            (Team::Blue, -96.0, 56.0, false, 32.0, 96.0, 1700.0),
            (Team::Blue, -36.0, 36.0, false, 28.0, 82.0, 1200.0),
            (Team::Blue, -60.0, 60.0, false, 30.0, 88.0, 1450.0),
            (Team::Blue, -80.0, 80.0, false, 32.0, 96.0, 1700.0),
            (Team::Blue, -56.0, 96.0, false, 28.0, 82.0, 1200.0),
            (Team::Blue, -4.0, 96.0, false, 30.0, 88.0, 1450.0),
            (Team::Blue, 56.0, 96.0, false, 32.0, 96.0, 1700.0),
            (Team::Red, 56.0, -96.0, false, 28.0, 82.0, 1200.0),
            (Team::Red, 4.0, -96.0, false, 30.0, 88.0, 1450.0),
            (Team::Red, -56.0, -96.0, false, 32.0, 96.0, 1700.0),
            (Team::Red, 36.0, -36.0, false, 28.0, 82.0, 1200.0),
            (Team::Red, 60.0, -60.0, false, 30.0, 88.0, 1450.0),
            (Team::Red, 80.0, -80.0, false, 32.0, 96.0, 1700.0),
            (Team::Red, 96.0, 56.0, false, 28.0, 82.0, 1200.0),
            (Team::Red, 96.0, 4.0, false, 30.0, 88.0, 1450.0),
            (Team::Red, 96.0, -56.0, false, 32.0, 96.0, 1700.0),
            (Team::Blue, -96.0, 96.0, true, 34.0, 110.0, 2600.0),
            (Team::Red, 96.0, -96.0, true, 34.0, 110.0, 2600.0),
        ];
        for (team, x, z, core, range, attack, hp) in defs {
            if core {
                self.spawn_core(team, Vec2::new(x, z), range, attack, hp);
            } else {
                self.spawn_tower(team, Vec2::new(x, z), range, attack, hp);
            }
        }
    }

    fn seed_default_jungle(&mut self) {
        for &(x,z,code) in arena_layout::JUNGLE_CAMPS {
            let (radius,hp,attack,reward)=match code {
                2 => (1.35,1050.0,64.0,JungleReward::BlueBuff),
                3 => (1.35,1050.0,64.0,JungleReward::RedBuff),
                4 => (2.1,1800.0,88.0,JungleReward::HealthBoss),
                5 => (2.1,1800.0,88.0,JungleReward::AttackBoss),
                _ => (0.95,470.0,42.0,JungleReward::SmallHeal),
            };
            self.spawn_jungle(Vec2::new(x,z),radius,hp,attack,reward);
        }
    }

    fn seed_default_walls(&mut self) {
        self.walls.extend(arena_layout::WALL_SEGMENTS.iter().map(|&(ax,az,bx,bz,radius)| Wall {
            start: Vec2::new(ax,az), end: Vec2::new(bx,bz), radius,
        }));
    }

    fn spawn_lane_wave(&mut self) {
        for lane in 0..LANE_PATHS.len() {
            for team in [Team::Blue, Team::Red] {
                let start = lane_point(lane, team, 0);
                let direction = lane_point(lane, team, 1).sub(start).normalized();
                let side = Vec2::new(-direction.z, direction.x);
                for index in 0..4 {
                    let offset = direction.scale(8.0 + index as f32 * 1.6)
                        .add(side.scale(if index % 2 == 0 { -0.65 } else { 0.65 }));
                    self.spawn_lane_minion(team, lane as u8, start.add(offset));
                }
            }
        }
    }

    pub fn spawn_hero(&mut self, team: Team, pos: Vec2) -> EntityId {
        self.spawn(EntityKind::Hero, team, pos, 1.15, Stats::hero(), 500)
    }

    pub fn spawn_minion(&mut self, team: Team, pos: Vec2) -> EntityId {
        self.spawn(EntityKind::Minion, team, pos, 0.75, Stats::minion(), 0)
    }

    fn spawn_lane_minion(&mut self, team: Team, lane: u8, pos: Vec2) -> EntityId {
        let id = self.spawn_minion(team, pos);
        if let Some(entity) = self.entity_mut(id) {
            entity.lane = lane;
            entity.waypoint = 1;
        }
        id
    }

    pub fn spawn_jungle(
        &mut self,
        pos: Vec2,
        radius: f32,
        hp: f32,
        attack: f32,
        reward: JungleReward,
    ) -> EntityId {
        self.spawn_with_reward(
            EntityKind::Jungle,
            Team::Neutral,
            pos,
            radius,
            Stats::jungle(hp, attack),
            0,
            reward,
        )
    }

    pub fn spawn_core(
        &mut self,
        team: Team,
        pos: Vec2,
        range: f32,
        attack: f32,
        hp: f32,
    ) -> EntityId {
        self.spawn(
            EntityKind::Core,
            team,
            pos,
            2.8,
            Stats::tower(range, attack, hp),
            0,
        )
    }

    pub fn spawn_tower(
        &mut self,
        team: Team,
        pos: Vec2,
        range: f32,
        attack: f32,
        hp: f32,
    ) -> EntityId {
        self.spawn(
            EntityKind::Tower,
            team,
            pos,
            2.0,
            Stats::tower(range, attack, hp),
            0,
        )
    }

    pub fn clear_non_heroes(&mut self) {
        self.entities
            .retain(|entity| entity.kind == EntityKind::Hero);
        self.next_id = self
            .entities
            .iter()
            .map(|entity| entity.id)
            .max()
            .unwrap_or(0)
            + 1;
    }

    fn spawn(
        &mut self,
        kind: EntityKind,
        team: Team,
        pos: Vec2,
        radius: f32,
        stats: Stats,
        gold: u32,
    ) -> EntityId {
        self.spawn_with_reward(kind, team, pos, radius, stats, gold, JungleReward::None)
    }

    fn spawn_with_reward(
        &mut self,
        kind: EntityKind,
        team: Team,
        pos: Vec2,
        radius: f32,
        stats: Stats,
        gold: u32,
        jungle_reward: JungleReward,
    ) -> EntityId {
        let id = self.next_id;
        self.next_id += 1;
        self.entities.push(Entity {
            id,
            kind,
            team,
            pos,
            radius,
            stats,
            spawn_pos: pos,
            state: ActionState::Idle,
            player_controlled: false,
            action_timer: 0.0,
            attack_timer: 0.0,
            skill1_timer: 0.0,
            skill2_timer: 0.0,
            skill3_timer: 0.0,
            respawn_timer: 0.0,
            blue_buff_timer: 0.0,
            red_buff_timer: 0.0,
            jungle_reward,
            level: 1,
            xp: 0,
            xp_next: 120,
            gold,
            kda: Kda::default(),
            damage_dealt: 0.0,
            damage_taken: 0.0,
            items: Vec::new(),
            lane: 1,
            waypoint: 0,
        });
        id
    }

    pub fn tick(&mut self, dt: f32) {
        self.time += dt;
        if self.winner.is_none() && self.auto_spawn_waves {
            self.wave_timer += dt;
            if self.wave_timer >= 18.0 {
                self.wave_timer = 0.0;
                self.spawn_lane_wave();
            }
        }
        for entity in &mut self.entities {
            entity.attack_timer = (entity.attack_timer - dt).max(0.0);
            entity.skill1_timer = (entity.skill1_timer - dt).max(0.0);
            entity.skill2_timer = (entity.skill2_timer - dt).max(0.0);
            entity.skill3_timer = (entity.skill3_timer - dt).max(0.0);
            entity.blue_buff_timer = (entity.blue_buff_timer - dt).max(0.0);
            entity.red_buff_timer = (entity.red_buff_timer - dt).max(0.0);
            entity.action_timer = (entity.action_timer - dt).max(0.0);
            if entity.alive() {
                entity.stats.energy = (entity.stats.energy
                    + dt * if entity.blue_buff_timer > 0.0 {
                        18.0
                    } else {
                        10.0
                    })
                .min(entity.stats.max_energy);
                if entity.kind == EntityKind::Hero {
                    entity.stats.hp = (entity.stats.hp + dt * 3.0).min(entity.stats.max_hp);
                }
                if entity.action_timer <= 0.0
                    && matches!(
                        entity.state,
                        ActionState::Moving | ActionState::Attacking | ActionState::Casting
                    )
                {
                    entity.state = ActionState::Idle;
                }
            }
            if entity.state == ActionState::Respawning {
                entity.respawn_timer = (entity.respawn_timer - dt).max(0.0);
                if entity.respawn_timer <= 0.0 {
                    entity.state = ActionState::Idle;
                    entity.stats.hp = entity.stats.max_hp;
                    entity.stats.energy = entity.stats.max_energy;
                    entity.pos = entity.spawn_pos;
                }
            }
            if entity.kind == EntityKind::Jungle && entity.state == ActionState::Dead {
                entity.respawn_timer = (entity.respawn_timer - dt).max(0.0);
                if entity.respawn_timer <= 0.0 {
                    entity.state = ActionState::Idle;
                    entity.stats.hp = entity.stats.max_hp;
                    entity.pos = entity.spawn_pos;
                }
            }
        }
        if self.winner.is_none() {
            self.update_ai(dt);
        }
        self.cleanup_dead_minions();
    }

    fn cleanup_dead_minions(&mut self) {
        self.entities
            .retain(|entity| entity.kind != EntityKind::Minion || entity.alive());
    }

    fn update_ai(&mut self, dt: f32) {
        let ids: Vec<EntityId> = self.entities.iter().map(|entity| entity.id).collect();
        for id in ids {
            let Some(index) = self.entities.iter().position(|entity| entity.id == id) else {
                continue;
            };
            if !self.entities[index].alive() {
                continue;
            }
            match self.entities[index].kind {
                EntityKind::Minion => self.update_minion_ai(index, dt),
                EntityKind::Jungle => self.update_jungle_ai(index),
                EntityKind::Tower | EntityKind::Core => {
                    self.tower_attack(self.entities[index].id);
                }
                EntityKind::Hero if !self.entities[index].player_controlled => {
                    self.update_hero_ai(index, dt);
                }
                _ => {}
            }
        }
    }

    fn update_hero_ai(&mut self, index: usize, dt: f32) {
        if let Some(target_index) = self.nearest_enemy_index(index, 14.0) {
            let source_id = self.entities[index].id;
            let target_id = self.entities[target_index].id;
            if self.entities[index].skill3_timer <= 0.0
                && self.entities[index].stats.energy >= 62.0
                && self.entities[index]
                    .pos
                    .distance(self.entities[target_index].pos)
                    <= 14.0 + self.entities[target_index].radius
            {
                self.cast_ultimate(source_id, target_id);
                return;
            }
            if self.entities[index].skill2_timer <= 0.0 && self.entities[index].stats.energy >= 46.0
            {
                self.cast_field(source_id);
                return;
            }
            if self.entities[index].attack_timer <= 0.0 {
                self.basic_attack(source_id, target_id);
                return;
            }
        }

        let goal = self.hero_ai_goal(index);
        let dir = goal.sub(self.entities[index].pos).normalized();
        if dir == Vec2::ZERO {
            return;
        }
        if self.entities[index].skill1_timer <= 0.0 && self.entities[index].stats.energy >= 86.0 {
            self.cast_dash(self.entities[index].id, dir);
            return;
        }
        let step = dir.scale(self.entities[index].stats.speed * 0.55 * dt);
        self.move_entity_by_index(index, step);
    }

    fn hero_ai_goal(&self, index: usize) -> Vec2 {
        if let Some((_, target)) = self
            .entities
            .iter()
            .enumerate()
            .filter(|(_, entity)| can_target(&self.entities[index], entity))
            .filter_map(|(_, entity)| {
                let d = self.entities[index].pos.distance(entity.pos);
                if d <= 36.0 {
                    Some((d, entity.pos))
                } else {
                    None
                }
            })
            .min_by(|a, b| a.0.partial_cmp(&b.0).unwrap_or(std::cmp::Ordering::Equal))
        {
            return target;
        }
        match self.entities[index].team {
            Team::Blue => Vec2::new(96.0, -96.0),
            Team::Red => Vec2::new(-96.0, 96.0),
            Team::Neutral => self.entities[index].pos,
        }
    }

    fn update_minion_ai(&mut self, index: usize, dt: f32) {
        if let Some(target_index) = self.nearest_enemy_index(index, 9.5) {
            if self.entities[index].attack_timer <= 0.0 {
                let damage = self.entities[index].stats.attack;
                self.entities[index].attack_timer = self.entities[index].stats.attack_cooldown;
                self.entities[index].state = ActionState::Attacking;
                self.entities[index].action_timer = 0.18;
                self.push_attack_event(index, target_index, damage);
                self.apply_damage_by_index(index, target_index, damage);
            }
            return;
        }
        let lane = self.entities[index].lane as usize;
        let max_waypoint = LANE_PATHS[lane.min(LANE_PATHS.len() - 1)].len() - 1;
        if self.entities[index].waypoint as usize > max_waypoint {
            self.entities[index].waypoint = max_waypoint as u8;
        }
        let goal = lane_point(
            lane,
            self.entities[index].team,
            self.entities[index].waypoint as usize,
        );
        if self.entities[index].pos.distance(goal) <= 2.2
            && (self.entities[index].waypoint as usize) < max_waypoint
        {
            self.entities[index].waypoint += 1;
        }
        let goal = lane_point(
            lane,
            self.entities[index].team,
            self.entities[index].waypoint as usize,
        );
        let dir = goal.sub(self.entities[index].pos).normalized();
        let step = dir.scale(self.entities[index].stats.speed * dt);
        self.move_entity_by_index(index, step);
    }

    fn update_jungle_ai(&mut self, index: usize) {
        if self.entities[index].attack_timer > 0.0 {
            return;
        }
        if let Some(target_index) = self.nearest_enemy_index(index, 4.0) {
            let damage = self.entities[index].stats.attack;
            self.entities[index].attack_timer = self.entities[index].stats.attack_cooldown;
            self.entities[index].state = ActionState::Attacking;
            self.entities[index].action_timer = 0.18;
            self.push_attack_event(index, target_index, damage);
            self.apply_damage_by_index(index, target_index, damage);
        }
    }

    fn nearest_enemy_index(&self, index: usize, range: f32) -> Option<usize> {
        let source = &self.entities[index];
        self.entities
            .iter()
            .enumerate()
            .filter(|(target_index, target)| *target_index != index && can_target(source, target))
            .filter_map(|(target_index, target)| {
                let d = source.pos.distance(target.pos);
                if d <= range + target.radius {
                    Some((target_index, d))
                } else {
                    None
                }
            })
            .min_by(|a, b| a.1.partial_cmp(&b.1).unwrap_or(std::cmp::Ordering::Equal))
            .map(|(target_index, _)| target_index)
    }

    fn move_entity_by_index(&mut self, index: usize, delta: Vec2) -> bool {
        let entity = self.entities[index].clone();
        let next = entity.pos.add(delta);
        let half_w = self.size.x * 0.5 - entity.radius;
        let half_h = self.size.z * 0.5 - entity.radius;
        let mut clamped = Vec2::new(next.x.clamp(-half_w, half_w), next.z.clamp(-half_h, half_h));
        if self.hits_obstacle(clamped, entity.radius) {
            // Follow a consistent side around friendly towers and walls instead of becoming stuck.
            let turn = if entity.id % 2 == 0 { 1.0 } else { -1.0 };
            let mut alternative = None;
            for angle in [0.4_f32, 0.8, 1.2, 1.57, -0.4, -0.8, -1.2, -1.57] {
                let angle = angle * turn;
                let rotated = Vec2::new(delta.x * angle.cos() - delta.z * angle.sin(), delta.x * angle.sin() + delta.z * angle.cos());
                let candidate = entity.pos.add(rotated);
                if candidate.x.abs() <= half_w && candidate.z.abs() <= half_h && !self.hits_obstacle(candidate, entity.radius) {
                    alternative = Some(candidate); break;
                }
            }
            let Some(candidate) = alternative else { return false; };
            clamped = candidate;
        }
        self.entities[index].pos = clamped;
        if self.entities[index].alive()
            && self.entities[index].kind == EntityKind::Hero
            && matches!(
                self.entities[index].state,
                ActionState::Idle | ActionState::Moving
            )
        {
            self.entities[index].state = ActionState::Moving;
            self.entities[index].action_timer = 0.12;
        }
        true
    }

    pub fn set_player_controlled(&mut self, entity_id: EntityId, controlled: bool) -> bool {
        let Some(entity) = self.entity_mut(entity_id) else {
            return false;
        };
        if entity.kind != EntityKind::Hero {
            return false;
        }
        entity.player_controlled = controlled;
        true
    }

    pub fn set_auto_spawn_waves(&mut self, enabled: bool) {
        self.auto_spawn_waves = enabled;
    }

    pub fn buy_item(&mut self, hero_id: EntityId, item_id: &str) -> bool {
        let Some((item_index, item)) = ITEMS
            .iter()
            .enumerate()
            .find(|(_, item)| item.id == item_id)
        else {
            return false;
        };
        self.apply_item(hero_id, item, item_index)
    }

    pub fn buy_item_index(&mut self, hero_id: EntityId, item_index: usize) -> bool {
        let Some(item) = ITEMS.get(item_index) else {
            return false;
        };
        self.apply_item(hero_id, item, item_index)
    }

    fn apply_item(&mut self, hero_id: EntityId, item: &Item, item_index: usize) -> bool {
        let Some(hero) = self.entity_mut(hero_id) else {
            return false;
        };
        if hero.kind != EntityKind::Hero || hero.gold < item.cost || hero.items.len() >= 6 {
            return false;
        }
        hero.gold -= item.cost;
        hero.items.push(item.id);
        hero.stats.attack += item.attack_bonus as f32;
        hero.stats.max_hp += item.hp_bonus as f32;
        hero.stats.hp += item.hp_bonus as f32;
        hero.stats.speed += item.speed_bonus_centipoints as f32 / 100.0;
        let pos = hero.pos;
        self.events.push(CombatEvent {
            kind: CombatEventKind::BuyItem,
            source: hero_id,
            target: hero_id,
            damage: item.cost as f32,
            killed: false,
            pos,
            radius: item_index as f32,
        });
        true
    }

    pub fn recover(&mut self, hero_id: EntityId) -> bool {
        let Some(hero) = self.entity_mut(hero_id) else {
            return false;
        };
        if hero.kind != EntityKind::Hero || !hero.alive() {
            return false;
        }
        hero.stats.hp = (hero.stats.hp + hero.stats.max_hp * 0.32).min(hero.stats.max_hp);
        hero.stats.energy = (hero.stats.energy + 45.0).min(hero.stats.max_energy);
        let pos = hero.pos;
        self.events.push(CombatEvent {
            kind: CombatEventKind::Recover,
            source: hero_id,
            target: hero_id,
            damage: 0.0,
            killed: false,
            pos,
            radius: 3.2,
        });
        true
    }

    pub fn cast_dash(&mut self, hero_id: EntityId, dir: Vec2) -> bool {
        let Some(index) = self.entities.iter().position(|entity| entity.id == hero_id) else {
            return false;
        };
        if self.entities[index].kind != EntityKind::Hero
            || !self.entities[index].alive()
            || self.entities[index].skill1_timer > 0.0
            || self.entities[index].stats.energy < 24.0
        {
            return false;
        }
        let dir = dir.normalized();
        if dir == Vec2::ZERO {
            return false;
        }
        self.entities[index].stats.energy -= 24.0;
        self.entities[index].skill1_timer = 5.6;
        self.entities[index].state = ActionState::Casting;
        self.entities[index].action_timer = 0.22;
        let moved = self.move_entity_by_index(index, dir.scale(9.2));
        let pos = self.entities[index].pos;
        self.events.push(CombatEvent {
            kind: CombatEventKind::Dash,
            source: hero_id,
            target: hero_id,
            damage: 0.0,
            killed: false,
            pos,
            radius: 2.2,
        });
        moved
    }

    pub fn cast_field(&mut self, hero_id: EntityId) -> bool {
        let Some(index) = self.entities.iter().position(|entity| entity.id == hero_id) else {
            return false;
        };
        if self.entities[index].kind != EntityKind::Hero
            || !self.entities[index].alive()
            || self.entities[index].skill2_timer > 0.0
            || self.entities[index].stats.energy < 46.0
        {
            return false;
        }
        self.entities[index].stats.energy -= 46.0;
        self.entities[index].skill2_timer = 10.0;
        self.entities[index].state = ActionState::Casting;
        self.entities[index].action_timer = 0.38;
        self.entities[index].stats.hp =
            (self.entities[index].stats.hp + 140.0).min(self.entities[index].stats.max_hp);
        let pos = self.entities[index].pos;
        self.events.push(CombatEvent {
            kind: CombatEventKind::Field,
            source: hero_id,
            target: hero_id,
            damage: 0.0,
            killed: false,
            pos,
            radius: 6.6,
        });
        self.area_damage(hero_id, self.entities[index].pos, 7.2, 150.0);
        true
    }

    pub fn cast_ultimate(&mut self, hero_id: EntityId, target_id: EntityId) -> bool {
        let Some((source_index, target_index)) = self.two_indices(hero_id, target_id) else {
            return false;
        };
        if self.entities[source_index].kind != EntityKind::Hero
            || !self.entities[source_index].alive()
            || !self.entities[target_index].alive()
        {
            return false;
        }
        if self.entities[source_index].skill3_timer > 0.0
            || self.entities[source_index].stats.energy < 62.0
        {
            return false;
        }
        if self.entities[source_index]
            .pos
            .distance(self.entities[target_index].pos)
            > 14.0 + self.entities[target_index].radius
        {
            return false;
        }
        self.entities[source_index].stats.energy -= 62.0;
        self.entities[source_index].skill3_timer = 18.0;
        self.entities[source_index].state = ActionState::Casting;
        self.entities[source_index].action_timer = 0.45;
        let center = self.entities[target_index].pos;
        self.events.push(CombatEvent {
            kind: CombatEventKind::Ultimate,
            source: hero_id,
            target: target_id,
            damage: 0.0,
            killed: false,
            pos: center,
            radius: 5.4,
        });
        self.apply_damage_by_index(source_index, target_index, 294.0);
        self.area_damage(hero_id, center, 4.6, 138.0);
        true
    }

    pub fn recall(&mut self, hero_id: EntityId) -> bool {
        let Some(hero) = self.entity_mut(hero_id) else {
            return false;
        };
        if hero.kind != EntityKind::Hero || !hero.alive() {
            return false;
        }
        hero.pos = match hero.team {
            Team::Blue => Vec2::new(-106.0, 106.0),
            Team::Red => Vec2::new(106.0, -106.0),
            Team::Neutral => hero.pos,
        };
        hero.state = ActionState::Casting;
        hero.action_timer = 0.25;
        let pos = hero.pos;
        self.events.push(CombatEvent {
            kind: CombatEventKind::Recall,
            source: hero_id,
            target: hero_id,
            damage: 0.0,
            killed: false,
            pos,
            radius: 3.6,
        });
        true
    }

    pub fn basic_attack(&mut self, source_id: EntityId, target_id: EntityId) -> bool {
        let Some((source_index, target_index)) = self.two_indices(source_id, target_id) else {
            return false;
        };
        if !self.entities[source_index].alive() || !self.entities[target_index].alive() {
            return false;
        }
        if !can_target(&self.entities[source_index], &self.entities[target_index]) {
            return false;
        }
        if self.entities[source_index].attack_timer > 0.0 {
            return false;
        }
        let dist = self.entities[source_index]
            .pos
            .distance(self.entities[target_index].pos);
        let range =
            self.entities[source_index].stats.attack_range + self.entities[target_index].radius;
        if dist > range {
            return false;
        }
        let damage = self.entities[source_index].stats.attack
            + if self.entities[source_index].red_buff_timer > 0.0 {
                18.0
            } else {
                0.0
            };
        self.entities[source_index].attack_timer =
            self.entities[source_index].stats.attack_cooldown;
        self.entities[source_index].state = ActionState::Attacking;
        self.entities[source_index].action_timer = 0.18;
        self.push_attack_event(source_index, target_index, damage);
        self.apply_damage_by_index(source_index, target_index, damage);
        true
    }

    pub fn deal_damage(&mut self, source_id: EntityId, target_id: EntityId, damage: f32) -> bool {
        let Some((source_index, target_index)) = self.two_indices(source_id, target_id) else {
            return false;
        };
        if !self.entities[source_index].alive() || !self.entities[target_index].alive() {
            return false;
        }
        if !can_target(&self.entities[source_index], &self.entities[target_index]) {
            return false;
        }
        let final_damage = damage.max(0.0)
            + if self.entities[source_index].red_buff_timer > 0.0 {
                18.0
            } else {
                0.0
            };
        self.apply_damage_by_index(source_index, target_index, final_damage);
        true
    }

    pub fn area_damage(
        &mut self,
        source_id: EntityId,
        center: Vec2,
        radius: f32,
        damage: f32,
    ) -> u32 {
        let Some(source_index) = self
            .entities
            .iter()
            .position(|entity| entity.id == source_id)
        else {
            return 0;
        };
        if !self.entities[source_index].alive() {
            return 0;
        }
        let source = self.entities[source_index].clone();
        let targets: Vec<usize> = self
            .entities
            .iter()
            .enumerate()
            .filter_map(|(index, entity)| {
                if can_target(&source, entity)
                    && entity.alive()
                    && entity.pos.distance(center) <= radius + entity.radius
                {
                    Some(index)
                } else {
                    None
                }
            })
            .collect();
        let mut hits = 0;
        for target_index in targets {
            if self.entities[source_index].alive() && self.entities[target_index].alive() {
                self.apply_damage_by_index(source_index, target_index, damage.max(0.0));
                hits += 1;
            }
        }
        hits
    }

    pub fn tower_attack(&mut self, tower_id: EntityId) -> EntityId {
        let Some(tower_index) = self
            .entities
            .iter()
            .position(|entity| entity.id == tower_id)
        else {
            return 0;
        };
        if !self.entities[tower_index].alive()
            || !matches!(
                self.entities[tower_index].kind,
                EntityKind::Tower | EntityKind::Core
            )
        {
            return 0;
        }
        if self.entities[tower_index].attack_timer > 0.0 {
            return 0;
        }
        let tower = self.entities[tower_index].clone();
        let tower_pos = self.entities[tower_index].pos;
        let tower_range = self.entities[tower_index].stats.attack_range;
        let target_index = self
            .entities
            .iter()
            .enumerate()
            .filter(|(_, entity)| can_target(&tower, entity))
            .filter_map(|(index, entity)| {
                let d = entity.pos.distance(tower_pos);
                if d <= tower_range + entity.radius {
                    Some((index, d))
                } else {
                    None
                }
            })
            .min_by(|a, b| a.1.partial_cmp(&b.1).unwrap_or(std::cmp::Ordering::Equal))
            .map(|(index, _)| index);
        let Some(target_index) = target_index else {
            return 0;
        };
        let damage = self.entities[tower_index].stats.attack;
        let target_id = self.entities[target_index].id;
        self.entities[tower_index].attack_timer = self.entities[tower_index].stats.attack_cooldown;
        self.entities[tower_index].state = ActionState::Attacking;
        self.entities[tower_index].action_timer = 0.22;
        self.push_attack_event(tower_index, target_index, damage);
        self.apply_damage_by_index(tower_index, target_index, damage);
        target_id
    }

    fn push_attack_event(&mut self, source_index: usize, target_index: usize, damage: f32) {
        self.events.push(CombatEvent {
            kind: CombatEventKind::Attack,
            source: self.entities[source_index].id,
            target: self.entities[target_index].id,
            damage,
            killed: false,
            pos: self.entities[target_index].pos,
            radius: 0.0,
        });
    }

    fn apply_damage_by_index(&mut self, source_index: usize, target_index: usize, damage: f32) {
        let source_id = self.entities[source_index].id;
        let target_id = self.entities[target_index].id;
        self.record_damage_contribution(source_index, target_index);
        let previous_hp = self.entities[target_index].stats.hp.max(0.0);
        let next_hp = (previous_hp - damage).max(0.0);
        let actual_damage = (previous_hp - next_hp).max(0.0);
        self.entities[target_index].stats.hp = next_hp;
        self.entities[source_index].damage_dealt += actual_damage;
        self.entities[target_index].damage_taken += actual_damage;
        let killed = next_hp <= 0.0;
        if killed {
            self.entities[target_index].state = ActionState::Dead;
            match self.entities[source_index].team {
                Team::Blue => self.blue_kills += 1,
                Team::Red => self.red_kills += 1,
                Team::Neutral => {}
            }
            if self.entities[target_index].kind == EntityKind::Hero {
                self.entities[target_index].kda.deaths += 1;
                self.entities[target_index].state = ActionState::Respawning;
                self.entities[target_index].respawn_timer = 2.0;
                self.award_assists(source_index, target_index);
                self.clear_damage_contributions(target_id);
            } else if self.entities[target_index].kind == EntityKind::Jungle {
                self.entities[target_index].respawn_timer =
                    jungle_respawn_time(self.entities[target_index].jungle_reward);
            }
            if self.entities[source_index].kind == EntityKind::Hero {
                self.entities[source_index].kda.kills += 1;
                self.entities[source_index].gold += gold_reward(self.entities[target_index].kind);
                self.award_xp(source_index, xp_reward(self.entities[target_index].kind));
                if self.entities[target_index].kind == EntityKind::Jungle {
                    self.apply_jungle_reward(source_index, target_index);
                }
            }
            if self.entities[target_index].kind == EntityKind::Core {
                self.winner = Some(self.entities[source_index].team);
                self.events.push(CombatEvent {
                    kind: CombatEventKind::Victory,
                    source: source_id,
                    target: target_id,
                    damage: 0.0,
                    killed: false,
                    pos: self.entities[target_index].pos,
                    radius: self.entities[target_index].radius + 2.0,
                });
            }
        }
        self.events.push(CombatEvent {
            kind: CombatEventKind::Damage,
            source: source_id,
            target: target_id,
            damage: actual_damage,
            killed,
            pos: self.entities[target_index].pos,
            radius: self.entities[target_index].radius + 0.6,
        });
    }

    fn record_damage_contribution(&mut self, source_index: usize, target_index: usize) {
        if self.entities[source_index].kind != EntityKind::Hero
            || self.entities[target_index].kind != EntityKind::Hero
            || self.entities[source_index].team == self.entities[target_index].team
        {
            return;
        }
        let source = self.entities[source_index].id;
        let target = self.entities[target_index].id;
        if let Some(contribution) = self
            .damage_contributions
            .iter_mut()
            .find(|contribution| contribution.source == source && contribution.target == target)
        {
            contribution.time = self.time;
            return;
        }
        self.damage_contributions.push(DamageContribution {
            target,
            source,
            time: self.time,
        });
    }

    fn award_assists(&mut self, killer_index: usize, target_index: usize) {
        let killer = self.entities[killer_index].id;
        let target = self.entities[target_index].id;
        let killer_team = self.entities[killer_index].team;
        let contributors: Vec<EntityId> = self
            .damage_contributions
            .iter()
            .filter(|contribution| {
                contribution.target == target
                    && contribution.source != killer
                    && self.time - contribution.time <= ASSIST_WINDOW_SECONDS
            })
            .map(|contribution| contribution.source)
            .collect();
        for source in contributors {
            if let Some(entity) = self.entities.iter_mut().find(|entity| entity.id == source) {
                if entity.kind == EntityKind::Hero && entity.team == killer_team && entity.alive() {
                    entity.kda.assists += 1;
                }
            }
        }
    }

    fn clear_damage_contributions(&mut self, target: EntityId) {
        self.damage_contributions
            .retain(|contribution| contribution.target != target);
    }

    fn award_xp(&mut self, hero_index: usize, amount: u32) {
        self.entities[hero_index].xp += amount;
        while self.entities[hero_index].xp >= self.entities[hero_index].xp_next {
            self.entities[hero_index].xp -= self.entities[hero_index].xp_next;
            self.entities[hero_index].level += 1;
            self.entities[hero_index].xp_next =
                ((self.entities[hero_index].xp_next as f32) * 1.42).round() as u32;
            self.entities[hero_index].stats.max_hp += 105.0;
            self.entities[hero_index].stats.hp = self.entities[hero_index].stats.max_hp;
            self.entities[hero_index].stats.attack += 13.0;
            self.events.push(CombatEvent {
                kind: CombatEventKind::LevelUp,
                source: self.entities[hero_index].id,
                target: self.entities[hero_index].id,
                damage: 0.0,
                killed: false,
                pos: self.entities[hero_index].pos,
                radius: 3.5,
            });
        }
    }

    fn apply_jungle_reward(&mut self, source_index: usize, target_index: usize) {
        match self.entities[target_index].jungle_reward {
            JungleReward::BlueBuff => {
                self.entities[source_index].blue_buff_timer = 18.0;
                self.entities[source_index].stats.energy =
                    (self.entities[source_index].stats.energy + 35.0)
                        .min(self.entities[source_index].stats.max_energy);
            }
            JungleReward::RedBuff => self.entities[source_index].red_buff_timer = 18.0,
            JungleReward::SmallHeal => {
                self.entities[source_index].stats.hp = (self.entities[source_index].stats.hp
                    + 70.0)
                    .min(self.entities[source_index].stats.max_hp);
            }
            JungleReward::HealthBoss => {
                self.entities[source_index].stats.max_hp += 70.0;
                self.entities[source_index].stats.hp = (self.entities[source_index].stats.hp
                    + 240.0)
                    .min(self.entities[source_index].stats.max_hp);
            }
            JungleReward::AttackBoss => {
                self.entities[source_index].stats.attack += 16.0;
                self.entities[source_index].stats.energy =
                    self.entities[source_index].stats.max_energy;
            }
            JungleReward::None => {}
        }
    }

    /// Apply a hero loadout once before a match starts. Never resets live-match progression.
    pub fn configure_hero(&mut self, entity_id: EntityId, style: u8) -> bool {
        if self.time > 0.0 || style > 7 { return false; }
        let Some(hero) = self.entities.iter_mut().find(|entity| entity.id == entity_id && entity.kind == EntityKind::Hero) else { return false; };
        let mut stats = Stats::hero();
        match style {
            1 => { stats.hp = 760.0; stats.max_hp = 760.0; stats.energy = 120.0; stats.max_energy = 120.0; stats.attack = 64.0; stats.attack_range = 14.0; stats.speed = 11.8; },
            2 => { stats.hp = 1150.0; stats.max_hp = 1150.0; stats.attack = 88.0; stats.attack_range = 9.0; stats.speed = 10.8; },
            3 => { stats.hp = 940.0; stats.max_hp = 940.0; stats.attack = 84.0; stats.attack_range = 8.8; stats.speed = 12.8; },
            4 => { stats.hp = 1240.0; stats.max_hp = 1240.0; stats.attack = 76.0; stats.attack_range = 8.2; stats.speed = 10.9; },
            5 => { stats.hp = 860.0; stats.max_hp = 860.0; stats.energy = 135.0; stats.max_energy = 135.0; stats.attack = 66.0; stats.attack_range = 14.0; stats.speed = 11.6; },
            6 => { stats.hp = 1480.0; stats.max_hp = 1480.0; stats.attack = 96.0; stats.attack_range = 9.2; stats.speed = 10.3; },
            7 => { stats.hp = 1020.0; stats.max_hp = 1020.0; stats.energy = 130.0; stats.max_energy = 130.0; stats.attack = 74.0; stats.attack_range = 13.0; stats.speed = 11.2; },
            _ => {}
        }
        hero.stats = stats;
        true
    }

    pub fn move_entity(&mut self, entity_id: EntityId, delta: Vec2) -> bool {
        let Some(index) = self
            .entities
            .iter()
            .position(|entity| entity.id == entity_id)
        else {
            return false;
        };
        let entity = self.entities[index].clone();
        let next = entity.pos.add(delta);
        let half_w = self.size.x * 0.5 - entity.radius;
        let half_h = self.size.z * 0.5 - entity.radius;
        let clamped = Vec2::new(next.x.clamp(-half_w, half_w), next.z.clamp(-half_h, half_h));
        if self.walk_path_blocked(entity.pos,clamped,entity.radius) {
            return false;
        }
        self.entities[index].pos = clamped;
        if self.entities[index].alive()
            && self.entities[index].kind == EntityKind::Hero
            && matches!(
                self.entities[index].state,
                ActionState::Idle | ActionState::Moving
            )
        {
            self.entities[index].state = ActionState::Moving;
            self.entities[index].action_timer = 0.12;
        }
        true
    }

    fn walk_path_blocked(&self, start:Vec2, end:Vec2, radius:f32)->bool {
        let distance=start.distance(end);
        let count=(distance / 0.5).ceil().max(1.0) as usize;
        (1..=count).any(|step| self.hits_obstacle(start.add(end.sub(start).scale(step as f32/count as f32)),radius))
    }

    pub fn hits_obstacle(&self, pos: Vec2, radius: f32) -> bool {
        for wall in &self.walls {
            if point_segment_distance(pos,wall.start,wall.end) < radius+wall.radius {
                return true;
            }
        }
        for entity in &self.entities {
            if matches!(entity.kind, EntityKind::Tower | EntityKind::Core) && entity.alive() {
                if pos.distance(entity.pos) < radius + entity.radius + 0.45 {
                    return true;
                }
            }
        }
        false
    }

    pub fn snapshot_counts(&self) -> (usize, usize, usize) {
        let heroes = self
            .entities
            .iter()
            .filter(|entity| entity.kind == EntityKind::Hero)
            .count();
        let towers = self
            .entities
            .iter()
            .filter(|entity| entity.kind == EntityKind::Tower)
            .count();
        (heroes, towers, self.events.len())
    }

    pub fn entity_gold(&self, id: EntityId) -> u32 {
        self.entities
            .iter()
            .find(|entity| entity.id == id)
            .map(|entity| entity.gold)
            .unwrap_or(0)
    }

    pub fn entity_hp(&self, id: EntityId) -> f32 {
        self.entities
            .iter()
            .find(|entity| entity.id == id)
            .map(|entity| entity.stats.hp)
            .unwrap_or(0.0)
    }

    pub fn entity_kda(&self, id: EntityId) -> Kda {
        self.entities
            .iter()
            .find(|entity| entity.id == id)
            .map(|entity| entity.kda)
            .unwrap_or_default()
    }

    pub fn snapshot_summary(&self) -> String {
        let mut out = String::from(
            "id,kind,team,hp,max_hp,gold,kills,deaths,assists,items,damage_dealt,damage_taken\n",
        );
        for entity in &self.entities {
            let kind = match entity.kind {
                EntityKind::Hero => "hero",
                EntityKind::Minion => "minion",
                EntityKind::Tower => "tower",
                EntityKind::Core => "core",
                EntityKind::Jungle => "jungle",
            };
            let team = match entity.team {
                Team::Blue => "blue",
                Team::Red => "red",
                Team::Neutral => "neutral",
            };
            out.push_str(&format!(
                "{},{},{},{:.1},{:.1},{},{},{},{},{},{:.1},{:.1}\n",
                entity.id,
                kind,
                team,
                entity.stats.hp,
                entity.stats.max_hp,
                entity.gold,
                entity.kda.kills,
                entity.kda.deaths,
                entity.kda.assists,
                entity.items.join("/"),
                entity.damage_dealt,
                entity.damage_taken
            ));
        }
        out
    }

    pub fn snapshot_numbers(&self) -> Vec<f32> {
        let mut out = vec![0.0; self.snapshot_numbers_len()];
        self.write_snapshot_numbers(&mut out);
        out
    }

    pub fn snapshot_numbers_len(&self) -> usize {
        self.entities.len() * SNAPSHOT_STRIDE
    }

    pub fn event_numbers_len(&self) -> usize {
        self.events.len() * EVENT_STRIDE
    }

    pub fn write_snapshot_numbers(&self, out: &mut [f32]) -> usize {
        let max_entities = out.len() / SNAPSHOT_STRIDE;
        let mut cursor = 0;
        for entity in &self.entities {
            if cursor / SNAPSHOT_STRIDE >= max_entities {
                break;
            }
            out[cursor] = entity.id as f32;
            out[cursor + 1] = kind_code(entity.kind) as f32;
            out[cursor + 2] = team_code(entity.team) as f32;
            out[cursor + 3] = entity.stats.hp;
            out[cursor + 4] = entity.stats.max_hp;
            out[cursor + 5] = entity.gold as f32;
            out[cursor + 6] = entity.kda.kills as f32;
            out[cursor + 7] = entity.kda.deaths as f32;
            out[cursor + 8] = entity.kda.assists as f32;
            out[cursor + 9] = entity.items.len() as f32;
            out[cursor + 10] = entity.pos.x;
            out[cursor + 11] = entity.pos.z;
            out[cursor + 12] = state_code(entity.state) as f32;
            out[cursor + 13] = entity.blue_buff_timer;
            out[cursor + 14] = entity.red_buff_timer;
            out[cursor + 15] = entity.stats.energy;
            out[cursor + 16] = entity.stats.max_energy;
            out[cursor + 17] = entity.attack_timer;
            out[cursor + 18] = entity.skill1_timer;
            out[cursor + 19] = entity.skill2_timer;
            out[cursor + 20] = entity.skill3_timer;
            out[cursor + 21] = entity.level as f32;
            out[cursor + 22] = entity.xp as f32;
            out[cursor + 23] = entity.xp_next as f32;
            out[cursor + 24] = entity.respawn_timer;
            out[cursor + 25] = entity.damage_dealt;
            out[cursor + 26] = entity.damage_taken;
            // Six equipment slots encoded with two bits per item (0 = empty).
            out[cursor + 27] = entity.items.iter().take(6).enumerate().fold(0_u32, |slots, (index, id)| {
                let code = ITEMS.iter().position(|item| item.id == *id).map_or(0, |i| i + 1);
                slots | ((code as u32) << (index * 2))
            }) as f32;
            out[cursor + 28] = entity.stats.attack;
            out[cursor + 29] = entity.stats.speed;
            out[cursor + 30] = entity.stats.attack_range;
            cursor += SNAPSHOT_STRIDE;
        }
        cursor
    }

    pub fn blue_kills(&self) -> u32 {
        self.blue_kills as u32
    }

    pub fn red_kills(&self) -> u32 {
        self.red_kills as u32
    }

    pub fn winner_code(&self) -> u32 {
        match self.winner {
            Some(Team::Blue) => 1,
            Some(Team::Red) => 2,
            _ => 0,
        }
    }

    pub fn drain_events_numbers(&mut self) -> Vec<f32> {
        let mut out = vec![0.0; self.event_numbers_len()];
        let used = self.drain_events_numbers_into(&mut out);
        out.truncate(used);
        out
    }

    pub fn drain_events_numbers_into(&mut self, out: &mut [f32]) -> usize {
        let count = self.events.len().min(out.len() / EVENT_STRIDE);
        let mut cursor = 0;
        for event in self.events.drain(0..count) {
            write_event_numbers(&event, &mut out[cursor..cursor + EVENT_STRIDE]);
            cursor += EVENT_STRIDE;
        }
        cursor
    }

    fn entity_mut(&mut self, id: EntityId) -> Option<&mut Entity> {
        self.entities.iter_mut().find(|entity| entity.id == id)
    }

    fn two_indices(&self, a: EntityId, b: EntityId) -> Option<(usize, usize)> {
        if a == b {
            return None;
        }
        let ai = self.entities.iter().position(|entity| entity.id == a)?;
        let bi = self.entities.iter().position(|entity| entity.id == b)?;
        Some((ai, bi))
    }
}

fn kind_code(kind: EntityKind) -> u8 {
    match kind {
        EntityKind::Hero => 0,
        EntityKind::Minion => 1,
        EntityKind::Tower => 2,
        EntityKind::Core => 3,
        EntityKind::Jungle => 4,
    }
}

fn team_code(team: Team) -> u8 {
    match team {
        Team::Blue => 0,
        Team::Red => 1,
        Team::Neutral => 2,
    }
}

fn state_code(state: ActionState) -> u8 {
    match state {
        ActionState::Idle => 0,
        ActionState::Moving => 1,
        ActionState::Attacking => 2,
        ActionState::Casting => 3,
        ActionState::Dead => 4,
        ActionState::Respawning => 5,
    }
}

fn event_kind_code(kind: CombatEventKind) -> u8 {
    match kind {
        CombatEventKind::Attack => 1,
        CombatEventKind::Damage => 2,
        CombatEventKind::Dash => 3,
        CombatEventKind::Field => 4,
        CombatEventKind::Ultimate => 5,
        CombatEventKind::Recall => 6,
        CombatEventKind::Recover => 7,
        CombatEventKind::LevelUp => 8,
        CombatEventKind::Victory => 9,
        CombatEventKind::BuyItem => 10,
    }
}

fn gold_reward(kind: EntityKind) -> u32 {
    match kind {
        EntityKind::Hero => 180,
        EntityKind::Jungle => 70,
        EntityKind::Core | EntityKind::Tower => 90,
        EntityKind::Minion => 28,
    }
}

fn can_target(source: &Entity, target: &Entity) -> bool {
    if !target.alive() || source.id == target.id || source.team == target.team {
        return false;
    }
    match (source.team, target.team) {
        (Team::Blue, Team::Red) | (Team::Red, Team::Blue) => true,
        (Team::Blue | Team::Red, Team::Neutral) => source.kind == EntityKind::Hero,
        (Team::Neutral, Team::Blue | Team::Red) => target.kind == EntityKind::Hero,
        _ => false,
    }
}

fn xp_reward(kind: EntityKind) -> u32 {
    match kind {
        EntityKind::Hero => 120,
        EntityKind::Jungle => 70,
        EntityKind::Core | EntityKind::Tower => 80,
        EntityKind::Minion => 35,
    }
}

fn jungle_respawn_time(reward: JungleReward) -> f32 {
    match reward {
        JungleReward::HealthBoss | JungleReward::AttackBoss => 36.0,
        JungleReward::BlueBuff | JungleReward::RedBuff => 24.0,
        JungleReward::SmallHeal => 14.0,
        JungleReward::None => 18.0,
    }
}

fn write_event_numbers(event: &CombatEvent, out: &mut [f32]) {
    out[0] = event_kind_code(event.kind) as f32;
    out[1] = event.source as f32;
    out[2] = event.target as f32;
    out[3] = event.damage;
    out[4] = if event.killed { 1.0 } else { 0.0 };
    out[5] = event.pos.x;
    out[6] = event.pos.z;
    if event.kind == CombatEventKind::BuyItem {
        out[7] = 2.8;
        out[8] = event.radius;
    } else {
        out[7] = event.radius;
        out[8] = 0.0;
    }
}

fn point_segment_distance(point: Vec2, start: Vec2, end: Vec2) -> f32 {
    let delta=end.sub(start);
    let length_squared=delta.x*delta.x+delta.z*delta.z;
    if length_squared<0.000001 {return point.distance(start);}
    let offset=point.sub(start);
    let t=((offset.x*delta.x+offset.z*delta.z)/length_squared).clamp(0.0,1.0);
    point.distance(start.add(delta.scale(t)))
}

fn lane_point(lane: usize, team: Team, waypoint: usize) -> Vec2 {
    let lane = lane.min(LANE_PATHS.len() - 1);
    let waypoint = waypoint.min(LANE_PATHS[lane].len() - 1);
    let index = match team {
        Team::Blue | Team::Neutral => waypoint,
        Team::Red => LANE_PATHS[lane].len() - 1 - waypoint,
    };
    let (x, z) = LANE_PATHS[lane][index];
    Vec2::new(x, z)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn valley_lanes_and_every_camp_entrance_are_reachable() {
        let world=GameWorld::new();
        for entity in world.entities.iter().filter(|e| e.kind==EntityKind::Jungle) {
            assert!(!world.hits_obstacle(entity.pos,entity.radius),"camp {:?} is embedded in a wall",entity.pos);
        }
        // Flood the real collision map from the actual blue spawn, including towers.
        const SIDE:usize=111;
        let mut blocked=vec![false;SIDE*SIDE];
        for z in 0..SIDE {for x in 0..SIDE {
            blocked[z*SIDE+x]=world.hits_obstacle(Vec2::new(x as f32*2.0-110.0,z as f32*2.0-110.0),1.15);
        }}
        let start=108*SIDE+2; // (-106,106)
        assert!(!blocked[start]);
        let mut reached=vec![false;SIDE*SIDE];reached[start]=true;
        let mut queue=std::collections::VecDeque::from([start]);
        while let Some(index)=queue.pop_front(){
            let x=index%SIDE;let z=index/SIDE;
            for (dx,dz) in [(1,0),(-1,0),(0,1),(0,-1)] {
                let nx=x as i32+dx;let nz=z as i32+dz;
                if nx<0||nz<0||nx>=SIDE as i32||nz>=SIDE as i32 {continue;}
                let next=nz as usize*SIDE+nx as usize;
                if !blocked[next]&&!reached[next] {reached[next]=true;queue.push_back(next);}
            }
        }
        for &(x,z,_) in arena_layout::JUNGLE_CAMPS {
            let ix=((x+110.0)/2.0).round() as usize;let iz=((z+110.0)/2.0).round() as usize;
            assert!(reached[iz*SIDE+ix],"camp ({x},{z}) has no walkable entrance");
        }
        // Sampling both road edges catches walls cutting through a lane.
        for lane in LANE_PATHS {for pair in lane.windows(2){
            let a=Vec2::new(pair[0].0,pair[0].1);let b=Vec2::new(pair[1].0,pair[1].1);let dir=b.sub(a).normalized();
            let count=a.distance(b).ceil() as usize;
            for step in 0..=count {for side in [-3.8,0.0,3.8] {
                let point=a.add(b.sub(a).scale(step as f32/count as f32)).add(Vec2::new(-dir.z,dir.x).scale(side));
                assert!(!world.walls.iter().any(|w|point_segment_distance(point,w.start,w.end)<w.radius+0.75),"wall clips lane at {:?}",point);
            }}
        }}
    }

    #[test]
    fn curved_walls_block_walking_but_leave_the_camp_mouth_open() {
        let mut world=GameWorld::new();
        world.entities.retain(|e|e.id==1);
        world.entities[0].pos=Vec2::new(-53.0,-9.0);
        assert!(world.move_entity(1,Vec2::new(-12.0,0.0)),"open western entrance should permit walking");
        world.entities[0].pos=Vec2::new(-53.0,-9.0);
        assert!(!world.move_entity(1,Vec2::new(18.0,0.0)),"long movement must not tunnel through the crescent");
        for x in (-108..=108).step_by(6){for z in (-108..=108).step_by(6){
            assert_eq!(world.hits_obstacle(Vec2::new(x as f32,z as f32),1.15),world.hits_obstacle(Vec2::new(-x as f32,-z as f32),1.15),"mirrored collision differs");
        }}
    }

    #[test]
    fn initial_units_spawn_clear_and_all_lanes_can_leave_the_base() {
        let mut world = GameWorld::new();
        world.set_auto_spawn_waves(false);
        for entity in &world.entities {
            if matches!(entity.kind, EntityKind::Hero | EntityKind::Minion) {
                assert!(!world.hits_obstacle(entity.pos, entity.radius), "unit {} spawns inside an obstacle", entity.id);
            }
        }
        let minions: Vec<_> = world.entities.iter().filter(|e| e.kind == EntityKind::Minion).map(|e| (e.id, e.pos)).collect();
        assert_eq!(minions.len(), 24);
        for _ in 0..120 { world.tick(0.1); }
        for (id, start) in minions {
            let minion = world.entities.iter().find(|e| e.id == id).unwrap();
            assert!(minion.pos.distance(start) > 15.0, "lane minion {} could not leave base", id);
        }
    }

    #[test]
    fn hero_loadouts_apply_before_match_and_cannot_reset_progression() {
        let mut world = GameWorld::new();
        assert!(world.configure_hero(1, 1));
        let hero = world.entities.iter().find(|e| e.id == 1).unwrap();
        assert_eq!(hero.stats.max_hp, 760.0);
        assert_eq!(hero.stats.max_energy, 120.0);
        assert_eq!(hero.stats.attack_range, 14.0);
        assert!(!world.configure_hero(1, 9));
        assert!(!world.configure_hero(99999, 0));
        world.tick(0.1);
        assert!(!world.configure_hero(1, 0));
        assert_eq!(world.entities.iter().find(|e| e.id == 1).unwrap().stats.max_hp, 760.0);
    }

    #[test]
    fn historical_hero_loadouts_survive_play_and_cannot_reset_progress() {
        for style in 3..=7 {
            let mut world = GameWorld::new();
            world.set_auto_spawn_waves(false);
            assert!(world.configure_hero(1, style));
            let stats = world.entities.iter().find(|hero| hero.id == 1).unwrap().stats.clone();
            assert!(stats.max_hp > 800.0 && stats.attack_range > 8.0);
            assert!(world.buy_item_index(1, 0));
            assert!(world.cast_field(1));
            world.tick(0.1);
            assert!(!world.configure_hero(1, style));
            let after = &world.entities.iter().find(|hero| hero.id == 1).unwrap().stats;
            assert!(after.attack > stats.attack);
            assert!(after.energy < stats.max_energy);
        }
        assert!(!GameWorld::new().configure_hero(1, 8));
    }

    #[test]
    fn default_world_has_heroes_and_towers() {
        let world = GameWorld::new();
        let (heroes, towers, events) = world.snapshot_counts();
        assert_eq!(heroes, 10);
        assert_eq!(towers, 18);
        assert_eq!(events, 0);
    }

    #[test]
    fn snapshot_and_event_protocol_have_fixed_stride() {
        let mut world = GameWorld::new();
        assert_eq!(world.snapshot_numbers().len() % SNAPSHOT_STRIDE, 0);
        let target = world.spawn_minion(Team::Red, Vec2::new(-104.0, 106.0));
        assert!(world.basic_attack(1, target));
        assert_eq!(world.event_numbers_len() % EVENT_STRIDE, 0);
        let mut out = vec![0.0; MAX_EVENTS_HINT * EVENT_STRIDE];
        let used = world.drain_events_numbers_into(&mut out);
        assert!(used >= EVENT_STRIDE * 2);
        assert_eq!(used % EVENT_STRIDE, 0);
    }

    #[test]
    fn equipment_slots_match_snapshot_and_reject_seventh_purchase() {
        let mut world = GameWorld::new();
        world.entity_mut(1).unwrap().gold = 5000;
        for index in [0, 1, 2, 0, 1, 2] { assert!(world.buy_item_index(1, index)); }
        let gold = world.entities.iter().find(|e| e.id == 1).unwrap().gold;
        let attack = world.entities.iter().find(|e| e.id == 1).unwrap().stats.attack;
        assert!(!world.buy_item_index(1, 0));
        assert_eq!(world.entities.iter().find(|e| e.id == 1).unwrap().gold, gold);
        assert_eq!(world.entities.iter().find(|e| e.id == 1).unwrap().stats.attack, attack);
        let snapshot = world.snapshot_numbers();
        let row = snapshot.chunks_exact(SNAPSHOT_STRIDE).find(|row| row[0] == 1.0).unwrap();
        assert_eq!(row[9], 6.0);
        assert_eq!(row[27] as u32, 1 | (2 << 2) | (3 << 4) | (1 << 6) | (2 << 8) | (3 << 10));
        assert_eq!(row[28], attack);
        assert_eq!(row[29], world.entities.iter().find(|e| e.id == 1).unwrap().stats.speed);
        assert_eq!(row[30], world.entities.iter().find(|e| e.id == 1).unwrap().stats.attack_range);
    }

    #[test]
    fn hero_can_buy_item() {
        let mut world = GameWorld::new();
        assert!(world.buy_item(1, "blade"));
        let hero = world.entities.iter().find(|entity| entity.id == 1).unwrap();
        assert_eq!(hero.gold, 200);
        assert!(hero.stats.attack > 78.0);
        let events = world.drain_events_numbers();
        assert_eq!(events[0], event_kind_code(CombatEventKind::BuyItem) as f32);
        assert_eq!(events[1], 1.0);
        assert_eq!(events[2], 1.0);
        assert_eq!(events[3], 300.0);
        assert_eq!(events[8], 0.0);
    }

    #[test]
    fn hero_respawn_timer_is_exposed_in_snapshot() {
        let mut world = GameWorld::new();
        let source_index = world
            .entities
            .iter()
            .position(|entity| entity.id == 6)
            .unwrap();
        let target_index = world
            .entities
            .iter()
            .position(|entity| entity.id == 1)
            .unwrap();
        world.apply_damage_by_index(source_index, target_index, 10_000.0);

        let values = world.snapshot_numbers();
        let hero = values
            .chunks_exact(SNAPSHOT_STRIDE)
            .find(|row| row[0] as EntityId == 1)
            .unwrap();
        assert_eq!(hero[12], state_code(ActionState::Respawning) as f32);
        assert!(hero[24] > 0.0);
    }

    #[test]
    fn damage_totals_are_exposed_in_snapshot() {
        let mut world = GameWorld::new();
        let source_index = world
            .entities
            .iter()
            .position(|entity| entity.id == 1)
            .unwrap();
        let target_index = world
            .entities
            .iter()
            .position(|entity| entity.id == 6)
            .unwrap();

        world.apply_damage_by_index(source_index, target_index, 123.0);
        world.apply_damage_by_index(source_index, target_index, 10_000.0);

        let values = world.snapshot_numbers();
        let source = values
            .chunks_exact(SNAPSHOT_STRIDE)
            .find(|row| row[0] as EntityId == 1)
            .unwrap();
        let target = values
            .chunks_exact(SNAPSHOT_STRIDE)
            .find(|row| row[0] as EntityId == 6)
            .unwrap();
        assert_eq!(source[25], 900.0);
        assert_eq!(source[26], 0.0);
        assert_eq!(target[25], 0.0);
        assert_eq!(target[26], 900.0);
    }

    #[test]
    fn recent_hero_damage_awards_assist_on_kill() {
        let mut world = GameWorld::new();
        let assister_index = world
            .entities
            .iter()
            .position(|entity| entity.id == 2)
            .unwrap();
        let target_index = world
            .entities
            .iter()
            .position(|entity| entity.id == 6)
            .unwrap();

        world.apply_damage_by_index(assister_index, target_index, 25.0);
        world.tick(1.0);
        let killer_index = world
            .entities
            .iter()
            .position(|entity| entity.id == 1)
            .unwrap();
        let target_index = world
            .entities
            .iter()
            .position(|entity| entity.id == 6)
            .unwrap();
        world.apply_damage_by_index(killer_index, target_index, 10_000.0);

        let assister = world.entities.iter().find(|entity| entity.id == 2).unwrap();
        let killer = world.entities.iter().find(|entity| entity.id == 1).unwrap();
        assert_eq!(assister.kda.assists, 1);
        assert_eq!(killer.kda.assists, 0);
    }

    #[test]
    fn tower_blocks_movement() {
        let mut world = GameWorld::new();
        let hero_id = 1;
        assert!(!world.move_entity(hero_id, Vec2::new(10.0, -162.0)));
    }

    #[test]
    fn towers_ignore_neutral_jungle_camps() {
        let mut world = GameWorld::new();
        world.clear_non_heroes();
        let tower = world.spawn_tower(Team::Blue, Vec2::new(0.0, 0.0), 30.0, 80.0, 1000.0);
        let jungle = world.spawn_jungle(
            Vec2::new(6.0, 0.0),
            1.0,
            400.0,
            30.0,
            JungleReward::SmallHeal,
        );
        assert_eq!(world.tower_attack(tower), 0);
        let camp = world
            .entities
            .iter()
            .find(|entity| entity.id == jungle)
            .unwrap();
        assert_eq!(camp.stats.hp, 400.0);
        assert_eq!(world.event_numbers_len(), 0);
    }
}
