/*
  # Blackjack Game Schema

  1. New Tables
    - `players`
      - `id` (uuid, primary key)
      - `fid` (text, Farcaster ID)
      - `token_balance` (numeric, Zora token balance)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `games`
      - `id` (uuid, primary key)
      - `player_id` (uuid, foreign key to players)
      - `player_hand` (jsonb, cards in player's hand)
      - `dealer_hand` (jsonb, cards in dealer's hand)
      - `bet_amount` (numeric)
      - `status` (text, game status: 'active', 'player_won', 'dealer_won', 'push', 'blackjack')
      - `deck` (jsonb, remaining cards in deck)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated access
*/

CREATE TABLE IF NOT EXISTS players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fid text UNIQUE NOT NULL,
  token_balance numeric DEFAULT 1000,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid REFERENCES players(id) ON DELETE CASCADE,
  player_hand jsonb DEFAULT '[]'::jsonb,
  dealer_hand jsonb DEFAULT '[]'::jsonb,
  bet_amount numeric DEFAULT 10,
  status text DEFAULT 'active',
  deck jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Players can view own data"
  ON players FOR SELECT
  TO authenticated
  USING (auth.uid()::text = fid);

CREATE POLICY "Players can insert own data"
  ON players FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = fid);

CREATE POLICY "Players can update own data"
  ON players FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = fid)
  WITH CHECK (auth.uid()::text = fid);

CREATE POLICY "Players can view own games"
  ON games FOR SELECT
  TO authenticated
  USING (player_id IN (SELECT id FROM players WHERE fid = auth.uid()::text));

CREATE POLICY "Players can insert own games"
  ON games FOR INSERT
  TO authenticated
  WITH CHECK (player_id IN (SELECT id FROM players WHERE fid = auth.uid()::text));

CREATE POLICY "Players can update own games"
  ON games FOR UPDATE
  TO authenticated
  USING (player_id IN (SELECT id FROM players WHERE fid = auth.uid()::text))
  WITH CHECK (player_id IN (SELECT id FROM players WHERE fid = auth.uid()::text));

CREATE INDEX IF NOT EXISTS idx_players_fid ON players(fid);
CREATE INDEX IF NOT EXISTS idx_games_player_id ON games(player_id);
CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);