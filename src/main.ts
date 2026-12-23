import '@fontsource/jersey-20';
import '@fontsource-variable/nunito-sans';
import './style.css';
import * as Phaser from 'phaser';
import { Game } from './core/game';
import { AutoSave, load } from './core/save';
import { FarmScene } from './scene/FarmScene';
import { isWaterId } from './core/fish';
import { FieldScene } from './scene/FieldScene';
import { FishScene } from './scene/FishScene';
import { PenScene } from './scene/PenScene';
import { TankScene } from './scene/TankScene';
import { duration } from './ui/dom';
import { Ui } from './ui/ui';

const overlay = document.getElementById('ui')!;
const loaded = load(Date.now());
const away = Date.now() - loaded.state.savedAt;
const game = new Game(loaded.state);
const ripened = game.ripenedSince(loaded.state.savedAt);

const ui = new Ui(game, overlay, () => autosave.save());
let warned = false;
const autosave = new AutoSave(
  game,
  () => {
    if (!warned) ui.toast('This browser does not let the game save. Use the menu to keep a copy.');
    warned = true;
  },
  () => {
    ui.block('Open in another tab', 'Your farm is running in another tab, so this one has stopped.');
    phaser.destroy(false);
  },
);

ui.saves = autosave;
game.settle();

const fishing = new FishScene(game, ui);
const phaser = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#74b544',
  pixelArt: true,
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  audio: { noAudio: true },
  disableContextMenu: true,
  banner: false,
  scene: [new FarmScene(game, ui, overlay), new FieldScene(game, ui, overlay), new PenScene(game, ui, overlay), fishing, new TankScene(game, ui)],
});
ui.onView = (view) => {
  const to = view === null ? 'farm' : typeof view === 'number' ? 'field' : view === 'tanks' ? 'tanks' : isWaterId(view) ? 'fish' : 'pen';
  const from = ['farm', 'field', 'pen', 'fish', 'tanks'].find((k) => phaser.scene.isActive(k));
  if (from && from !== to) phaser.scene.getScene(from).scene.switch(to, { plot: view, id: view });
  else if (to === 'fish' && isWaterId(view)) fishing.arrive(view);
};

if (loaded.problem) ui.toast(`Your old save could not be read. ${loaded.problem}`);
else if (loaded.returning && away > 60_000) {
  ui.toast(`Welcome back! You were away for ${duration(away)}${ripened ? `, and ${ripened} ${ripened === 1 ? 'plant is' : 'plants are'} ripe` : ''}.`, 'good');
}
