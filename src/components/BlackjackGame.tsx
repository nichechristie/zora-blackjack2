import { useState, useEffect } from 'react';
import { Coins, Trophy, RefreshCw } from 'lucide-react';
import { Card as CardComponent } from './Card';
import { supabase, Game as GameType, Card as CardType, Player } from '../lib/supabase';
import { createDeck, calculateHandValue, isBlackjack } from '../lib/blackjack';
import { initializePlayerWithZoraTokens } from '../lib/zora';

export function BlackjackGame() {
  const [player, setPlayer] = useState<Player | null>(null);
  const [game, setGame] = useState<GameType | null>(null);
  const [betAmount, setBetAmount] = useState(10);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    initializePlayer();
  }, []);

  const initializePlayer = async () => {
    const fid = 'demo-player';

    const { data: existingPlayer } = await supabase
      .from('players')
      .select('*')
      .eq('fid', fid)
      .maybeSingle();

    if (existingPlayer) {
      setPlayer(existingPlayer);
    } else {
      const initialBalance = await initializePlayerWithZoraTokens(fid);
      const { data: newPlayer } = await supabase
        .from('players')
        .insert({ fid, token_balance: initialBalance })
        .select()
        .single();

      if (newPlayer) {
        setPlayer(newPlayer);
      }
    }
  };

  const startNewGame = async () => {
    if (!player || player.token_balance < betAmount) {
      setMessage('Insufficient balance!');
      return;
    }

    setLoading(true);
    setMessage('');

    const deck = createDeck();
    const playerHand = [deck.pop()!, deck.pop()!];
    const dealerHand = [deck.pop()!, deck.pop()!];

    const { data: newPlayer } = await supabase
      .from('players')
      .update({ token_balance: player.token_balance - betAmount })
      .eq('id', player.id)
      .select()
      .single();

    if (newPlayer) {
      setPlayer(newPlayer);
    }

    const { data: newGame } = await supabase
      .from('games')
      .insert({
        player_id: player.id,
        player_hand: playerHand,
        dealer_hand: dealerHand,
        bet_amount: betAmount,
        status: 'active',
        deck: deck
      })
      .select()
      .single();

    if (newGame) {
      setGame(newGame);

      if (isBlackjack(playerHand)) {
        await endGame(newGame.id, 'blackjack');
      }
    }

    setLoading(false);
  };

  const hit = async () => {
    if (!game || game.status !== 'active') return;

    setLoading(true);
    const deck = [...game.deck];
    const newCard = deck.pop()!;
    const newHand = [...game.player_hand, newCard];
    const handValue = calculateHandValue(newHand);

    if (handValue > 21) {
      await supabase
        .from('games')
        .update({ player_hand: newHand, deck, status: 'dealer_won' })
        .eq('id', game.id);

      setMessage('Bust! Dealer wins.');
      setGame({ ...game, player_hand: newHand, status: 'dealer_won' });
    } else {
      const { data: updatedGame } = await supabase
        .from('games')
        .update({ player_hand: newHand, deck })
        .eq('id', game.id)
        .select()
        .single();

      if (updatedGame) {
        setGame(updatedGame);
      }
    }

    setLoading(false);
  };

  const stand = async () => {
    if (!game || game.status !== 'active') return;

    setLoading(true);
    let deck = [...game.deck];
    let dealerHand = [...game.dealer_hand];
    let dealerValue = calculateHandValue(dealerHand);

    while (dealerValue < 17) {
      dealerHand.push(deck.pop()!);
      dealerValue = calculateHandValue(dealerHand);
    }

    const playerValue = calculateHandValue(game.player_hand);
    let status: GameType['status'];
    let winnings = 0;

    if (dealerValue > 21) {
      status = 'player_won';
      winnings = betAmount * 2;
      setMessage('Dealer busts! You win!');
    } else if (playerValue > dealerValue) {
      status = 'player_won';
      winnings = betAmount * 2;
      setMessage('You win!');
    } else if (playerValue < dealerValue) {
      status = 'dealer_won';
      setMessage('Dealer wins.');
    } else {
      status = 'push';
      winnings = betAmount;
      setMessage('Push! Bet returned.');
    }

    await supabase
      .from('games')
      .update({ dealer_hand: dealerHand, deck, status })
      .eq('id', game.id);

    if (winnings > 0 && player) {
      const { data: updatedPlayer } = await supabase
        .from('players')
        .update({ token_balance: player.token_balance + winnings })
        .eq('id', player.id)
        .select()
        .single();

      if (updatedPlayer) {
        setPlayer(updatedPlayer);
      }
    }

    setGame({ ...game, dealer_hand: dealerHand, status });
    setLoading(false);
  };

  const endGame = async (gameId: string, status: GameType['status']) => {
    if (!player) return;

    let winnings = 0;
    if (status === 'blackjack') {
      winnings = Math.floor(betAmount * 2.5);
      setMessage('Blackjack! You win!');
    }

    await supabase
      .from('games')
      .update({ status })
      .eq('id', gameId);

    if (winnings > 0) {
      const { data: updatedPlayer } = await supabase
        .from('players')
        .update({ token_balance: player.token_balance + winnings })
        .eq('id', player.id)
        .select()
        .single();

      if (updatedPlayer) {
        setPlayer(updatedPlayer);
      }
    }

    if (game) {
      setGame({ ...game, status });
    }
  };

  const resetGame = () => {
    setGame(null);
    setMessage('');
  };

  const playerValue = game ? calculateHandValue(game.player_hand) : 0;
  const dealerValue = game ? calculateHandValue(game.dealer_hand) : 0;
  const isGameActive = game?.status === 'active';

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-800 via-green-900 to-gray-900 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full">
        <div className="bg-gray-900 rounded-2xl shadow-2xl p-8 border-4 border-amber-600">
          <div className="flex justify-between items-center mb-8">
            <h1 className="text-4xl font-bold text-amber-500 flex items-center gap-2">
              <Trophy className="w-10 h-10" />
              Blackjack on Base
            </h1>
            {player && (
              <div className="flex items-center gap-2 bg-green-800 px-6 py-3 rounded-lg border-2 border-amber-600">
                <Coins className="w-6 h-6 text-amber-500" />
                <span className="text-2xl font-bold text-white">{player.token_balance}</span>
              </div>
            )}
          </div>

          {!game ? (
            <div className="space-y-6">
              <div className="bg-green-800 rounded-xl p-6 border-2 border-amber-600">
                <label className="block text-amber-500 font-bold mb-2 text-lg">
                  Bet Amount
                </label>
                <input
                  type="number"
                  value={betAmount}
                  onChange={(e) => setBetAmount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full bg-gray-800 text-white px-4 py-3 rounded-lg border-2 border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-500 text-xl"
                  min="1"
                  max={player?.token_balance || 0}
                />
              </div>
              <button
                onClick={startNewGame}
                disabled={loading || !player || player.token_balance < betAmount}
                className="w-full bg-amber-600 hover:bg-amber-700 disabled:bg-gray-600 text-white font-bold py-4 px-8 rounded-lg text-xl transition-colors shadow-lg disabled:cursor-not-allowed"
              >
                Deal Cards
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-bold text-amber-500">Dealer</h2>
                  <span className="text-xl text-white font-mono">
                    {isGameActive ? '?' : dealerValue}
                  </span>
                </div>
                <div className="flex gap-3 justify-center">
                  {game.dealer_hand.map((card: CardType, idx: number) => (
                    <CardComponent
                      key={idx}
                      card={card}
                      hidden={isGameActive && idx === 1}
                    />
                  ))}
                </div>
              </div>

              <div className="h-24 flex items-center justify-center">
                {message && (
                  <div className="bg-amber-600 text-white px-8 py-4 rounded-lg text-2xl font-bold border-2 border-amber-800 shadow-lg">
                    {message}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-bold text-amber-500">You</h2>
                  <span className="text-xl text-white font-mono">{playerValue}</span>
                </div>
                <div className="flex gap-3 justify-center">
                  {game.player_hand.map((card: CardType, idx: number) => (
                    <CardComponent key={idx} card={card} />
                  ))}
                </div>
              </div>

              <div className="flex gap-4">
                {isGameActive ? (
                  <>
                    <button
                      onClick={hit}
                      disabled={loading}
                      className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white font-bold py-4 px-8 rounded-lg text-xl transition-colors shadow-lg"
                    >
                      Hit
                    </button>
                    <button
                      onClick={stand}
                      disabled={loading}
                      className="flex-1 bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white font-bold py-4 px-8 rounded-lg text-xl transition-colors shadow-lg"
                    >
                      Stand
                    </button>
                  </>
                ) : (
                  <button
                    onClick={resetGame}
                    className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-4 px-8 rounded-lg text-xl transition-colors shadow-lg flex items-center justify-center gap-2"
                  >
                    <RefreshCw className="w-6 h-6" />
                    New Game
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 text-center text-amber-500 text-sm">
          <p>Powered by Zora Creator Tokens on Base Network</p>
        </div>
      </div>
    </div>
  );
}
