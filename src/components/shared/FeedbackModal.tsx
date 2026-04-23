import { useState } from 'react';
import { MessageSquarePlus, Star, X, Send, Loader2, Bug, Lightbulb, TrendingUp, HelpCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { insertRow } from '@/lib/crud';

const CATEGORIES = [
  { value: 'bug', label: 'Bug Report', icon: Bug, color: 'text-red-500 bg-red-500/10 border-red-500/30' },
  { value: 'feature', label: 'Feature Request', icon: Lightbulb, color: 'text-amber-500 bg-amber-500/10 border-amber-500/30' },
  { value: 'improvement', label: 'Improvement', icon: TrendingUp, color: 'text-blue-500 bg-blue-500/10 border-blue-500/30' },
  { value: 'other', label: 'Other', icon: HelpCircle, color: 'text-gray-500 bg-gray-500/10 border-gray-500/30' },
] as const;

export default function FeedbackModal() {
  const { user, school } = useAuth();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<string>('');
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const reset = () => {
    setCategory('');
    setRating(0);
    setHoverRating(0);
    setMessage('');
    setSubmitted(false);
  };

  const handleOpen = () => {
    reset();
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  const handleSubmit = async () => {
    if (!category || !message.trim() || message.trim().length < 10) return;
    setSubmitting(true);
    try {
      await insertRow('user_feedback', {
        user_id: user?.id,
        category,
        rating: rating || null,
        message: message.trim(),
        page_url: window.location.pathname,
      }, school?.id);
      setSubmitted(true);
    } catch (err) {
      console.error('Feedback submit error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const isValid = category && message.trim().length >= 10;

  return (
    <>
      {/* Trigger button */}
      <button
        onClick={handleOpen}
        className="p-2 rounded-lg hover:bg-muted/50 text-muted-foreground transition-colors"
        title="Send Feedback"
      >
        <MessageSquarePlus size={18} />
      </button>

      {/* Modal */}
      {open && (
        <>
          <div className="fixed inset-0 bg-black/40 z-40 animate-fade-in" onClick={handleClose} />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="bg-background border border-border rounded-2xl shadow-2xl w-full max-w-md animate-scale-in overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <MessageSquarePlus size={18} className="text-primary" />
                  <h2 className="text-base font-bold text-foreground">Send Feedback</h2>
                </div>
                <button onClick={handleClose} className="p-1 rounded-lg hover:bg-muted/50 text-muted-foreground">
                  <X size={16} />
                </button>
              </div>

              {submitted ? (
                /* Success state */
                <div className="p-8 text-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-emerald-500/10 mx-auto flex items-center justify-center">
                    <CheckCircle2 size={28} className="text-emerald-500" />
                  </div>
                  <h3 className="text-lg font-bold text-foreground">Thank you!</h3>
                  <p className="text-sm text-muted-foreground">
                    Your feedback has been submitted. We appreciate you helping us improve.
                  </p>
                  <button onClick={handleClose} className="lumina-btn-primary text-sm mt-2">
                    Close
                  </button>
                </div>
              ) : (
                /* Form */
                <div className="p-5 space-y-5">
                  {/* Category */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2.5 block">
                      What type of feedback?
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {CATEGORIES.map(cat => {
                        const Icon = cat.icon;
                        const selected = category === cat.value;
                        return (
                          <button
                            key={cat.value}
                            onClick={() => setCategory(cat.value)}
                            className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                              selected
                                ? cat.color + ' border-current'
                                : 'border-border text-muted-foreground hover:border-muted-foreground/40'
                            }`}
                          >
                            <Icon size={16} />
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Rating */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">
                      How would you rate your experience? <span className="text-muted-foreground/50">(optional)</span>
                    </label>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map(star => (
                        <button
                          key={star}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setRating(star === rating ? 0 : star)}
                          className="p-0.5 transition-transform hover:scale-110"
                        >
                          <Star
                            size={24}
                            className={
                              star <= (hoverRating || rating)
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-border'
                            }
                          />
                        </button>
                      ))}
                      {rating > 0 && (
                        <span className="text-xs text-muted-foreground ml-2">
                          {['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'][rating]}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Message */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">
                      Your feedback
                    </label>
                    <textarea
                      value={message}
                      onChange={e => setMessage(e.target.value)}
                      placeholder={
                        category === 'bug'
                          ? 'Describe the issue you encountered...'
                          : category === 'feature'
                          ? 'Describe the feature you would like...'
                          : 'Share your thoughts with us...'
                      }
                      rows={4}
                      className="lumina-input text-sm w-full resize-none"
                      maxLength={2000}
                    />
                    <div className="flex items-center justify-between mt-1">
                      {message.length > 0 && message.trim().length < 10 && (
                        <p className="text-xs text-destructive">At least 10 characters required</p>
                      )}
                      <p className="text-xs text-muted-foreground ml-auto">{message.length}/2000</p>
                    </div>
                  </div>

                  {/* Submit */}
                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={handleSubmit}
                      disabled={!isValid || submitting}
                      className="lumina-btn-primary text-sm flex items-center gap-2 flex-1 justify-center disabled:opacity-50"
                    >
                      {submitting ? (
                        <><Loader2 size={14} className="animate-spin" /> Sending...</>
                      ) : (
                        <><Send size={14} /> Submit Feedback</>
                      )}
                    </button>
                    <button onClick={handleClose} className="lumina-btn-secondary text-sm px-4">
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
