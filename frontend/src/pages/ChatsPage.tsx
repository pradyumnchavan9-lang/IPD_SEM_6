import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, Users, Clock, ArrowRight, Search } from 'lucide-react';
import { chatApi } from '../services/api';
import NeoCard from '../components/ui/NeoCard';

const ChatsPage: React.FC = () => {
  const [rooms, setRooms] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchRooms = async () => {
      try {
        const { data } = await chatApi.getRooms();
        setRooms(data);
      } catch (err) {
        console.error('Failed to fetch chat rooms:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchRooms();
  }, []);

  const filteredRooms = rooms.filter(room => 
    (room.name || room.other_user_name || 'Chat').toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="min-h-screen pt-24 pb-12 bg-[#fafafa] flex items-center justify-center">
        <div className="font-black uppercase animate-pulse">Loading Conversations...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-12 bg-[#fafafa]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="bg-black neo-border p-8 mb-8 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-neo-yellow neo-border flex items-center justify-center">
              <MessageSquare size={32} className="text-black" />
            </div>
            <div>
              <h1 className="text-4xl font-black text-white uppercase tracking-tighter leading-none">Your Chats</h1>
              <p className="text-neo-yellow text-[10px] font-black uppercase tracking-widest mt-2 flex items-center gap-2">
                <Users size={12} /> {rooms.length} ACTIVE CONVERSATIONS
              </p>
            </div>
          </div>
          
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              type="text"
              placeholder="SEARCH CHATS..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white neo-border pl-10 pr-4 py-2 font-black uppercase text-xs outline-none focus:ring-2 focus:ring-neo-yellow"
            />
          </div>
        </div>

        <div className="space-y-4">
          {filteredRooms.length > 0 ? (
            filteredRooms.map((room) => (
              <NeoCard 
                key={room.id} 
                variant="white"
                className="p-0 overflow-hidden group hover:translate-x-2 transition-transform cursor-pointer"
                onClick={() => navigate(`/chat?roomId=${room.id}`)}
              >
                <div className="flex items-stretch">
                  <div className={`w-3 ${room.unread_count > 0 ? 'bg-neo-yellow' : 'bg-slate-200'}`} />
                  <div className="flex-1 p-6 flex flex-col md:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-4 w-full md:w-auto">
                      <div className="w-12 h-12 bg-black neo-shadow flex items-center justify-center text-neo-yellow font-black text-xl">
                        {(room.name || room.other_user_name || 'C')[0].toUpperCase()}
                      </div>
                      <div>
                        <h3 className="text-xl font-black text-black uppercase tracking-tighter transition-colors group-hover:text-neo-yellow-dark">
                          {room.name || room.other_user_name || 'Secret Chat'}
                        </h3>
                        <p className="text-slate-500 font-bold text-sm truncate max-w-md">
                          {room.last_message || 'No messages yet...'}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-6 w-full md:w-auto justify-between md:justify-end">
                      <div className="text-right">
                        <p className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1 justify-end">
                          <Clock size={10} /> {room.last_message_time ? new Date(room.last_message_time).toLocaleDateString() : 'N/A'}
                        </p>
                        {room.unread_count > 0 && (
                          <span className="bg-neo-yellow text-black font-black text-[10px] px-2 py-0.5 mt-1 inline-block neo-border">
                            {room.unread_count} UNREAD
                          </span>
                        )}
                      </div>
                      <div className="bg-black p-2 neo-border group-hover:bg-neo-yellow transition-colors">
                        <ArrowRight size={20} className="text-neo-yellow group-hover:text-black" />
                      </div>
                    </div>
                  </div>
                </div>
              </NeoCard>
            ))
          ) : (
            <div className="text-center py-20 bg-white neo-border border-dashed">
              <MessageSquare size={48} className="mx-auto text-slate-200 mb-4" />
              <p className="text-slate-400 font-black uppercase">No conversations found</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChatsPage;
