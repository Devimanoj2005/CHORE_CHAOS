import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Dices,
  Sparkles,
  Swords,
  Check,
  Coins,
  Heart,
  Star,
  Calendar,
  Medal,
  Trophy,
  X,
  ArrowRight,
  Users,
  Timer,
} from 'lucide-react';
import {
  GAME_MODES,
  LEVEL_TITLES,
  ROAST_MESSAGES,
  WHEEL_PRIZES,
  getLevelProgress,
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
  onPlay: () => void;
  onStartQuestRun: (questId: string) => void;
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
  onPlay,
  onStartQuestRun,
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

      {/* === LOBBY HUD OVERLAY LAYOUT (MATCHING REFERENCE SCREENSHOT) === */}
      <div className="relative z-10 pointer-events-none flex-1 flex flex-col justify-between p-3 sm:p-4 lg:p-5 gap-3">
        {/* TOP ROW: LEFT MENU + LOGO CREST + RIGHT MISSIONS/PARTY & PROMO CARD */}
        <div className="flex items-start justify-between gap-3">
          {/* LEFT COLUMN: SHOP (GOLD), CUSTOMIZE (SKY), FRIENDS (SKY), WORKSHOP (SKY) */}
          <div className="pointer-events-auto flex flex-row lg:flex-col gap-2 sm:gap-2.5 w-full lg:w-[96px] overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
            {/* 1. SHOP */}
            <button
              type="button"
              onClick={() => onNavigate('rewards')}
              className="game-btn-3d game-btn-yellow rounded-2xl p-2 flex flex-col items-center justify-center min-w-[78px] lg:w-full relative shrink-0"
            >
              {profile.coins >= 80 && (
                <span className="absolute -top-1.5 -right-1 rounded bg-[#22C55E] border-2 border-[#081A36] px-1.5 py-0 text-[9px] font-display font-bold text-white leading-tight">
                  FREE
                </span>
              )}
              <svg viewBox="0 0 64 52" className="w-11 h-9 sm:w-12 sm:h-10 drop-shadow" aria-hidden="true">
                <path d="M12 21 L52 21 L49 46 L15 46 Z" fill="#FFFFFF" stroke="#081A36" strokeWidth="3.5" strokeLinejoin="round" />
                <path d="M9 21 Q15 8 21 21 Q27 8 33 21 Q39 8 45 21 Q51 8 55 21 Z" fill="#EF4444" stroke="#081A36" strokeWidth="3" strokeLinejoin="round" />
                <rect x="26" y="29" width="12" height="17" rx="2.5" fill="#1EA6FF" stroke="#081A36" strokeWidth="3" />
                <rect x="16" y="28" width="7" height="7" rx="1.5" fill="#BAE6FD" stroke="#081A36" strokeWidth="2.2" />
              </svg>
              <span className="font-display text-xs sm:text-sm font-bold text-white game-text-outline mt-0.5">
                Shop
              </span>
            </button>

            {/* 2. CUSTOMIZE */}
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="game-btn-3d game-btn-sky rounded-2xl p-2 flex flex-col items-center justify-center min-w-[78px] lg:w-full shrink-0"
            >
              <svg viewBox="0 0 64 52" className="w-11 h-9 sm:w-12 sm:h-10 drop-shadow" aria-hidden="true">
                <circle cx="44" cy="24" r="9.5" fill="#FF9F43" stroke="#081A36" strokeWidth="3" />
                <circle cx="30" cy="30" r="14.5" fill="#FFD7BA" stroke="#081A36" strokeWidth="3.5" />
                <path d="M14 25 C14 11, 46 11, 46 25 Z" fill="#22C55E" stroke="#081A36" strokeWidth="3.5" />
                <rect x="28" y="19" width="21" height="6" rx="3" fill="#16A34A" stroke="#081A36" strokeWidth="3" />
                <rect x="23" y="29" width="3.5" height="6" rx="1.7" fill="#081A36" />
                <rect x="33" y="29" width="3.5" height="6" rx="1.7" fill="#081A36" />
              </svg>
              <span className="font-display text-xs sm:text-sm font-bold text-white game-text-outline mt-0.5">
                Customize
              </span>
            </button>

            {/* 3. FRIENDS */}
            <button
              type="button"
              onClick={() => onNavigate('lobby')}
              className="game-btn-3d game-btn-sky rounded-2xl p-2 flex flex-col items-center justify-center min-w-[78px] lg:w-full relative shrink-0"
            >
              <span className="absolute -top-1.5 -right-1 rounded-md bg-[#FFD028] border-2 border-[#081A36] px-1.5 py-0 text-[9px] font-display font-bold text-[#081A36] tabular-nums">
                {onlineCount}
              </span>
              <svg viewBox="0 0 64 52" className="w-11 h-9 sm:w-12 sm:h-10 drop-shadow" aria-hidden="true">
                <circle cx="17" cy="21" r="7" fill="#FFD028" stroke="#081A36" strokeWidth="3" />
                <path d="M8 44 C8 32, 26 32, 26 44 Z" fill="#FF8A24" stroke="#081A36" strokeWidth="3" />
                <circle cx="47" cy="21" r="7" fill="#C084FC" stroke="#081A36" strokeWidth="3" />
                <path d="M38 44 C38 32, 56 32, 56 44 Z" fill="#8B35FF" stroke="#081A36" strokeWidth="3" />
                <circle cx="32" cy="18" r="8.5" fill="#FFD7BA" stroke="#081A36" strokeWidth="3" />
                <path d="M20 46 C20 30, 44 30, 44 46 Z" fill="#22C55E" stroke="#081A36" strokeWidth="3" />
              </svg>
              <span className="font-display text-xs sm:text-sm font-bold text-white game-text-outline mt-0.5">
                Friends
              </span>
            </button>

            {/* 4. WORKSHOP */}
            <button
              type="button"
              onClick={() => onNavigate('quests')}
              className="game-btn-3d game-btn-sky rounded-2xl p-2 flex flex-col items-center justify-center min-w-[78px] lg:w-full relative shrink-0"
            >
              {openQuests.length > 0 && (
                <span className="absolute -top-1.5 -right-1 rounded-md bg-[#FF3D57] border-2 border-[#081A36] px-1.5 py-0 text-[9px] font-display font-bold text-white tabular-nums">
                  {openQuests.length}
                </span>
              )}
              <svg viewBox="0 0 64 52" className="w-11 h-9 sm:w-12 sm:h-10 drop-shadow" aria-hidden="true">
                <line x1="16" y1="42" x2="46" y2="12" stroke="#081A36" strokeWidth="9" strokeLinecap="round" />
                <line x1="16" y1="42" x2="46" y2="12" stroke="#E2E8F0" strokeWidth="4.5" strokeLinecap="round" />
                <circle cx="45" cy="13" r="6" fill="#CBD5E1" stroke="#081A36" strokeWidth="3" />
                <line x1="48" y1="42" x2="18" y2="12" stroke="#081A36" strokeWidth="9" strokeLinecap="round" />
                <line x1="48" y1="42" x2="18" y2="12" stroke="#EF4444" strokeWidth="4.5" strokeLinecap="round" />
                <path d="M12 10 L21 15 L15 21 Z" fill="#FFD028" stroke="#081A36" strokeWidth="2.5" strokeLinejoin="round" />
              </svg>
              <span className="font-display text-xs sm:text-sm font-bold text-white game-text-outline mt-0.5">
                Workshop
              </span>
            </button>
          </div>

          {/* TOP-LEFT ARCADE TITLE EMBLEM (NEXT TO SHOP, LIKE REFERENCE LOGO) */}
          <div className="hidden lg:flex flex-col items-start gap-1.5 mr-auto pl-2 pt-2 pointer-events-auto">
            <div className="select-none">
              <div className="inline-block -rotate-3 rounded-lg bg-[#EF4444] border-2 border-[#081A36] px-2.5 py-0.5 font-display text-[11px] font-bold tracking-wider text-white shadow">
                CHORE RPG
              </div>
              <div className="-mt-1 font-display text-3xl font-extrabold tracking-tight text-[#FFE23B] game-text-outline leading-none">
                CHORE <span className="text-white">CHAOS</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenRooms}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#08234A]/85 border-2 border-[#081A36] px-2.5 py-0.5 text-[11px] font-bold text-sky-100 hover:border-[#FFD028] transition-colors shadow"
            >
              <Users className="h-3 w-3 text-[#52CEFF]" />
              <span>{room?.roomName || 'Solo Realm'}</span>
              {room?.inviteCode && <span className="font-mono text-[#FFD028]">· {room.inviteCode}</span>}
            </button>
          </div>

          {/* RIGHT COLUMN (Desktop): MISSIONS + PARTY + PROMO EVENT CARD + DOTS */}
          <div className="hidden lg:flex flex-col items-end gap-2.5 w-[290px] pointer-events-auto">
            {/* Top Pair: MISSIONS & PARTY */}
            <div className="grid grid-cols-2 gap-2.5 w-[202px]">
              <button
                type="button"
                onClick={() => setShowMissions(true)}
                className="game-btn-3d game-btn-sky rounded-2xl p-2 flex flex-col items-center justify-center relative"
              >
                {openQuests.length + pendingApprovalsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 h-6 min-w-[24px] px-1.5 rounded-md bg-[#FF3D57] border-2 border-[#081A36] font-display text-xs font-bold text-white flex items-center justify-center tabular-nums">
                    {openQuests.length + pendingApprovalsCount}
                  </span>
                )}
                <svg viewBox="0 0 60 50" className="w-11 h-9 drop-shadow" aria-hidden="true">
                  <circle cx="30" cy="26" r="18" fill="#EF4444" stroke="#081A36" strokeWidth="3.5" />
                  <circle cx="30" cy="26" r="11" fill="#FFFFFF" stroke="#081A36" strokeWidth="2.5" />
                  <circle cx="30" cy="26" r="4.5" fill="#EF4444" />
                  <line x1="30" y1="26" x2="48" y2="8" stroke="#FFD028" strokeWidth="4" strokeLinecap="round" />
                </svg>
                <span className="font-display text-xs font-bold text-white game-text-outline mt-0.5">
                  Missions
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('lobby')}
                className="game-btn-3d game-btn-sky rounded-2xl p-2 flex flex-col items-center justify-center relative"
              >
                <span className="absolute -top-1.5 -right-1.5 h-6 min-w-[24px] px-1.5 rounded-md bg-[#FFD028] border-2 border-[#081A36] font-display text-xs font-bold text-[#081A36] flex items-center justify-center tabular-nums">
                  {members.length}
                </span>
                <svg viewBox="0 0 60 50" className="w-11 h-9 drop-shadow" aria-hidden="true">
                  <circle cx="38" cy="28" r="13" fill="#0774D4" stroke="#081A36" strokeWidth="3" />
                  <circle cx="24" cy="24" r="14" fill="#FFFFFF" stroke="#081A36" strokeWidth="3.5" />
                  <circle cx="19" cy="21" r="2.6" fill="#081A36" />
                  <circle cx="29" cy="21" r="2.6" fill="#081A36" />
                  <path d="M18 28 Q24 34 30 28" stroke="#081A36" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                </svg>
                <span className="font-display text-xs font-bold text-white game-text-outline mt-0.5">
                  Party
                </span>
              </button>
            </div>

            {/* Promotional Boss Event / Carousel Card */}
            <div className="w-full rounded-2xl border-[3px] border-[#081A36] bg-[#0B1C40] shadow-[0_6px_0_#081A36] overflow-hidden">
              {promoSlide === 0 && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onNavigate('battle')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onNavigate('battle');
                  }}
                  className="cursor-pointer group"
                >
                  {activeBoss ? (
                    <>
                      <div className="relative h-32 w-full overflow-hidden border-b-2 border-[#081A36]">
                        <BossArtwork
                          bossKey={activeBoss.bossKey}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute top-2 left-2 rounded-md bg-[#081A36]/90 border border-white/20 px-2 py-0.5 text-[11px] font-display font-bold text-white inline-flex items-center gap-1 tabular-nums">
                          {formatBossCountdown(activeBoss.expiresAt, nowMs)}
                        </div>
                        <div className="absolute bottom-2 left-2 right-2">
                          <div className="h-2 w-full rounded-full bg-[#081A36]/90 border border-white/25 overflow-hidden">
                            <div className="h-full boss-hp-fill rounded-full" style={{ width: `${bossPercent}%` }} />
                          </div>
                        </div>
                      </div>
                      <div className="bg-[#0B1C40] px-3 py-2 text-center">
                        <div className="font-display text-sm font-bold text-white game-text-outline truncate">
                          Battle {activeBoss.bossName}!
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="p-4 text-center space-y-2 bg-gradient-to-b from-[#163675] to-[#0B1C40]">
                      <Swords className="h-8 w-8 text-[#FFD028] mx-auto" />
                      <div className="font-display text-sm font-bold text-white">Summon Next Boss!</div>
                      <p className="text-[11px] text-sky-100/80">Click to enter Arena &amp; spawn a boss.</p>
                    </div>
                  )}
                </div>
              )}

              {promoSlide === 1 && (
                <div className="p-3.5 space-y-2.5 bg-gradient-to-b from-[#163675] to-[#0B1C40]">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-[#FFD028]">
                      {profile.petName || petInfo.label} ({profile.petHappiness}%)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handlePetAction('pet')}
                        className="game-btn-3d game-btn-purple rounded-lg px-2 py-1 text-[10px] font-display font-bold text-white inline-flex items-center gap-1"
                      >
                        <Heart className="h-3 w-3 text-pink-300 fill-current" />
                        Pet
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePetAction('treat')}
                        className="game-btn-3d game-btn-orange rounded-lg px-2 py-1 text-[10px] font-display font-bold text-white inline-flex items-center gap-1"
                      >
                        <Coins className="h-3 w-3 text-[#FFD028]" />
                        15
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setWheelResult(null);
                        setShowWheel(true);
                      }}
                      className="game-btn-3d game-btn-yellow rounded-xl py-2 text-xs font-display font-bold text-[#081A36] inline-flex items-center justify-center gap-1"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Spin Wheel
                    </button>
                    <button
                      type="button"
                      onClick={handleRandomChaos}
                      className="game-btn-3d game-btn-sky rounded-xl py-2 text-xs font-display font-bold text-white inline-flex items-center justify-center gap-1"
                    >
                      <Dices className="h-3.5 w-3.5" />
                      Random
                    </button>
                  </div>
                </div>
              )}

              {promoSlide === 2 && (
                <div className="p-3.5 space-y-2 bg-gradient-to-b from-[#163675] to-[#0B1C40]">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold text-[#52CEFF]">Squad Feed</span>
                    <button
                      type="button"
                      onClick={() => onNavigate('lobby')}
                      className="text-[11px] font-bold text-[#FFD028] hover:underline"
                    >
                      Roast / Chat
                    </button>
                  </div>
                  {activities.length === 0 ? (
                    <p className="text-[11px] text-sky-100/80 py-2 text-center">&ldquo;{roastTip}&rdquo;</p>
                  ) : (
                    <div className="space-y-1 max-h-24 overflow-y-auto">
                      {activities.slice(0, 3).map((act) => (
                        <div
                          key={act.id}
                          className="rounded-lg bg-[#081A36]/80 px-2 py-1 text-[10px] text-sky-100 truncate"
                        >
                          {act.text}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Carousel Dots Directly Under Card (Like Reference) */}
            <div className="flex items-center justify-center gap-2 w-full">
              {[0, 1, 2].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Promo slide ${idx + 1}`}
                  onClick={() => setPromoSlide(idx as 0 | 1 | 2)}
                  className={`h-2.5 w-2.5 rounded-full border border-[#081A36] transition-all ${
                    promoSlide === idx ? 'bg-[#FFD028] scale-110' : 'bg-white/60 hover:bg-white'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* === MOBILE / TABLET CENTER OPEN VIEWPORT SPACER FOR 3D HERO === */}
        <div className="min-h-[240px] sm:min-h-[290px] lg:hidden flex flex-col items-center justify-end pb-1 pointer-events-none">
          <span className="rounded-full bg-[#08234A]/80 border border-white/25 px-3 py-1 text-[11px] font-display font-semibold text-white">
            Drag to spin hero · Tap to cheer!
          </span>
        </div>

        {/* === MOBILE / TABLET MISSIONS + PARTY + BOSS CARD === */}
        <div className="lg:hidden pointer-events-auto space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setShowMissions(true)}
              className="game-btn-3d game-btn-sky rounded-2xl py-2.5 px-3 flex items-center justify-center gap-2 relative"
            >
              <Sparkles className="h-5 w-5 text-[#FFD028]" />
              <span className="font-display text-sm font-bold text-white game-text-outline">Missions</span>
              {openQuests.length > 0 && (
                <span className="rounded-md bg-[#FF3D57] border border-[#081A36] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {openQuests.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('lobby')}
              className="game-btn-3d game-btn-sky rounded-2xl py-2.5 px-3 flex items-center justify-center gap-2"
            >
              <Users className="h-5 w-5 text-white" />
              <span className="font-display text-sm font-bold text-white game-text-outline">
                Party ({members.length})
              </span>
            </button>
          </div>

          {activeBoss && (
            <div className="game-panel rounded-2xl p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-mono font-bold text-[#FFD028]">
                  BOSS EVENT · {formatBossCountdown(activeBoss.expiresAt, nowMs)}
                </div>
                <div className="font-display text-sm font-bold text-white truncate">{activeBoss.bossName}</div>
                <div className="text-[11px] text-sky-100/80 truncate">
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

        {/* === BOTTOM BAR: CHAOS PASS (LEFT) + EVENTS/TOURNEYS/RANKED/PLAY (RIGHT) === */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-3">
          {/* BOTTOM LEFT — STUMBLE-STYLE CHAOS PASS BANNER */}
          <button
            type="button"
            onClick={() => setShowPassModal(true)}
            className="pointer-events-auto game-pass-card rounded-2xl p-2.5 sm:p-3 lg:w-[270px] text-left hover:brightness-105 transition-all relative overflow-visible"
          >
            {/* Overlapping Yellow Ticket PASS Badge */}
            <div className="absolute -top-3 right-8 -rotate-6 rounded-md bg-gradient-to-b from-[#FFF15C] to-[#FFAE00] border-2 border-[#081A36] px-2.5 py-0.5 shadow-md flex items-center gap-1">
              <Star className="h-3 w-3 text-[#B53400] fill-current" />
              <span className="font-display text-[11px] font-extrabold text-[#081A36] tracking-wide">PASS</span>
            </div>

            <div className="flex items-center justify-between gap-2 mb-1.5 pr-12">
              <span className="font-display text-sm sm:text-base font-extrabold text-white game-text-outline tracking-wide">
                CHAOS PASS
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Gold Star */}
              <div className="h-7 w-7 rounded-full bg-[#FFD028] border-2 border-[#081A36] flex items-center justify-center shrink-0 shadow">
                <Star className="h-4 w-4 text-[#081A36] fill-current" />
              </div>

              {/* XP Bar with Centered Counter */}
              <div className="relative flex-1 h-5 rounded-full bg-[#1C0B05] border-2 border-[#081A36] overflow-hidden flex items-center justify-center">
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#FFCE2B] to-[#FF8A00] transition-all duration-300"
                  style={{ width: `${Math.max(10, lvl.percent)}%` }}
                />
                <span className="relative z-10 font-mono text-[10px] font-bold text-white game-text-outline tabular-nums">
                  {lvl.currentLevelXp}/{lvl.nextLevelSpan}
                </span>
              </div>

              {/* Level Shield Badge */}
              <div className="h-7 w-7 rounded-lg bg-[#081A36] border-2 border-[#FFD028] flex items-center justify-center font-display text-xs font-bold text-white shrink-0 tabular-nums shadow">
                {lvl.level}
              </div>
            </div>
          </button>

          {/* BOTTOM RIGHT — EVENTS, TOURNEYS, RANKED, PLAY */}
          <div className="pointer-events-auto grid grid-cols-4 sm:flex items-end gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('battle')}
              className="game-btn-3d game-btn-sky rounded-2xl px-2.5 sm:px-3.5 py-2 flex flex-col items-center justify-center min-w-[68px]"
            >
              <Calendar className="h-6 w-6 text-white drop-shadow-[0_2px_0_#081A36]" />
              <span className="font-display text-[11px] sm:text-xs font-bold text-white game-text-outline mt-0.5">
                Events
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowModesModal(true)}
              className="game-btn-3d game-btn-sky rounded-2xl px-2.5 sm:px-3.5 py-2 flex flex-col items-center justify-center min-w-[68px]"
            >
              <Medal className="h-6 w-6 text-[#FFD028] drop-shadow-[0_2px_0_#081A36]" />
              <span className="font-display text-[11px] sm:text-xs font-bold text-white game-text-outline mt-0.5 truncate max-w-full">
                Tourneys
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              className="game-btn-3d game-btn-sky rounded-2xl px-2.5 sm:px-3.5 py-2 flex flex-col items-center justify-center min-w-[68px]"
            >
              <Trophy className="h-6 w-6 text-[#FFD028] drop-shadow-[0_2px_0_#081A36]" />
              <span className="font-display text-[11px] sm:text-xs font-bold text-white game-text-outline mt-0.5">
                Ranked
              </span>
            </button>

            <button
              type="button"
              onClick={onPlay}
              className="game-btn-3d game-btn-yellow rounded-2xl px-5 sm:px-10 py-3.5 sm:py-4 flex items-center justify-center gap-2 min-w-[96px] sm:min-w-[168px]"
            >
              <span className="font-display text-xl sm:text-3xl font-extrabold text-white game-text-outline tracking-wide leading-none">
                Play
              </span>
            </button>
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
                      <div className="flex items-center gap-2 shrink-0">
                        {!isDone && !isPending && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowMissions(false);
                              onStartQuestRun(quest.id);
                            }}
                            title="Launch Quest Speedrun Timer"
                            className="game-btn-3d game-btn-blue rounded-xl px-2.5 py-2 text-xs font-display font-bold text-white inline-flex items-center gap-1"
                          >
                            <Timer className="h-3.5 w-3.5" />
                            Run
                          </button>
                        )}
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
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setRandomQuest(null)}
                className="game-btn-3d game-btn-dark rounded-xl px-4 py-2.5 text-sm font-display font-bold"
              >
                Later
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = randomQuest.id;
                  setRandomQuest(null);
                  onStartQuestRun(id);
                }}
                className="game-btn-3d game-btn-blue flex-1 rounded-xl py-2.5 text-sm font-display font-bold text-white inline-flex items-center justify-center gap-1.5"
              >
                <Timer className="h-4 w-4" />
                Speedrun
              </button>
              <button
                type="button"
                onClick={() => handleCompleteQuest(randomQuest)}
                className="game-btn-3d game-btn-orange flex-1 rounded-xl py-2.5 text-sm font-display font-bold text-white"
              >
                Complete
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
