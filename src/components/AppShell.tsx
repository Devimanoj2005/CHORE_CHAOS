import { useState, type ReactNode } from 'react';
import {
  Home,
  CheckSquare,
  Swords,
  Users,
  Trophy,
  Gift,
  UserCircle,
  Bell,
  Coins,
  Plus,
  KeyRound,
  LogOut,
  ChevronDown,
  Volume2,
  VolumeX,
  Check,
  Award,
  Flame,
  Settings,
  Gem,
  ArrowLeft,
  Copy,
  X,
  Sparkles,
} from 'lucide-react';
import type { AppPage, JoinedRoomIndex, NotificationItem, PlayerProfile, Room } from '../types/game';
import { createRoom, joinRoomByCode, markNotificationRead, switchActiveRoom } from '../services/gameService';
import { ACHIEVEMENT_CATALOG, getLevelProgress } from '../data/gameCatalog';
import { logOut } from '../lib/firebase';
import { AvatarBadge, ChoreChaosLogo } from './Artwork';

interface AppShellProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  profile: PlayerProfile;
  room: Room | null;
  joinedRooms: JoinedRoomIndex[];
  notifications: NotificationItem[];
  pendingApprovalsCount: number;
  hasActiveBoss: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  roomModalTrigger?: number;
  children: ReactNode;
}

export function AppShell({
  activePage,
  onNavigate,
  profile,
  room,
  joinedRooms,
  notifications,
  pendingApprovalsCount,
  hasActiveBoss,
  soundEnabled,
  onToggleSound,
  onNotify,
  roomModalTrigger = 0,
  children,
}: AppShellProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showDailyRewards, setShowDailyRewards] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [lastTrigger, setLastTrigger] = useState(roomModalTrigger);
  const [roomModalTab, setRoomModalTab] = useState<'switch' | 'create' | 'join'>('switch');
  const [newRoomName, setNewRoomName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);

  if (roomModalTrigger !== lastTrigger) {
    setLastTrigger(roomModalTrigger);
    setShowRoomModal(true);
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const lvl = getLevelProgress(profile.xp);
  const unlockedAchCount = profile.unlockedAchievements?.length || 0;
  const isHomeLobby = activePage === 'home';

  const navItems: Array<{ id: AppPage; label: string; icon: typeof Home; badge?: number }> = [
    { id: 'home', label: 'Lobby', icon: Home },
    { id: 'quests', label: 'Workshop', icon: CheckSquare, badge: pendingApprovalsCount || undefined },
    { id: 'battle', label: 'Events', icon: Swords },
    { id: 'lobby', label: 'Friends', icon: Users },
    { id: 'leaderboard', label: 'Ranked', icon: Trophy },
    { id: 'rewards', label: 'Shop', icon: Gift },
    { id: 'profile', label: 'Customize', icon: UserCircle },
  ];

  const mobileNavItems = [navItems[0], navItems[1], navItems[2], navItems[3], navItems[5]];

  const handleCreateRoom = async () => {
    if (!newRoomName.trim()) return;
    setBusy(true);
    try {
      await createRoom(profile, newRoomName.trim(), 8, 'boss_battle');
      setNewRoomName('');
      setShowRoomModal(false);
      onNotify('New multiplayer room created!', 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to create room.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!joinCode.trim()) return;
    setBusy(true);
    try {
      const joined = await joinRoomByCode(joinCode, profile);
      setJoinCode('');
      setShowRoomModal(false);
      onNotify(`Joined ${joined.roomName}!`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not join room.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInviteCode = async () => {
    if (!room?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(room.inviteCode);
      onNotify(`Copied invite code ${room.inviteCode}!`, 'success');
    } catch {
      onNotify(`Room code: ${room.inviteCode}`, 'success');
    }
  };

  return (
    <div className={`min-h-screen text-white flex flex-col ${isHomeLobby ? 'bg-[#1b0638]' : 'chaos-bg'}`}>
      {/* === TOP GAMING HUD BAR === */}
      <header className="sticky top-0 z-30 game-hud-bar px-2.5 sm:px-5 py-2 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left Section: Player Avatar, Username, Level, XP Progress Bar + Room Pill */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {!isHomeLobby && (
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="game-btn-3d game-btn-blue rounded-xl px-2.5 sm:px-3 py-1.5 text-xs font-display font-bold text-white inline-flex items-center gap-1.5 shrink-0"
              aria-label="Back to 3D Lobby"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline game-text-outline">LOBBY</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-2 sm:gap-2.5 rounded-2xl bg-[#14042c] border-2 border-[#4C1D95] px-2 py-1 pr-3 hover:border-[#FFC928] transition-colors text-left min-w-0"
            aria-label="Open player profile & customize"
          >
            <AvatarBadge
              avatarId={profile.avatar}
              size="sm"
              frameId={profile.profileFrame}
              hatId={profile.characterHat}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center justify-center h-5 min-w-[24px] px-1.5 rounded-md bg-gradient-to-b from-[#62CCFF] to-[#1D7FE8] border border-[#0F4694] text-[11px] font-display font-bold text-white tabular-nums shrink-0">
                  {lvl.level}
                </span>
                <span className="font-display text-xs sm:text-sm font-bold text-white truncate max-w-[90px] sm:max-w-[130px]">
                  {profile.username}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <div className="h-2.5 w-20 sm:w-28 rounded-full bg-[#0D021E] border border-purple-500/40 overflow-hidden">
                  <div
                    className="h-full rounded-full xp-bar-fill transition-all duration-300"
                    style={{ width: `${Math.max(8, lvl.percent)}%` }}
                  />
                </div>
                <span className="hidden md:inline font-mono text-[10px] font-bold text-[#FFC928] tabular-nums">
                  {lvl.currentLevelXp}/{lvl.nextLevelSpan}
                </span>
              </div>
            </div>
          </button>

          {/* Active Room Selector Pill */}
          <button
            type="button"
            onClick={() => setShowRoomModal(true)}
            className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-[#2D105D] hover:bg-[#3B167A] border-2 border-[#5D29B5] px-2.5 py-1.5 text-xs font-bold text-purple-100 transition-colors max-w-[175px]"
          >
            <Users className="h-3.5 w-3.5 text-[#42B9FF] shrink-0" />
            <span className="truncate">{room?.roomName || 'Select Room'}</span>
            <ChevronDown className="h-3.5 w-3.5 text-purple-300 shrink-0" />
          </button>
        </div>

        {/* Center Section: Daily Rewards, Achievements, Notifications */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Daily Rewards & Streak */}
          <button
            type="button"
            onClick={() => setShowDailyRewards(true)}
            aria-label="Daily rewards and streak"
            className="game-btn-3d game-btn-purple relative h-10 px-2.5 sm:px-3 rounded-xl flex items-center gap-1.5 text-white"
          >
            <Flame className="h-4 w-4 text-[#FFC928]" />
            <span className="font-display text-xs font-bold tabular-nums">{profile.streak}d</span>
            {hasActiveBoss && (
              <span className="hidden sm:inline rounded bg-[#FF3D8B] px-1.5 py-0.5 text-[9px] font-display font-bold tracking-wide">
                LIVE
              </span>
            )}
          </button>

          {/* Achievements */}
          <button
            type="button"
            onClick={() => setShowAchievements(true)}
            aria-label="View achievements"
            className="game-btn-3d game-btn-dark relative h-10 px-2.5 sm:px-3 rounded-xl flex items-center gap-1.5 text-white"
          >
            <Award className="h-4 w-4 text-[#FFC928]" />
            <span className="hidden sm:inline font-mono text-xs font-bold tabular-nums">
              {unlockedAchCount}/{ACHIEVEMENT_CATALOG.length}
            </span>
          </button>

          {/* Game Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifications((v) => !v)}
              aria-label="Game notifications"
              className="game-btn-3d game-btn-dark relative h-10 w-10 rounded-xl flex items-center justify-center text-white"
            >
              <Bell className="h-4 w-4 text-[#42B9FF]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 h-5 min-w-[20px] px-1 rounded-full bg-[#FF3D8B] border-2 border-[#14032c] text-[10px] font-display font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="game-panel fixed sm:absolute left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 top-16 sm:top-auto sm:mt-2 sm:w-80 rounded-2xl p-4 z-50">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-display font-bold text-sm text-[#FFC928]">Game Notifications</span>
                  <button
                    type="button"
                    onClick={() => setShowNotifications(false)}
                    className="text-xs font-bold text-purple-200 hover:text-white px-2 py-0.5 rounded-lg bg-white/10"
                  >
                    Close
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-purple-200/75 py-4 text-center">No notifications yet.</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => markNotificationRead(profile.uid, n.id)}
                        className={`w-full text-left rounded-xl p-2.5 border-2 transition-colors ${
                          n.isRead
                            ? 'bg-[#160530]/80 border-purple-400/15 text-purple-200/70'
                            : 'bg-[#8B35FF]/30 border-[#FFC928]/60 text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{n.title}</span>
                          {!n.isRead && (
                            <span className="px-1.5 py-0.5 rounded bg-[#FF8A24] text-[9px] font-display font-bold text-white">
                              NEW
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] mt-1 leading-snug">{n.message}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Section: Gold Coins, Quests/Gems Counter, Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Gold Coins Balance */}
          <button
            type="button"
            onClick={() => onNavigate('rewards')}
            className="flex items-center gap-1.5 rounded-xl bg-[#13042B] border-2 border-[#FFC928]/70 pl-2 pr-1 py-1 hover:border-[#FFC928] transition-colors"
            title="Gold Coins — Open Shop"
          >
            <Coins className="h-4 w-4 text-[#FFC928] shrink-0" />
            <span className="font-display text-xs sm:text-sm font-bold text-white tabular-nums">{profile.coins}</span>
            <span className="h-5 w-5 rounded-md bg-emerald-500 border border-emerald-700 flex items-center justify-center text-white">
              <Plus className="h-3 w-3 stroke-[3]" />
            </span>
          </button>

          {/* Chaos Gems / Completed Quests Counter */}
          <button
            type="button"
            onClick={() => onNavigate('quests')}
            className="hidden sm:flex items-center gap-1.5 rounded-xl bg-[#13042B] border-2 border-[#42B9FF]/70 pl-2 pr-1 py-1 hover:border-[#42B9FF] transition-colors"
            title="Quests Completed — Open Workshop"
          >
            <Gem className="h-4 w-4 text-[#42B9FF] shrink-0" />
            <span className="font-display text-xs sm:text-sm font-bold text-white tabular-nums">
              {profile.questsCompleted}
            </span>
            <span className="h-5 w-5 rounded-md bg-emerald-500 border border-emerald-700 flex items-center justify-center text-white">
              <Plus className="h-3 w-3 stroke-[3]" />
            </span>
          </button>

          {/* Settings Icon */}
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            aria-label="Game settings"
            className="game-btn-3d game-btn-dark h-10 w-10 rounded-xl flex items-center justify-center text-white"
          >
            <Settings className="h-4 w-4 text-purple-100" />
          </button>
        </div>
      </header>

      {/* === SUB-PAGE SECONDARY GAME NAV STRIP === */}
      {!isHomeLobby && (
        <div className="border-b-2 border-[#14032c] bg-[#1e0842]/95 px-4 sm:px-6 py-2.5 hidden lg:block">
          <div className="mx-auto max-w-6xl flex items-center justify-between gap-4">
            <ChoreChaosLogo />
            <nav className="flex items-center gap-1.5">
              {navItems.map((item) => {
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-display font-bold inline-flex items-center gap-2 transition-all whitespace-nowrap ${
                      active
                        ? 'game-btn-3d game-btn-orange text-white'
                        : 'bg-[#2B1059] hover:bg-[#3A1678] border-2 border-[#14032c] text-purple-100'
                    }`}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                    {item.badge ? (
                      <span className="rounded-full bg-[#FFC928] text-[#14032c] px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* === MAIN VIEWPORT === */}
      {isHomeLobby ? (
        <main className="flex-1 relative w-full overflow-x-hidden">{children}</main>
      ) : (
        <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-5 sm:py-6 pb-24 lg:pb-8">
          {children}
        </main>
      )}

      {/* === MOBILE BOTTOM NAV ON SUB-PAGES === */}
      {!isHomeLobby && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#180534] border-t-3 border-[#130329] grid grid-cols-5 items-center px-1"
        >
          {mobileNavItems.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative flex flex-col items-center justify-center min-h-[44px] py-1 transition-colors ${
                  active ? 'text-[#FFC928]' : 'text-purple-200/80 hover:text-white'
                }`}
              >
                <item.icon className="h-5 w-5" />
                <span className="text-[10px] font-display font-bold mt-0.5 whitespace-nowrap">{item.label}</span>
                {item.badge ? (
                  <span className="absolute top-1 right-3 h-4 min-w-[16px] px-1 rounded-full bg-[#FF3D8B] text-[9px] font-bold text-white flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      )}

      {/* === ACHIEVEMENTS MODAL === */}
      {showAchievements && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="game-panel w-full max-w-lg rounded-3xl p-5 sm:p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="h-6 w-6 text-[#FFC928]" />
                <h3 className="font-display text-xl font-bold text-white">Achievements</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAchievements(false)}
                className="game-btn-3d game-btn-dark h-8 w-8 rounded-xl flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 overflow-y-auto pr-1">
              {ACHIEVEMENT_CATALOG.map((ach) => {
                const unlocked = profile.unlockedAchievements?.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`rounded-2xl p-3.5 border-2 flex items-center justify-between gap-3 ${
                      unlocked
                        ? 'bg-[#3B1775] border-[#FFC928]'
                        : 'bg-[#170533]/90 border-purple-500/25 opacity-75'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-white flex items-center gap-2">
                        {ach.name}
                        {unlocked && (
                          <span className="rounded-md bg-emerald-500 px-1.5 py-0.5 text-[10px] text-white">
                            UNLOCKED
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-purple-200/80 mt-0.5">{ach.description}</p>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#FFC928] shrink-0 tabular-nums">
                      +{ach.xpBonus} XP
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* === DAILY STREAK & REWARDS MODAL === */}
      {showDailyRewards && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="game-panel w-full max-w-md rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="h-6 w-6 text-[#FF8A24]" />
                <h3 className="font-display text-xl font-bold text-white">Daily Streak Rewards</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDailyRewards(false)}
                className="game-btn-3d game-btn-dark h-8 w-8 rounded-xl flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-2xl bg-[#160530] border-2 border-purple-500/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-purple-100">Active Chore Streak</span>
                <span className="font-mono text-base font-bold text-[#FFC928] tabular-nums">
                  {profile.streak} {profile.streak === 1 ? 'Day' : 'Days'}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-2">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, idx) => {
                  const active = idx < Math.min(7, profile.streak);
                  return (
                    <div key={`${day}-${idx}`} className="flex flex-col items-center gap-1">
                      <span className="text-[11px] font-bold text-purple-200/75">{day}</span>
                      <div
                        className={`h-8 w-8 rounded-xl flex items-center justify-center border-2 ${
                          active
                            ? 'bg-emerald-500 border-emerald-700 text-white'
                            : 'bg-[#240B4B] border-purple-500/30 text-purple-300/40'
                        }`}
                      >
                        {active ? <Check className="h-4 w-4" /> : null}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-purple-200/80 leading-relaxed">
                Complete any chore daily to keep your streak alive and earn bonus XP toward the 7-Day Streak achievement!
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowDailyRewards(false);
                  onNavigate('battle');
                }}
                className="game-btn-3d game-btn-orange rounded-xl py-2.5 text-xs font-display font-bold text-white inline-flex items-center justify-center gap-1.5"
              >
                <Swords className="h-4 w-4" />
                Boss Event
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDailyRewards(false);
                  onNavigate('quests');
                }}
                className="game-btn-3d game-btn-purple rounded-xl py-2.5 text-xs font-display font-bold text-white inline-flex items-center justify-center gap-1.5"
              >
                <Sparkles className="h-4 w-4" />
                Do a Quest
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === SETTINGS MODAL === */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="game-panel w-full max-w-md rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-[#42B9FF]" />
                <h3 className="font-display text-xl font-bold text-white">Game Settings</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="game-btn-3d game-btn-dark h-8 w-8 rounded-xl flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {/* Active Room Info + Switcher */}
              <div className="rounded-2xl bg-[#160530] border-2 border-purple-500/30 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-semibold text-purple-300">Active Multiplayer Room</div>
                    <div className="font-display text-sm font-bold text-white">{room?.roomName || 'No Room'}</div>
                  </div>
                  {room?.inviteCode && (
                    <button
                      type="button"
                      onClick={handleCopyInviteCode}
                      className="rounded-xl bg-[#2D105D] hover:bg-[#3B167A] border border-purple-400/30 px-2.5 py-1.5 text-xs font-mono font-bold text-[#FFC928] inline-flex items-center gap-1"
                    >
                      {room.inviteCode}
                      <Copy className="h-3 w-3" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowSettings(false);
                    setShowRoomModal(true);
                  }}
                  className="game-btn-3d game-btn-purple w-full rounded-xl py-2 text-xs font-display font-bold text-white"
                >
                  Switch / Create / Join Room
                </button>
              </div>

              {/* Sound FX Toggle */}
              <button
                type="button"
                onClick={onToggleSound}
                className="w-full rounded-2xl bg-[#160530] hover:bg-[#1E0842] border-2 border-purple-500/30 px-4 py-3 flex items-center justify-between text-sm font-bold"
              >
                <span className="flex items-center gap-2.5">
                  {soundEnabled ? (
                    <Volume2 className="h-5 w-5 text-emerald-400" />
                  ) : (
                    <VolumeX className="h-5 w-5 text-purple-300" />
                  )}
                  Sound Effects
                </span>
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-display font-bold ${
                    soundEnabled ? 'bg-emerald-500 text-white' : 'bg-white/10 text-purple-200'
                  }`}
                >
                  {soundEnabled ? 'ON' : 'MUTED'}
                </span>
              </button>

              {/* Customize Profile Shortcut */}
              <button
                type="button"
                onClick={() => {
                  setShowSettings(false);
                  onNavigate('profile');
                }}
                className="w-full rounded-2xl bg-[#160530] hover:bg-[#1E0842] border-2 border-purple-500/30 px-4 py-3 flex items-center justify-between text-sm font-bold"
              >
                <span className="flex items-center gap-2.5">
                  <UserCircle className="h-5 w-5 text-[#42B9FF]" />
                  Hero Profile &amp; Skins
                </span>
                <span className="text-xs text-[#FFC928]">Open</span>
              </button>

              {/* Sign Out */}
              <button
                type="button"
                onClick={() => logOut()}
                className="w-full rounded-2xl bg-rose-950/60 hover:bg-rose-900/70 border-2 border-rose-500/40 px-4 py-3 flex items-center justify-center gap-2 text-sm font-display font-bold text-rose-200"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === ROOM SWITCHER / CREATE / JOIN MODAL === */}
      {showRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="game-panel w-full max-w-md rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-white">Multiplayer Rooms</h3>
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="game-btn-3d game-btn-dark h-8 w-8 rounded-xl flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#160530] border-2 border-purple-500/30">
              <button
                type="button"
                onClick={() => setRoomModalTab('switch')}
                className={`py-2 rounded-lg text-xs font-display font-bold ${
                  roomModalTab === 'switch' ? 'bg-[#8B35FF] text-white' : 'text-purple-200'
                }`}
              >
                My Rooms
              </button>
              <button
                type="button"
                onClick={() => setRoomModalTab('create')}
                className={`py-2 rounded-lg text-xs font-display font-bold ${
                  roomModalTab === 'create' ? 'bg-[#8B35FF] text-white' : 'text-purple-200'
                }`}
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setRoomModalTab('join')}
                className={`py-2 rounded-lg text-xs font-display font-bold ${
                  roomModalTab === 'join' ? 'bg-[#FF8A24] text-white' : 'text-purple-200'
                }`}
              >
                Join Code
              </button>
            </div>

            {roomModalTab === 'switch' && (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {joinedRooms.map((jr) => {
                  const isCurrent = jr.roomId === profile.currentRoomId;
                  return (
                    <button
                      key={jr.roomId}
                      type="button"
                      onClick={async () => {
                        await switchActiveRoom(profile.uid, jr.roomId);
                        setShowRoomModal(false);
                        onNotify(`Switched to ${jr.roomName}`, 'success');
                      }}
                      className={`w-full rounded-xl p-3 flex items-center justify-between border-2 text-left transition-colors ${
                        isCurrent
                          ? 'bg-[#8B35FF]/35 border-[#FFC928]'
                          : 'bg-[#160530] border-purple-500/25 hover:border-purple-300/50'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold text-white">{jr.roomName}</div>
                        <div className="text-xs text-purple-200/75 font-mono">
                          Code: {jr.inviteCode} · {jr.role}
                        </div>
                      </div>
                      {isCurrent && <Check className="h-4 w-4 text-[#FFC928]" />}
                    </button>
                  );
                })}
              </div>
            )}

            {roomModalTab === 'create' && (
              <div className="space-y-3">
                <input
                  type="text"
                  maxLength={60}
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Enter new room name"
                  className="w-full rounded-xl bg-[#160530] border-2 border-purple-400/30 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#FFC928]"
                />
                <button
                  type="button"
                  disabled={busy || !newRoomName.trim()}
                  onClick={handleCreateRoom}
                  className="game-btn-3d game-btn-orange w-full rounded-xl py-2.5 text-sm font-display font-bold text-white inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  Create Room
                </button>
              </div>
            )}

            {roomModalTab === 'join' && (
              <div className="space-y-3">
                <input
                  type="text"
                  maxLength={12}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Enter 6-character code"
                  className="w-full rounded-xl bg-[#160530] border-2 border-purple-400/30 px-4 py-2.5 text-sm font-mono uppercase tracking-widest text-white focus:outline-none focus:border-[#FFC928]"
                />
                <button
                  type="button"
                  disabled={busy || joinCode.trim().length < 4}
                  onClick={handleJoinRoom}
                  className="game-btn-3d game-btn-purple w-full rounded-xl py-2.5 text-sm font-display font-bold text-white inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <KeyRound className="h-4 w-4" />
                  Join Room
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
