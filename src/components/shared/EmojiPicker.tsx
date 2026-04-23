import { useState, useRef, useEffect } from 'react';
import { Smile, X } from 'lucide-react';

const CATEGORIES = [
  {
    name: 'Smileys',
    icon: '😀',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '😊',
      '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙', '🥲', '😋',
      '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🫡',
      '🤐', '🤨', '😐', '😑', '😶', '🫥', '😏', '😒', '🙄', '😬',
      '😮‍💨', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕',
      '🤢', '🤮', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '🥸',
      '😎', '🤓', '🧐', '😕', '🫤', '😟', '🙁', '☹️', '😮', '😯',
      '😲', '😳', '🥺', '🥹', '😦', '😧', '😨', '😰', '😥', '😢',
      '😭', '😱', '😖', '😣', '😞', '😓', '😩', '😫', '🥱', '😤',
      '😡', '😠', '🤬', '😈', '👿', '💀', '☠️', '💩', '🤡', '👹',
    ],
  },
  {
    name: 'Gestures',
    icon: '👋',
    emojis: [
      '👋', '🤚', '🖐️', '✋', '🖖', '🫱', '🫲', '🫳', '🫴', '👌',
      '🤌', '🤏', '✌️', '🤞', '🫰', '🤟', '🤘', '🤙', '👈', '👉',
      '👆', '🖕', '👇', '☝️', '🫵', '👍', '👎', '✊', '👊', '🤛',
      '🤜', '👏', '🙌', '🫶', '👐', '🤲', '🤝', '🙏', '✍️', '💅',
      '🤳', '💪', '🦾', '🦿', '🦵', '🦶', '👂', '🦻', '👃', '🧠',
    ],
  },
  {
    name: 'Hearts',
    icon: '❤️',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔',
      '❤️‍🔥', '❤️‍🩹', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝',
      '💟', '♥️', '💋', '💌', '💐', '🌹', '🌷', '🌺', '🌸', '🏵️',
    ],
  },
  {
    name: 'Objects',
    icon: '🎉',
    emojis: [
      '🎉', '🎊', '🎈', '🎁', '🎗️', '🏆', '🥇', '🥈', '🥉', '⚽',
      '🏀', '🏈', '⚾', '🎾', '🎵', '🎶', '🎤', '🎧', '📱', '💻',
      '⌨️', '📷', '📹', '🎬', '📚', '📖', '✏️', '📝', '💼', '📁',
      '🔑', '🔒', '💡', '🔔', '📢', '🗓️', '⏰', '⌛', '💰', '💳',
    ],
  },
  {
    name: 'Food',
    icon: '🍕',
    emojis: [
      '🍕', '🍔', '🍟', '🌭', '🥪', '🌮', '🌯', '🫔', '🥙', '🧆',
      '🥚', '🍳', '🥘', '🍲', '🫕', '🥣', '🥗', '🍿', '🧈', '🧂',
      '🍰', '🎂', '🧁', '🥧', '🍫', '🍬', '🍭', '🍮', '🍯', '☕',
      '🍵', '🧋', '🥛', '🍼', '🫖', '🍶', '🍺', '🍻', '🥂', '🍷',
    ],
  },
  {
    name: 'Nature',
    icon: '🌿',
    emojis: [
      '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯',
      '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🦅', '🦆',
      '🦋', '🐛', '🌻', '🌼', '🌿', '☘️', '🍀', '🍁', '🍂', '🌲',
      '🌴', '🌵', '🌈', '☀️', '🌤️', '⛅', '🌧️', '⛈️', '❄️', '🌊',
    ],
  },
];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}

export const EmojiPicker = ({ onSelect, onClose }: EmojiPickerProps) => {
  const [activeCategory, setActiveCategory] = useState(0);
  const [search, setSearch] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  const filteredEmojis = search
    ? CATEGORIES.flatMap(c => c.emojis).filter(() => true) // show all when searching (emoji search is visual)
    : CATEGORIES[activeCategory].emojis;

  return (
    <div
      ref={panelRef}
      className="absolute bottom-full mb-2 left-0 z-50 w-[320px] bg-popover border border-border rounded-xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-2 duration-200"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border/50">
        <span className="text-xs font-semibold text-muted-foreground">Emojis</span>
        <button onClick={onClose} className="p-1 rounded-md hover:bg-muted text-muted-foreground">
          <X size={14} />
        </button>
      </div>

      {/* Category tabs */}
      <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-border/30 overflow-x-auto scrollbar-none">
        {CATEGORIES.map((cat, i) => (
          <button
            key={cat.name}
            onClick={() => setActiveCategory(i)}
            className={`flex-shrink-0 p-1.5 rounded-lg text-base transition-colors ${
              activeCategory === i ? 'bg-primary/15 scale-110' : 'hover:bg-muted/60'
            }`}
            title={cat.name}
          >
            {cat.icon}
          </button>
        ))}
      </div>

      {/* Category label */}
      <div className="px-3 pt-2 pb-1">
        <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
          {CATEGORIES[activeCategory].name}
        </span>
      </div>

      {/* Emoji grid */}
      <div className="grid grid-cols-8 gap-0.5 px-2 pb-2 max-h-[200px] overflow-y-auto">
        {filteredEmojis.map((emoji, i) => (
          <button
            key={`${emoji}-${i}`}
            onClick={() => onSelect(emoji)}
            className="w-9 h-9 flex items-center justify-center text-xl rounded-lg hover:bg-muted/70 active:scale-90 transition-all duration-100"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
};

// Inline emoji button for the compose bar
interface EmojiButtonProps {
  onSelect: (emoji: string) => void;
}

export const EmojiButton = ({ onSelect }: EmojiButtonProps) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="p-2 rounded-lg hover:bg-muted/70 text-muted-foreground hover:text-foreground transition-colors"
        title="Emoji"
      >
        <Smile size={20} />
      </button>
      {open && (
        <EmojiPicker
          onSelect={(emoji) => { onSelect(emoji); setOpen(false); }}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
};
