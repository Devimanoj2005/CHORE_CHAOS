import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Swords, Target, Gift, Clock, Zap, Trophy, Plus, Gamepad2 } from 'lucide-react';
import { BOSS_CATALOG, DIFFICULTY_REWARDS } from '../data/gameCatalog';
import { completeQuestDirect, spawnBoss } from '../services/gameService';
import type {
  AppPage,
  BossBattle,
  BossContribution,
  BossKey,
  PlayerProfile,
  Quest,
  Room,
} from '../types/game';
import { playBossHit, playVictory } from '../utils/sound';
import { BossArtwork } from './Artwork';

interface BossBattleViewProps {
  profile: PlayerProfile;
  room: Room | null;
  bosses: BossBattle[];
  contributions: BossContribution[];
  quests: Quest[];
  onNavigate: (page: AppPage) => void;
  onPlayBlitz?: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function BossBattleView({
  profile,
  room,
  bosses,
  contributions,
  quests,
  onNavigate,
  onPlayBlitz,
  onNotify,
}: BossBattleViewProps) {
  const [spawning, setSpawning] = useState(false);
  const [attackingId, setAttackingId] = useState<string | null>(null);
  const [hitFlash, setHitFlash] = useState(false);
  const [victoryBoss, setVictoryBoss] = useState<BossBattle | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

  if (!room) {
    return (
      <div className="chaos-card rounded-3xl p-8 text-center">
        <p className="text-sm text-purple-200/80">Join a room to battle shared multiplayer bosses.</p>
      </div>
    );
  }

  const activeBoss = bosses.find((b) => b.status === 'active') || null;
  const openQuests = quests.filter((q) => q.status !== 'completed');
  const activeContribs = activeBoss
    ? contributions.filter((c) => c.bossId === activeBoss.id)
    : [];

  // Aggregate damage per player
  const damageByPlayer = activeContribs.reduce<Record<string, { name: string; dmg: number }>>((acc, c) => {
    if (!acc[c.userId]) acc[c.userId] = { name: c.username, dmg: 0 };
    acc[c.userId].dmg += c.damage;
    return acc;
  }, {});
  const rankedAttackers = Object.entries(damageByPlayer).sort((a, b) => b[1].dmg - a[1].dmg);

  const getCountdownText = (boss: BossBattle) => {
    const expires = boss.expiresAt?.toMillis ? boss.expiresAt.toMillis() : nowMs + 86400000;
    const diff = Math.max(0, expires - nowMs);
    const hrs = Math.floor(diff / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    return `${hrs}h ${mins}m left`;
  };

  const handleAttackWithQuest = async (quest: Quest) => {
    if (!activeBoss) return;
    if (room.memberCount > 1) {
      onNotify('In multiplayer squads, submit quest proof on the Quest Board to strike the boss!', 'success');
      onNavigate('quests');
      return;
    }
    setAttackingId(quest.id);
    try {
      const res = await completeQuestDirect(room.id, quest, profile, activeBoss);
      setHitFlash(true);
      window.setTimeout(() => setHitFlash(false), 450);
      if (res.bossDefeated) {
        playVictory();
        setVictoryBoss(activeBoss);
      } else {
        playBossHit();
        onNotify(
          `Direct hit on ${activeBoss.bossName}! +${res.xpEarned} XP · +${res.coinsEarned} Coins`,
          'success',
        );
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Attack failed.', 'error');
    } finally {
      setAttackingId(null);
    }
  };

  const handleSpawnBoss = async (bossKey: BossKey) => {
    setSpawning(true);
    try {
      await spawnBoss(room.id, bossKey, profile);
      setVictoryBoss(null);
      onNotify('A new boss has entered the arena!', 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to summon boss.', 'error');
    } finally {
      setSpawning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Boss Battle Arena</h1>
          <p className="text-xs sm:text-sm text-purple-200/75">
            Every approved chore damages the monster in real time across the entire squad.
          </p>
        </div>
        {activeBoss && (
          <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[#FFB02E] bg-[#2B1059] border border-purple-400/25 rounded-xl px-3.5 py-2 tabular-nums">
            <Clock className="h-4 w-4" />
            {getCountdownText(activeBoss)}
          </div>
        )}
      </div>

      {activeBoss ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Center Stage Boss Card (Matching Reference Screen 2) */}
          <div className="lg:col-span-7 game-panel rounded-3xl p-5 sm:p-6 space-y-5">
            <motion.div
              animate={hitFlash ? { x: [-8, 8, -6, 6, 0] } : { y: [0, -4, 0] }}
              transition={hitFlash ? { duration: 0.35 } : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="relative rounded-3xl overflow-hidden border border-[#FF8A24]/35 shadow-2xl"
            >
              <BossArtwork bossKey={activeBoss.bossKey} className="w-full h-64 sm:h-72 object-cover" />
              <div className="bg-gradient-to-t from-[#180533] via-[#180533]/80 to-transparent p-5 text-center">
                <div className="text-xs font-bold text-[#FFB02E] uppercase tracking-wider">
                  {activeBoss.difficulty} Boss
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
                  {activeBoss.bossName}
                </h2>
              </div>
            </motion.div>

            {/* Boss Health Bar */}
            <div>
              <div className="flex items-center justify-between text-sm font-bold mb-2">
                <span className="text-purple-100">Boss Health</span>
                <span className="font-mono tabular-nums text-[#FF8A24]">
                  {activeBoss.currentHealth} / {activeBoss.maxHealth} HP
                </span>
              </div>
              <div className="h-4 w-full rounded-full bg-[#14042A] border border-purple-400/20 p-0.5 overflow-hidden">
                <motion.div
                  className="h-full boss-hp-fill rounded-full"
                  animate={{
                    width: `${Math.max(0, Math.round((activeBoss.currentHealth / activeBoss.maxHealth) * 100))}%`,
                  }}
                  transition={{ duration: 0.35 }}
                />
              </div>
            </div>

            {/* Mission & Reward Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="chaos-card-subtle rounded-2xl p-4 flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                  <Target className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-purple-200/75">Mission</div>
                  <div className="text-sm font-bold text-white mt-0.5">{activeBoss.mission}</div>
                </div>
              </div>

              <div className="chaos-card-subtle rounded-2xl p-4 flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#FF8A24]/20 text-[#FFB02E] flex items-center justify-center shrink-0">
                  <Gift className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-purple-200/75">Victory Reward</div>
                  <div className="text-sm font-bold text-[#FFB02E] mt-0.5 tabular-nums">
                    +{activeBoss.xpReward} XP · +{activeBoss.coinReward} Coins
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#160530]/80 border border-purple-400/20 px-4 py-3 text-xs text-purple-200/85 flex items-center gap-2.5">
              <Zap className="h-4 w-4 text-[#FF8A24] shrink-0" />
              <span>
                <strong className="text-white">Special Ability:</strong> {activeBoss.ability}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {onPlayBlitz && (
                <button
                  type="button"
                  onClick={onPlayBlitz}
                  className="game-btn-3d game-btn-yellow w-full rounded-2xl py-3.5 text-sm sm:text-base font-display font-bold text-white inline-flex items-center justify-center gap-2"
                >
                  <Gamepad2 className="h-5 w-5" />
                  <span className="game-text-outline">PLAY CHAOS BLITZ!</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('quests')}
                className="game-btn-3d game-btn-orange w-full rounded-2xl py-3.5 text-sm sm:text-base font-display font-bold text-white inline-flex items-center justify-center gap-2"
              >
                <Swords className="h-5 w-5" />
                <span className="game-text-outline">Strike via Quest Board</span>
              </button>
            </div>
          </div>

          {/* Right Column: Quick Strikes + Group Damage */}
          <div className="lg:col-span-5 space-y-5">
            <div className="chaos-card rounded-3xl p-5 space-y-3">
              <h3 className="font-display text-lg font-bold text-white">Active Battle Missions</h3>
              {openQuests.length === 0 ? (
                <p className="text-xs text-purple-200/75">
                  No open quests left—create a new quest to keep attacking!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {openQuests.slice(0, 4).map((q) => {
                    const dmg = DIFFICULTY_REWARDS[q.difficulty].bossDamage;
                    return (
                      <div
                        key={q.id}
                        className="chaos-card-subtle rounded-2xl p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{q.title}</div>
                          <div className="text-xs text-[#FF8A24] font-semibold tabular-nums">
                            Deals {dmg} DMG · +{q.xpReward} XP
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={attackingId === q.id}
                          onClick={() => handleAttackWithQuest(q)}
                          className="btn-chaos-purple rounded-xl px-3.5 py-2 text-xs font-bold text-white shrink-0 whitespace-nowrap"
                        >
                          {room.memberCount > 1 ? 'Submit' : 'Attack'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="chaos-card rounded-3xl p-5 space-y-3">
              <h3 className="font-display text-lg font-bold text-white">Squad Damage Contributions</h3>
              {rankedAttackers.length === 0 ? (
                <p className="text-xs text-purple-200/70">No hits landed yet. Be the first to strike!</p>
              ) : (
                <div className="space-y-2">
                  {rankedAttackers.map(([uid, info], idx) => (
                    <div
                      key={uid}
                      className="chaos-card-subtle rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold text-white">
                        #{idx + 1} {info.name}
                      </span>
                      <span className="font-mono font-bold text-[#FF8A24] tabular-nums">{info.dmg} DMG</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Summon Next Boss Selector */
        <div className="chaos-card rounded-3xl p-6 space-y-5">
          <div className="text-center max-w-xl mx-auto">
            <Trophy className="h-10 w-10 text-[#FFB02E] mx-auto mb-2" />
            <h2 className="font-display text-2xl font-bold text-white">Summon a New Boss!</h2>
            <p className="text-xs sm:text-sm text-purple-200/80 mt-1">
              Choose the next household monster for your squad to conquer together.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {BOSS_CATALOG.map((tpl) => (
              <div key={tpl.key} className="chaos-card-subtle rounded-2xl overflow-hidden flex flex-col justify-between">
                <BossArtwork bossKey={tpl.key} className="w-full h-36 object-cover" />
                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-[11px] font-bold text-[#FFB02E] uppercase">{tpl.difficulty}</div>
                    <h3 className="font-display text-base font-bold text-white">{tpl.name}</h3>
                    <p className="text-xs text-purple-200/75 mt-1">{tpl.mission}</p>
                    <div className="text-xs text-purple-100 mt-2 tabular-nums">
                      {tpl.maxHealth} HP · +{tpl.xpReward} XP · +{tpl.coinReward} Coins
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={spawning}
                    onClick={() => handleSpawnBoss(tpl.key)}
                    className="btn-chaos-orange w-full mt-3 rounded-xl py-2.5 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    Summon Boss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Victory Celebration Modal */}
      {victoryBoss && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="chaos-card w-full max-w-md rounded-3xl p-7 text-center space-y-4"
          >
            <div className="mx-auto h-16 w-16 rounded-2xl bg-[#FFB02E]/20 text-[#FFB02E] flex items-center justify-center">
              <Trophy className="h-9 w-9" />
            </div>
            <h2 className="font-display text-3xl font-bold text-white">VICTORY!</h2>
            <p className="text-sm text-purple-100">
              {victoryBoss.bossName} has been defeated! You earned +{victoryBoss.xpReward} bonus XP and +
              {victoryBoss.coinReward} Coins!
            </p>
            <button
              type="button"
              onClick={() => setVictoryBoss(null)}
              className="btn-chaos-orange w-full rounded-2xl py-3 text-sm font-bold text-white"
            >
              Choose Next Boss
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
