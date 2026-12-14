import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Dices,
  Sparkles,
  Flame,
  Swords,
  Play,
  Check,
  Coins,
  ArrowRight,
  MessageSquareWarning,
  Heart,
} from 'lucide-react';
import {
  ASSETS,
  getLevelProgress,
  ROAST_MESSAGES,
  WHEEL_PRIZES,
} from '../data/gameCatalog';
import {
  completeQuestDirect,
  petInteraction,
  spinChaosWheel,
} from '../services/gameService';
import type {
  AppPage,
  BossBattle,
  PlayerProfile,
  Quest,
  Room,
  RoomActivity,
} from '../types/game';
import {
  playCoinCollect,
  playLevelUp,
  playQuestComplete,
  playVictory,
  playWheelTick,
} from '../utils/sound';
import { BossArtwork, PetPortrait, ResilientImage } from './Artwork';

interface DashboardViewProps {
  profile: PlayerProfile;
  room: Room | null;
  quests: Quest[];
  activeBoss: BossBattle | null;
  activities: RoomActivity[];
  onNavigate: (page: AppPage) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function DashboardView({
  profile,
  room,
  quests,
  activeBoss,
  activities,
  onNavigate,
  onNotify,
}: DashboardViewProps) {
  const [busyQuestId, setBusyQuestId] = useState<string | null>(null);
  const [randomQuest, setRandomQuest] = useState<Quest | null>(null);
  const [showWheel, setShowWheel] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [wheelDeg, setWheelDeg] = useState(0);
  const [wheelResult, setWheelResult] = useState<string | null>(null);

  const lvl = getLevelProgress(profile.xp);
  const openQuests = quests.filter((q) => q.status !== 'completed');
  const todayQuests = quests.slice(0, 4);

  const handleCompleteQuest = async (quest: Quest) => {
    if (!room) return;
    if (quest.status === 'pending_review') {
      onNavigate('quests');
      return;
    }
    setBusyQuestId(quest.id);
    try {
      const res = await completeQuestDirect(room.id, quest, profile, activeBoss);
      if (res.bossDefeated) {
        playVictory();
        onNotify(`Boss defeated! Earned +${res.xpEarned} XP & +${res.coinsEarned} Coins!`, 'success');
      } else if (res.leveledUp) {
        playLevelUp();
        onNotify(`Level Up! You reached Lv. ${res.newLevel}! (+${res.xpEarned} XP)`, 'success');
      } else {
        playQuestComplete();
        onNotify(`Quest done! +${res.xpEarned} XP · +${res.coinsEarned} Coins`, 'success');
      }
      setRandomQuest(null);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not complete quest.', 'error');
    } finally {
      setBusyQuestId(null);
    }
  };

  const handleRandomChaos = () => {
    if (openQuests.length === 0) {
      onNotify('All current quests are done! Create a fresh quest on the Quest Board.', 'success');
      onNavigate('quests');
      return;
    }
    const pick = openQuests[Math.floor(Math.random() * openQuests.length)];
    setRandomQuest(pick);
  };

  const handleSpinWheel = async () => {
    if (spinning) return;
    setSpinning(true);
    setWheelResult(null);
    const chosenIdx = Math.floor(Math.random() * WHEEL_PRIZES.length);
    const extraSpins = 1440 + chosenIdx * 60;
    setWheelDeg((prev) => prev + extraSpins);

    const tickInterval = window.setInterval(() => playWheelTick(), 130);
    window.setTimeout(async () => {
      window.clearInterval(tickInterval);
      try {
        const prize = await spinChaosWheel(profile, chosenIdx);
        playCoinCollect();
        setWheelResult(prize.label);
        onNotify(`Chaos Wheel landed on ${prize.label}!`, 'success');
      } catch (err: unknown) {
        onNotify(err instanceof Error ? err.message : 'Wheel spin failed.', 'error');
      } finally {
        setSpinning(false);
      }
    }, 1800);
  };

  const handlePetAction = async (action: 'pet' | 'treat') => {
    try {
      await petInteraction(profile, action);
      playCoinCollect();
      onNotify(
        action === 'treat'
          ? `${profile.petName} loved the snack! Happiness boosted.`
          : `${profile.petName} purred happily!`,
        'success',
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Pet action failed.', 'error');
    }
  };

  const weekDays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const roastTip = ROAST_MESSAGES[profile.questsCompleted % ROAST_MESSAGES.length];

  return (
    <div className="space-y-6">
      {/* Top Grid: Hero Banner + Streak & Pet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Hero Card */}
        <div className="lg:col-span-8 chaos-card rounded-3xl p-5 sm:p-7 relative overflow-hidden flex flex-col justify-between">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
            <div className="sm:col-span-7 space-y-3 z-10">
              <p className="text-xs font-semibold text-[#FFB02E] tracking-wide">
                {room ? room.roomName : 'Solo Realm'} · {lvl.title}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight">
                Hi, {profile.username}! Ready to create some chaos?
              </h1>
              <p className="text-sm text-purple-200/80">Your chores. Your chaos. Your victory!</p>

              {/* Level Shield + Glowing XP Bar */}
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="inline-flex items-center gap-2">
                    <span className="inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-[#FFB02E] to-[#FF6A2B] px-2.5 py-1 text-[#1E073E] font-display font-bold shadow">
                      Lv. {lvl.level}
                    </span>
                    <span className="text-purple-100">{lvl.title}</span>
                  </span>
                  <span className="font-mono tabular-nums text-purple-100">
                    {lvl.currentLevelXp} / {lvl.nextLevelSpan} XP
                  </span>
                </div>
                <div className="h-3.5 w-full rounded-full bg-[#15042C] border border-purple-400/20 overflow-hidden p-0.5">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(4, lvl.percent)}%` }}
                    transition={{ duration: 0.45, ease: 'easeOut' }}
                    className="h-full rounded-full xp-bar-fill"
                  />
                </div>
              </div>
            </div>

            <div className="sm:col-span-5 flex justify-center sm:justify-end">
              <div className="relative w-44 h-44 sm:w-48 sm:h-48 rounded-3xl overflow-hidden border border-purple-300/25 shadow-2xl">
                <ResilientImage
                  src={ASSETS.heroAdventurer}
                  alt={profile.username}
                  className="w-full h-full object-cover"
                  fallbackTitle={profile.username}
                />
              </div>
            </div>
          </div>

          {/* Action Pair: Random Chaos + Spin the Wheel */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-5 mt-5 border-t border-purple-400/15">
            <button
              type="button"
              onClick={handleRandomChaos}
              className="btn-chaos-purple rounded-2xl py-3 px-4 text-sm font-bold text-white inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
            >
              <Dices className="h-5 w-5" />
              Random Chaos
            </button>
            <button
              type="button"
              onClick={() => {
                setWheelResult(null);
                setShowWheel(true);
              }}
              className="btn-chaos-orange rounded-2xl py-3 px-4 text-sm font-bold text-white inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
            >
              <Sparkles className="h-5 w-5" />
              Spin the Wheel
            </button>
          </div>
        </div>

        {/* Right Stack: Streak + Virtual Pet */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          {/* Streak Card */}
          <div className="chaos-card rounded-3xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 font-display font-bold text-base">
                <Flame className="h-5 w-5 text-[#FF8A24]" />
                Streak
              </div>
              <span className="font-mono text-sm font-bold text-[#FFB02E] tabular-nums">
                {profile.streak} {profile.streak === 1 ? 'Day' : 'Days'}
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {weekDays.map((day, idx) => {
                const active = idx < Math.min(7, profile.streak);
                return (
                  <div key={`${day}-${idx}`} className="flex flex-col items-center gap-1">
                    <span className="text-[11px] font-semibold text-purple-200/75">{day}</span>
                    <div
                      className={`h-7 w-7 rounded-full flex items-center justify-center text-xs ${
                        active
                          ? 'bg-emerald-500 text-white shadow shadow-emerald-500/30'
                          : 'bg-[#160530] border border-purple-400/20 text-purple-300/40'
                      }`}
                    >
                      {active ? <Check className="h-3.5 w-3.5" /> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Virtual Pet Card */}
          <div className="chaos-card rounded-3xl p-5 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-display text-base font-bold text-white">Your Pet · {profile.petName}</h2>
                <p className="text-xs text-emerald-300 font-semibold tabular-nums">
                  {profile.petHappiness >= 70 ? 'Happy! · +10% XP Bonus' : `Mood ${profile.petHappiness}%`}
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-purple-200 tabular-nums">
                {profile.petHappiness}%
              </span>
            </div>

            <div className="flex items-center gap-4">
              <PetPortrait
                petSkin={profile.petSkin}
                petHappiness={profile.petHappiness}
                className="h-20 w-20 rounded-2xl border border-purple-300/25 shrink-0"
              />
              <div className="flex-1 space-y-2">
                <div className="h-2 w-full rounded-full bg-[#15042C] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-[#FF8A24]"
                    style={{ width: `${profile.petHappiness}%` }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePetAction('pet')}
                    className="flex-1 rounded-xl bg-white/10 hover:bg-white/15 py-2 px-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                  >
                    <Heart className="h-3.5 w-3.5 text-pink-400" />
                    Pet
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePetAction('treat')}
                    className="flex-1 rounded-xl bg-[#FF8A24]/20 hover:bg-[#FF8A24]/30 border border-[#FF8A24]/35 py-2 px-2.5 text-xs font-semibold text-[#FFB02E] inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <Coins className="h-3.5 w-3.5" />
                    Treat (15)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Section: Today's Quest Board + Current Boss Battle */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Today's Quest Board */}
        <div className="lg:col-span-7 chaos-card rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Today&apos;s Quest Board</h2>
              <p className="text-xs text-purple-200/70">
                Complete quests to earn XP, coins, and deal live boss damage
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('quests')}
              className="text-xs font-bold text-[#FFB02E] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
            >
              All Quests
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {todayQuests.length === 0 ? (
            <div className="chaos-card-subtle rounded-2xl p-6 text-center">
              <p className="text-sm text-purple-200/80">No quests in this room yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('quests')}
                className="btn-chaos-purple mt-3 rounded-xl px-4 py-2 text-xs font-bold text-white"
              >
                Create First Quest
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {todayQuests.map((quest) => {
                const isDone = quest.status === 'completed';
                const isPending = quest.status === 'pending_review';
                const isBusy = busyQuestId === quest.id;
                return (
                  <div
                    key={quest.id}
                    className="chaos-card-subtle rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sm text-white truncate">{quest.title}</div>
                      <div className="text-xs text-purple-200/70 truncate">
                        {quest.category} · {quest.estimatedMinutes}m ·{' '}
                        <span className="text-[#FFB02E] font-semibold">+{quest.xpReward} XP</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isDone || isBusy}
                      onClick={() => handleCompleteQuest(quest)}
                      aria-label={isDone ? 'Completed' : `Complete ${quest.title}`}
                      className={`h-10 min-w-[40px] px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 transition-transform ${
                        isDone
                          ? 'bg-emerald-500 text-white cursor-default'
                          : isPending
                          ? 'bg-[#8B35FF]/40 text-purple-100 border border-[#8B35FF]'
                          : 'btn-chaos-orange text-white'
                      }`}
                    >
                      {isDone ? (
                        <Check className="h-4 w-4" />
                      ) : isPending ? (
                        'Review'
                      ) : (
                        <Play className="h-4 w-4 fill-current" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Boss Battle Card */}
        <div className="lg:col-span-5 chaos-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Swords className="h-5 w-5 text-[#FF8A24]" />
              <h2 className="font-display text-xl font-bold text-white">Current Boss Battle</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('battle')}
              className="text-xs font-bold text-[#FFB02E] hover:text-white whitespace-nowrap"
            >
              Arena
            </button>
          </div>

          {activeBoss ? (
            <>
              <div className="relative rounded-2xl overflow-hidden border border-purple-300/20">
                <BossArtwork bossKey={activeBoss.bossKey} className="w-full h-44 object-cover" />
                <div className="bg-gradient-to-t from-[#16052F] via-[#16052F]/70 to-transparent p-3.5">
                  <div className="font-display font-bold text-base text-white">{activeBoss.bossName}</div>
                  <div className="text-xs text-purple-200/80 truncate">{activeBoss.mission}</div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span className="text-purple-200">Boss Health</span>
                  <span className="font-mono tabular-nums text-[#FF8A24]">
                    {activeBoss.currentHealth} / {activeBoss.maxHealth} HP
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-[#15042C] overflow-hidden">
                  <div
                    className="h-full boss-hp-fill rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.round((activeBoss.currentHealth / activeBoss.maxHealth) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('battle')}
                className="btn-chaos-orange w-full rounded-2xl py-3 text-sm font-bold text-white inline-flex items-center justify-center gap-2"
              >
                <Swords className="h-4 w-4" />
                Start Battle!
              </button>
            </>
          ) : (
            <div className="chaos-card-subtle rounded-2xl p-6 text-center space-y-3">
              <p className="text-sm text-purple-200/80">All bosses defeated! Ready to summon the next monster?</p>
              <button
                type="button"
                onClick={() => onNavigate('battle')}
                className="btn-chaos-orange rounded-xl px-5 py-2.5 text-sm font-bold text-white"
              >
                Summon Next Boss
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Group Activity + Funny Roast Callout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 chaos-card rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-lg font-bold text-white">Squad Activity Feed</h2>
            <button
              type="button"
              onClick={() => onNavigate('lobby')}
              className="text-xs font-bold text-[#FFB02E] hover:text-white"
            >
              Open Lobby Chat
            </button>
          </div>
          {activities.length === 0 ? (
            <p className="text-xs text-purple-200/70">Complete a quest or invite friends to see live activity!</p>
          ) : (
            <div className="space-y-2">
              {activities.slice(0, 5).map((act) => (
                <div
                  key={act.id}
                  className="chaos-card-subtle rounded-xl px-3.5 py-2.5 text-xs text-purple-100 flex items-center justify-between gap-3"
                >
                  <span>{act.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 chaos-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#FF8A24] font-display font-bold text-base">
              <MessageSquareWarning className="h-5 w-5" />
              Chaos Roast Mode
            </div>
            <p className="mt-2 text-sm text-purple-100 leading-relaxed">&ldquo;{roastTip}&rdquo;</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('lobby')}
            className="btn-chaos-purple rounded-xl py-2.5 px-4 text-xs font-bold text-white"
          >
            Roast a Teammate in Lobby
          </button>
        </div>
      </div>

      {/* Random Chaos Modal */}
      {randomQuest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="chaos-card w-full max-w-md rounded-3xl p-6 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-[#8B35FF]/30 text-[#FFB02E] flex items-center justify-center">
              <Dices className="h-6 w-6" />
            </div>
            <h3 className="font-display text-2xl font-bold text-white">Random Chaos Pick!</h3>
            <div className="chaos-card-subtle rounded-2xl p-4 text-left space-y-1">
              <div className="font-bold text-base text-white">{randomQuest.title}</div>
              <p className="text-xs text-purple-200/80">{randomQuest.description}</p>
              <div className="pt-2 text-xs font-semibold text-[#FFB02E] tabular-nums">
                +{randomQuest.xpReward} XP · +{randomQuest.coinReward} Coins
              </div>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setRandomQuest(null)}
                className="flex-1 rounded-xl bg-white/10 hover:bg-white/15 py-2.5 text-sm font-semibold"
              >
                Later
              </button>
              <button
                type="button"
                onClick={() => handleCompleteQuest(randomQuest)}
                className="btn-chaos-orange flex-1 rounded-xl py-2.5 text-sm font-bold text-white"
              >
                Complete Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Spin the Wheel Modal */}
      {showWheel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="chaos-card w-full max-w-md rounded-3xl p-6 text-center space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold">Spin the Chaos Wheel</h3>
              <button
                type="button"
                onClick={() => setShowWheel(false)}
                className="text-xs text-purple-200 hover:text-white px-2.5 py-1 rounded-lg bg-white/5"
              >
                Close
              </button>
            </div>

            <div className="relative mx-auto w-56 h-56 flex items-center justify-center">
              <div className="absolute -top-2 z-20 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[16px] border-l-transparent border-r-transparent border-t-[#FFE066]" />
              <div
                className="w-52 h-52 rounded-full border-4 border-[#FFB02E] shadow-2xl relative overflow-hidden transition-transform duration-[1800ms] ease-out"
                style={{
                  transform: `rotate(${wheelDeg}deg)`,
                  background:
                    'conic-gradient(#FF8A24 0deg 60deg, #8B35FF 60deg 120deg, #F59E0B 120deg 180deg, #EC4899 180deg 240deg, #3B82F6 240deg 300deg, #10B981 300deg 360deg)',
                }}
              >
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="h-12 w-12 rounded-full bg-[#240B4B] border-2 border-white flex items-center justify-center font-display font-bold text-xs">
                    SPIN
                  </div>
                </div>
              </div>
            </div>

            {wheelResult && (
              <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 py-2.5 px-4 text-sm font-bold text-emerald-200">
                Won: {wheelResult}
              </div>
            )}

            <button
              type="button"
              disabled={spinning}
              onClick={handleSpinWheel}
              className="btn-chaos-orange w-full rounded-2xl py-3 text-sm font-bold text-white disabled:opacity-60"
            >
              {spinning ? 'Spinning...' : 'Spin Now!'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
