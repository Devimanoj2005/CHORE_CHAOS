import { useState, type FormEvent } from 'react';
import {
  Copy,
  Check,
  Send,
  Flame,
  Trophy,
  Laugh,
  Sparkles,
  UserMinus,
  Shield,
  MessageSquareWarning,
  Users,
  Settings,
} from 'lucide-react';
import { GAME_MODES } from '../data/gameCatalog';
import {
  reactToMessage,
  removeRoomMember,
  sendChatMessage,
  sendRoastBlast,
  updateMemberRole,
  updateRoomSettings,
} from '../services/gameService';
import type { GameMode, PlayerProfile, Room, RoomMember, RoomMessage } from '../types/game';
import { AvatarBadge } from './Artwork';

interface LobbyViewProps {
  profile: PlayerProfile;
  room: Room | null;
  members: RoomMember[];
  messages: RoomMessage[];
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function LobbyView({ profile, room, members, messages, onNotify }: LobbyViewProps) {
  const [chatText, setChatText] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [roastTarget, setRoastTarget] = useState('');

  if (!room) {
    return (
      <div className="chaos-card rounded-3xl p-8 text-center">
        <p className="text-sm text-purple-200/80">Create or join a room to unlock the multiplayer lobby.</p>
      </div>
    );
  }

  const isOwner = room.ownerId === profile.uid;
  const inviteLink = `${window.location.origin}/?invite=${room.inviteCode}`;
  const onlineCount = members.filter((m) => m.onlineStatus === 'online').length;
  const teamPct = Math.min(100, Math.round((room.teamGoalProgress / Math.max(1, room.teamGoalTarget)) * 100));

  const copyText = async (text: string, which: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'code') {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      }
      onNotify(which === 'code' ? 'Invite code copied!' : 'Invite link copied!', 'success');
    } catch {
      onNotify('Copy failed—select and copy manually.', 'error');
    }
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    const text = chatText.trim();
    setChatText('');
    try {
      await sendChatMessage(room.id, profile, text, 'chat');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Message failed.', 'error');
    }
  };

  const handleRoast = async () => {
    const target =
      roastTarget ||
      members.find((m) => m.uid !== profile.uid)?.username ||
      profile.username;
    try {
      await sendRoastBlast(room.id, profile, target);
      onNotify(`Sent a playful roast to ${target}!`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not send roast.', 'error');
    }
  };

  const handleModeChange = async (mode: GameMode) => {
    if (!isOwner) return;
    try {
      await updateRoomSettings(room.id, { gameMode: mode });
      onNotify(`Switched room mode to ${GAME_MODES.find((g) => g.id === mode)?.name}!`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Could not update game mode.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Room Banner + Invite Controls */}
      <div className="chaos-card rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#FFB02E]">
            <Users className="h-4 w-4" />
            <span>
              Multiplayer Lobby · {onlineCount} Online · {room.memberCount}/{room.maxMembers} Players
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">{room.roomName}</h1>
          <p className="text-xs text-purple-200/75 mt-1">
            Active Mode: <span className="font-semibold text-white">{GAME_MODES.find((g) => g.id === room.gameMode)?.name}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => copyText(room.inviteCode, 'code')}
            className="rounded-xl bg-[#160530]/90 border border-[#FF8A24]/40 px-4 py-2.5 text-xs font-mono font-bold text-white inline-flex items-center gap-2 hover:border-[#FF8A24]"
          >
            Code: {room.inviteCode}
            {copiedCode ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4 text-[#FF8A24]" />}
          </button>

          <button
            type="button"
            onClick={() => copyText(inviteLink, 'link')}
            className="btn-chaos-purple rounded-xl px-4 py-2.5 text-xs font-bold text-white inline-flex items-center gap-2 whitespace-nowrap"
          >
            {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            Copy Invite Link
          </button>

          {isOwner && (
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className="rounded-xl bg-white/10 hover:bg-white/15 px-3.5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Settings className="h-4 w-4" />
              Settings
            </button>
          )}
        </div>
      </div>

      {/* Owner Game Mode & Room Settings */}
      {isOwner && showSettings && (
        <div className="chaos-card rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-bold">Room Owner Controls</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {GAME_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleModeChange(m.id)}
                className={`rounded-2xl p-3.5 text-left border transition-colors ${
                  room.gameMode === m.id
                    ? 'bg-[#8B35FF]/30 border-[#FF8A24]'
                    : 'bg-[#160530]/70 border-purple-400/20 hover:border-purple-300/40'
                }`}
              >
                <div className="text-xs font-bold text-white">{m.name}</div>
                <div className="text-[11px] text-purple-200/75 mt-1">{m.shortDesc}</div>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <label className="flex items-center gap-2 text-xs font-semibold">
              Team Goal Target:
              <input
                type="number"
                min={3}
                max={100}
                defaultValue={room.teamGoalTarget}
                onBlur={(e) => updateRoomSettings(room.id, { teamGoalTarget: Number(e.target.value) || 10 })}
                className="w-20 rounded-lg bg-[#160530] border border-purple-400/25 px-2.5 py-1 text-xs tabular-nums"
              />
            </label>
            <button
              type="button"
              onClick={() => updateRoomSettings(room.id, { roastModeEnabled: !room.roastModeEnabled })}
              className="rounded-xl bg-white/10 px-3.5 py-1.5 text-xs font-semibold"
            >
              Roast Mode: {room.roastModeEnabled ? 'Enabled' : 'Paused'}
            </button>
          </div>
        </div>
      )}

      {/* Team Challenge Progress Strip */}
      <div className="chaos-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="font-display font-bold text-sm text-white">Team Challenge Progress</div>
          <div className="text-xs text-purple-200/75">
            Squad goal: Complete {room.teamGoalTarget} chores together
          </div>
        </div>
        <div className="flex-1 max-w-md space-y-1.5">
          <div className="flex justify-between text-xs font-mono font-bold tabular-nums">
            <span>{room.teamGoalProgress} completed</span>
            <span className="text-[#FFB02E]">{teamPct}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#15042C] overflow-hidden">
            <div className="h-full xp-bar-fill rounded-full" style={{ width: `${teamPct}%` }} />
          </div>
        </div>
      </div>

      {/* Main Split: Squad Roster + Live Group Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Squad Roster */}
        <div className="lg:col-span-5 chaos-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Squad Members</h2>
            <span className="text-xs text-purple-200/70 tabular-nums">{members.length} joined</span>
          </div>

          <div className="space-y-2.5">
            {members.map((m) => {
              const isMe = m.uid === profile.uid;
              return (
                <div
                  key={m.uid}
                  className="chaos-card-subtle rounded-2xl p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarBadge avatarId={m.avatar} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {m.username} {isMe ? '(You)' : ''}
                      </div>
                      <div className="text-[11px] text-purple-200/75 truncate tabular-nums">
                        Lv. {m.level} · {m.role} · {m.roomXp} XP ·{' '}
                        <span className={m.onlineStatus === 'online' ? 'text-emerald-400' : 'text-purple-300/50'}>
                          {m.onlineStatus === 'online' ? 'Online' : 'Offline'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {isOwner && !isMe && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title={m.role === 'moderator' ? 'Set as Member' : 'Promote to Moderator'}
                        onClick={() => updateMemberRole(room.id, m.uid, m.role === 'moderator' ? 'member' : 'moderator')}
                        className="h-8 w-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-purple-200"
                      >
                        <Shield className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Remove from room"
                        onClick={() => removeRoomMember(room.id, m.uid)}
                        className="h-8 w-8 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 flex items-center justify-center text-rose-300"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Group Chat */}
        <div className="lg:col-span-7 chaos-card rounded-3xl p-5 flex flex-col h-[500px]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-purple-400/15">
            <h2 className="font-display text-lg font-bold">Real-Time Squad Chat</h2>
            {room.roastModeEnabled && (
              <div className="flex items-center gap-2">
                {members.length > 1 && (
                  <select
                    value={roastTarget}
                    onChange={(e) => setRoastTarget(e.target.value)}
                    className="rounded-lg bg-[#160530] border border-purple-400/25 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="">Pick teammate...</option>
                    {members
                      .filter((m) => m.uid !== profile.uid)
                      .map((m) => (
                        <option key={m.uid} value={m.username}>
                          {m.username}
                        </option>
                      ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={handleRoast}
                  className="rounded-xl bg-[#FF8A24]/20 hover:bg-[#FF8A24]/30 border border-[#FF8A24]/40 px-3 py-1.5 text-xs font-bold text-[#FFB02E] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <MessageSquareWarning className="h-3.5 w-3.5" />
                  Roast
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-purple-200/60 text-xs">
                <Sparkles className="h-6 w-6 text-[#FF8A24] mb-2" />
                No messages yet. Rally your squad or drop a playful roast!
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === profile.uid;
                return (
                  <div
                    key={msg.id}
                    className={`rounded-2xl p-3 max-w-[88%] ${
                      msg.type === 'roast'
                        ? 'bg-[#FF8A24]/15 border border-[#FF8A24]/35'
                        : isMine
                        ? 'ml-auto bg-[#8B35FF]/35 border border-[#8B35FF]/50'
                        : 'bg-[#160530]/85 border border-purple-400/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <span className="text-xs font-bold text-[#FFB02E]">{msg.senderName}</span>
                    </div>
                    <p className="text-sm text-white leading-snug break-words">{msg.message}</p>
                    <div className="flex items-center gap-2 mt-2">
                      {(
                        [
                          { field: 'fireCount', icon: Flame, count: msg.fireCount, label: 'Fire' },
                          { field: 'trophyCount', icon: Trophy, count: msg.trophyCount, label: 'Trophy' },
                          { field: 'laughCount', icon: Laugh, count: msg.laughCount, label: 'Laugh' },
                        ] as const
                      ).map((rx) => (
                        <button
                          key={rx.field}
                          type="button"
                          onClick={() => reactToMessage(room.id, msg.id, rx.field)}
                          className="inline-flex items-center gap-1 rounded-lg bg-white/5 hover:bg-white/15 px-2 py-0.5 text-[11px] text-purple-100 tabular-nums transition-colors"
                        >
                          <rx.icon className="h-3 w-3 text-[#FFB02E]" />
                          {rx.count}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSendChat} className="pt-3 border-t border-purple-400/15 flex gap-2">
            <input
              type="text"
              maxLength={500}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Send a message, cheer, or chore challenge..."
              className="flex-1 rounded-xl bg-[#160530]/90 border border-purple-400/25 px-4 py-2.5 text-sm text-white placeholder:text-purple-300/40 focus:outline-none focus:border-[#FF8A24]"
            />
            <button
              type="submit"
              disabled={!chatText.trim()}
              className="btn-chaos-orange rounded-xl px-4 py-2.5 text-sm font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
