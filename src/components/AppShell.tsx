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
} from 'lucide-react';
import type { AppPage, JoinedRoomIndex, NotificationItem, PlayerProfile, Room } from '../types/game';
import { createRoom, joinRoomByCode, markNotificationRead, switchActiveRoom } from '../services/gameService';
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
  soundEnabled: boolean;
  onToggleSound: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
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
  soundEnabled,
  onToggleSound,
  onNotify,
  children,
}: AppShellProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [roomModalTab, setRoomModalTab] = useState<'switch' | 'create' | 'join'>('switch');
  const [newRoomName, setNewRoomName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const navItems: Array<{ id: AppPage; label: string; icon: typeof Home; badge?: number }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'quests', label: 'Quests', icon: CheckSquare, badge: pendingApprovalsCount || undefined },
    { id: 'battle', label: 'Battle', icon: Swords },
    { id: 'lobby', label: 'Lobby', icon: Users },
    { id: 'leaderboard', label: 'Ranks', icon: Trophy },
    { id: 'rewards', label: 'Shop', icon: Gift },
    { id: 'profile', label: 'Profile', icon: UserCircle },
  ];

  // Mobile bottom nav keeps 5 primary ergonomic destinations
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

  return (
    <div className="min-h-screen chaos-bg text-white flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-purple-400/15 bg-[#190636]/90 backdrop-blur-md sticky top-0 h-screen">
        <div className="p-5 border-b border-purple-400/15">
          <ChoreChaosLogo />
        </div>

        {/* Active Room Switcher */}
        <div className="px-4 pt-4">
          <button
            type="button"
            onClick={() => setShowRoomModal(true)}
            className="w-full rounded-2xl bg-[#2B1059]/90 hover:bg-[#35156E] border border-purple-400/20 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-purple-300/75">Active Room</div>
              <div className="text-sm font-bold text-white truncate">{room?.roomName || 'Select Room'}</div>
            </div>
            <ChevronDown className="h-4 w-4 text-purple-200 shrink-0" />
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#8B35FF] to-[#6D28D9] text-white shadow-lg shadow-[#8B35FF]/30'
                    : 'text-purple-200/80 hover:text-white hover:bg-white/5'
                }`}
              >
                <span className="flex items-center gap-3">
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge ? (
                  <span className="font-mono text-xs font-bold text-[#FFB02E] tabular-nums">{item.badge}</span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-purple-400/15 space-y-2">
          <button
            type="button"
            onClick={onToggleSound}
            className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-semibold text-purple-200/80 hover:text-white hover:bg-white/5 transition-colors"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4 text-emerald-400" /> : <VolumeX className="h-4 w-4" />}
            {soundEnabled ? 'Sound FX On' : 'Sound FX Muted'}
          </button>
          <button
            type="button"
            onClick={() => logOut()}
            className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-semibold text-purple-200/75 hover:text-rose-200 hover:bg-rose-500/10 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-6">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-30 h-14 border-b border-purple-400/15 bg-[#1B0638]/85 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 lg:hidden">
            <ChoreChaosLogo compact />
            <button
              type="button"
              onClick={() => setShowRoomModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white truncate max-w-[155px]"
            >
              <span className="truncate">{room?.roomName || 'Room'}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-purple-200" />
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-3 text-xs text-purple-200/80">
            <span>{room ? `${room.roomName} · Code ${room.inviteCode}` : 'No room active'}</span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Coin Balance */}
            <button
              type="button"
              onClick={() => onNavigate('rewards')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2E125E] border border-[#FFB02E]/35 px-3 py-1.5 text-xs font-bold text-white tabular-nums hover:border-[#FFB02E] transition-colors whitespace-nowrap"
            >
              <Coins className="h-4 w-4 text-[#FFB02E]" />
              {profile.coins}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifications((v) => !v)}
                aria-label="Toggle notifications"
                className="relative h-10 w-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-purple-100 transition-colors"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#FF3D8B] text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] chaos-card rounded-2xl p-4 z-50">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-display font-bold text-sm">Notifications</span>
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      className="text-xs text-purple-200/70 hover:text-white"
                    >
                      Close
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-purple-200/70 py-4 text-center">No notifications yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markNotificationRead(profile.uid, n.id)}
                          className={`w-full text-left rounded-xl p-2.5 border transition-colors ${
                            n.isRead
                              ? 'bg-black/20 border-purple-400/10 text-purple-200/70'
                              : 'bg-[#8B35FF]/20 border-[#8B35FF]/40 text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold">{n.title}</span>
                            {!n.isRead && <span className="text-[10px] font-semibold text-[#FF8A24]">New</span>}
                          </div>
                          <p className="text-[11px] mt-1 leading-snug">{n.message}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Profile Avatar */}
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              aria-label="Open player profile"
              className="rounded-xl hover:opacity-90 transition-opacity"
            >
              <AvatarBadge
                avatarId={profile.avatar}
                size="xs"
                frameId={profile.profileFrame}
                hatId={profile.characterHat}
              />
            </button>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-5 sm:py-6">{children}</main>
      </div>

      {/* Mobile Bottom Navigation Bar (compact height <= 15% viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#180534]/95 backdrop-blur-md border-t border-purple-400/20 grid grid-cols-5 items-center px-1"
      >
        {mobileNavItems.map((item) => {
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`relative flex flex-col items-center justify-center min-h-[44px] py-1 transition-colors ${
                active ? 'text-[#FF8A24]' : 'text-purple-200/75 hover:text-white'
              }`}
            >
              <item.icon className="h-5 w-5" />
              <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">{item.label}</span>
              {item.badge ? (
                <span className="absolute top-1 right-3 h-4 min-w-[16px] px-1 rounded-full bg-[#FF3D8B] text-[9px] font-bold text-white flex items-center justify-center tabular-nums">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Room Switcher / Create / Join Modal */}
      {showRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="chaos-card w-full max-w-md rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold">Multiplayer Rooms</h3>
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="text-xs font-semibold text-purple-200 hover:text-white px-2.5 py-1 rounded-lg bg-white/5"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#160530]/90 border border-purple-400/20">
              <button
                type="button"
                onClick={() => setRoomModalTab('switch')}
                className={`py-2 rounded-lg text-xs font-semibold ${
                  roomModalTab === 'switch' ? 'bg-[#8B35FF] text-white' : 'text-purple-200'
                }`}
              >
                My Rooms
              </button>
              <button
                type="button"
                onClick={() => setRoomModalTab('create')}
                className={`py-2 rounded-lg text-xs font-semibold ${
                  roomModalTab === 'create' ? 'bg-[#8B35FF] text-white' : 'text-purple-200'
                }`}
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setRoomModalTab('join')}
                className={`py-2 rounded-lg text-xs font-semibold ${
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
                      className={`w-full rounded-xl p-3 flex items-center justify-between border text-left transition-colors ${
                        isCurrent
                          ? 'bg-[#8B35FF]/25 border-[#FF8A24]'
                          : 'bg-[#160530]/70 border-purple-400/20 hover:border-purple-300/40'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold text-white">{jr.roomName}</div>
                        <div className="text-xs text-purple-200/75 font-mono">
                          Code: {jr.inviteCode} · {jr.role}
                        </div>
                      </div>
                      {isCurrent && <Check className="h-4 w-4 text-[#FF8A24]" />}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => onNavigate('leaderboard')}
                  className="w-full text-xs text-purple-200/80 hover:text-white pt-2 text-center lg:hidden"
                >
                  View Leaderboard & Rankings
                </button>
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
                  className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF8A24]"
                />
                <button
                  type="button"
                  disabled={busy || !newRoomName.trim()}
                  onClick={handleCreateRoom}
                  className="btn-chaos-orange w-full rounded-xl py-2.5 text-sm font-bold text-white inline-flex items-center justify-center gap-2 disabled:opacity-50"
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
                  className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 px-4 py-2.5 text-sm font-mono uppercase tracking-widest text-white focus:outline-none focus:border-[#FF8A24]"
                />
                <button
                  type="button"
                  disabled={busy || joinCode.trim().length < 4}
                  onClick={handleJoinRoom}
                  className="btn-chaos-purple w-full rounded-xl py-2.5 text-sm font-bold text-white inline-flex items-center justify-center gap-2 disabled:opacity-50"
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
