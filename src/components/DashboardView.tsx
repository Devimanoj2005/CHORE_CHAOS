import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Dices,
  Sparkles,
  Swords,
  Play,
  Check,
  Coins,
  Heart,
  Star,
  Calendar,
  Medal,
  Trophy,
  X,
  ArrowRight,
  MessageSquareWarning,
  Users,
  Clock,
} from 'lucide-react';
import {
  GAME_MODES,
  LEVEL_TITLES,
  ROAST_MESSAGES,
  WHEEL_PRIZES,
  getLevelProgress,
  getLevelTitle,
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
  RoomMember,
} from '../types/game';
import {
  playCoinCollect,
  playLevelUp,
  playQuestComplete,
  playVictory,
  playWheelTick,
} from '../utils/sound';
import { BossArtwork, getPetArtwork } from './Artwork';
import { LobbyStage3D } from './LobbyStage3D';

interface DashboardViewProps {
  profile: PlayerProfile;
  room: Room | null;
  members: RoomMember[];
  quests: Quest[];
  activeBoss: BossBattle | null;
  activities: RoomActivity[];
  pendingApprovalsCount: number;
  onNavigate: (page: AppPage) => void;
  onOpenRooms: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

function formatBossCountdown(expiresAt: BossBattle['expiresAt'] | undefined, nowMs: number): string {
  if (!expiresAt || typeof expiresAt.toMillis !== 'function') return '48h 00m';
  const diff = Math.max(0, expiresAt.toMillis() - nowMs);
  if (diff <= 0) return 'Ended';
  const totalMinutes = Math.floor(diff / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  return `${hours}h ${mins}m`;
}

export function DashboardView({
  profile,
  room,
  members,
  quests,
  activeBoss,
  activities,
  pendingApprovalsCount,
  onNavigate,
  onOpenRooms,
  onNotify,
}: DashboardViewProps) {
  const [busyQuestId, setBusyQuestId] = useState<string | null>(null);
  const [randomQuest, setRandomQuest] = useState<Quest | null>(null);
  const [showWheel, setShowWheel] = useState(false);
  const [showMissions, setShowMissions] = useState(false);
  const [showPassModal, setShowPassModal] = useState(false);
  const [showModesModal, setShowModesModal] = useState(false);

  const [spinning, setSpinning] = useState(false);
  const [wheelDeg, setWheelDeg] = useState(0);
  const [wheelResult, setWheelResult] = useState<string | null>(null);

  const [celebrateNonce, setCelebrateNonce] = useState(0);
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);
  const [promoSlide, setPromoSlide] = useState<0 | 1 | 2>(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const lvl = getLevelProgress(profile.xp);
  const openQuests = quests.filter((q) => q.status !== 'completed');
  const onlineCount = Math.max(1, members.filter((m) => m.onlineStatus === 'online').length);
  const petInfo = getPetArtwork(profile.petSkin);
  const roastTip = ROAST_MESSAGES[profile.questsCompleted % ROAST_MESSAGES.length];
  const bossPercent = activeBoss
    ? Math.max(0, Math.round((activeBoss.currentHealth / Math.max(1, activeBoss.maxHealth)) * 100))
    : 0;

  const triggerCelebration = () => {
    setCelebrateNonce((n) => n + 1);
    setConfettiBurstKey((k) => k + 1);
  };

  const handleCompleteQuest = async (quest: Quest) => {
    if (!room) return;
    if (quest.status === 'pending_review') {
      setShowMissions(false);
      onNavigate('quests');
      return;
    }
    setBusyQuestId(quest.id);
    try {
      const res = await completeQuestDirect(room.id, quest, profile, activeBoss);
      triggerCelebration();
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
      onNotify('All current quests are done! Create a fresh quest in Workshop.', 'success');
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
        triggerCelebration();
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
      setCelebrateNonce((n) => n + 1);
      onNotify(
        action === 'treat'
          ? `${profile.petName} loved the snack! Happiness boosted.`
          : `${profile.petName} cheered happily!`,
        'success',
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Pet action failed.', 'error');
    }
  };

  return (
    <div className="relative w-full min-h-[calc(100vh-4.25rem)] lg:h-[calc(100vh-4.25rem)] lg:overflow-hidden flex flex-col justify-between">
      {/* === FULL-SCREEN 3D FANTASY WORLD & HERO STAGE === */}
      <div className="fixed inset-0 top-[62px] z-0">
        <LobbyStage3D
          avatarId={profile.avatar}
          outfitId={profile.characterOutfit}
          hatId={profile.characterHat}
          accessoryId={profile.characterAccessory}
          petSkin={profile.petSkin}
          celebrateNonce={celebrateNonce}
          onHeroTap={() => playCoinCollect()}
        />
      </div>

      {/* === CONFETTI CELEBRATION BURST === */}
      {confettiBurstKey > 0 && (
        <div key={confettiBurstKey} className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
          {Array.from({ length: 24 }).map((_, idx) => {
            const colors = ['#FFC928', '#FF8A24', '#8B35FF', '#42B9FF', '#FF3D8B', '#34D399'];
            const left = 10 + ((idx * 37) % 80);
            const delay = (idx % 6) * 0.04;
            const drift = (idx % 2 === 0 ? 1 : -1) * (20 + (idx % 5) * 14);
            return (
              <motion.span
                key={idx}
                initial={{ y: '45vh', x: 0, opacity: 1, scale: 1, rotate: 0 }}
                animate={{
                  y: ['-2vh', '92vh'],
                  x: [0, drift],
                  opacity: [1, 1, 0],
                  rotate: [0, 360 + idx * 45],
                }}
                transition={{ duration: 1.5, delay, ease: 'easeOut' }}
                className="absolute w-3 h-3 rounded-sm"
                style={{
                  left: `${left}%`,
                  backgroundColor: colors[idx % colors.length],
                }}
              />
            );
          })}
        </div>
      )}

      {/* === LOBBY HUD OVERLAY LAYOUT === */}
      <div className="relative z-10 pointer-events-none flex-1 flex flex-col justify-between p-3 sm:p-4 lg:p-5 gap-3">
        {/* TOP-MIDDLE BRAND CREST & ROOM INVITE */}
        <div className="flex items-start justify-between gap-3">
          {/* LEFT COLUMN: SHOP / CUSTOMIZE / FRIENDS / WORKSHOP */}
          <div className="pointer-events-auto flex flex-row lg:flex-col gap-2 sm:gap-2.5 w-full lg:w-[116px] overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
            {/* 1. SHOP */}
            <button
              type="button"
              onClick={() => onNavigate('rewards')}
              className="game-btn-3d game-btn-yellow rounded-2xl p-2 flex flex-col items-center justify-center min-w-[78px] lg:w-full relative shrink-0"
            >
              {profile.coins >= 80 && (
                <span className="absolute -top-1.5 -right-1.5 rounded-md bg-emerald-500 border-2 border-[#14032c] px-1.5 py-0.5 text-[9px] font-display font-bold text-white">
                  FREE
                </span>
              )}
              <svg viewBox="0 0 64 52" className="w-11 h-9 sm:w-12 sm:h-10 drop-shadow" aria-hidden="true">
                <path d="M10 20 L54 20 L50 47 L14 47 Z" fill="#FFFFFF" stroke="#14032c" strokeWidth="3.5" strokeLinejoin="round" />
                <path d="M8 20 Q14 7 20 20 Q26 7 32 20 Q38 7 44 20 Q50 7 56 20 Z" fill="#8B35FF" stroke="#14032c" strokeWidth="3" strokeLinejoin="round" />
                <rect x="25" y="28" width="14" height="19" rx="3" fill="#42B9FF" stroke="#14032c" strokeWidth="3" />
                <circle cx="32" cy="10" r="5" fill="#FF8A24" stroke="#14032c" strokeWidth="2.5" />
              </svg>
              <span className="font-display text-xs sm:text-sm font-bold text-white game-text-outline mt-0.5">
                Shop
              </span>
            </button>

            {/* 2. CUSTOMIZE */}
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="game-btn-3d game-btn-blue rounded-2xl p-2 flex flex-col items-center justify-center min-w-[78px] lg:w-full shrink-0"
            >
              <svg viewBox="0 0 64 52" className="w-11 h-9 sm:w-12 sm:h-10 drop-shadow" aria-hidden="true">
                <circle cx="32" cy="30" r="15" fill="#FFD7BA" stroke="#14032c" strokeWidth="3.5" />
                <path d="M16 25 C16 11, 48 11, 48 25 Z" fill="#34D399" stroke="#14032c" strokeWidth="3.5" />
                <rect x="30" y="19" width="22" height="6" rx="3" fill="#10B981" stroke="#14032c" strokeWidth="3" />
                <rect x="25" y="29" width="3.5" height="6" rx="1.7" fill="#14032c" />
                <rect x="35" y="29" width="3.5" height="6" rx="1.7" fill="#14032c" />
                <circle cx="51" cy="14" r="6" fill="#FFC928" stroke="#14032c" strokeWidth="2.5" />
              </svg>
              <span className="font-display text-xs sm:text-sm font-bold text-white game-text-outline mt-0.5">
                Customize
              </span>
            </button>

            {/* 3. FRIENDS */}
            <button
              type="button"
              onClick={() => onNavigate('lobby')}
              className="game-btn-3d game-btn-purple rounded-2xl p-2 flex flex-col items-center justify-center min-w-[78px] lg:w-full relative shrink-0"
            >
              <span className="absolute -top-1.5 -right-1.5 rounded-full bg-[#42B9FF] border-2 border-[#14032c] px-1.5 py-0.5 text-[9px] font-display font-bold text-[#14032c] tabular-nums">
                {onlineCount}
              </span>
              <svg viewBox="0 0 64 52" className="w-11 h-9 sm:w-12 sm:h-10 drop-shadow" aria-hidden="true">
                <circle cx="17" cy="21" r="7" fill="#FFC928" stroke="#14032c" strokeWidth="3" />
                <path d="M8 44 C8 32, 26 32, 26 44 Z" fill="#FF8A24" stroke="#14032c" strokeWidth="3" />
                <circle cx="47" cy="21" r="7" fill="#C084FC" stroke="#14032c" strokeWidth="3" />
                <path d="M38 44 C38 32, 56 32, 56 44 Z" fill="#8B35FF" stroke="#14032c" strokeWidth="3" />
                <circle cx="32" cy="18" r="8.5" fill="#FFD7BA" stroke="#14032c" strokeWidth="3" />
                <path d="M20 46 C20 30, 44 30, 44 46 Z" fill="#34D399" stroke="#14032c" strokeWidth="3" />
              </svg>
              <span className="font-display text-xs sm:text-sm font-bold text-white game-text-outline mt-0.5">
                Friends
              </span>
            </button>

            {/* 4. WORKSHOP */}
            <button
              type="button"
              onClick={() => onNavigate('quests')}
              className="game-btn-3d game-btn-orange rounded-2xl p-2 flex flex-col items-center justify-center min-w-[78px] lg:w-full relative shrink-0"
            >
              {openQuests.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 rounded-full bg-[#FFC928] border-2 border-[#14032c] px-1.5 py-0.5 text-[9px] font-display font-bold text-[#14032c] tabular-nums">
                  {openQuests.length}
                </span>
              )}
              <svg viewBox="0 0 64 52" className="w-11 h-9 sm:w-12 sm:h-10 drop-shadow" aria-hidden="true">
                <line x1="16" y1="42" x2="46" y2="12" stroke="#14032c" strokeWidth="9" strokeLinecap="round" />
                <line x1="16" y1="42" x2="46" y2="12" stroke="#42B9FF" strokeWidth="4.5" strokeLinecap="round" />
                <path d="M38 10 L54 26 L47 32 L32 17 Z" fill="#FFC928" stroke="#14032c" strokeWidth="3" strokeLinejoin="round" />
                <line x1="48" y1="42" x2="18" y2="12" stroke="#14032c" strokeWidth="9" strokeLinecap="round" />
                <line x1="48" y1="42" x2="18" y2="12" stroke="#FF3D8B" strokeWidth="4.5" strokeLinecap="round" />
                <circle cx="17" cy="14" r="7" fill="#FFFFFF" stroke="#14032c" strokeWidth="3" />
              </svg>
              <span className="font-display text-xs sm:text-sm font-bold text-white game-text-outline mt-0.5">
                Workshop
              </span>
            </button>
          </div>

          {/* CENTER-TOP LOGO CREST (Non-intrusive, top-left of open stage) */}
          <div className="hidden lg:flex flex-col items-start gap-2 mr-auto pl-2 pt-1 pointer-events-auto">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/aistudio/Chore_Chaos_Neon_Crown_Mascot_a098f6a6.png"
                alt="Chore Chaos"
                className="h-14 w-14 rounded-2xl border-2 border-[#FFC928] shadow-xl object-cover"
              />
              <div>
                <div className="font-display text-2xl font-bold tracking-tight text-white game-text-outline leading-none">
                  CHORE <span className="text-[#FFC928]">CHAOS</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenRooms}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#1A063A]/90 border-2 border-[#4C1D95] px-2.5 py-0.5 text-[11px] font-bold text-purple-100 hover:border-[#FFC928] transition-colors"
                >
                  <Users className="h-3 w-3 text-[#42B9FF]" />
                  <span>{room?.roomName || 'Solo Realm'}</span>
                  {room?.inviteCode && <span className="font-mono text-[#FFC928]">· {room.inviteCode}</span>}
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (Desktop): MISSIONS + PARTY + BOSS EVENT CARD */}
          <div className="hidden lg:flex flex-col items-end gap-3 w-[310px] pointer-events-auto">
            {/* Top Pair: MISSIONS & PARTY */}
            <div className="grid grid-cols-2 gap-2.5 w-[220px]">
              <button
                type="button"
                onClick={() => setShowMissions(true)}
                className="game-btn-3d game-btn-blue rounded-2xl p-2.5 flex flex-col items-center justify-center relative"
              >
                {openQuests.length + pendingApprovalsCount > 0 && (
                  <span className="absolute -top-2 -right-2 h-6 min-w-[24px] px-1.5 rounded-lg bg-[#FF3D57] border-2 border-[#14032c] font-display text-xs font-bold text-white flex items-center justify-center tabular-nums">
                    {openQuests.length + pendingApprovalsCount}
                  </span>
                )}
                <svg viewBox="0 0 60 50" className="w-11 h-9 drop-shadow" aria-hidden="true">
                  <circle cx="30" cy="26" r="19" fill="#FF3D57" stroke="#14032c" strokeWidth="3.5" />
                  <circle cx="30" cy="26" r="12" fill="#FFFFFF" stroke="#14032c" strokeWidth="2.5" />
                  <circle cx="30" cy="26" r="5" fill="#FF3D57" />
                  <line x1="30" y1="26" x2="48" y2="8" stroke="#FFC928" strokeWidth="4" strokeLinecap="round" />
                </svg>
                <span className="font-display text-xs font-bold text-white game-text-outline mt-1">
                  Missions
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('lobby')}
                className="game-btn-3d game-btn-blue rounded-2xl p-2.5 flex flex-col items-center justify-center relative"
              >
                <span className="absolute -top-2 -right-2 h-6 min-w-[24px] px-1.5 rounded-lg bg-[#FFC928] border-2 border-[#14032c] font-display text-xs font-bold text-[#14032c] flex items-center justify-center tabular-nums">
                  {members.length}
                </span>
                <svg viewBox="0 0 60 50" className="w-11 h-9 drop-shadow" aria-hidden="true">
                  <circle cx="38" cy="28" r="14" fill="#1D7FE8" stroke="#14032c" strokeWidth="3" />
                  <circle cx="24" cy="24" r="15" fill="#FFFFFF" stroke="#14032c" strokeWidth="3.5" />
                  <circle cx="19" cy="21" r="2.6" fill="#14032c" />
                  <circle cx="29" cy="21" r="2.6" fill="#14032c" />
                  <path d="M18 28 Q24 34 30 28" stroke="#14032c" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                </svg>
                <span className="font-display text-xs font-bold text-white game-text-outline mt-1">
                  Party
                </span>
              </button>
            </div>

            {/* Promotional Boss Battle Event / Carousel Card */}
            <div className="game-panel w-full rounded-3xl overflow-hidden">
              {promoSlide === 0 && (
                <div>
                  {activeBoss ? (
                    <>
                      <div className="relative h-32 w-full overflow-hidden border-b-2 border-[#14032c]">
                        <BossArtwork bossKey={activeBoss.bossKey} className="w-full h-full object-cover" />
                        <div className="absolute top-2 left-2 rounded-lg bg-[#14032c]/90 border border-[#FFC928]/70 px-2 py-0.5 text-[11px] font-mono font-bold text-[#FFC928] inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3 w-3" />
                          {formatBossCountdown(activeBoss.expiresAt, nowMs)}
                        </div>
                        <div className="absolute top-2 right-2 rounded-lg bg-[#FF3D8B] border border-[#14032c] px-2 py-0.5 text-[10px] font-display font-bold text-white">
                          BOSS EVENT
                        </div>
                      </div>
                      <div className="p-3.5 space-y-2.5">
                        <div>
                          <div className="font-display text-base font-bold text-white leading-tight">
                            {activeBoss.bossName}
                          </div>
                          <p className="text-xs text-purple-200/85 mt-0.5 line-clamp-2">{activeBoss.mission}</p>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                            <span className="text-[#FFC928]">+{activeBoss.xpReward} XP · +{activeBoss.coinReward}c</span>
                            <span className="font-mono text-purple-100 tabular-nums">
                              {activeBoss.currentHealth}/{activeBoss.maxHealth} HP
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-[#130329] border border-purple-500/30 overflow-hidden">
                            <div className="h-full boss-hp-fill rounded-full" style={{ width: `${bossPercent}%` }} />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onNavigate('battle')}
                          className="game-btn-3d game-btn-orange w-full rounded-xl py-2 text-xs font-display font-bold text-white inline-flex items-center justify-center gap-1.5"
                        >
                          <Swords className="h-4 w-4" />
                          <span className="game-text-outline">JOIN BOSS BATTLE</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="p-4 text-center space-y-2.5">
                      <Swords className="h-8 w-8 text-[#FFC928] mx-auto" />
                      <div className="font-display text-base font-bold text-white">Summon Next Boss!</div>
                      <p className="text-xs text-purple-200/80">All bosses defeated! Enter the arena to spawn a new monster.</p>
                      <button
                        type="button"
                        onClick={() => onNavigate('battle')}
                        className="game-btn-3d game-btn-orange w-full rounded-xl py-2 text-xs font-display font-bold text-white"
                      >
                        OPEN BATTLE ARENA
                      </button>
                    </div>
                  )}
                </div>
              )}

              {promoSlide === 1 && (
                <div className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-[#42B9FF]">Squad Activity</span>
                    <button
                      type="button"
                      onClick={() => onNavigate('lobby')}
                      className="text-[11px] font-bold text-[#FFC928] hover:underline"
                    >
                      Open Chat
                    </button>
                  </div>
                  {activities.length === 0 ? (
                    <p className="text-xs text-purple-200/75 py-4 text-center">Complete a chore to light up the feed!</p>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {activities.slice(0, 4).map((act) => (
                        <div
                          key={act.id}
                          className="rounded-xl bg-[#160530] border border-purple-500/25 px-2.5 py-2 text-[11px] text-purple-100"
                        >
                          {act.text}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {promoSlide === 2 && (
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-2 text-[#FF8A24] font-display font-bold text-sm">
                    <MessageSquareWarning className="h-4 w-4" />
                    Chaos Roast Mode
                  </div>
                  <p className="text-xs text-purple-100 leading-relaxed">&ldquo;{roastTip}&rdquo;</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('lobby')}
                    className="game-btn-3d game-btn-purple w-full rounded-xl py-2 text-xs font-display font-bold text-white"
                  >
                    Send Roast in Squad Party
                  </button>
                </div>
              )}

              {/* Carousel Selector Dots */}
              <div className="flex items-center justify-center gap-2 pb-2.5 pt-0.5 bg-[#1B063B]">
                {[0, 1, 2].map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Promo slide ${idx + 1}`}
                    onClick={() => setPromoSlide(idx as 0 | 1 | 2)}
                    className={`h-2.5 rounded-full transition-all ${
                      promoSlide === idx ? 'w-5 bg-[#FFC928]' : 'w-2.5 bg-purple-400/40 hover:bg-purple-300/70'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* === MOBILE / TABLET CENTER OPEN VIEWPORT SPACER FOR 3D HERO === */}
        <div className="min-h-[250px] sm:min-h-[300px] lg:hidden flex flex-col items-center justify-end pb-1 pointer-events-none">
          <span className="rounded-full bg-[#14032c]/80 border border-purple-400/35 px-3 py-1 text-[11px] font-display font-semibold text-purple-100">
            Drag to spin hero · Tap to cheer!
          </span>
        </div>

        {/* === MOBILE / TABLET MISSIONS + PARTY + BOSS CARD === */}
        <div className="lg:hidden pointer-events-auto space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setShowMissions(true)}
              className="game-btn-3d game-btn-blue rounded-2xl py-2.5 px-3 flex items-center justify-center gap-2 relative"
            >
              <Sparkles className="h-5 w-5 text-[#FFC928]" />
              <span className="font-display text-sm font-bold text-white game-text-outline">Missions</span>
              {openQuests.length > 0 && (
                <span className="rounded-md bg-[#FF3D57] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {openQuests.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('lobby')}
              className="game-btn-3d game-btn-purple rounded-2xl py-2.5 px-3 flex items-center justify-center gap-2"
            >
              <Users className="h-5 w-5 text-[#42B9FF]" />
              <span className="font-display text-sm font-bold text-white game-text-outline">
                Party ({members.length})
              </span>
            </button>
          </div>

          {activeBoss && (
            <div className="game-panel rounded-2xl p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-mono font-bold text-[#FFC928]">
                  BOSS EVENT · {formatBossCountdown(activeBoss.expiresAt, nowMs)}
                </div>
                <div className="font-display text-sm font-bold text-white truncate">{activeBoss.bossName}</div>
                <div className="text-[11px] text-purple-200/80 truncate">
                  {activeBoss.currentHealth}/{activeBoss.maxHealth} HP
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('battle')}
                className="game-btn-3d game-btn-orange rounded-xl px-3.5 py-2 text-xs font-display font-bold text-white shrink-0"
              >
                Battle
              </button>
            </div>
          )}
        </div>

        {/* === BOTTOM BAR: CHAOS PASS (LEFT) + PET/WHEEL DOCK (CENTER) + GAME MODES & PLAY (RIGHT) === */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-3">
          {/* F. BOTTOM LEFT — CHAOS PASS */}
          <button
            type="button"
            onClick={() => setShowPassModal(true)}
            className="pointer-events-auto game-panel rounded-2xl p-2.5 sm:p-3 lg:w-[270px] text-left hover:border-[#FFC928] transition-colors relative overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-display text-sm sm:text-base font-bold text-[#FFC928] game-text-outline tracking-wide">
                CHAOS PASS
              </span>
              <span className="rounded-lg bg-gradient-to-b from-[#FFE259] to-[#FF9914] border-2 border-[#14032c] px-2 py-0.5 text-[10px] font-display font-bold text-[#14032c]">
                PASS · Lv.{lvl.level}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-[#FFC928] border-2 border-[#14032c] flex items-center justify-center shrink-0">
                <Star className="h-4 w-4 text-[#14032c] fill-current" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="h-3 w-full rounded-full bg-[#120329] border border-purple-500/35 overflow-hidden">
                  <div
                    className="h-full rounded-full xp-bar-fill transition-all duration-300"
                    style={{ width: `${Math.max(10, lvl.percent)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-bold mt-1">
                  <span className="font-mono text-white tabular-nums">
                    {lvl.currentLevelXp} / {lvl.nextLevelSpan} XP
                  </span>
                  <span className="text-[#42B9FF] truncate ml-2">Next: {getLevelTitle(lvl.level + 1)}</span>
                </div>
              </div>
            </div>
          </button>

          {/* CENTER PET & QUICK WHEEL/CHAOS CONTROLS (Tucked cleanly under hero) */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
            <div className="game-panel rounded-2xl px-3 py-1.5 flex items-center gap-2.5">
              <div className="min-w-0">
                <div className="font-display text-xs font-bold text-white truncate max-w-[110px]">
                  {profile.petName || petInfo.label}
                </div>
                <div className="text-[10px] font-semibold text-emerald-300 tabular-nums">
                  Mood {profile.petHappiness}%
                </div>
              </div>
              <button
                type="button"
                onClick={() => handlePetAction('pet')}
                className="game-btn-3d game-btn-purple rounded-xl px-2.5 py-1.5 text-[11px] font-display font-bold text-white inline-flex items-center gap-1"
              >
                <Heart className="h-3.5 w-3.5 text-pink-300 fill-current" />
                Pet
              </button>
              <button
                type="button"
                onClick={() => handlePetAction('treat')}
                className="game-btn-3d game-btn-orange rounded-xl px-2.5 py-1.5 text-[11px] font-display font-bold text-white inline-flex items-center gap-1"
              >
                <Coins className="h-3.5 w-3.5 text-[#FFC928]" />
                15
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setWheelResult(null);
                setShowWheel(true);
              }}
              className="game-btn-3d game-btn-orange rounded-2xl px-3 py-2 text-xs font-display font-bold text-white inline-flex items-center gap-1.5"
            >
              <Sparkles className="h-4 w-4 text-[#FFC928]" />
              <span className="game-text-outline">Wheel</span>
            </button>

            <button
              type="button"
              onClick={handleRandomChaos}
              className="game-btn-3d game-btn-purple rounded-2xl px-3 py-2 text-xs font-display font-bold text-white inline-flex items-center gap-1.5"
            >
              <Dices className="h-4 w-4 text-[#42B9FF]" />
              <span className="game-text-outline">Random</span>
            </button>
          </div>

          {/* E. BOTTOM GAME NAVIGATION: EVENTS, TOURNAMENTS, RANKED, PLAY */}
          <div className="pointer-events-auto grid grid-cols-4 sm:flex items-end gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('battle')}
              className="game-btn-3d game-btn-blue rounded-2xl px-2.5 sm:px-3.5 py-2 flex flex-col items-center justify-center min-w-[68px]"
            >
              <Calendar className="h-6 w-6 text-white drop-shadow" />
              <span className="font-display text-[11px] sm:text-xs font-bold text-white game-text-outline mt-0.5">
                Events
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowModesModal(true)}
              className="game-btn-3d game-btn-purple rounded-2xl px-2.5 sm:px-3.5 py-2 flex flex-col items-center justify-center min-w-[68px]"
            >
              <Medal className="h-6 w-6 text-[#FFC928] drop-shadow" />
              <span className="font-display text-[11px] sm:text-xs font-bold text-white game-text-outline mt-0.5 truncate max-w-full">
                Tourneys
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className="game-btn-3d game-btn-dark rounded-2xl px-2.5 sm:px-3.5 py-2 flex flex-col items-center justify-center min-w-[68px]"
            >
              <Trophy className="h-6 w-6 text-[#FFC928] drop-shadow" />
              <span className="font-display text-[11px] sm:text-xs font-bold text-white game-text-outline mt-0.5">
                Ranked
              </span>
            </button>

            <a
              href="https://igorbezsmertnyi.github.io/tic-tac-toe/"
              className="game-btn-3d game-btn-yellow rounded-2xl px-4 sm:px-8 py-3 sm:py-3.5 flex items-center justify-center gap-2 min-w-[90px] sm:min-w-[155px]"
            >
              <Play className="h-5 w-5 sm:h-6 sm:w-6 text-white fill-white drop-shadow hidden sm:inline" />
              <span className="font-display text-lg sm:text-2xl font-bold text-white game-text-outline tracking-wide">
                Play
              </span>
            </a>
          </div>
        </div>
      </div>

      {/* === DAILY MISSIONS MODAL === */}
      {showMissions && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="game-panel w-full max-w-lg rounded-3xl p-5 sm:p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-white">Daily Missions</h3>
                <p className="text-xs text-purple-200/75">Complete quests to deal Boss damage &amp; earn XP</p>
              </div>
              <button
                type="button"
                onClick={() => setShowMissions(false)}
                className="game-btn-3d game-btn-dark h-8 w-8 rounded-xl flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 overflow-y-auto pr-1">
              {quests.length === 0 ? (
                <div className="rounded-2xl bg-[#160530] border-2 border-purple-500/25 p-6 text-center space-y-3">
                  <p className="text-sm text-purple-200/80">No quests in this room yet.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMissions(false);
                      onNavigate('quests');
                    }}
                    className="game-btn-3d game-btn-orange rounded-xl px-4 py-2 text-xs font-display font-bold text-white"
                  >
                    Create Quest in Workshop
                  </button>
                </div>
              ) : (
                quests.slice(0, 6).map((quest) => {
                  const isDone = quest.status === 'completed';
                  const isPending = quest.status === 'pending_review';
                  const isBusy = busyQuestId === quest.id;
                  return (
                    <div
                      key={quest.id}
                      className="rounded-2xl bg-[#160530] border-2 border-purple-500/25 px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-display font-bold text-sm text-white truncate">{quest.title}</div>
                        <div className="text-xs text-purple-200/75 truncate">
                          {quest.category} · {quest.estimatedMinutes}m ·{' '}
                          <span className="text-[#FFC928] font-bold">+{quest.xpReward} XP</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isDone || isBusy}
                        onClick={() => handleCompleteQuest(quest)}
                        className={`game-btn-3d rounded-xl px-3 py-2 text-xs font-display font-bold text-white shrink-0 ${
                          isDone
                            ? 'bg-emerald-500 border-emerald-700 cursor-default'
                            : isPending
                            ? 'game-btn-purple'
                            : 'game-btn-orange'
                        }`}
                      >
                        {isDone ? 'Done' : isPending ? 'Review' : 'Complete'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowMissions(false);
                onNavigate('quests');
              }}
              className="game-btn-3d game-btn-blue w-full rounded-2xl py-2.5 text-sm font-display font-bold text-white inline-flex items-center justify-center gap-2"
            >
              Open Full Workshop &amp; Photo Proof
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* === CHAOS PASS MILESTONES MODAL === */}
      {showPassModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="game-panel w-full max-w-lg rounded-3xl p-5 sm:p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="h-6 w-6 text-[#FFC928] fill-current" />
                <div>
                  <h3 className="font-display text-xl font-bold text-[#FFC928]">CHAOS PASS · Season 1</h3>
                  <p className="text-xs text-purple-200/80">
                    Lv. {lvl.level} {lvl.title} · {profile.xp} Total XP
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPassModal(false)}
                className="game-btn-3d game-btn-dark h-8 w-8 rounded-xl flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 overflow-y-auto pr-1">
              {Object.entries(LEVEL_TITLES).map(([lvlStr, title]) => {
                const targetLvl = Number(lvlStr);
                const unlocked = lvl.level >= targetLvl;
                return (
                  <div
                    key={lvlStr}
                    className={`rounded-2xl p-3 border-2 flex items-center justify-between gap-3 ${
                      unlocked
                        ? 'bg-[#3B1775] border-[#FFC928]'
                        : 'bg-[#160530] border-purple-500/25 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`h-8 w-8 rounded-xl flex items-center justify-center font-display font-bold text-sm border-2 ${
                          unlocked
                            ? 'bg-[#FFC928] border-[#14032c] text-[#14032c]'
                            : 'bg-[#240B4B] border-purple-500/30 text-purple-300'
                        }`}
                      >
                        {targetLvl}
                      </span>
                      <div>
                        <div className="font-display text-sm font-bold text-white">{title}</div>
                        <div className="text-[11px] text-purple-200/75">Pass Tier {targetLvl} Rank Title</div>
                      </div>
                    </div>
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2 py-1 text-[10px] font-display font-bold text-white">
                        <Check className="h-3 w-3" />
                        UNLOCKED
                      </span>
                    ) : (
                      <span className="text-[11px] font-mono text-purple-300">Lv. {targetLvl}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* === TOURNAMENTS / GAME MODES & WHEEL MODAL === */}
      {showModesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="game-panel w-full max-w-lg rounded-3xl p-5 sm:p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Medal className="h-6 w-6 text-[#FFC928]" />
                <h3 className="font-display text-xl font-bold text-white">Tournaments &amp; Game Modes</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowModesModal(false)}
                className="game-btn-3d game-btn-dark h-8 w-8 rounded-xl flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 overflow-y-auto pr-1">
              {GAME_MODES.map((m) => {
                const active = room?.gameMode === m.id;
                return (
                  <div
                    key={m.id}
                    className={`rounded-2xl p-3.5 border-2 ${
                      active ? 'bg-[#3B1775] border-[#FFC928]' : 'bg-[#160530] border-purple-500/25'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-white">{m.name}</span>
                      {active && (
                        <span className="rounded-md bg-[#FFC928] text-[#14032c] px-2 py-0.5 text-[10px] font-display font-bold">
                          ACTIVE ROOM MODE
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-purple-200/80 mt-1">{m.rule}</p>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowModesModal(false);
                  setWheelResult(null);
                  setShowWheel(true);
                }}
                className="game-btn-3d game-btn-orange rounded-xl py-2.5 text-xs font-display font-bold text-white"
              >
                Spin Chaos Wheel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowModesModal(false);
                  onNavigate('lobby');
                }}
                className="game-btn-3d game-btn-blue rounded-xl py-2.5 text-xs font-display font-bold text-white"
              >
                Change Mode in Party
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === RANDOM CHAOS PICK MODAL === */}
      {randomQuest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="game-panel w-full max-w-md rounded-3xl p-6 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-[#8B35FF] border-2 border-[#14032c] text-[#FFC928] flex items-center justify-center">
              <Dices className="h-6 w-6" />
            </div>
            <h3 className="font-display text-2xl font-bold text-white">Random Chaos Pick!</h3>
            <div className="rounded-2xl bg-[#160530] border-2 border-purple-500/30 p-4 text-left space-y-1">
              <div className="font-display font-bold text-base text-white">{randomQuest.title}</div>
              <p className="text-xs text-purple-200/80">{randomQuest.description}</p>
              <div className="pt-2 text-xs font-bold text-[#FFC928] tabular-nums">
                +{randomQuest.xpReward} XP · +{randomQuest.coinReward} Coins
              </div>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setRandomQuest(null)}
                className="game-btn-3d game-btn-dark flex-1 rounded-xl py-2.5 text-sm font-display font-bold"
              >
                Later
              </button>
              <button
                type="button"
                onClick={() => handleCompleteQuest(randomQuest)}
                className="game-btn-3d game-btn-orange flex-1 rounded-xl py-2.5 text-sm font-display font-bold text-white"
              >
                Complete Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === SPIN THE CHAOS WHEEL MODAL === */}
      {showWheel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="game-panel w-full max-w-md rounded-3xl p-6 text-center space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-white">Spin the Chaos Wheel</h3>
              <button
                type="button"
                onClick={() => setShowWheel(false)}
                className="game-btn-3d game-btn-dark h-8 w-8 rounded-xl flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mx-auto w-56 h-56 flex items-center justify-center">
              <div className="absolute -top-2 z-20 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[16px] border-l-transparent border-r-transparent border-t-[#FFC928]" />
              <div
                className="w-52 h-52 rounded-full border-4 border-[#FFC928] shadow-2xl relative overflow-hidden transition-transform duration-[1800ms] ease-out"
                style={{
                  transform: `rotate(${wheelDeg}deg)`,
                  background:
                    'conic-gradient(#FF8A24 0deg 60deg, #8B35FF 60deg 120deg, #FFC928 120deg 180deg, #EC4899 180deg 240deg, #42B9FF 240deg 300deg, #10B981 300deg 360deg)',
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
              <div className="rounded-xl bg-emerald-500/20 border-2 border-emerald-400/50 py-2.5 px-4 text-sm font-display font-bold text-emerald-200">
                Won: {wheelResult}
              </div>
            )}

            <button
              type="button"
              disabled={spinning}
              onClick={handleSpinWheel}
              className="game-btn-3d game-btn-orange w-full rounded-2xl py-3 text-sm font-display font-bold text-white disabled:opacity-60"
            >
              {spinning ? 'Spinning...' : 'Spin Now!'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
