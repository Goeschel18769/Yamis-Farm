import '@fontsource/jersey-20';
import '@fontsource-variable/nunito-sans';
import './style.css';
import * as Phaser from 'phaser';
import { Game } from './core/game';
import { AutoSave, load } from './core/save';
import { CraftScene } from './scene/CraftScene';
import { FarmScene } from './scene/FarmScene';
import { isWaterId } from './core/fish';
import { FieldScene } from './scene/FieldScene';
import { FishScene } from './scene/FishScene';
import { PenScene } from './scene/PenScene';
import { follow, measure } from './scene/screen';
import { TankScene } from './scene/TankScene';
import { duration } from './ui/dom';
import { Ui, isCraftId } from './ui/ui';

const overlay = document.getElementById('ui')!;
const loaded = load(Date.now());
const away = Date.now() - loaded.state.savedAt;
const game = new Game(loaded.state);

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

const { savedAt } = loaded.state;
ui.saves = autosave;
game.settle();
// It may have rained in the meantime.
const ripened = game.ripenedSince(savedAt);

const fishing = new FishScene(game, ui), crafting = new CraftScene(game, ui);
const phaser = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#74b544',
  pixelArt: true,
  scale: { mode: Phaser.Scale.NONE, ...measure() },
  audio: { noAudio: true },
  disableContextMenu: true,
  banner: false,
  scene: [new FarmScene(game, ui, overlay), new FieldScene(game, ui, overlay), new PenScene(game, ui, overlay), fishing, new TankScene(game, ui), crafting],
});
follow(phaser);
// Phaser switches with the next frame, so it cannot be asked which scene is on.
let on = 'farm';
ui.onView = (view) => {
  const from = on;
  on = view === null ? 'farm' : typeof view === 'number' ? 'field' : view === 'tanks' ? 'tanks' : isCraftId(view) ? 'craft' : isWaterId(view) ? 'fish' : 'pen';
  if (from !== on) phaser.scene.getScene(from).scene.switch(on, { plot: view, id: view });
  else if (on === 'fish' && isWaterId(view)) fishing.arrive(view);
  else if (on === 'craft' && isCraftId(view)) crafting.arrive(view);
};

// Started from the home screen, the browser is asked to keep the save for good.
if (window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) void navigator.storage?.persist?.();

if (loaded.problem) ui.toast(`Your old save could not be read. ${loaded.problem}`);
else if (loaded.returning && away > 60_000) {
  ui.toast(`Welcome back! You were away for ${duration(away)}${ripened ? `, and ${ripened} ${ripened === 1 ? 'plant is' : 'plants are'} ripe` : ''}.`, 'good');
}
