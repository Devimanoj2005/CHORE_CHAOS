import type { Timestamp } from 'firebase/firestore';

export type GameMode = 'friendly_competition' | 'team_challenge' | 'chore_race' | 'boss_battle';
export type QuestCategory =
  | 'Cleaning'
  | 'Cooking'
  | 'Laundry'
  | 'Gardening'
  | 'Studying'
  | 'Personal Productivity'
  | 'Household Maintenance'
  | 'Custom';
export type QuestDifficulty = 'easy' | 'medium' | 'hard' | 'epic';
export type QuestStatus = 'available' | 'assigned' | 'accepted' | 'pending_review' | 'completed' | 'rejected';
export type QuestModeTag = 'daily' | GameMode;
export type BossKey = 'laundry_hydra' | 'dish_mountain' | 'mess_monster' | 'dust_dragon' | 'chaos_king';
export type MemberRole = 'owner' | 'moderator' | 'member';

export interface PrivateUser {
  uid: string;
  email: string;
  notificationsEnabled: boolean;
  soundEnabled: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PlayerProfile {
  uid: string;
  username: string;
  avatar: string;
  characterOutfit: string;
  characterHat: string;
  characterAccessory: string;
  profileFrame: string;
  level: number;
  xp: number;
  coins: number;
  streak: number;
  lastActiveDate: string;
  questsCompleted: number;
  bossesDefeated: number;
  petName: string;
  petSkin: string;
  petAccessory: string;
  petHappiness: number;
  unlockedItems: string[];
  unlockedAchievements: string[];
  currentRoomId: string;
  lastRewardRoomId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface JoinedRoomIndex {
  roomId: string;
  roomName: string;
  inviteCode: string;
  role: MemberRole;
  joinedAt: Timestamp;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  transactionType: 'quest_reward' | 'boss_reward' | 'streak_bonus' | 'shop_purchase' | 'custom_reward' | 'wheel_spin';
  amount: number;
  xpAmount: number;
  description: string;
  createdAt: Timestamp;
}

export interface NotificationItem {
  id: string;
  userId: string;
  senderId: string;
  roomId: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Timestamp;
}

export interface Room {
  id: string;
  roomName: string;
  inviteCode: string;
  ownerId: string;
  maxMembers: number;
  memberCount: number;
  gameMode: GameMode;
  teamGoalTarget: number;
  teamGoalProgress: number;
  roastModeEnabled: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface RoomMember {
  uid: string;
  username: string;
  avatar: string;
  level: number;
  role: MemberRole;
  onlineStatus: 'online' | 'away' | 'offline';
  roomXp: number;
  weeklyXp: number;
  dailyXp: number;
  lastSeenAt: Timestamp;
  joinedAt: Timestamp;
}

export interface Quest {
  id: string;
  roomId: string;
  title: string;
  description: string;
  category: QuestCategory;
  difficulty: QuestDifficulty;
  estimatedMinutes: number;
  assignedTo: string;
  assignedToName: string;
  createdBy: string;
  createdByName: string;
  xpReward: number;
  coinReward: number;
  status: QuestStatus;
  modeTag: QuestModeTag;
  deadline: string;
  rewarded: boolean;
  approvedBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface QuestSubmission {
  id: string;
  roomId: string;
  questId: string;
  questTitle: string;
  userId: string;
  username: string;
  proofUrl: string;
  beforeProofUrl?: string;
  afterProofUrl?: string;
  note: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  reviewedBy: string;
  submittedAt: Timestamp;
  reviewedAt: Timestamp;
}

export interface BossBattle {
  id: string;
  roomId: string;
  bossKey: BossKey;
  bossName: string;
  mission: string;
  ability: string;
  difficulty: 'medium' | 'hard' | 'epic' | 'legendary';
  maxHealth: number;
  currentHealth: number;
  xpReward: number;
  coinReward: number;
  achievementId: string;
  status: 'active' | 'defeated' | 'expired';
  rewardDistributed: boolean;
  expiresAt: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface BossContribution {
  id: string;
  bossId: string;
  userId: string;
  username: string;
  questId: string;
  questTitle: string;
  damage: number;
  createdAt: Timestamp;
}

export interface RoomMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  message: string;
  type: 'chat' | 'celebration' | 'challenge' | 'roast' | 'system';
  fireCount: number;
  trophyCount: number;
  laughCount: number;
  clapCount: number;
  createdAt: Timestamp;
}

export interface RoomActivity {
  id: string;
  roomId: string;
  actorId: string;
  actorName: string;
  type: 'quest_completed' | 'boss_damaged' | 'boss_defeated' | 'achievement' | 'challenge' | 'joined' | 'roast';
  text: string;
  createdAt: Timestamp;
}

export interface CustomReward {
  id: string;
  roomId: string;
  title: string;
  description: string;
  cost: number;
  createdBy: string;
  redeemedBy: string;
  redeemedByName: string;
  status: 'available' | 'redeemed';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type AppPage =
  | 'home'
  | 'play'
  | 'lobby'
  | 'quests'
  | 'battle'
  | 'leaderboard'
  | 'rewards'
  | 'profile';
