import { Card as CardType } from '../lib/supabase';
import { getCardSymbol, getCardColor } from '../lib/blackjack';

interface CardProps {
  card: CardType;
  hidden?: boolean;
}

export function Card({ card, hidden = false }: CardProps) {
  if (hidden) {
    return (
      <div className="w-20 h-28 bg-gradient-to-br from-blue-600 to-blue-800 rounded-lg border-2 border-blue-900 flex items-center justify-center shadow-lg">
        <div className="text-4xl text-white">🂠</div>
      </div>
    );
  }

  return (
    <div className="w-20 h-28 bg-white rounded-lg border-2 border-gray-300 flex flex-col items-center justify-between p-2 shadow-lg">
      <div className={`text-xl font-bold ${getCardColor(card.suit)}`}>
        {card.rank}
      </div>
      <div className={`text-3xl ${getCardColor(card.suit)}`}>
        {getCardSymbol(card.suit)}
      </div>
      <div className={`text-xl font-bold ${getCardColor(card.suit)}`}>
        {card.rank}
      </div>
    </div>
  );
}
