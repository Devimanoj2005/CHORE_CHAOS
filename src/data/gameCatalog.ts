import type { BossKey, GameMode, QuestCategory, QuestDifficulty } from '../types/game';

export const ASSETS = {
  heroAdventurer: '/src/assets/images/hero_adventurer_1797234603637.jpg',
  bossLaundryHydra: '/src/assets/images/boss_laundry_hydra_1797234604973.jpg',
  bossDishMountain: '/src/assets/images/boss_dish_mountain_1797234603636.jpg',
  bossDustDragon: '/src/assets/images/boss_dust_dragon_1797234603712.jpg',
  petHeadphoneCat: '/src/assets/images/pet_headphone_cat_1797234603084.jpg',
  petCorgiKnight: '/src/assets/images/pet_corgi_knight_1797239764404.jpg',
  petEmberFox: '/src/assets/images/pet_ember_fox_1797239764475.jpg',
  petMoonBunny: '/src/assets/images/pet_moon_bunny_1797239764660.jpg',
  petBabyDragon: '/src/assets/images/pet_baby_dragon_1797239765199.jpg',
  petSlimeKing: '/src/assets/images/pet_slime_king_1797239765300.jpg',
  emblem: '/assets/aistudio/Chore_Chaos_Neon_Crown_Mascot_a098f6a6.png',
};

export const LEVEL_TITLES: Record<number, string> = {
  1: 'Beginner',
  2: 'Rookie',
  3: 'Chore Warrior',
  4: 'Chaos Master',
  5: 'Monster Hunter',
  6: 'Quest Captain',
  7: 'Sparkle Knight',
  8: 'Hydra Tamer',
  9: 'Realm Guardian',
  10: 'Legendary Hero',
};

export function getLevelTitle(level: number): string {
  if (level >= 10) return 'Legendary Hero';
  return LEVEL_TITLES[level] ?? 'Chaos Challenger';
}

export function getXpThresholdForLevel(level: number): number {
  if (level <= 1) return 0;
  let total = 0;
  for (let l = 1; l < level; l++) {
    total += 150 + (l - 1) * 120;
  }
  return total;
}

export function calculateLevelFromXp(xp: number): number {
  let level = 1;
  while (level < 100 && xp >= getXpThresholdForLevel(level + 1)) {
    level++;
  }
  return level;
}

export function getLevelProgress(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelSpan: number;
  percent: number;
} {
  const level = calculateLevelFromXp(xp);
  const floor = getXpThresholdForLevel(level);
  const ceil = getXpThresholdForLevel(level + 1);
  const span = Math.max(100, ceil - floor);
  const current = Math.max(0, xp - floor);
  return {
    level,
    title: getLevelTitle(level),
    currentLevelXp: current,
    nextLevelSpan: span,
    percent: Math.min(100, Math.round((current / span) * 100)),
  };
}

export const DIFFICULTY_REWARDS: Record<
  QuestDifficulty,
  { label: string; xp: number; coins: number; bossDamage: number; color: string }
> = {
  easy: { label: 'Easy', xp: 20, coins: 15, bossDamage: 20, color: '#34D399' },
  medium: { label: 'Medium', xp: 50, coins: 35, bossDamage: 40, color: '#FBBF24' },
  hard: { label: 'Hard', xp: 100, coins: 70, bossDamage: 75, color: '#FF8A24' },
  epic: { label: 'Epic', xp: 200, coins: 150, bossDamage: 140, color: '#C084FC' },
};

export const QUEST_CATEGORIES: QuestCategory[] = [
  'Cleaning',
  'Cooking',
  'Laundry',
  'Gardening',
  'Studying',
  'Personal Productivity',
  'Household Maintenance',
  'Custom',
];

export const GAME_MODES: Array<{
  id: GameMode;
  name: string;
  shortDesc: string;
  rule: string;
}> = [
  {
    id: 'friendly_competition',
    name: 'Friendly Competition',
    shortDesc: 'Individual chores, highest daily XP wins.',
    rule: 'Every player completes individual quests; the top daily XP earner takes the crown.',
  },
  {
    id: 'team_challenge',
    name: 'Team Challenge',
    shortDesc: 'Work together to hit the shared daily goal.',
    rule: 'Every completed quest advances the group counter toward the shared squad target.',
  },
  {
    id: 'chore_race',
    name: 'Chore Race',
    shortDesc: 'First player verified takes the speed bonus.',
    rule: 'Accept a race quest and upload proof fast—the first verified finisher claims glory.',
  },
  {
    id: 'boss_battle',
    name: 'Boss Battle',
    shortDesc: 'Every approved chore deals damage to the boss.',
    rule: 'All squad chores deal real-time damage until the monster drops to 0 HP.',
  },
];

export interface BossTemplate {
  key: BossKey;
  name: string;
  mission: string;
  ability: string;
  difficulty: 'medium' | 'hard' | 'epic' | 'legendary';
  maxHealth: number;
  xpReward: number;
  coinReward: number;
  achievementId: string;
  imageUrl?: string;
}

export const BOSS_CATALOG: BossTemplate[] = [
  {
    key: 'laundry_hydra',
    name: 'THE LAUNDRY HYDRA',
    mission: 'Fold 15 clothes & tame the basket',
    ability: 'Sock Tangler — Spawns mismatched socks when quests go idle',
    difficulty: 'hard',
    maxHealth: 200,
    xpReward: 150,
    coinReward: 75,
    achievementId: 'boss_slayer',
    imageUrl: ASSETS.bossLaundryHydra,
  },
  {
    key: 'dish_mountain',
    name: 'THE DISH MOUNTAIN',
    mission: 'Wash all dirty dishes & clear the sink',
    ability: 'Suds Avalanche — Bubbles multiply if plates wait overnight',
    difficulty: 'medium',
    maxHealth: 160,
    xpReward: 120,
    coinReward: 60,
    achievementId: 'boss_slayer',
    imageUrl: ASSETS.bossDishMountain,
  },
  {
    key: 'mess_monster',
    name: 'THE MESS MONSTER',
    mission: 'Clean the bedroom & rescue the floor',
    ability: 'Clutter Aura — Hides chargers and keys under blankets',
    difficulty: 'medium',
    maxHealth: 180,
    xpReward: 140,
    coinReward: 70,
    achievementId: 'boss_slayer',
  },
  {
    key: 'dust_dragon',
    name: 'THE DUST DRAGON',
    mission: 'Sweep and mop every room floor',
    ability: 'Bunny Whirlwind — Blows lint tornadoes under the sofa',
    difficulty: 'epic',
    maxHealth: 280,
    xpReward: 220,
    coinReward: 120,
    achievementId: 'boss_slayer',
    imageUrl: ASSETS.bossDustDragon,
  },
  {
    key: 'chaos_king',
    name: 'THE CHAOS KING',
    mission: 'Complete 5 different household chores as a squad',
    ability: 'Procrastination Curse — Tempts heroes with infinite couch scrolling',
    difficulty: 'legendary',
    maxHealth: 400,
    xpReward: 350,
    coinReward: 200,
    achievementId: 'chore_legend',
  },
];

export const AVATAR_OPTIONS = [
  { id: 'adventurer', name: 'Hoodie Hero', role: 'Chaos Striker', color: '#8B35FF', accent: '#FF8A24', imageUrl: ASSETS.heroAdventurer },
  { id: 'knight', name: 'Scrub Knight', role: 'Sink Defender', color: '#3B82F6', accent: '#FBBF24' },
  { id: 'mage', name: 'Sparkle Mage', role: 'Laundry Alchemist', color: '#EC4899', accent: '#A855F7' },
  { id: 'ranger', name: 'Garden Ranger', role: 'Plant Guardian', color: '#10B981', accent: '#F59E0B' },
  { id: 'rogue', name: 'Speed Rogue', role: 'Chore Racer', color: '#F97316', accent: '#38BDF8' },
  { id: 'alchemist', name: 'Brew Master', role: 'Kitchen Tactician', color: '#A855F7', accent: '#34D399' },
];

export interface ShopItem {
  id: string;
  name: string;
  category: 'outfit' | 'hat' | 'accessory' | 'pet_skin' | 'frame';
  description: string;
  cost: number;
  previewColor: string;
}

export const SHOP_CATALOG: ShopItem[] = [
  { id: 'outfit_bunny', name: 'Chaos Bunny Hoodie', category: 'outfit', description: 'Signature purple hero hoodie', cost: 0, previewColor: '#8B35FF' },
  { id: 'outfit_cyber', name: 'Neon Armor Cloak', category: 'outfit', description: 'Glowing orange battle trim', cost: 120, previewColor: '#FF8A24' },
  { id: 'outfit_royal', name: 'Royal Duster Cape', category: 'outfit', description: 'Velvet cape of spotless rooms', cost: 200, previewColor: '#EC4899' },
  { id: 'hat_none', name: 'Headphones Only', category: 'hat', description: 'Classic beat-drop look', cost: 0, previewColor: '#6D28D9' },
  { id: 'hat_crown', name: 'Chaos Crown', category: 'hat', description: 'Golden crown for top earners', cost: 150, previewColor: '#FBBF24' },
  { id: 'hat_wizard', name: 'Sparkle Wizard Hat', category: 'hat', description: 'Stardust-infused brim', cost: 180, previewColor: '#A855F7' },
  { id: 'acc_broom', name: 'Turbo Magic Broom', category: 'accessory', description: '+10 style points per sweep', cost: 90, previewColor: '#38BDF8' },
  { id: 'acc_sponge', name: 'Golden Shield Sponge', category: 'accessory', description: 'Counters Dish Mountain suds', cost: 110, previewColor: '#F59E0B' },
  { id: 'pet_calico', name: 'Headphone Calico', category: 'pet_skin', description: 'Cozy lo-fi companion cat', cost: 0, previewColor: '#FF8A24' },
  { id: 'pet_corgi_knight', name: 'Sir Barksalot Corgi', category: 'pet_skin', description: 'Royal corgi pup in golden knight helm', cost: 80, previewColor: '#FBBF24' },
  { id: 'pet_moon_bunny', name: 'Mochi Hop Bunny', category: 'pet_skin', description: 'Star-glasses lop bunny with moon charm', cost: 120, previewColor: '#C084FC' },
  { id: 'pet_slime_king', name: 'Bloop Bubble Slime', category: 'pet_skin', description: 'Bouncy aqua slime wearing a tiny crown', cost: 140, previewColor: '#22D3EE' },
  { id: 'pet_ember_fox', name: 'Pyrokit Ember Fox', category: 'pet_skin', description: 'Playful fox with glowing fiery tail', cost: 180, previewColor: '#F97316' },
  { id: 'pet_baby_dragon', name: 'Sparkwing Dragon', category: 'pet_skin', description: 'Chubby violet dragon with golden horns', cost: 240, previewColor: '#8B35FF' },
  { id: 'frame_default', name: 'Amethyst Border', category: 'frame', description: 'Standard adventurer crest', cost: 0, previewColor: '#7C3AED' },
  { id: 'frame_flame', name: 'Inferno Crest Frame', category: 'frame', description: 'Blazing orange leaderboard ring', cost: 140, previewColor: '#FF8A24' },
  { id: 'frame_legend', name: 'Prismatic Crown Frame', category: 'frame', description: 'Shimmering champion aura', cost: 280, previewColor: '#FBBF24' },
];

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  xpBonus: number;
  color: string;
}

export const ACHIEVEMENT_CATALOG: AchievementDef[] = [
  { id: 'first_quest', name: 'First Quest Completed', description: 'Complete your very first verified chore quest.', xpBonus: 25, color: '#34D399' },
  { id: 'streak_7', name: '7-Day Streak', description: 'Maintain a 7-day active chore streak.', xpBonus: 100, color: '#FF8A24' },
  { id: 'boss_slayer', name: 'Boss Slayer', description: 'Help defeat a shared multiplayer boss.', xpBonus: 120, color: '#F43F5E' },
  { id: 'team_player', name: 'Team Player', description: 'Approve or collaborate with teammates in a room.', xpBonus: 60, color: '#38BDF8' },
  { id: 'speed_champion', name: 'Speed Champion', description: 'Win a Chore Race or rapid quest strike.', xpBonus: 80, color: '#FBBF24' },
  { id: 'chore_legend', name: 'Chore Legend', description: 'Complete 15 total quests across battles.', xpBonus: 200, color: '#C084FC' },
  { id: 'perfect_week', name: 'Perfect Week', description: 'Reach Level 4 Chaos Master or higher.', xpBonus: 150, color: '#EC4899' },
];

export const ROAST_MESSAGES = [
  'The couch has officially adopted you.',
  'Your mop is filing a formal complaint with HR.',
  'The Laundry Hydra is getting stronger while you scroll!',
  'Your teammates are waiting, legend — time to strike!',
  'Plot twist: the dirty dishes formed a union.',
  'Dust bunnies are charging rent under your bed.',
];

export const STARTER_QUEST_TEMPLATES: Array<{
  title: string;
  description: string;
  category: QuestCategory;
  difficulty: QuestDifficulty;
  estimatedMinutes: number;
  modeTag: 'daily' | GameMode;
}> = [
  {
    title: 'Tame the Blanket Monster',
    description: 'Make your bed and straighten pillows before noon.',
    category: 'Cleaning',
    difficulty: 'medium',
    estimatedMinutes: 10,
    modeTag: 'daily',
  },
  {
    title: 'Conquer Mount Dishmore',
    description: 'Wash the dishes and wipe down the kitchen counter.',
    category: 'Cooking',
    difficulty: 'hard',
    estimatedMinutes: 20,
    modeTag: 'boss_battle',
  },
  {
    title: 'Save the Green Kingdom',
    description: 'Water all houseplants and clear dried leaves.',
    category: 'Gardening',
    difficulty: 'easy',
    estimatedMinutes: 8,
    modeTag: 'daily',
  },
  {
    title: 'Speed Desk Reset',
    description: 'Organize your desk, cables, and workspace in record time.',
    category: 'Personal Productivity',
    difficulty: 'medium',
    estimatedMinutes: 15,
    modeTag: 'chore_race',
  },
];

export const WHEEL_PRIZES = [
  { label: '+25 Coins', coins: 25, xp: 0, happiness: 5, color: '#FF8A24' },
  { label: '+30 XP', coins: 0, xp: 30, happiness: 5, color: '#8B35FF' },
  { label: '+50 Coins', coins: 50, xp: 0, happiness: 8, color: '#F59E0B' },
  { label: 'Pet Treat +15%', coins: 10, xp: 10, happiness: 15, color: '#EC4899' },
  { label: '+45 XP', coins: 10, xp: 45, happiness: 5, color: '#3B82F6' },
  { label: 'Jackpot +75 Coins', coins: 75, xp: 25, happiness: 10, color: '#10B981' },
];
