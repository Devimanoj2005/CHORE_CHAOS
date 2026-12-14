import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  deleteDoc,
  writeBatch,
  increment,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BOSS_CATALOG,
  calculateLevelFromXp,
  DIFFICULTY_REWARDS,
  ROAST_MESSAGES,
  SHOP_CATALOG,
  STARTER_QUEST_TEMPLATES,
  WHEEL_PRIZES,
} from '../data/gameCatalog';
import type {
  BossBattle,
  BossContribution,
  BossKey,
  CustomReward,
  GameMode,
  JoinedRoomIndex,
  MemberRole,
  NotificationItem,
  PlayerProfile,
  PrivateUser,
  Quest,
  QuestCategory,
  QuestDifficulty,
  QuestModeTag,
  QuestSubmission,
  Room,
  RoomActivity,
  RoomMember,
  RoomMessage,
  TransactionRecord,
} from '../types/game';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function fetchUserAndProfile(uid: string): Promise<{
  privateUser: PrivateUser | null;
  profile: PlayerProfile | null;
}> {
  try {
    const [userSnap, profileSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'profiles', uid)),
    ]);
    return {
      privateUser: userSnap.exists() ? (userSnap.data() as PrivateUser) : null,
      profile: profileSnap.exists() ? (profileSnap.data() as PlayerProfile) : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `profiles/${uid}`);
  }
}

export async function createInitialUserAndProfile(
  user: User,
  username: string,
  avatar: string,
  petName: string,
): Promise<PlayerProfile> {
  const uid = user.uid;
  const today = getTodayDateString();
  const cleanName = username.trim().slice(0, 32) || 'Hero';
  const cleanPet = petName.trim().slice(0, 32) || 'Mochi';

  try {
    const batch = writeBatch(db);
    const userRef = doc(db, 'users', uid);
    const profileRef = doc(db, 'profiles', uid);
    const txId = makeId('tx');
    const txRef = doc(db, 'profiles', uid, 'transactions', txId);

    batch.set(userRef, {
      uid,
      email: user.email || '',
      notificationsEnabled: true,
      soundEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(profileRef, {
      uid,
      username: cleanName,
      avatar,
      characterOutfit: 'outfit_bunny',
      characterHat: 'hat_none',
      characterAccessory: '',
      profileFrame: 'frame_default',
      level: 1,
      xp: 0,
      coins: 100,
      streak: 1,
      lastActiveDate: today,
      questsCompleted: 0,
      bossesDefeated: 0,
      petName: cleanPet,
      petSkin: 'pet_calico',
      petAccessory: '',
      petHappiness: 85,
      unlockedItems: ['outfit_bunny', 'hat_none', 'pet_calico', 'frame_default'],
      unlockedAchievements: [],
      currentRoomId: '',
      lastRewardRoomId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(txRef, {
      id: txId,
      userId: uid,
      transactionType: 'streak_bonus',
      amount: 100,
      xpAmount: 0,
      description: 'Welcome adventurer starter pouch!',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    const createdSnap = await getDoc(profileRef);
    return createdSnap.data() as PlayerProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `profiles/${uid}`);
  }
}

export async function checkDailyStreak(profile: PlayerProfile): Promise<void> {
  const today = getTodayDateString();
  if (profile.lastActiveDate === today) return;

  const yesterday = getYesterdayDateString();
  const nextStreak = profile.lastActiveDate === yesterday ? profile.streak + 1 : 1;
  const bonusCoins = nextStreak >= 7 ? 35 : 15;
  const achievements = [...profile.unlockedAchievements];
  if (nextStreak >= 7 && !achievements.includes('streak_7')) {
    achievements.push('streak_7');
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'profiles', profile.uid), {
      streak: nextStreak,
      lastActiveDate: today,
      coins: profile.coins + bonusCoins,
      petHappiness: Math.min(100, profile.petHappiness + 5),
      unlockedAchievements: achievements,
      updatedAt: serverTimestamp(),
    });
    const txId = makeId('tx');
    batch.set(doc(db, 'profiles', profile.uid, 'transactions', txId), {
      id: txId,
      userId: profile.uid,
      transactionType: 'streak_bonus',
      amount: bonusCoins,
      xpAmount: 0,
      description: `Day ${nextStreak} login streak bonus!`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${profile.uid}`);
  }
}

export async function createRoom(
  profile: PlayerProfile,
  roomName: string,
  maxMembers: number,
  gameMode: GameMode,
): Promise<Room> {
  const cleanRoomName = roomName.trim().slice(0, 60) || `${profile.username}'s Squad`;
  const roomId = makeId('room');

  let code = generateInviteCode();
  for (let i = 0; i < 6; i++) {
    const existing = await getDoc(doc(db, 'inviteCodes', code));
    if (!existing.exists()) break;
    code = generateInviteCode();
  }

  try {
    // Step 1: Create room & invite code
    const step1 = writeBatch(db);
    step1.set(doc(db, 'rooms', roomId), {
      id: roomId,
      roomName: cleanRoomName,
      inviteCode: code,
      ownerId: profile.uid,
      maxMembers: Math.max(2, Math.min(25, maxMembers)),
      memberCount: 1,
      gameMode,
      teamGoalTarget: 10,
      teamGoalProgress: 0,
      roastModeEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    step1.set(doc(db, 'inviteCodes', code), {
      code,
      roomId,
      roomName: cleanRoomName,
      ownerId: profile.uid,
      createdAt: serverTimestamp(),
    });
    await step1.commit();

    // Step 2: Add owner membership, joinedRooms index, and set active room
    const step2 = writeBatch(db);
    step2.set(doc(db, 'rooms', roomId, 'members', profile.uid), {
      uid: profile.uid,
      username: profile.username,
      avatar: profile.avatar,
      level: profile.level,
      role: 'owner',
      onlineStatus: 'online',
      roomXp: 0,
      weeklyXp: 0,
      dailyXp: 0,
      lastSeenAt: serverTimestamp(),
      joinedAt: serverTimestamp(),
    });
    step2.set(doc(db, 'profiles', profile.uid, 'joinedRooms', roomId), {
      roomId,
      roomName: cleanRoomName,
      inviteCode: code,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
    step2.update(doc(db, 'profiles', profile.uid), {
      currentRoomId: roomId,
      updatedAt: serverTimestamp(),
    });
    await step2.commit();

    // Step 3: Seed starter boss, quests, rewards, and welcome activity
    const step3 = writeBatch(db);
    const bossTpl = BOSS_CATALOG[0];
    const bossId = makeId('boss');
    const expiresAt = Timestamp.fromDate(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000));
    step3.set(doc(db, 'rooms', roomId, 'bosses', bossId), {
      id: bossId,
      roomId,
      bossKey: bossTpl.key,
      bossName: bossTpl.name,
      mission: bossTpl.mission,
      ability: bossTpl.ability,
      difficulty: bossTpl.difficulty,
      maxHealth: bossTpl.maxHealth,
      currentHealth: bossTpl.maxHealth,
      xpReward: bossTpl.xpReward,
      coinReward: bossTpl.coinReward,
      achievementId: bossTpl.achievementId,
      status: 'active',
      rewardDistributed: false,
      expiresAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const tpl of STARTER_QUEST_TEMPLATES) {
      const qId = makeId('quest');
      const r = DIFFICULTY_REWARDS[tpl.difficulty];
      step3.set(doc(db, 'rooms', roomId, 'quests', qId), {
        id: qId,
        roomId,
        title: tpl.title,
        description: tpl.description,
        category: tpl.category,
        difficulty: tpl.difficulty,
        estimatedMinutes: tpl.estimatedMinutes,
        assignedTo: '',
        assignedToName: '',
        createdBy: profile.uid,
        createdByName: profile.username,
        xpReward: r.xp,
        coinReward: r.coins,
        status: 'available',
        modeTag: tpl.modeTag,
        deadline: 'Today, 9:00 PM',
        rewarded: false,
        approvedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const actId = makeId('act');
    step3.set(doc(db, 'rooms', roomId, 'activities', actId), {
      id: actId,
      roomId,
      actorId: profile.uid,
      actorName: profile.username,
      type: 'joined',
      text: `${profile.username} founded ${cleanRoomName} and summoned ${bossTpl.name}!`,
      createdAt: serverTimestamp(),
    });

    const rw1 = makeId('rw');
    step3.set(doc(db, 'rooms', roomId, 'rewards', rw1), {
      id: rw1,
      roomId,
      title: "Pick Tonight's Movie",
      description: 'Winner chooses the movie or game night pick for the group.',
      cost: 120,
      createdBy: profile.uid,
      redeemedBy: '',
      redeemedByName: '',
      status: 'available',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const rw2 = makeId('rw');
    step3.set(doc(db, 'rooms', roomId, 'rewards', rw2), {
      id: rw2,
      roomId,
      title: 'Skip Dish Duty Pass',
      description: 'Trade your coins to skip one dishwashing turn guilt-free.',
      cost: 160,
      createdBy: profile.uid,
      redeemedBy: '',
      redeemedByName: '',
      status: 'available',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await step3.commit();
    const roomSnap = await getDoc(doc(db, 'rooms', roomId));
    return roomSnap.data() as Room;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}`);
  }
}

export async function joinRoomByCode(rawCode: string, profile: PlayerProfile): Promise<Room> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!code || code.length < 4) {
    throw new Error('Please enter a valid invite code.');
  }

  let roomId = '';
  try {
    const codeSnap = await getDoc(doc(db, 'inviteCodes', code));
    if (!codeSnap.exists()) {
      throw new Error(`No room found for invite code "${code}".`);
    }
    roomId = (codeSnap.data() as { roomId: string }).roomId;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('No room found')) throw error;
    handleFirestoreError(error, OperationType.GET, `inviteCodes/${code}`);
  }

  try {
    const roomRef = doc(db, 'rooms', roomId);
    const memberRef = doc(db, 'rooms', roomId, 'members', profile.uid);
    const joinedRoomRef = doc(db, 'profiles', profile.uid, 'joinedRooms', roomId);
    const profileRef = doc(db, 'profiles', profile.uid);

    const joinedRoom = await runTransaction(db, async (tx) => {
      const [roomSnap, memberSnap] = await Promise.all([tx.get(roomRef), tx.get(memberRef)]);
      if (!roomSnap.exists()) {
        throw new Error('This room no longer exists.');
      }
      if (memberSnap.exists()) {
        // Already a member — switch active room cleanly without duplicating membership
        tx.update(profileRef, { currentRoomId: roomId, updatedAt: serverTimestamp() });
        return roomSnap.data() as Room;
      }

      const room = roomSnap.data() as Room;
      if (room.memberCount >= room.maxMembers) {
        throw new Error(`"${room.roomName}" is already full (${room.maxMembers} players max).`);
      }

      tx.set(memberRef, {
        uid: profile.uid,
        username: profile.username,
        avatar: profile.avatar,
        level: profile.level,
        role: 'member',
        onlineStatus: 'online',
        roomXp: 0,
        weeklyXp: 0,
        dailyXp: 0,
        lastSeenAt: serverTimestamp(),
        joinedAt: serverTimestamp(),
      });

      tx.update(roomRef, {
        memberCount: room.memberCount + 1,
        updatedAt: serverTimestamp(),
      });

      tx.set(joinedRoomRef, {
        roomId,
        roomName: room.roomName,
        inviteCode: room.inviteCode,
        role: 'member',
        joinedAt: serverTimestamp(),
      });

      tx.update(profileRef, {
        currentRoomId: roomId,
        updatedAt: serverTimestamp(),
      });

      return room;
    });

    const actId = makeId('act');
    await setDoc(doc(db, 'rooms', roomId, 'activities', actId), {
      id: actId,
      roomId,
      actorId: profile.uid,
      actorName: profile.username,
      type: 'joined',
      text: `${profile.username} joined the squad!`,
      createdAt: serverTimestamp(),
    });

    return joinedRoom;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('already full') ||
        error.message.includes('no longer exists') ||
        error.message.includes('No room found'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/members/${profile.uid}`);
  }
}

export async function switchActiveRoom(uid: string, roomId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      currentRoomId: roomId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
  }
}

export async function updateMemberPresence(
  roomId: string,
  profile: PlayerProfile,
  onlineStatus: 'online' | 'away' | 'offline',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'members', profile.uid), {
      username: profile.username,
      avatar: profile.avatar,
      level: profile.level,
      onlineStatus,
      lastSeenAt: serverTimestamp(),
    });
  } catch {
    // Presence heartbeat failure is non-fatal
  }
}

export async function createQuest(
  roomId: string,
  creator: PlayerProfile,
  payload: {
    title: string;
    description: string;
    category: QuestCategory;
    difficulty: QuestDifficulty;
    estimatedMinutes: number;
    assignedTo: string;
    assignedToName: string;
    modeTag: QuestModeTag;
    deadline: string;
  },
): Promise<void> {
  const qId = makeId('quest');
  const reward = DIFFICULTY_REWARDS[payload.difficulty];
  const isAssigned = Boolean(payload.assignedTo);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms', roomId, 'quests', qId), {
      id: qId,
      roomId,
      title: payload.title.trim().slice(0, 80),
      description: payload.description.trim().slice(0, 300),
      category: payload.category,
      difficulty: payload.difficulty,
      estimatedMinutes: Math.max(1, Math.min(480, payload.estimatedMinutes)),
      assignedTo: payload.assignedTo,
      assignedToName: payload.assignedToName.slice(0, 40),
      createdBy: creator.uid,
      createdByName: creator.username.slice(0, 40),
      xpReward: reward.xp,
      coinReward: reward.coins,
      status: isAssigned ? 'assigned' : 'available',
      modeTag: payload.modeTag,
      deadline: payload.deadline.trim().slice(0, 40) || 'Today',
      rewarded: false,
      approvedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (isAssigned && payload.assignedTo !== creator.uid) {
      const notifId = makeId('notif');
      batch.set(doc(db, 'profiles', payload.assignedTo, 'notifications', notifId), {
        id: notifId,
        userId: payload.assignedTo,
        senderId: creator.uid,
        roomId,
        title: 'New Quest Assigned!',
        message: `${creator.username} assigned you "${payload.title.trim().slice(0, 60)}" (+${reward.xp} XP).`,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}/quests/${qId}`);
  }
}

export async function updateQuestAssignment(
  roomId: string,
  questId: string,
  status: 'available' | 'assigned' | 'accepted' | 'rejected',
  assignedTo: string,
  assignedToName: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'quests', questId), {
      status,
      assignedTo,
      assignedToName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/quests/${questId}`);
  }
}

export async function deleteQuest(roomId: string, questId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'rooms', roomId, 'quests', questId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `rooms/${roomId}/quests/${questId}`);
  }
}

export async function submitQuestProof(
  roomId: string,
  quest: Quest,
  player: PlayerProfile,
  proofs: { beforeProofUrl: string; afterProofUrl: string },
  note: string,
): Promise<void> {
  const subId = makeId('sub');
  const beforeProofUrl = proofs.beforeProofUrl.length <= 180000 ? proofs.beforeProofUrl : '';
  const afterProofUrl = proofs.afterProofUrl.length <= 180000 ? proofs.afterProofUrl : '';
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms', roomId, 'submissions', subId), {
      id: subId,
      roomId,
      questId: quest.id,
      questTitle: quest.title,
      userId: player.uid,
      username: player.username,
      proofUrl: '',
      beforeProofUrl,
      afterProofUrl,
      note: note.trim().slice(0, 300),
      approvalStatus: 'pending',
      reviewedBy: '',
      submittedAt: serverTimestamp(),
      reviewedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'rooms', roomId, 'quests', quest.id), {
      status: 'pending_review',
      assignedTo: player.uid,
      assignedToName: player.username,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}/submissions/${subId}`);
  }
}

export async function completeQuestDirect(
  roomId: string,
  quest: Quest,
  player: PlayerProfile,
  activeBoss: BossBattle | null,
): Promise<{
  xpEarned: number;
  coinsEarned: number;
  bossDefeated: boolean;
  leveledUp: boolean;
  newLevel: number;
}> {
  try {
    const questRef = doc(db, 'rooms', roomId, 'quests', quest.id);
    const profileRef = doc(db, 'profiles', player.uid);
    const memberRef = doc(db, 'rooms', roomId, 'members', player.uid);
    const roomRef = doc(db, 'rooms', roomId);
    const bossRef = activeBoss ? doc(db, 'rooms', roomId, 'bosses', activeBoss.id) : null;

    const result = await runTransaction(db, async (tx) => {
      const [qSnap, pSnap, mSnap, rSnap, bSnap] = await Promise.all([
        tx.get(questRef),
        tx.get(profileRef),
        tx.get(memberRef),
        tx.get(roomRef),
        bossRef ? tx.get(bossRef) : Promise.resolve(null),
      ]);

      if (!qSnap.exists()) throw new Error('Quest not found.');
      const liveQuest = qSnap.data() as Quest;
      if (liveQuest.status === 'completed' || liveQuest.rewarded) {
        throw new Error('This quest has already been completed and rewarded.');
      }

      const liveProfile = pSnap.data() as PlayerProfile;
      const liveMember = mSnap.data() as RoomMember;
      const liveRoom = rSnap.data() as Room;

      // Pet happiness bonus (+10% XP if pet is happy >= 70)
      const petBonusXp = liveProfile.petHappiness >= 70 ? Math.round(liveQuest.xpReward * 0.1) : 0;
      let totalXp = liveQuest.xpReward + petBonusXp;
      let totalCoins = liveQuest.coinReward;
      let bossDefeated = false;

      const achievements = [...liveProfile.unlockedAchievements];
      if (!achievements.includes('first_quest')) achievements.push('first_quest');
      if (liveQuest.modeTag === 'chore_race' && !achievements.includes('speed_champion')) {
        achievements.push('speed_champion');
      }
      if (liveProfile.questsCompleted + 1 >= 15 && !achievements.includes('chore_legend')) {
        achievements.push('chore_legend');
      }

      // Boss damage calculation
      const damage = DIFFICULTY_REWARDS[liveQuest.difficulty].bossDamage;
      if (bSnap && bSnap.exists()) {
        const liveBoss = bSnap.data() as BossBattle;
        if (liveBoss.status === 'active' && liveBoss.currentHealth > 0) {
          const nextHp = Math.max(0, liveBoss.currentHealth - damage);
          bossDefeated = nextHp === 0;
          tx.update(bossRef!, {
            currentHealth: nextHp,
            status: bossDefeated ? 'defeated' : 'active',
            rewardDistributed: bossDefeated,
            updatedAt: serverTimestamp(),
          });
          const contribId = makeId('dmg');
          tx.set(doc(db, 'rooms', roomId, 'bossContributions', contribId), {
            id: contribId,
            bossId: liveBoss.id,
            userId: player.uid,
            username: player.username,
            questId: liveQuest.id,
            questTitle: liveQuest.title,
            damage,
            createdAt: serverTimestamp(),
          });
          if (bossDefeated) {
            totalXp += liveBoss.xpReward;
            totalCoins += liveBoss.coinReward;
            if (!achievements.includes('boss_slayer')) achievements.push('boss_slayer');
          }
        }
      }

      const nextXp = liveProfile.xp + totalXp;
      const nextLevel = calculateLevelFromXp(nextXp);
      const leveledUp = nextLevel > liveProfile.level;
      if (nextLevel >= 4 && !achievements.includes('perfect_week')) {
        achievements.push('perfect_week');
      }

      tx.update(questRef, {
        status: 'completed',
        rewarded: true,
        approvedBy: player.uid,
        assignedTo: player.uid,
        assignedToName: player.username,
        updatedAt: serverTimestamp(),
      });

      tx.update(profileRef, {
        xp: nextXp,
        level: nextLevel,
        coins: liveProfile.coins + totalCoins,
        questsCompleted: liveProfile.questsCompleted + 1,
        bossesDefeated: liveProfile.bossesDefeated + (bossDefeated ? 1 : 0),
        petHappiness: Math.min(100, liveProfile.petHappiness + 10),
        unlockedAchievements: achievements,
        lastRewardRoomId: roomId,
        updatedAt: serverTimestamp(),
      });

      tx.update(memberRef, {
        roomXp: liveMember.roomXp + totalXp,
        weeklyXp: liveMember.weeklyXp + totalXp,
        dailyXp: liveMember.dailyXp + totalXp,
        level: nextLevel,
        onlineStatus: 'online',
        lastSeenAt: serverTimestamp(),
      });

      tx.update(roomRef, {
        teamGoalProgress: liveRoom.teamGoalProgress + 1,
        updatedAt: serverTimestamp(),
      });

      const txId = makeId('tx');
      tx.set(doc(db, 'profiles', player.uid, 'transactions', txId), {
        id: txId,
        userId: player.uid,
        transactionType: bossDefeated ? 'boss_reward' : 'quest_reward',
        amount: totalCoins,
        xpAmount: totalXp,
        description: bossDefeated
          ? `Defeated boss with "${liveQuest.title}"!`
          : `Completed "${liveQuest.title}"`,
        createdAt: serverTimestamp(),
      });

      return {
        xpEarned: totalXp,
        coinsEarned: totalCoins,
        bossDefeated,
        leveledUp,
        newLevel: nextLevel,
      };
    });

    const actId = makeId('act');
    await setDoc(doc(db, 'rooms', roomId, 'activities', actId), {
      id: actId,
      roomId,
      actorId: player.uid,
      actorName: player.username,
      type: result.bossDefeated ? 'boss_defeated' : 'quest_completed',
      text: result.bossDefeated
        ? `${player.username} dealt the final blow and defeated ${activeBoss?.bossName}!`
        : `${player.username} completed "${quest.title}" (+${result.xpEarned} XP)!`,
      createdAt: serverTimestamp(),
    });

    return result;
  } catch (error) {
    if (error instanceof Error && error.message.includes('already been completed')) throw error;
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/quests/${quest.id}`);
  }
}

export async function reviewSubmission(
  roomId: string,
  submission: QuestSubmission,
  reviewer: PlayerProfile,
  decision: 'approved' | 'rejected',
  activeBoss: BossBattle | null,
): Promise<{ bossDefeated: boolean; xpAwarded: number }> {
  try {
    const subRef = doc(db, 'rooms', roomId, 'submissions', submission.id);
    const questRef = doc(db, 'rooms', roomId, 'quests', submission.questId);
    const submitterProfileRef = doc(db, 'profiles', submission.userId);
    const submitterMemberRef = doc(db, 'rooms', roomId, 'members', submission.userId);
    const reviewerProfileRef = doc(db, 'profiles', reviewer.uid);
    const roomRef = doc(db, 'rooms', roomId);
    const bossRef = activeBoss ? doc(db, 'rooms', roomId, 'bosses', activeBoss.id) : null;

    const outcome = await runTransaction(db, async (tx) => {
      const [subSnap, qSnap, subProfSnap, subMemSnap, revProfSnap, roomSnap, bossSnap] = await Promise.all([
        tx.get(subRef),
        tx.get(questRef),
        tx.get(submitterProfileRef),
        tx.get(submitterMemberRef),
        tx.get(reviewerProfileRef),
        tx.get(roomRef),
        bossRef ? tx.get(bossRef) : Promise.resolve(null),
      ]);

      if (!subSnap.exists() || !qSnap.exists()) throw new Error('Submission or quest missing.');
      const liveSub = subSnap.data() as QuestSubmission;
      const liveQuest = qSnap.data() as Quest;

      if (liveSub.approvalStatus !== 'pending') {
        throw new Error('This submission has already been reviewed.');
      }

      if (decision === 'rejected') {
        tx.update(subRef, {
          approvalStatus: 'rejected',
          reviewedBy: reviewer.uid,
          reviewedAt: serverTimestamp(),
        });
        tx.update(questRef, {
          status: 'rejected',
          updatedAt: serverTimestamp(),
        });
        return { bossDefeated: false, xpAwarded: 0 };
      }

      if (liveQuest.rewarded || liveQuest.status === 'completed') {
        throw new Error('Reward already issued for this quest.');
      }

      const subProfile = subProfSnap.data() as PlayerProfile;
      const subMember = subMemSnap.data() as RoomMember;
      const revProfile = revProfSnap.data() as PlayerProfile;
      const liveRoom = roomSnap.data() as Room;

      const petBonusXp = subProfile.petHappiness >= 70 ? Math.round(liveQuest.xpReward * 0.1) : 0;
      let totalXp = liveQuest.xpReward + petBonusXp;
      let totalCoins = liveQuest.coinReward;
      let bossDefeated = false;

      const subAchievements = [...subProfile.unlockedAchievements];
      if (!subAchievements.includes('first_quest')) subAchievements.push('first_quest');
      if (liveQuest.modeTag === 'chore_race' && !subAchievements.includes('speed_champion')) {
        subAchievements.push('speed_champion');
      }
      if (subProfile.questsCompleted + 1 >= 15 && !subAchievements.includes('chore_legend')) {
        subAchievements.push('chore_legend');
      }

      const damage = DIFFICULTY_REWARDS[liveQuest.difficulty].bossDamage;
      if (bossSnap && bossSnap.exists()) {
        const liveBoss = bossSnap.data() as BossBattle;
        if (liveBoss.status === 'active' && liveBoss.currentHealth > 0) {
          const nextHp = Math.max(0, liveBoss.currentHealth - damage);
          bossDefeated = nextHp === 0;
          tx.update(bossRef!, {
            currentHealth: nextHp,
            status: bossDefeated ? 'defeated' : 'active',
            rewardDistributed: bossDefeated,
            updatedAt: serverTimestamp(),
          });
          const contribId = makeId('dmg');
          tx.set(doc(db, 'rooms', roomId, 'bossContributions', contribId), {
            id: contribId,
            bossId: liveBoss.id,
            userId: submission.userId,
            username: submission.username,
            questId: liveQuest.id,
            questTitle: liveQuest.title,
            damage,
            createdAt: serverTimestamp(),
          });
          if (bossDefeated) {
            totalXp += liveBoss.xpReward;
            totalCoins += liveBoss.coinReward;
            if (!subAchievements.includes('boss_slayer')) subAchievements.push('boss_slayer');
          }
        }
      }

      const nextXp = subProfile.xp + totalXp;
      const nextLevel = calculateLevelFromXp(nextXp);
      if (nextLevel >= 4 && !subAchievements.includes('perfect_week')) {
        subAchievements.push('perfect_week');
      }

      tx.update(subRef, {
        approvalStatus: 'approved',
        reviewedBy: reviewer.uid,
        reviewedAt: serverTimestamp(),
      });

      tx.update(questRef, {
        status: 'completed',
        rewarded: true,
        approvedBy: reviewer.uid,
        updatedAt: serverTimestamp(),
      });

      // Credit submitter profile (strictly within Action B allowlist if teammate)
      if (submission.userId === reviewer.uid) {
        tx.update(submitterProfileRef, {
          xp: nextXp,
          level: nextLevel,
          coins: subProfile.coins + totalCoins,
          questsCompleted: subProfile.questsCompleted + 1,
          bossesDefeated: subProfile.bossesDefeated + (bossDefeated ? 1 : 0),
          petHappiness: Math.min(100, subProfile.petHappiness + 10),
          unlockedAchievements: subAchievements,
          lastRewardRoomId: roomId,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(submitterProfileRef, {
          xp: nextXp,
          level: nextLevel,
          coins: subProfile.coins + totalCoins,
          questsCompleted: subProfile.questsCompleted + 1,
          bossesDefeated: subProfile.bossesDefeated + (bossDefeated ? 1 : 0),
          petHappiness: Math.min(100, subProfile.petHappiness + 10),
          unlockedAchievements: subAchievements,
          lastRewardRoomId: roomId,
          updatedAt: serverTimestamp(),
        });

        // Grant reviewer Team Player achievement if not unlocked
        if (!revProfile.unlockedAchievements.includes('team_player')) {
          tx.update(reviewerProfileRef, {
            unlockedAchievements: [...revProfile.unlockedAchievements, 'team_player'],
            updatedAt: serverTimestamp(),
          });
        }
      }

      tx.update(submitterMemberRef, {
        roomXp: subMember.roomXp + totalXp,
        weeklyXp: subMember.weeklyXp + totalXp,
        dailyXp: subMember.dailyXp + totalXp,
      });

      tx.update(roomRef, {
        teamGoalProgress: liveRoom.teamGoalProgress + 1,
        updatedAt: serverTimestamp(),
      });

      return { bossDefeated, xpAwarded: totalXp };
    });

    const batch = writeBatch(db);
    const actId = makeId('act');
    batch.set(doc(db, 'rooms', roomId, 'activities', actId), {
      id: actId,
      roomId,
      actorId: submission.userId,
      actorName: submission.username,
      type: decision === 'approved' ? (outcome.bossDefeated ? 'boss_defeated' : 'quest_completed') : 'roast',
      text:
        decision === 'approved'
          ? outcome.bossDefeated
            ? `${submission.username} defeated ${activeBoss?.bossName}!`
            : `${submission.username}'s quest "${submission.questTitle}" was approved by ${reviewer.username} (+${outcome.xpAwarded} XP)!`
          : `${reviewer.username} requested a retry on "${submission.questTitle}".`,
      createdAt: serverTimestamp(),
    });

    if (submission.userId !== reviewer.uid) {
      const notifId = makeId('notif');
      batch.set(doc(db, 'profiles', submission.userId, 'notifications', notifId), {
        id: notifId,
        userId: submission.userId,
        senderId: reviewer.uid,
        roomId,
        title: decision === 'approved' ? 'Quest Approved!' : 'Quest Needs Retry',
        message:
          decision === 'approved'
            ? `${reviewer.username} approved "${submission.questTitle}"! You earned +${outcome.xpAwarded} XP.`
            : `${reviewer.username} asked for a quick redo on "${submission.questTitle}".`,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();

    return outcome;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('already been reviewed') || error.message.includes('already issued'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/submissions/${submission.id}`);
  }
}

export async function spawnBoss(roomId: string, bossKey: BossKey, actor: PlayerProfile): Promise<void> {
  const tpl = BOSS_CATALOG.find((b) => b.key === bossKey) || BOSS_CATALOG[0];
  const bossId = makeId('boss');
  const expiresAt = Timestamp.fromDate(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000));
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms', roomId, 'bosses', bossId), {
      id: bossId,
      roomId,
      bossKey: tpl.key,
      bossName: tpl.name,
      mission: tpl.mission,
      ability: tpl.ability,
      difficulty: tpl.difficulty,
      maxHealth: tpl.maxHealth,
      currentHealth: tpl.maxHealth,
      xpReward: tpl.xpReward,
      coinReward: tpl.coinReward,
      achievementId: tpl.achievementId,
      status: 'active',
      rewardDistributed: false,
      expiresAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const actId = makeId('act');
    batch.set(doc(db, 'rooms', roomId, 'activities', actId), {
      id: actId,
      roomId,
      actorId: actor.uid,
      actorName: actor.username,
      type: 'challenge',
      text: `${actor.username} summoned ${tpl.name} (${tpl.maxHealth} HP)!`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}/bosses/${bossId}`);
  }
}

export async function sendChatMessage(
  roomId: string,
  sender: PlayerProfile,
  message: string,
  type: RoomMessage['type'] = 'chat',
): Promise<void> {
  const msgId = makeId('msg');
  try {
    await setDoc(doc(db, 'rooms', roomId, 'messages', msgId), {
      id: msgId,
      roomId,
      senderId: sender.uid,
      senderName: sender.username,
      senderAvatar: sender.avatar,
      message: message.trim().slice(0, 500),
      type,
      fireCount: 0,
      trophyCount: 0,
      laughCount: 0,
      clapCount: 0,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}/messages/${msgId}`);
  }
}

export async function reactToMessage(
  roomId: string,
  messageId: string,
  field: 'fireCount' | 'trophyCount' | 'laughCount' | 'clapCount',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'messages', messageId), {
      [field]: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/messages/${messageId}`);
  }
}

export async function sendRoastBlast(
  roomId: string,
  sender: PlayerProfile,
  targetName: string,
): Promise<string> {
  const roast = ROAST_MESSAGES[Math.floor(Math.random() * ROAST_MESSAGES.length)];
  const fullText = `@${targetName}: ${roast}`;
  const batch = writeBatch(db);
  const msgId = makeId('msg');
  const actId = makeId('act');

  try {
    batch.set(doc(db, 'rooms', roomId, 'messages', msgId), {
      id: msgId,
      roomId,
      senderId: sender.uid,
      senderName: sender.username,
      senderAvatar: sender.avatar,
      message: fullText,
      type: 'roast',
      fireCount: 0,
      trophyCount: 0,
      laughCount: 1,
      clapCount: 0,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'rooms', roomId, 'activities', actId), {
      id: actId,
      roomId,
      actorId: sender.uid,
      actorName: sender.username,
      type: 'roast',
      text: `${sender.username} roasted ${targetName}: "${roast}"`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return fullText;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}/messages/${msgId}`);
  }
}

export async function purchaseShopItem(profile: PlayerProfile, itemId: string): Promise<void> {
  const item = SHOP_CATALOG.find((i) => i.id === itemId);
  if (!item) throw new Error('Shop item not found.');

  try {
    await runTransaction(db, async (tx) => {
      const profileRef = doc(db, 'profiles', profile.uid);
      const snap = await tx.get(profileRef);
      const live = snap.data() as PlayerProfile;

      if (live.unlockedItems.includes(item.id)) {
        throw new Error('You already own this item.');
      }
      if (live.coins < item.cost) {
        throw new Error(`You need ${item.cost - live.coins} more coins.`);
      }

      const equipUpdate: Partial<PlayerProfile> = {};
      if (item.category === 'outfit') equipUpdate.characterOutfit = item.id;
      if (item.category === 'hat') equipUpdate.characterHat = item.id;
      if (item.category === 'accessory') equipUpdate.characterAccessory = item.id;
      if (item.category === 'pet_skin') equipUpdate.petSkin = item.id;
      if (item.category === 'frame') equipUpdate.profileFrame = item.id;

      tx.update(profileRef, {
        ...equipUpdate,
        coins: live.coins - item.cost,
        unlockedItems: [...live.unlockedItems, item.id],
        updatedAt: serverTimestamp(),
      });

      const txId = makeId('tx');
      tx.set(doc(db, 'profiles', profile.uid, 'transactions', txId), {
        id: txId,
        userId: profile.uid,
        transactionType: 'shop_purchase',
        amount: -item.cost,
        xpAmount: 0,
        description: `Unlocked ${item.name}`,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('already own') || error.message.includes('more coins'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${profile.uid}`);
  }
}

export async function equipShopItem(profile: PlayerProfile, itemId: string): Promise<void> {
  const item = SHOP_CATALOG.find((i) => i.id === itemId);
  if (!item) return;
  const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (item.category === 'outfit') update.characterOutfit = item.id;
  if (item.category === 'hat') update.characterHat = item.id;
  if (item.category === 'accessory') update.characterAccessory = item.id;
  if (item.category === 'pet_skin') update.petSkin = item.id;
  if (item.category === 'frame') update.profileFrame = item.id;

  try {
    await updateDoc(doc(db, 'profiles', profile.uid), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${profile.uid}`);
  }
}

export async function createCustomRoomReward(
  roomId: string,
  owner: PlayerProfile,
  title: string,
  description: string,
  cost: number,
): Promise<void> {
  const rwId = makeId('rw');
  try {
    await setDoc(doc(db, 'rooms', roomId, 'rewards', rwId), {
      id: rwId,
      roomId,
      title: title.trim().slice(0, 80),
      description: description.trim().slice(0, 200),
      cost: Math.max(10, Math.min(5000, cost)),
      createdBy: owner.uid,
      redeemedBy: '',
      redeemedByName: '',
      status: 'available',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}/rewards/${rwId}`);
  }
}

export async function redeemCustomReward(
  roomId: string,
  reward: CustomReward,
  player: PlayerProfile,
): Promise<void> {
  try {
    await runTransaction(db, async (tx) => {
      const rwRef = doc(db, 'rooms', roomId, 'rewards', reward.id);
      const profileRef = doc(db, 'profiles', player.uid);
      const [rwSnap, profSnap] = await Promise.all([tx.get(rwRef), tx.get(profileRef)]);
      if (!rwSnap.exists()) throw new Error('Reward not found.');
      const liveRw = rwSnap.data() as CustomReward;
      const liveProf = profSnap.data() as PlayerProfile;

      if (liveRw.status !== 'available') throw new Error('This reward has already been claimed.');
      if (liveProf.coins < liveRw.cost) throw new Error('Not enough coins to redeem this reward.');

      tx.update(rwRef, {
        status: 'redeemed',
        redeemedBy: player.uid,
        redeemedByName: player.username,
        updatedAt: serverTimestamp(),
      });
      tx.update(profileRef, {
        coins: liveProf.coins - liveRw.cost,
        updatedAt: serverTimestamp(),
      });

      const txId = makeId('tx');
      tx.set(doc(db, 'profiles', player.uid, 'transactions', txId), {
        id: txId,
        userId: player.uid,
        transactionType: 'custom_reward',
        amount: -liveRw.cost,
        xpAmount: 0,
        description: `Redeemed room reward: ${liveRw.title}`,
        createdAt: serverTimestamp(),
      });
    });

    const actId = makeId('act');
    await setDoc(doc(db, 'rooms', roomId, 'activities', actId), {
      id: actId,
      roomId,
      actorId: player.uid,
      actorName: player.username,
      type: 'achievement',
      text: `${player.username} redeemed "${reward.title}"!`,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('already been claimed') || error.message.includes('Not enough coins'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/rewards/${reward.id}`);
  }
}

export async function resetCustomReward(roomId: string, rewardId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'rewards', rewardId), {
      status: 'available',
      redeemedBy: '',
      redeemedByName: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/rewards/${rewardId}`);
  }
}

export async function spinChaosWheel(profile: PlayerProfile, prizeIndex: number): Promise<(typeof WHEEL_PRIZES)[number]> {
  const prize = WHEEL_PRIZES[prizeIndex % WHEEL_PRIZES.length];
  try {
    await runTransaction(db, async (tx) => {
      const profRef = doc(db, 'profiles', profile.uid);
      const snap = await tx.get(profRef);
      const live = snap.data() as PlayerProfile;
      const nextXp = live.xp + prize.xp;
      const nextLevel = calculateLevelFromXp(nextXp);
      tx.update(profRef, {
        coins: live.coins + prize.coins,
        xp: nextXp,
        level: nextLevel,
        petHappiness: Math.min(100, live.petHappiness + prize.happiness),
        updatedAt: serverTimestamp(),
      });
      const txId = makeId('tx');
      tx.set(doc(db, 'profiles', profile.uid, 'transactions', txId), {
        id: txId,
        userId: profile.uid,
        transactionType: 'wheel_spin',
        amount: prize.coins,
        xpAmount: prize.xp,
        description: `Chaos Wheel spin: ${prize.label}`,
        createdAt: serverTimestamp(),
      });
    });
    return prize;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${profile.uid}`);
  }
}

export async function petInteraction(profile: PlayerProfile, action: 'pet' | 'treat'): Promise<void> {
  const treatCost = action === 'treat' ? 15 : 0;
  const boost = action === 'treat' ? 18 : 6;
  try {
    await runTransaction(db, async (tx) => {
      const profRef = doc(db, 'profiles', profile.uid);
      const snap = await tx.get(profRef);
      const live = snap.data() as PlayerProfile;
      if (treatCost > 0 && live.coins < treatCost) {
        throw new Error('Need 15 coins for a gourmet pet snack!');
      }
      tx.update(profRef, {
        coins: live.coins - treatCost,
        petHappiness: Math.min(100, live.petHappiness + boost),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Need 15 coins')) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${profile.uid}`);
  }
}

export async function recordArcadeBattleRun(
  roomId: string,
  player: PlayerProfile,
  activeBoss: BossBattle | null,
  run: {
    score: number;
    bossDamage: number;
    xpEarned: number;
    coinsEarned: number;
    maxCombo: number;
    runLabel: string;
  },
): Promise<{
  xpEarned: number;
  coinsEarned: number;
  damageDealt: number;
  bossDefeated: boolean;
  leveledUp: boolean;
  newLevel: number;
}> {
  const baseXp = Math.max(5, Math.min(250, Math.round(run.xpEarned)));
  const baseCoins = Math.max(5, Math.min(150, Math.round(run.coinsEarned)));
  const requestedDamage = Math.max(0, Math.min(400, Math.round(run.bossDamage)));

  try {
    const profileRef = doc(db, 'profiles', player.uid);
    const memberRef = doc(db, 'rooms', roomId, 'members', player.uid);
    const bossRef = activeBoss ? doc(db, 'rooms', roomId, 'bosses', activeBoss.id) : null;

    const result = await runTransaction(db, async (tx) => {
      const [profSnap, memSnap, bossSnap] = await Promise.all([
        tx.get(profileRef),
        tx.get(memberRef),
        bossRef ? tx.get(bossRef) : Promise.resolve(null),
      ]);

      if (!profSnap.exists() || !memSnap.exists()) {
        throw new Error('Player profile or room membership missing.');
      }

      const liveProfile = profSnap.data() as PlayerProfile;
      const liveMember = memSnap.data() as RoomMember;

      let totalXp = baseXp;
      let totalCoins = baseCoins;
      let damageDealt = 0;
      let bossDefeated = false;
      const nextAchievements = [...liveProfile.unlockedAchievements];

      if (bossSnap && bossSnap.exists() && requestedDamage > 0) {
        const liveBoss = bossSnap.data() as BossBattle;
        if (liveBoss.status === 'active' && liveBoss.currentHealth > 0) {
          damageDealt = Math.min(liveBoss.currentHealth, requestedDamage);
          const nextHp = Math.max(0, liveBoss.currentHealth - damageDealt);
          bossDefeated = nextHp === 0;

          tx.update(bossRef!, {
            currentHealth: nextHp,
            status: bossDefeated ? 'defeated' : 'active',
            rewardDistributed: bossDefeated,
            updatedAt: serverTimestamp(),
          });

          const contribId = makeId('dmg');
          tx.set(doc(db, 'rooms', roomId, 'bossContributions', contribId), {
            id: contribId,
            bossId: liveBoss.id,
            userId: player.uid,
            username: player.username,
            questId: 'arcade_blitz',
            questTitle: run.runLabel.slice(0, 80) || 'Chaos Blitz Strike',
            damage: damageDealt,
            createdAt: serverTimestamp(),
          });

          if (bossDefeated) {
            totalXp += liveBoss.xpReward;
            totalCoins += liveBoss.coinReward;
            if (!nextAchievements.includes('boss_slayer')) {
              nextAchievements.push('boss_slayer');
            }
          }
        }
      }

      // Enforce Firestore security rule bounds cleanly
      totalXp = Math.min(600, totalXp);
      totalCoins = Math.min(400, totalCoins);

      const nextXp = liveProfile.xp + totalXp;
      const nextLevel = Math.min(liveProfile.level + 2, calculateLevelFromXp(nextXp));
      const leveledUp = nextLevel > liveProfile.level;

      if (nextLevel >= 4 && !nextAchievements.includes('perfect_week')) {
        nextAchievements.push('perfect_week');
      }

      tx.update(profileRef, {
        xp: nextXp,
        level: nextLevel,
        coins: liveProfile.coins + totalCoins,
        bossesDefeated: liveProfile.bossesDefeated + (bossDefeated ? 1 : 0),
        petHappiness: Math.min(100, liveProfile.petHappiness + 6),
        unlockedAchievements: nextAchievements,
        lastRewardRoomId: roomId,
        updatedAt: serverTimestamp(),
      });

      tx.update(memberRef, {
        roomXp: liveMember.roomXp + totalXp,
        weeklyXp: liveMember.weeklyXp + totalXp,
        dailyXp: liveMember.dailyXp + totalXp,
        level: nextLevel,
        onlineStatus: 'online',
        lastSeenAt: serverTimestamp(),
      });

      const txId = makeId('tx');
      tx.set(doc(db, 'profiles', player.uid, 'transactions', txId), {
        id: txId,
        userId: player.uid,
        transactionType: bossDefeated ? 'boss_reward' : 'quest_reward',
        amount: totalCoins,
        xpAmount: totalXp,
        description: bossDefeated
          ? `Chaos Blitz KO! Defeated ${activeBoss?.bossName || 'Boss'}`
          : `${run.runLabel} (Score ${run.score}, ${run.maxCombo}x combo)`,
        createdAt: serverTimestamp(),
      });

      return {
        xpEarned: totalXp,
        coinsEarned: totalCoins,
        damageDealt,
        bossDefeated,
        leveledUp,
        newLevel: nextLevel,
      };
    });

    const actId = makeId('act');
    await setDoc(doc(db, 'rooms', roomId, 'activities', actId), {
      id: actId,
      roomId,
      actorId: player.uid,
      actorName: player.username,
      type: result.bossDefeated ? 'boss_defeated' : result.damageDealt > 0 ? 'boss_damaged' : 'challenge',
      text: result.bossDefeated
        ? `${player.username} KO'd ${activeBoss?.bossName || 'the Boss'} in Chaos Blitz!`
        : result.damageDealt > 0
          ? `${player.username} dealt ${result.damageDealt} DMG in Chaos Blitz (${run.maxCombo}x combo)!`
          : `${player.username} scored ${run.score} pts in Chaos Blitz (+${result.xpEarned} XP)!`,
      createdAt: serverTimestamp(),
    });

    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${roomId}/arcade`);
  }
}

export async function openMysteryChest(profile: PlayerProfile): Promise<{
  title: string;
  subtitle: string;
  coinsDelta: number;
  xpDelta: number;
  unlockedItemName?: string;
}> {
  const chestCost = 60;
  try {
    return await runTransaction(db, async (tx) => {
      const profRef = doc(db, 'profiles', profile.uid);
      const snap = await tx.get(profRef);
      const live = snap.data() as PlayerProfile;
      if (live.coins < chestCost) {
        throw new Error(`Need ${chestCost - live.coins} more coins to open a Chaos Chest.`);
      }

      const lockedCosmetics = SHOP_CATALOG.filter(
        (i) => i.cost > 0 && i.cost <= 240 && !live.unlockedItems.includes(i.id),
      );
      const roll = Math.random();

      let title = '';
      let subtitle = '';
      let coinPrize = 0;
      let xpPrize = 0;
      let happinessBoost = 8;
      let unlockedItemName: string | undefined;
      const nextUnlocked = [...live.unlockedItems];

      if (lockedCosmetics.length > 0 && roll < 0.35) {
        const picked = lockedCosmetics[Math.floor(Math.random() * lockedCosmetics.length)];
        nextUnlocked.push(picked.id);
        unlockedItemName = picked.name;
        xpPrize = 35;
        title = `Unlocked ${picked.name}!`;
        subtitle = `Rare gear drop + ${xpPrize} Bonus XP`;
      } else if (roll < 0.6) {
        coinPrize = 95;
        xpPrize = 40;
        title = 'Golden Coin Hoard!';
        subtitle = '+95 Coins & +40 XP';
      } else if (roll < 0.85) {
        coinPrize = 45;
        xpPrize = 95;
        happinessBoost = 15;
        title = 'Mega XP Tome!';
        subtitle = '+95 XP, +45 Coins & +15% Pet Mood';
      } else {
        coinPrize = 150;
        xpPrize = 60;
        happinessBoost = 20;
        title = 'LEGENDARY JACKPOT!';
        subtitle = '+150 Coins, +60 XP & +20% Pet Mood';
      }

      const netCoins = coinPrize - chestCost;
      const nextXp = live.xp + xpPrize;
      const nextLevel = Math.min(live.level + 2, calculateLevelFromXp(nextXp));

      tx.update(profRef, {
        coins: live.coins + netCoins,
        xp: nextXp,
        level: nextLevel,
        petHappiness: Math.min(100, live.petHappiness + happinessBoost),
        unlockedItems: nextUnlocked,
        updatedAt: serverTimestamp(),
      });

      const txId = makeId('tx');
      tx.set(doc(db, 'profiles', profile.uid, 'transactions', txId), {
        id: txId,
        userId: profile.uid,
        transactionType: 'wheel_spin',
        amount: netCoins,
        xpAmount: xpPrize,
        description: `Chaos Chest: ${title}`,
        createdAt: serverTimestamp(),
      });

      return {
        title,
        subtitle,
        coinsDelta: netCoins,
        xpDelta: xpPrize,
        unlockedItemName,
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('more coins')) throw error;
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${profile.uid}`);
  }
}

export async function updateProfileInfo(
  uid: string,
  updates: { username?: string; avatar?: string; petName?: string },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
  }
}

export async function updateUserPreferences(
  uid: string,
  prefs: { notificationsEnabled?: boolean; soundEnabled?: boolean },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...prefs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateRoomSettings(
  roomId: string,
  updates: Partial<Pick<Room, 'roomName' | 'maxMembers' | 'gameMode' | 'teamGoalTarget' | 'roastModeEnabled'>>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function updateMemberRole(roomId: string, memberUid: string, role: MemberRole): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'members', memberUid), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/members/${memberUid}`);
  }
}

export async function removeRoomMember(roomId: string, memberUid: string): Promise<void> {
  try {
    const roomRef = doc(db, 'rooms', roomId);
    const memberRef = doc(db, 'rooms', roomId, 'members', memberUid);
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const room = roomSnap.data() as Room;
      tx.delete(memberRef);
      tx.update(roomRef, {
        memberCount: Math.max(1, room.memberCount - 1),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `rooms/${roomId}/members/${memberUid}`);
  }
}

export async function markNotificationRead(uid: string, notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'profiles', uid, 'notifications', notifId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}/notifications/${notifId}`);
  }
}

export async function fetchGlobalLeaderboard(): Promise<PlayerProfile[]> {
  try {
    const q = query(collection(db, 'profiles'), orderBy('xp', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PlayerProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'profiles');
  }
}

// --- Real-Time Subscriptions ---

export function subscribeProfile(uid: string, cb: (p: PlayerProfile | null) => void) {
  return onSnapshot(
    doc(db, 'profiles', uid),
    (snap) => cb(snap.exists() ? (snap.data() as PlayerProfile) : null),
    (err) => handleFirestoreError(err, OperationType.GET, `profiles/${uid}`),
  );
}

export function subscribeJoinedRooms(uid: string, cb: (rooms: JoinedRoomIndex[]) => void) {
  const q = query(collection(db, 'profiles', uid, 'joinedRooms'), orderBy('joinedAt', 'desc'), limit(20));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as JoinedRoomIndex)),
    (err) => handleFirestoreError(err, OperationType.LIST, `profiles/${uid}/joinedRooms`),
  );
}

export function subscribeTransactions(uid: string, cb: (items: TransactionRecord[]) => void) {
  const q = query(collection(db, 'profiles', uid, 'transactions'), orderBy('createdAt', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as TransactionRecord)),
    (err) => handleFirestoreError(err, OperationType.LIST, `profiles/${uid}/transactions`),
  );
}

export function subscribeNotifications(uid: string, cb: (items: NotificationItem[]) => void) {
  const q = query(collection(db, 'profiles', uid, 'notifications'), orderBy('createdAt', 'desc'), limit(20));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as NotificationItem)),
    (err) => handleFirestoreError(err, OperationType.LIST, `profiles/${uid}/notifications`),
  );
}

export function subscribeRoom(roomId: string, cb: (room: Room | null) => void) {
  return onSnapshot(
    doc(db, 'rooms', roomId),
    (snap) => cb(snap.exists() ? (snap.data() as Room) : null),
    (err) => handleFirestoreError(err, OperationType.GET, `rooms/${roomId}`),
  );
}

export function subscribeRoomMembers(roomId: string, cb: (members: RoomMember[]) => void) {
  const q = query(collection(db, 'rooms', roomId, 'members'), orderBy('roomXp', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as RoomMember)),
    (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/members`),
  );
}

export function subscribeRoomQuests(roomId: string, cb: (quests: Quest[]) => void) {
  const q = query(collection(db, 'rooms', roomId, 'quests'), orderBy('createdAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as Quest)),
    (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/quests`),
  );
}

export function subscribeRoomSubmissions(roomId: string, cb: (subs: QuestSubmission[]) => void) {
  const q = query(
    collection(db, 'rooms', roomId, 'submissions'),
    orderBy('submittedAt', 'desc'),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as QuestSubmission)
        .filter((s) => s.approvalStatus === 'pending');
      cb(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/submissions`),
  );
}

export function subscribeRoomBosses(roomId: string, cb: (bosses: BossBattle[]) => void) {
  const q = query(collection(db, 'rooms', roomId, 'bosses'), orderBy('createdAt', 'desc'), limit(10));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as BossBattle)),
    (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/bosses`),
  );
}

export function subscribeBossContributions(roomId: string, cb: (items: BossContribution[]) => void) {
  const q = query(collection(db, 'rooms', roomId, 'bossContributions'), orderBy('createdAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as BossContribution)),
    (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/bossContributions`),
  );
}

export function subscribeRoomMessages(roomId: string, cb: (msgs: RoomMessage[]) => void) {
  const q = query(collection(db, 'rooms', roomId, 'messages'), orderBy('createdAt', 'asc'), limit(60));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as RoomMessage)),
    (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/messages`),
  );
}

export function subscribeRoomActivities(roomId: string, cb: (items: RoomActivity[]) => void) {
  const q = query(collection(db, 'rooms', roomId, 'activities'), orderBy('createdAt', 'desc'), limit(25));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as RoomActivity)),
    (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/activities`),
  );
}

export function subscribeCustomRewards(roomId: string, cb: (items: CustomReward[]) => void) {
  const q = query(collection(db, 'rooms', roomId, 'rewards'), orderBy('createdAt', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as CustomReward)),
    (err) => handleFirestoreError(err, OperationType.LIST, `rooms/${roomId}/rewards`),
  );
}
