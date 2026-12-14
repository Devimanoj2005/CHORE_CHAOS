import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Sparkles } from 'lucide-react';
import { auth } from './lib/firebase';
import {
  checkDailyStreak,
  fetchUserAndProfile,
  subscribeBossContributions,
  subscribeCustomRewards,
  subscribeJoinedRooms,
  subscribeNotifications,
  subscribeProfile,
  subscribeRoom,
  subscribeRoomActivities,
  subscribeRoomBosses,
  subscribeRoomMembers,
  subscribeRoomMessages,
  subscribeRoomQuests,
  subscribeRoomSubmissions,
  subscribeTransactions,
  updateMemberPresence,
  updateUserPreferences,
} from './services/gameService';
import type {
  AppPage,
  BossBattle,
  BossContribution,
  CustomReward,
  JoinedRoomIndex,
  NotificationItem,
  PlayerProfile,
  Quest,
  QuestSubmission,
  Room,
  RoomActivity,
  RoomMember,
  RoomMessage,
  TransactionRecord,
} from './types/game';
import { setSoundPreference } from './utils/sound';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/AuthModal';
import { OnboardingFlow } from './components/OnboardingFlow';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { LobbyView } from './components/LobbyView';
import { QuestBoardView } from './components/QuestBoardView';
import { BossBattleView } from './components/BossBattleView';
import { LeaderboardView } from './components/LeaderboardView';
import { RewardsShopView } from './components/RewardsShopView';
import { ProfileView } from './components/ProfileView';
import { PlayArenaView } from './components/PlayArenaView';

function ChoreChaosApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authModal, setAuthModal] = useState<'login' | 'register' | null>(null);

  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [joinedRooms, setJoinedRooms] = useState<JoinedRoomIndex[]>([]);
  const [room, setRoom] = useState<Room | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [quests, setQuests] = useState<Quest[]>([]);
  const [submissions, setSubmissions] = useState<QuestSubmission[]>([]);
  const [bosses, setBosses] = useState<BossBattle[]>([]);
  const [contributions, setContributions] = useState<BossContribution[]>([]);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [activities, setActivities] = useState<RoomActivity[]>([]);
  const [customRewards, setCustomRewards] = useState<CustomReward[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [activePage, setActivePage] = useState<AppPage>('home');
  const [arenaLaunch, setArenaLaunch] = useState<{ mode: 'blitz' | 'speedrun'; questId: string | null }>({
    mode: 'blitz',
    questId: null,
  });
  const [roomModalTrigger, setRoomModalTrigger] = useState(0);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const openPlayArena = useCallback((mode: 'blitz' | 'speedrun' = 'blitz', questId: string | null = null) => {
    setArenaLaunch({ mode, questId });
    setActivePage('play');
  }, []);

  const inviteCodeParam =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('invite') || '' : '';

  const notify = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3600);
  }, []);

  // Auth listener & initial profile fetch
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setProfile(null);
        setProfileLoaded(false);
        return;
      }
      try {
        const { privateUser, profile: p } = await fetchUserAndProfile(u.uid);
        if (privateUser) {
          setSoundEnabled(privateUser.soundEnabled);
          setSoundPreference(privateUser.soundEnabled);
        }
        if (p) {
          setProfile(p);
          await checkDailyStreak(p);
        } else {
          setProfile(null);
        }
      } finally {
        setProfileLoaded(true);
      }
    });
    return unsub;
  }, []);

  // Live profile, joined rooms, transactions, notifications subscriptions
  useEffect(() => {
    if (!authReady || !user || !profileLoaded || !profile) return;
    const uid = user.uid;
    const unsubs = [
      subscribeProfile(uid, (p) => {
        if (p) setProfile(p);
      }),
      subscribeJoinedRooms(uid, setJoinedRooms),
      subscribeTransactions(uid, setTransactions),
      subscribeNotifications(uid, setNotifications),
    ];
    return () => unsubs.forEach((u) => u());
  }, [authReady, user?.uid, profileLoaded, Boolean(profile)]);

  // Live room subscriptions
  const activeRoomId = profile?.currentRoomId || '';
  useEffect(() => {
    if (!authReady || !user || !activeRoomId) {
      setRoom(null);
      setMembers([]);
      setQuests([]);
      setSubmissions([]);
      setBosses([]);
      setContributions([]);
      setMessages([]);
      setActivities([]);
      setCustomRewards([]);
      return;
    }

    const unsubs = [
      subscribeRoom(activeRoomId, setRoom),
      subscribeRoomMembers(activeRoomId, setMembers),
      subscribeRoomQuests(activeRoomId, setQuests),
      subscribeRoomSubmissions(activeRoomId, setSubmissions),
      subscribeRoomBosses(activeRoomId, setBosses),
      subscribeBossContributions(activeRoomId, setContributions),
      subscribeRoomMessages(activeRoomId, setMessages),
      subscribeRoomActivities(activeRoomId, setActivities),
      subscribeCustomRewards(activeRoomId, setCustomRewards),
    ];

    return () => unsubs.forEach((u) => u());
  }, [authReady, user?.uid, activeRoomId]);

  // Real-time online presence heartbeat
  useEffect(() => {
    if (!activeRoomId || !profile) return;
    void updateMemberPresence(activeRoomId, profile, 'online');
    const interval = window.setInterval(() => {
      void updateMemberPresence(activeRoomId, profile, 'online');
    }, 45000);
    return () => {
      window.clearInterval(interval);
    };
  }, [activeRoomId, profile?.uid, profile?.level, profile?.username]);

  const handleToggleSound = async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setSoundPreference(next);
    if (user) {
      await updateUserPreferences(user.uid, { soundEnabled: next });
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen chaos-bg flex items-center justify-center">
        <div className="text-center space-y-3">
          <Sparkles className="h-9 w-9 text-[#FF8A24] mx-auto animate-spin" />
          <p className="font-display text-lg font-bold text-white">Loading Chore Chaos...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LandingPage onOpenAuth={(m) => setAuthModal(m)} inviteCode={inviteCodeParam} />
        {authModal && <AuthModal initialMode={authModal} onClose={() => setAuthModal(null)} />}
      </>
    );
  }

  if (!profileLoaded) {
    return (
      <div className="min-h-screen chaos-bg flex items-center justify-center">
        <p className="font-display text-lg font-bold text-white">Summoning your hero profile...</p>
      </div>
    );
  }

  if (!profile || !profile.currentRoomId) {
    return (
      <OnboardingFlow
        user={user}
        existingProfile={profile}
        initialInviteCode={inviteCodeParam}
        onComplete={(updated) => setProfile(updated)}
      />
    );
  }

  const activeBoss = bosses.find((b) => b.status === 'active') || null;
  const pendingForOthersCount = submissions.filter(
    (s) => s.userId !== profile.uid || (room && room.memberCount <= 1),
  ).length;

  return (
    <>
      <AppShell
        activePage={activePage}
        onNavigate={setActivePage}
        profile={profile}
        room={room}
        joinedRooms={joinedRooms}
        notifications={notifications}
        pendingApprovalsCount={pendingForOthersCount}
        hasActiveBoss={Boolean(activeBoss)}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onNotify={notify}
        roomModalTrigger={roomModalTrigger}
      >
        {activePage === 'home' && (
          <DashboardView
            profile={profile}
            room={room}
            members={members}
            quests={quests}
            activeBoss={activeBoss}
            activities={activities}
            pendingApprovalsCount={pendingForOthersCount}
            onNavigate={setActivePage}
            onPlay={() => openPlayArena('blitz', null)}
            onStartQuestRun={(qId) => openPlayArena('speedrun', qId)}
            onOpenRooms={() => setRoomModalTrigger((n) => n + 1)}
            onNotify={notify}
          />
        )}
        {activePage === 'play' && (
          <PlayArenaView
            profile={profile}
            room={room}
            quests={quests}
            activeBoss={activeBoss}
            initialMode={arenaLaunch.mode}
            initialQuestId={arenaLaunch.questId}
            onNavigate={setActivePage}
            onNotify={notify}
          />
        )}
        {activePage === 'lobby' && (
          <LobbyView
            profile={profile}
            room={room}
            members={members}
            messages={messages}
            onNotify={notify}
          />
        )}
        {activePage === 'quests' && (
          <QuestBoardView
            profile={profile}
            room={room}
            members={members}
            quests={quests}
            submissions={submissions}
            activeBoss={activeBoss}
            onStartQuestRun={(qId) => openPlayArena('speedrun', qId)}
            onNotify={notify}
          />
        )}
        {activePage === 'battle' && (
          <BossBattleView
            profile={profile}
            room={room}
            bosses={bosses}
            contributions={contributions}
            quests={quests}
            onNavigate={setActivePage}
            onPlayBlitz={() => openPlayArena('blitz', null)}
            onNotify={notify}
          />
        )}
        {activePage === 'leaderboard' && (
          <LeaderboardView profile={profile} room={room} members={members} />
        )}
        {activePage === 'rewards' && (
          <RewardsShopView
            profile={profile}
            room={room}
            customRewards={customRewards}
            onNotify={notify}
          />
        )}
        {activePage === 'profile' && (
          <ProfileView profile={profile} transactions={transactions} onNotify={notify} />
        )}
      </AppShell>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold shadow-2xl border backdrop-blur-md ${
            toast.tone === 'error'
              ? 'bg-rose-950/95 border-rose-400/50 text-rose-100'
              : 'bg-[#2B1059]/95 border-[#FF8A24]/60 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ChoreChaosApp />
    </ErrorBoundary>
  );
}
