import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Player {
  id: string;
  fid: string;
  token_balance: number;
  created_at: string;
  updated_at: string;
}

export interface Game {
  id: string;
  player_id: string;
  player_hand: Card[];
  dealer_hand: Card[];
  bet_amount: number;
  status: 'active' | 'player_won' | 'dealer_won' | 'push' | 'blackjack';
  deck: Card[];
  created_at: string;
  updated_at: string;
}

export interface Card {
  suit: 'hearts' | 'diamonds' | 'clubs' | 'spades';
  rank: 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';
}
