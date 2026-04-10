import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Star, Loader2 } from 'lucide-react';
import Button from './ui/Button';
import type { Booking, User } from '../types/api';
import { bookingsApi, ratingsApi } from '../services/api';

interface ReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: Booking;
  currentUser: User | null;
  onSuccess?: () => void;
}

const ReviewModal: React.FC<ReviewModalProps> = ({ isOpen, onClose, booking, currentUser, onSuccess }) => {
  const [participants, setParticipants] = useState<User[]>([]);
  const [ratings, setRatings] = useState<{ ratedUserId: string; rating: number; type: 'player' | 'turf'; review?: string }[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingParticipants, setIsLoadingParticipants] = useState(false);

  React.useEffect(() => {
    if (isOpen && booking) {
      loadParticipants();
    }
  }, [isOpen, booking]);

  const loadParticipants = async () => {
    setIsLoadingParticipants(true);
    try {
      const { data } = await bookingsApi.getDetails(booking.id);
      const others = (data.participants || []).filter((p: any) => p.id !== currentUser?.id);
      setParticipants(others);
      const turfRating = { rating: 5, type: 'turf' as const, review: '' };
      setRatings([
        ...others.map((p: any) => ({ ratedUserId: p.id, rating: 5, type: 'player' as const })),
        turfRating
      ]);
    } catch (err) {
      console.error('Failed to load participants:', err);
    } finally {
      setIsLoadingParticipants(false);
    }
  };

  const submitRatings = async () => {
    setIsSubmitting(true);
    try {
      await ratingsApi.submitBulk(booking.id, ratings);
      alert('Ratings submitted successfully!');
      onSuccess?.();
      onClose();
    } catch (e: any) {
      alert(e.response?.data?.error || 'Failed to submit ratings');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-obsidian-950/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl relative overflow-hidden"
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-slate-400 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X size={20} />
          </button>

          <h2 className="text-2xl font-black text-obsidian-950 mb-1 uppercase tracking-tight">Post-Match Review</h2>
          <p className="text-sm text-slate-500 mb-6">Rate players and the turf to help the community.</p>

          {isLoadingParticipants ? (
            <div className="py-12 flex justify-center">
              <Loader2 size={32} className="animate-spin text-neo-yellow-dark" />
            </div>
          ) : (
            <div className="space-y-5 max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar">
              {/* Players Section */}
              <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-4 mb-2">Teammates</h4>
              {participants.length === 0 ? (
                <p className="text-center text-slate-300 py-4 text-xs font-bold uppercase italic border-2 border-dashed border-slate-100 rounded-xl">No teammates found</p>
              ) : (
                participants.map((p) => {
                  const ratingObj = ratings.find(r => r.ratedUserId === p.id && r.type === 'player');
                  const currentVal = ratingObj?.rating || 5;
                  return (
                    <div key={p.id} className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                      <div className="flex justify-between items-center mb-3">
                        <span className="font-bold text-obsidian-900 uppercase text-xs tracking-tight">{p.name}</span>
                        <span className="text-[10px] font-black px-2 py-1 bg-turf-100 text-turf-700 rounded-lg neo-border border-turf-200">
                          SCORE: {currentVal}
                        </span>
                      </div>
                      <div className="flex gap-1 justify-between">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => (
                          <button
                            key={num}
                            onClick={() => setRatings(prev => prev.map(r => (r.ratedUserId === p.id && r.type === 'player') ? { ...r, rating: num } : r))}
                            className={`w-7 h-7 flex items-center justify-center rounded-full text-[11px] font-black transition-all ${currentVal === num
                              ? 'bg-black text-neo-yellow shadow-md scale-110'
                              : 'bg-white text-slate-400 border border-slate-200 hover:border-black hover:text-black'
                              }`}
                          >
                            {num}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Turf Rating Section */}
              {booking.turf && (
                <div className="mt-8 pt-6 border-t-2 border-dashed border-slate-100">
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4">Rate the Venue: {booking.turf.name}</h4>
                  <div className="bg-neo-yellow/5 p-4 rounded-2xl border-2 border-neo-yellow/10">
                    <div className="flex gap-2 justify-center mb-4">
                      {[1, 2, 3, 4, 5].map(num => {
                        const turfRatingVal = ratings.find(r => r.type === 'turf')?.rating || 5;
                        return (
                          <button
                            key={num}
                            onClick={() => setRatings(prev => prev.map(r => r.type === 'turf' ? { ...r, rating: num } : r))}
                            className={`w-12 h-12 flex items-center justify-center rounded-xl text-xl transition-all ${num <= turfRatingVal ? 'text-neo-yellow-dark' : 'text-slate-200'}`}
                          >
                            <Star fill={num <= turfRatingVal ? "currentColor" : "none"} size={32} />
                          </button>
                        );
                      })}
                    </div>
                    <textarea
                      placeholder="Optional review for the turf..."
                      className="w-full neo-border p-3 text-sm font-bold bg-white outline-none min-h-[80px]"
                      value={ratings.find(r => r.type === 'turf')?.review || ''}
                      onChange={(e) => setRatings(prev => prev.map(r => r.type === 'turf' ? { ...r, review: e.target.value } : r))}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end gap-3">
            <Button variant="ghost" onClick={onClose}>Skip for now</Button>
            <Button
              onClick={submitRatings}
              disabled={isSubmitting || (participants.length === 0 && !booking.turf) || isLoadingParticipants}
              className="px-8 bg-black text-neo-yellow hover:bg-slate-800"
            >
              {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : 'SUBMIT RATINGS'}
            </Button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default ReviewModal;
