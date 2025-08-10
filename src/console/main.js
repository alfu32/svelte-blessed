// put this at the very top of src/console/main.js, before first import of blessed
import {blessed} from "./bun-blessed-shims";
import { renderHtmlInto } from './html-to-blessed.js';
import Console from './Console.ssr.js';              // default import

const screen = blessed.screen({ smartCSR: true });
const root   = blessed.box({ width: '100%', height: '100%' });
screen.append(root);
screen.key(['escape','q','C-c'], () => process.exit(0));

let state = { count: 0, title: 'Svelte 4 (SSR) → Blessed' };

function draw() {
  if (typeof Console.render !== 'function') {
    console.error('Console.render is not a function. Did you build with generate:"ssr"?');
    process.exit(1);
  }
  const { html } = Console.render(state);
  renderHtmlInto(root, html);
  screen.render();
}

draw();
screen.key(['space'], () => { state = { ...state, count: state.count + 1 }; draw(); });
screen.key(['r'],     () => { state = { ...state, count: 0 }; draw(); });

