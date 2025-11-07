import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const FRAME_HTML = `
<!DOCTYPE html>
<html>
<head>
  <meta property="fc:frame" content="vNext" />
  <meta property="fc:frame:image" content="https://i.imgur.com/placeholder-blackjack.png" />
  <meta property="fc:frame:button:1" content="Play Blackjack" />
  <meta property="fc:frame:button:1:action" content="link" />
  <meta property="fc:frame:button:1:target" content="__DEPLOY_URL__" />
  <title>Blackjack on Base</title>
</head>
<body>
  <h1>Blackjack on Base with Zora Tokens</h1>
  <p>Click the button to play!</p>
</body>
</html>
`;

interface Card {
  suit: 'hearts' | 'diamonds' | 'clubs' | 'spades';
  rank: 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';
}

function createDeck(): Card[] {
  const suits: Card['suit'][] = ['hearts', 'diamonds', 'clubs', 'spades'];
  const ranks: Card['rank'][] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const deck: Card[] = [];

  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({ suit, rank });
    }
  }

  return shuffleDeck(deck);
}

function shuffleDeck(deck: Card[]): Card[] {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function calculateHandValue(hand: Card[]): number {
  let total = 0;
  let aces = 0;

  for (const card of hand) {
    if (card.rank === 'A') {
      aces++;
      total += 11;
    } else if (['J', 'Q', 'K'].includes(card.rank)) {
      total += 10;
    } else {
      total += parseInt(card.rank);
    }
  }

  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }

  return total;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const url = new URL(req.url);
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    if (url.pathname === '/frame' || url.pathname === '/frame/') {
      const deployUrl = Deno.env.get('DEPLOY_URL') || req.headers.get('host') || 'localhost';
      const html = FRAME_HTML.replace('__DEPLOY_URL__', `https://${deployUrl}`);
      
      return new Response(html, {
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/html',
        },
      });
    }

    if (url.pathname === '/frame/api/game' && req.method === 'POST') {
      const { action, fid, gameId } = await req.json();

      let player = await supabase
        .from('players')
        .select('*')
        .eq('fid', fid)
        .maybeSingle();

      if (!player.data) {
        const newPlayer = await supabase
          .from('players')
          .insert({ fid, token_balance: 1000 })
          .select()
          .single();
        player = newPlayer;
      }

      if (action === 'new_game') {
        const betAmount = 10;
        if (player.data!.token_balance < betAmount) {
          return new Response(
            JSON.stringify({ error: 'Insufficient balance' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
          );
        }

        const deck = createDeck();
        const playerHand = [deck.pop()!, deck.pop()!];
        const dealerHand = [deck.pop()!, deck.pop()!];

        await supabase
          .from('players')
          .update({ token_balance: player.data!.token_balance - betAmount })
          .eq('id', player.data!.id);

        const game = await supabase
          .from('games')
          .insert({
            player_id: player.data!.id,
            player_hand: playerHand,
            dealer_hand: dealerHand,
            bet_amount: betAmount,
            status: 'active',
            deck: deck
          })
          .select()
          .single();

        return new Response(
          JSON.stringify({ game: game.data, player: player.data }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (action === 'hit' && gameId) {
        const game = await supabase
          .from('games')
          .select('*')
          .eq('id', gameId)
          .single();

        if (!game.data || game.data.status !== 'active') {
          return new Response(
            JSON.stringify({ error: 'Invalid game' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
          );
        }

        const deck = [...game.data.deck];
        const newCard = deck.pop()!;
        const newHand = [...game.data.player_hand, newCard];
        const handValue = calculateHandValue(newHand);

        let status = game.data.status;
        if (handValue > 21) {
          status = 'dealer_won';
        }

        await supabase
          .from('games')
          .update({ player_hand: newHand, deck, status })
          .eq('id', gameId);

        return new Response(
          JSON.stringify({ playerHand: newHand, handValue, status }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ error: 'Invalid action' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    return new Response(
      JSON.stringify({ message: 'Blackjack Frame API' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});