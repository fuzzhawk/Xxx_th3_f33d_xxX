import { Platformer } from './platformer.js';
import { Terraform } from './terraform.js';
import { RailRaider } from './railraider.js';
import { Garden } from './garden/game.js';
import { Rocks } from './rocks.js';
import { HellMaze } from './hellmaze.js';
import { Outland } from './outland.js';
import { Sling } from './sling.js';
import { Chess, Dice, Cards } from './board.js';
import { Monsters } from './battle.js';
import { Fighter } from './brawl.js';
import { Flight } from './flight.js';
import { Ski } from './ski.js';
import { Robotron } from './robotron.js';
import { Crokinole } from './crokinole.js';
import { Survivors } from './survivors.js';
import { Graves } from './graves.js';
import { Expedition } from './expedition.js';
import { Wordle, Bee, WordSearch, Wheel, Hangman, Vocab, Ladder } from './wordgames.js';
import { Twenty48, Arrows } from './puzzles.js';
import { Jrpg } from './jrpg.js';
import { Hack } from './hack.js';
import { Plinko } from './plinko.js';
import { Breakout } from './breakout.js';
import { Merge } from './merge.js';
import { Dash } from './dash.js';
import { Flap } from './flap.js';
import { Tetris } from './tetris.js';
import { Pong } from './pong.js';
import { PegShot } from './peggle.js';
import { Juggle } from './juggle.js';

export const GAMES = { garden: Garden, plinko: Plinko, breakout: Breakout, merge: Merge, dash: Dash, flappy: Flap, tetris: Tetris, pong: Pong, peggle: PegShot, juggle: Juggle, platformer: Platformer, terraform: Terraform, racer: RailRaider, raycast: HellMaze, rocks: Rocks, sling: Sling,
  chess: Chess, dice: Dice, cards: Cards, monsters: Monsters, fighter: Fighter,
  starfox: Flight, ski: Ski, robotron: Robotron, crokinole: Crokinole, survivors: Survivors, graves: Graves, expedition: Expedition,
  wordle: Wordle, bee: Bee, wordsearch: WordSearch, wheel: Wheel, hangman: Hangman, vocab: Vocab, ladder: Ladder, t2048: Twenty48, arrows: Arrows, jrpg: Jrpg, hack: Hack, outland: Outland };
// display names (the package's own names win when it has them)
export const GAME_NAMES = {
  garden: 'Garden', vitriol: 'Vitriol', cavecrawler: 'Cave Crawler',
  plinko: 'Plinko', breakout: 'Breakout', merge: 'Merge', dash: 'Dash', flappy: 'Flap', tetris: 'Tetris', pong: 'Pong', peggle: 'Peg Shot', juggle: 'Juggle',
  platformer: 'Platformer', terraform: 'Terraform', racer: 'Rail Raider', raycast: 'Hell Maze', rocks: 'Rocks', sling: 'Slingshot', outland: 'Outland',
  chess: 'Chess', dice: 'Yacht Dice', cards: 'Joker Hands', monsters: 'Monster Battle', fighter: 'Street Brawl',
  starfox: 'Sky Fox', expedition: 'Expeditions', ski: 'Downhill', graves: 'Grave Merge', survivors: 'Cave Horde', robotron: 'Robo Arena', crokinole: 'Crokinole',
  wordle: 'Five Letters', bee: 'Spelling Hive', wordsearch: 'Word Search', wheel: 'Letter Wheel', hangman: 'Hangman', vocab: 'Vocab Quiz', ladder: 'Word Ladder', t2048: '2048', arrows: 'Arrow Escape', jrpg: 'Crystal Quest', hack: 'Crypt Hack'
};
// game keys in older packages, and the game that replaced each one
export const GAME_ALIAS = { mystery: ['expedition', 'Manor Mystery'], stacker: ['tetris', 'Stacker'], necro: ['graves', 'Necromancer'], golf: ['peggle', 'Bounce Golf'] };
export function upgradeGamePost(p) {
  const a = p.cat === 'game' && GAME_ALIAS[p.sub];
  if (!a) return p;
  p.sub = a[0];
  if (p.title) p.title = p.title.replace(a[1], GAME_NAMES[a[0]]);
  if (p.theme?.name) p.theme.name = p.theme.name.replace(a[1], GAME_NAMES[a[0]]);
  return p;
}
export const GAME_HINT = {
  garden: 'drag to walk, or tap a spot to walk there · lifts rise to the sky realm from the towers and under the islands, and great lifts go down to the deep from the canyons and the city · find the twelve treasures · ☰ for the map',
  plinko: 'tap to drop a ball', breakout: 'drag to move the paddle', merge: 'drag to aim, release to drop · two alike merge (on the planet, aim around the core)', dash: 'tap to jump (twice to double-jump)',
  flappy: 'tap to flap', tetris: 'tap beside the piece to move, tap the piece to turn, drag to slide, swipe down to drop, swipe up to hold · every full line is lifted out as a saying', pong: 'drag to move your paddle', peggle: 'aim, release to shoot', juggle: 'tap the balls to keep them up',
  terraform: 'tap anywhere · what a tap sends changes by itself · turn the city into jungle, then build it back',
  platformer: 'tap to jump, twice to double-jump · ladders, pads and springs work by themselves · grab power-ups', racer: 'drag to aim, hold to fire · shoot down bolts and dynamite · crates hold steam and upgrades · tap an arrow at a junction to pick your line', raycast: 'drag sideways to turn, up/down to walk · tap to fire, hold to keep firing · tap the weapon bar to switch · find the key, reach the glowing exit',
  rocks: 'tap to shoot, hold to thrust toward your finger', sling: 'drag back from the sling and let go · tap in flight for the shot\'s trick · drag the sky to look around',
  chess: 'tap a white piece, then its destination', dice: 'tap the cup or ROLL to shake, tap dice to hold, tap a row to score',
  cards: 'tap up to five cards, then play or discard', monsters: 'tap the map to walk · tall grass hides wild spirits · weaken one, then throw an ORB · 必殺 when the SP gauge is full', fighter: '◀ ▶ walk (hold away to block) · ▲ jump · ▼ crouch for sweeps and uppercuts · P K S attack · land hits to chain combos, fill the meter for an ULTRA · on autopilot, bet on the fight',
  starfox: 'drag anywhere to steer, lasers fire while you hold · double-tap to barrel roll, ✸ drops a bomb · fly through rings, beat the boss',
  ski: 'tap to jump · tap, then press and hold in the air to backflip · land along the slope',
  robotron: 'left thumb moves, right thumb shoots (one thumb auto-aims) · rescue the humans',
  crokinole: 'touch near the bottom arc to place, drag back and release to flick · hit their discs or lose yours',
  survivors: 'drag anywhere to walk · weapons fire by themselves · tap an upgrade on level up',
  graves: 'tap a grave to raise, drag two alike together to merge, drag or tap to fill orders',
  expedition: 'tap to walk · tap people and things to use them · follow the goal at the top',
  wordle: 'type a five-letter word, six tries', bee: 'tap letters to make words with the centre letter', wordsearch: 'drag across letters to circle a word',
  wheel: 'drag through the letters to spell words', hangman: 'tap letters; the clue is the definition', vocab: 'tap the right meaning before time runs out', ladder: 'change one letter at a time to reach the target word',
  t2048: 'swipe to slide the tiles; matching numbers merge', arrows: 'tap an arrow to send it flying; if something is in its way you lose a heart',
  jrpg: 'tap a tile to walk · tap commands, then a monster, to fight',
  hack: 'tap the floor to walk · tap a monster to attack · FIRE casts · flasks drink potions',
  outland: 'left thumb moves, drag elsewhere to look · ● fires, ◎ scopes, ✸ throws a grenade, ⇄ swaps · DRIVE takes the buggy · destroy the relay towers'
};
