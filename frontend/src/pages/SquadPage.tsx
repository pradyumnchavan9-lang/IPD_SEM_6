import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  Users, 
  MessageSquare, 
  Lock, 
  BarChart3,
  Sparkles,
  MapPin,
  Calendar,
  Clock,
  UserPlus,
  Search,
  CheckCircle2,
  ArrowRight,
  ExternalLink
} from 'lucide-react';
import { bookingsApi, matchmakingApi, usersApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { chatService } from '../services/chatService';
import Button from '../components/ui/Button';
import NeoCard from '../components/ui/NeoCard';
import ReviewModal from '../components/ReviewModal';
import { clsx } from 'clsx';

// --- Sub-components ---

// 1. AI Recommendations Card
const AIPlayerCard: React.FC<{ player: any; onInvite: (id: string) => void; onMessage: (id: string) => void; isInvited: boolean }> = ({ player, onInvite, onMessage, isInvited }) => (
  <div className="bg-white neo-border p-4 mb-4 group transition-all hover:bg-neo-yellow/5">
    <div className="flex justify-between items-start mb-3">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 bg-black neo-border flex-shrink-0 flex items-center justify-center text-neo-yellow font-black text-xl">
          {player.name?.[0] || 'U'}
        </div>
        <div>
          <h4 className="font-black text-black uppercase tracking-tighter leading-none whitespace-normal">
            {player.name}
          </h4>
        </div>
      </div>
    </div>
    
    <div className="grid grid-cols-2 gap-2 mb-4">
      <div className="bg-slate-50 p-2 neo-border border-slate-200">
        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Skill Score</p>
        <p className="font-black text-sm">{player.skill_score || 0}</p>
      </div>
      <div className="bg-slate-50 p-2 neo-border border-neo-yellow/30 bg-neo-yellow/5">
        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Match Score</p>
        <p className="font-black text-sm text-neo-yellow-dark [text-shadow:0.5px_0.5px_0px_#000]">
          {player.confidence_score}%
        </p>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-2">
      <Button 
        variant="outline" 
        size="sm" 
        className={clsx(
          "w-full gap-2 py-2 h-auto text-[10px] border-black text-black",
          isInvited ? "bg-slate-400" : "bg-neo-yellow"
        )}
        onClick={() => onInvite(player.id)}
        disabled={isInvited}
      >
        <UserPlus size={12} /> {isInvited ? 'SENT' : 'Invite'}
      </Button>
      <Button 
        variant="outline" 
        size="sm" 
        className="w-full gap-2 py-2 h-auto text-[10px] bg-black text-white"
        onClick={() => onMessage(player.id)}
      >
        <MessageSquare size={12} /> Chat
      </Button>
    </div>
  </div>
);

// 2. DQN Team Formation Manager
const TeamFormation: React.FC<{ bookingId: string; isCaptain: boolean; participants: any[] }> = ({ bookingId, isCaptain, participants }) => {
  const [formation, setFormation] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchFormation = async () => {
    setIsLoading(true);
    try {
      const { data } = await matchmakingApi.getFormation(bookingId);
      setFormation(data);
    } catch (err) {
      console.error('Failed to fetch DQN formation:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {formation ? (
        <div className="space-y-6">
          <div className="bg-black neo-border p-4 flex justify-between items-center text-white">
            <h3 className="font-black uppercase tracking-tighter text-sm">Optimal Squad Split</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Team A */}
            <div className="bg-white neo-border p-4 shadow-[4px_4px_0_0_#22c55e]">
              <h4 className="font-black uppercase text-xs mb-3 text-emerald-600 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500" /> TEAM A (BEYOND)
              </h4>
              <div className="space-y-2">
                {formation.teamA.map((p: any) => (
                  <div key={p.id} className="flex justify-between items-center p-2 bg-slate-50 neo-border border-slate-200">
                    <span className="text-[11px] font-black uppercase text-black truncate">{p.name}</span>
                    <span className="text-[10px] font-bold text-slate-400">SKILL: {p.skill_score}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Team B */}
            <div className="bg-white neo-border p-4 shadow-[4px_4px_0_0_#3b82f6]">
              <h4 className="font-black uppercase text-xs mb-3 text-blue-600 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-500" /> TEAM B (ALTITUDE)
              </h4>
              <div className="space-y-2">
                {formation.teamB.map((p: any) => (
                  <div key={p.id} className="flex justify-between items-center p-2 bg-slate-50 neo-border border-slate-200">
                    <span className="text-[11px] font-black uppercase text-black truncate">{p.name}</span>
                    <span className="text-[10px] font-bold text-slate-400">SKILL: {p.skill_score}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          
          {isCaptain && (
            <Button size="sm" variant="outline" className="w-full text-[10px]" onClick={fetchFormation} disabled={isLoading}>
              {isLoading ? 'Recalculating...' : 'Refresh Formation'}
            </Button>
          )}
        </div>
      ) : (
        <div className="bg-white neo-border p-8 text-center border-dashed">
          <Sparkles className="mx-auto text-neo-yellow mb-2" size={24} />
          <p className="text-slate-400 font-black uppercase text-xs mb-4">DQN Model can suggest optimal team splits.</p>
          <Button size="sm" onClick={fetchFormation} disabled={isLoading || participants.length < 2}>
            {isLoading ? 'Analyzing...' : 'Generate AI Formation'}
          </Button>
          {participants.length < 2 && (
             <p className="text-[8px] font-bold text-rose-400 mt-2 uppercase">Need at least 2 players</p>
          )}
        </div>
      )}
    </div>
  );
};

// 3. Player Search
const PlayerSearch: React.FC<{ onInvite: (id: string) => void; invitedIds: Set<string> }> = ({ onInvite, invitedIds }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  const search = async () => {
    if (query.length < 2) return;
    setSearching(true);
    try {
      const { data } = await usersApi.search(query);
      setResults(data);
    } catch (err) {
      console.error(err);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="bg-white neo-border p-4 mb-6">
      <h3 className="font-black uppercase text-xs mb-3 flex items-center gap-2">
        <Search size={14} /> Search Players
      </h3>
      <div className="flex gap-2">
        <input 
          type="text" 
          value={query} 
          onChange={e => setQuery(e.target.value)}
          placeholder="Enter name or email..."
          className="flex-1 neo-border px-3 py-2 text-xs font-bold outline-none"
        />
        <Button size="sm" onClick={search} disabled={searching} className="px-4">
          <ArrowRight size={16} />
        </Button>
      </div>
      {results.length > 0 && (
        <div className="mt-4 space-y-2 max-h-48 overflow-y-auto pr-2">
          {results.map(r => (
            <div key={r.id} className="flex items-center justify-between p-2 bg-slate-50 neo-border border-slate-200">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-black text-neo-yellow flex items-center justify-center font-black text-[10px]">
                  {r.name?.[0] || 'U'}
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-black">{r.name}</p>
                  <p className="text-[8px] font-medium text-slate-400">{r.address || r.city || 'Location Hidden'}</p>
                </div>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                className={clsx(
                  "h-7 px-2 text-[8px] border-none shadow-none text-white",
                  invitedIds.has(r.id) ? "bg-slate-400" : "bg-emerald-400"
                )}
                onClick={() => onInvite(r.id)}
                disabled={invitedIds.has(r.id)}
              >
                {invitedIds.has(r.id) ? 'SENT' : 'INVITE'}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
const DecisionTimeline: React.FC<{ status: string }> = ({ status }) => {
  const steps = [
    { id: 'scouting', label: 'Scouting', icon: Search },
    { id: 'decision', label: 'Decision', icon: BarChart3 },
    { id: 'payment', label: 'Payment', icon: CheckCircle2 },
    { id: 'locked', label: 'Locked', icon: Lock },
    { id: 'finished', label: 'Finished', icon: Sparkles },
  ];

  const currentIdx = steps.findIndex(s => s.id === status);
  const effectiveIdx = currentIdx === -1 ? 0 : currentIdx;

  return (
    <div className="bg-white neo-border neo-shadow p-6 mb-8">
      <div className="flex justify-between relative">
        {/* Progress Line */}
        <div className="absolute top-1/2 left-0 w-full h-1 bg-slate-100 -translate-y-1/2" />
        <div 
          className="absolute top-1/2 left-0 h-1 bg-neo-yellow -translate-y-1/2 transition-all duration-1000" 
          style={{ width: `${(effectiveIdx / (steps.length - 1)) * 100}%` }}
        />
        
        {steps.map((step, i) => {
          const Icon = step.icon;
          const isPast = i < effectiveIdx;
          const isActive = i === effectiveIdx;
          return (
            <div key={step.id} className="relative z-10 flex flex-col items-center">
              <div className={clsx(
                "w-12 h-12 neo-border flex items-center justify-center transition-all duration-500",
                isPast ? "bg-black text-neo-yellow" : isActive ? "bg-neo-yellow text-black neo-shadow-lg scale-110" : "bg-white text-slate-300"
              )}>
                <Icon size={20} className={isActive ? "animate-pulse" : ""} />
              </div>
              <span className={clsx(
                "mt-2 text-[10px] font-black uppercase tracking-tighter",
                isActive ? "text-black" : "text-slate-400"
              )}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// 3. Squad Chat Panel
const SquadChat: React.FC<{ roomId: string; userId: string }> = ({ roomId, userId }) => {
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const chatRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Attempt to load history if endpoint exists
    fetch(`/api/chat/rooms/${roomId}/messages`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('accessToken')}` }
    })
      .then(r => r.json())
      .then(d => {
         if(Array.isArray(d)) setMessages(d.reverse());
      })
      .catch(console.error);

    const onMessage = (msg: any) => {
      if (msg.room_id === roomId && !msg.message.startsWith('POLL:')) {
        setMessages(prev => [...prev, msg]);
      }
    };
    chatService.on('message', onMessage);
    return () => chatService.off('message', onMessage);
  }, [roomId]);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [messages]);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    chatService.sendMessage(roomId, userId, newMessage.trim());
    setNewMessage('');
  };

  return (
    <div className="bg-white neo-border neo-shadow flex flex-col h-[400px]">
      <div className="bg-black text-neo-yellow p-4 neo-border-b font-black uppercase tracking-tighter flex items-center justify-between">
        <span>Squad Talk</span>
        <MessageSquare size={18} />
      </div>
      <div className="flex-1 p-4 overflow-y-auto space-y-4" ref={chatRef}>
        {messages.map((m, i) => {
           const isMe = m.user_id === userId;
           return (
             <div key={i} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
               <span className="text-[10px] font-black text-slate-400 uppercase mb-1">{isMe ? 'You' : m.user_name || 'Member'}</span>
               <div className={`px-4 py-2 neo-border font-bold text-sm ${isMe ? 'bg-neo-yellow text-black' : 'bg-slate-100 text-black'}`}>
                 {m.message}
               </div>
             </div>
           )
        })}
      </div>
      <form onSubmit={send} className="flex p-2 bg-slate-50 border-t-2 border-black">
        <input 
          type="text" 
          value={newMessage} 
          onChange={e => setNewMessage(e.target.value)} 
          placeholder="Say something..." 
          className="flex-1 bg-transparent px-3 py-2 outline-none font-bold placeholder:text-slate-400"
        />
        <button type="submit" className="bg-neo-yellow px-4 neo-border hover:bg-black hover:text-neo-yellow transition-colors font-black uppercase text-xs">
          Send
        </button>
      </form>
    </div>
  );
};

// --- Main Page ---

const SquadPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [booking, setBooking] = useState<any>(null);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMatchmaking, setIsMatchmaking] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [invitedIds, setInvitedIds] = useState<Set<string>>(new Set());
  const [showReview, setShowReview] = useState(false);

  const [searchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get('joined') === 'true') {
      setSuccessMsg('Successfully Joined Squad! ⚽');
      setTimeout(() => setSuccessMsg(null), 5000);
    }
  }, [searchParams]);

  const fetchData = async (refreshAI = false) => {
    try {
      if (!refreshAI) setIsLoading(true);
      const { data } = await bookingsApi.getDetails(id!);
      setBooking(data);
      
      // AI Fetch
      setIsMatchmaking(true);
      const { data: aiData } = await matchmakingApi.predict(id!);
      setCandidates(aiData || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
      setIsMatchmaking(false);
    }
  };

  useEffect(() => {
    fetchData();
    const roomId = `room_${id}`;
    
    // Connect chat
    chatService.connect();
    if (user?.id) chatService.joinRoom(roomId, user.id);

    // Global match completion listener
    const onMatchCompleted = (payload: any) => {
      if (payload.bookingId === id) {
        fetchData(); // Refresh local state
        setShowReview(true);
      }
    };
    
    chatService.on('MATCH_COMPLETED', onMatchCompleted);

    return () => {
      chatService.off('MATCH_COMPLETED', onMatchCompleted);
      chatService.disconnect();
    }
  }, [id, user?.id]);

  useEffect(() => {
    // Auto-prompt review if completed and not yet rated by this user
    if (booking?.status === 'completed' && booking?.is_rated === false) {
      setShowReview(true);
    }
  }, [booking]);

  const handleInvite = async (userId: string) => {
    if (invitedIds.has(userId)) return;
    try {
      await bookingsApi.sendInvite(id!, userId);
      setInvitedIds(prev => new Set(prev).add(userId));
      setSuccessMsg('Invitation Sent Successfully!');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Failed to send invite');
    }
  };

  const handleRefreshAI = () => {
    fetchData(true);
  };

  const handleMessagePlayer = async (userId: string) => {
    try {
      const room = await chatService.getOrCreate1v1(userId);
      navigate(`/chat?roomId=${room.id}`);
    } catch (err) {
      console.error(err);
      alert('Failed to open chat');
    }
  };


  const handleEndMatch = async () => {
    if (!window.confirm('Is the game completed? This will award experience to all players and open the review page.')) return;
    try {
      await bookingsApi.completeMatch(id!);
      setSuccessMsg('Match Completed! Experience Awarded! ⚽');
      setShowReview(true);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to complete match');
    }
  };

  if (isLoading) return <div className="p-20 text-center font-black uppercase animate-pulse bg-[#fafafa]">Initializing Squad Room...</div>;
  
  if (!booking) {
    if (searchParams.get('joined') === 'true') {
      return (
        <div className="p-20 text-center bg-[#fafafa] min-h-screen pt-40">
           <h2 className="text-4xl font-black text-black uppercase tracking-tighter mb-4 animate-bounce">⚽ Successfully Joined!</h2>
           <p className="text-slate-500 font-bold">Syncing your squad data... Please wait a moment.</p>
           <Button className="mt-8" onClick={() => fetchData()}>Refresh Room</Button>
        </div>
      );
    }
    return <div className="p-20 text-center font-black uppercase bg-[#fafafa] min-h-screen pt-40">Squad Room Not Found</div>;
  }

  const isCaptain = user?.id === booking.user_id;

  const getTimelineStatus = () => {
    if (booking.status === 'completed') return 'finished';
    if (booking.status === 'confirmed') return 'locked';
    if (booking.status === 'pending') return 'scouting';
    return 'decision';
  };

  return (
    <div className="min-h-screen pt-24 pb-12 bg-[#fafafa]">
      {successMsg && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 bg-emerald-400 neo-border neo-shadow px-6 py-2 font-black uppercase text-white animate-bounce">
          {successMsg}
        </div>
      )}
      
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        
        {/* Header Bar */}
        <div className="bg-black neo-border mb-8 p-6 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-neo-yellow neo-border flex items-center justify-center">
              <Users size={32} className="text-black" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-white uppercase tracking-tighter leading-none">
                {booking.turf?.name || "Squad Room"}
              </h1>
              <div className="flex items-center gap-3 mt-2">
                <span className={clsx(
                  "text-[10px] font-black px-2 py-0.5 neo-border",
                  booking.status === 'completed' ? "bg-emerald-400 text-black" : "bg-neo-yellow text-black"
                )}>
                  STATE: {booking.status.toUpperCase()}
                </span>
                <span className="text-slate-400 text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
                  <Lock size={12} /> {isCaptain ? 'ROOM CAPTAIN' : 'MEMBER'}
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center md:items-end">
            <p className="text-neo-yellow text-[10px] font-black uppercase tracking-widest mb-1">Squad Join Code</p>
            <div 
              className="bg-white neo-border px-6 py-2 text-3xl font-black tracking-[0.2em] text-black cursor-pointer hover:bg-neo-yellow/10 transition-colors group relative"
              onClick={() => {
                const code = booking.join_code || id?.slice(0, 6);
                navigator.clipboard.writeText(code);
                setSuccessMsg('Join Code Copied!');
                setTimeout(() => setSuccessMsg(null), 2000);
              }}
            >
              {booking.join_code || (id?.slice(0, 6).toUpperCase())}
              <div className="absolute -top-2 -right-2 bg-black text-neo-yellow text-[8px] px-1 hidden group-hover:block">CLICK TO COPY</div>
            </div>
          </div>
        </div>

        {/* Timeline */}
        <DecisionTimeline status={getTimelineStatus()} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left: AI Scouting Dashboard */}
          <div className="lg:col-span-3">
            <h2 className="text-2xl font-black text-black uppercase tracking-tighter mb-6 flex items-center gap-2">
              <Sparkles size={24} className="text-neo-yellow-dark" /> AI Scout
            </h2>
            <NeoCard variant="white" className="p-4 bg-slate-50 border-dashed">
              <div className="flex justify-between items-center mb-6">
                <p className="text-[10px] font-black uppercase text-slate-400">RL-Powered Matches</p>
                {isMatchmaking && <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />}
              </div>
              
              <div className="space-y-4">
                {candidates.length > 0 ? (
                  candidates.map(p => (
                    <AIPlayerCard 
                      key={p.id} 
                      player={p} 
                      onInvite={handleInvite} 
                      onMessage={handleMessagePlayer} 
                      isInvited={invitedIds.has(p.id) || booking.status === 'completed'} 
                    />
                  ))
                ) : (
                  <div className="py-12 text-center">
                    <p className="text-xs font-black text-slate-400 uppercase">No recommendations found</p>
                  </div>
                )}
              </div>
              
              {isCaptain && booking.status !== 'confirmed' && booking.status !== 'completed' && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full mt-4 bg-white"
                  onClick={handleRefreshAI}
                  disabled={isMatchmaking}
                >
                  {isMatchmaking ? 'Analyzing...' : 'Refresh AI Engine'}
                </Button>
              )}
            </NeoCard>
          </div>

          {/* Middle: Decision & Team Area */}
          <div className="lg:col-span-6 space-y-8">
            <div>
              <h2 className="text-2xl font-black text-black uppercase tracking-tighter mb-6 flex items-center gap-2">
                <BarChart3 size={24} /> Team Formation
              </h2>
              <TeamFormation bookingId={booking.id} isCaptain={isCaptain && booking.status !== 'completed'} participants={booking.participants || []} />
            </div>

            <div>
              <h2 className="text-2xl font-black text-black uppercase tracking-tighter mb-6 flex items-center gap-2">
                <Users size={24} /> Squad Roster 
                <span className="text-base text-slate-400 ml-2">({booking.participants?.length || 0} Players)</span>
              </h2>
              {isCaptain && booking.status !== 'completed' && <PlayerSearch onInvite={handleInvite} invitedIds={invitedIds} />}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Captain card */}
                <div className="bg-neo-yellow neo-border neo-shadow p-4 flex items-center gap-4">
                  <div className="w-12 h-12 bg-black neo-border flex items-center justify-center text-neo-yellow font-black">
                    C
                  </div>
                  <div>
                    <h4 className="font-black uppercase tracking-tighter text-black">{booking.captain?.name || booking.user?.name}</h4>
                  </div>
                </div>
                
                {/* Participant matching logic here */}
                {booking.participants?.map((p: any) => (
                  <div key={p.id} className="bg-white neo-border p-4 flex items-center gap-4 transition-all hover:translate-y-[-2px]">
                    <div className="w-12 h-12 bg-slate-100 neo-border flex items-center justify-center text-black font-black">
                      {p.name?.[0] || 'U'}
                    </div>
                    <div>
                      <h4 className="font-black uppercase tracking-tighter text-black">{p.name}</h4>
                    </div>
                  </div>
                ))}
                
                {/* Empty slots placeholders */}
                {[...Array(Math.max(0, 5 - (booking.participants?.length || 0)))].map((_, i) => (
                  <div key={i} className="bg-white/50 border-2 border-slate-200 border-dashed p-4 flex items-center gap-4 opacity-50">
                    <div className="w-12 h-12 border-2 border-slate-200 border-dashed animate-pulse" />
                    <div className="space-y-1">
                      <div className="h-3 w-24 bg-slate-200" />
                      <div className="h-2 w-12 bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Turf & Actions */}
          <div className="lg:col-span-3">
            <h2 className="text-2xl font-black text-black uppercase tracking-tighter mb-6 flex items-center gap-2">
              <MapPin size={24} /> Match Info
            </h2>
            <NeoCard variant="black" className="p-0 overflow-hidden mb-8">
              <div className="h-32 bg-neo-yellow flex items-center justify-center border-b-4 border-black">
                <MapPin size={48} className="text-black" />
              </div>
              <div className="p-6">
                <h3 className="text-xl font-black text-neo-yellow uppercase tracking-tighter mb-4">{booking.turf?.name}</h3>
                <div className="space-y-4">
                  {booking.slot?.start_time && (
                    <>
                      <div className="flex items-center gap-3 text-white">
                        <Calendar size={18} className="text-neo-yellow" />
                        <span className="font-black uppercase text-xs">
                          {new Date(booking.slot.start_time).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-white">
                        <Clock size={18} className="text-neo-yellow" />
                        <span className="font-black uppercase text-xs">
                          {new Date(booking.slot.start_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                        </span>
                      </div>
                    </>
                  )}
                </div>
                
                {(booking.travel_duration || (user?.latitude && booking.turf?.latitude)) && (
                  <div className="mt-6 space-y-3">
                    {booking.travel_duration && (
                      <div className="bg-neo-yellow/10 neo-border border-neo-yellow/20 p-4 text-center">
                        <p className="text-[10px] font-black uppercase text-neo-yellow/60 tracking-widest mb-1">Time to reach</p>
                        <p className="text-xl font-black text-neo-yellow uppercase">{booking.travel_duration}</p>
                      </div>
                    )}
                    
                    {user?.latitude && (booking.turf?.latitude || booking.latitude) && (
                      <a 
                        href={`https://www.google.com/maps/dir/?api=1&origin=${user?.latitude},${user?.longitude}&destination=${booking.turf?.latitude || booking.latitude},${booking.turf?.longitude || booking.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block"
                      >
                        <Button variant="outline" className="w-full gap-2 border-neo-yellow text-neo-yellow hover:bg-neo-yellow hover:text-black">
                          <ExternalLink size={16} /> GET SHORTEST ROUTE
                        </Button>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </NeoCard>
            

            {isCaptain && booking.status === 'confirmed' && (
              <NeoCard variant="white" className="text-center p-6 bg-rose-50 border-rose-200 mb-8 items-center flex flex-col">
                <h3 className="text-xl font-black uppercase tracking-tight text-rose-600 [text-shadow:1px_1px_0px_#fee2e2]">Finish Match?</h3>
                <p className="text-[10px] font-black uppercase text-slate-500 mt-2">Only click this once the game is physically over.</p>
                <Button variant="primary" className="w-full mt-4 bg-rose-600 hover:bg-rose-700 shadow-lg shadow-rose-200" onClick={handleEndMatch}>
                  END MATCH & RATE
                </Button>
              </NeoCard>
            )}

            {/* Chat section */}
            <h2 className="text-2xl font-black text-black uppercase tracking-tighter mb-6 flex items-center gap-2">
              <MessageSquare size={24} /> Discussion
            </h2>
            <SquadChat roomId={`room_${id}`} userId={user?.id || ''} />
          </div>

        </div>
      </div>

      {showReview && (
        <ReviewModal
          isOpen={showReview}
          onClose={() => setShowReview(false)}
          booking={booking}
          currentUser={user}
          onSuccess={() => setTimeout(() => navigate('/bookings'), 2000)}
        />
      )}
    </div>
  );
};

export default SquadPage;
