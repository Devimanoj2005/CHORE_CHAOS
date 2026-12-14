import { useEffect, useState } from 'react';
import { Trophy, Crown, Medal } from 'lucide-react';
import { getLevelTitle } from '../data/gameCatalog';
import { fetchGlobalLeaderboard } from '../services/gameService';
import type { PlayerProfile, Room, RoomMember } from '../types/game';
import { AvatarBadge } from './Artwork';

interface LeaderboardViewProps {
  profile: PlayerProfile;
  room: Room | null;
  members: RoomMember[];
}

export function LeaderboardView({ profile, room, members }: LeaderboardViewProps) {
  const [scope, setScope] = useState<'daily' | 'weekly' | 'room' | 'global'>('room');
  const [globalPlayers, setGlobalPlayers] = useState<PlayerProfile[]>([]);
  const [loadingGlobal, setLoadingGlobal] = useState(false);

  useEffect(() => {
    if (scope === 'global' && globalPlayers.length === 0) {
      setLoadingGlobal(true);
      fetchGlobalLeaderboard()
        .then(setGlobalPlayers)
        .finally(() => setLoadingGlobal(false));
    }
  }, [scope, globalPlayers.length]);

  const sortedMembers = [...members].sort((a, b) => {
    if (scope === 'daily') return b.dailyXp - a.dailyXp;
    if (scope === 'weekly') return b.weeklyXp - a.weeklyXp;
    return b.roomXp - a.roomXp;
  });

  const rows =
    scope === 'global'
      ? globalPlayers.map((p) => ({
          uid: p.uid,
          username: p.username,
          avatar: p.avatar,
          level: p.level,
          xp: p.xp,
          subtext: `${getLevelTitle(p.level)} · ${p.questsCompleted} quests`,
        }))
      : sortedMembers.map((m) => ({
          uid: m.uid,
          username: m.username,
          avatar: m.avatar,
          level: m.level,
          xp: scope === 'daily' ? m.dailyXp : scope === 'weekly' ? m.weeklyXp : m.roomXp,
          subtext: `${getLevelTitle(m.level)} · ${m.role}`,
        }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Leaderboard</h1>
          <p className="text-xs sm:text-sm text-purple-200/75">
            Live rankings across {room?.roomName || 'your room'} and the global Chore Chaos realm.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-[#160530]/90 border border-purple-400/20">
          {[
            { id: 'daily', label: 'Daily' },
            { id: 'weekly', label: 'Weekly' },
            { id: 'room', label: 'All-Time Room' },
            { id: 'global', label: 'Global' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setScope(t.id as typeof scope)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                scope === t.id ? 'bg-[#8B35FF] text-white' : 'text-purple-200 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top 3 Podium */}
      {rows.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {rows.slice(0, 3).map((player, idx) => (
            <div
              key={player.uid}
              className={`chaos-card rounded-3xl p-5 text-center space-y-3 ${
                idx === 0 ? 'border-[#FFB02E]/60' : ''
              }`}
            >
              <div className="inline-flex items-center justify-center h-9 w-9 rounded-xl bg-white/10 mx-auto">
                {idx === 0 ? (
                  <Crown className="h-5 w-5 text-[#FFB02E]" />
                ) : idx === 1 ? (
                  <Medal className="h-5 w-5 text-slate-300" />
                ) : (
                  <Trophy className="h-5 w-5 text-[#FF8A24]" />
                )}
              </div>
              <div className="flex justify-center">
                <AvatarBadge avatarId={player.avatar} size="md" />
              </div>
              <div>
                <div className="font-display font-bold text-base text-white">
                  #{idx + 1} {player.username}
                </div>
                <div className="text-xs text-purple-200/75">Lv. {player.level} · {player.subtext}</div>
              </div>
              <div className="font-mono text-lg font-bold text-[#FFB02E] tabular-nums">{player.xp} XP</div>
            </div>
          ))}
        </div>
      )}

      {/* Full Table */}
      <div className="chaos-card rounded-3xl p-5">
        {loadingGlobal ? (
          <p className="text-xs text-purple-200/75 py-8 text-center">Loading global rankings...</p>
        ) : rows.length === 0 ? (
          <p className="text-xs text-purple-200/75 py-8 text-center">No rankings yet—complete a quest to claim #1!</p>
        ) : (
          <div className="space-y-2">
            {rows.map((row, idx) => {
              const isMe = row.uid === profile.uid;
              return (
                <div
                  key={row.uid}
                  className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-4 border ${
                    isMe
                      ? 'bg-[#8B35FF]/25 border-[#FF8A24]/50'
                      : 'bg-[#160530]/70 border-purple-400/15'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-sm font-bold text-purple-200 w-7 tabular-nums">#{idx + 1}</span>
                    <AvatarBadge avatarId={row.avatar} size="xs" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {row.username} {isMe ? '(You)' : ''}
                      </div>
                      <div className="text-[11px] text-purple-200/70 truncate">{row.subtext}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-bold text-[#FFB02E] tabular-nums">{row.xp} XP</div>
                    <div className="text-[11px] text-purple-200/70 tabular-nums">Lv. {row.level}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
