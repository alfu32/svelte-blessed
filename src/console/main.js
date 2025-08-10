import './bun-blessed-shims.js';      // keep your Bun shim if needed
import blessed from 'neo-blessed';
import App from './ssr/App.ssr.js';    // ⬅️ compiled SSR version
import { renderHtmlInto } from './html-to-blessed.js';

const screen = blessed.screen({ smartCSR: true });
const root   = blessed.box({ width: '100%', height: '100%', style: {} });
screen.append(root);
screen.key(['escape','q','C-c'], () => process.exit(0));

let state = { count: 0, title: 'Svelte 4 (SSR) → Blessed' };

function draw() {
    if (typeof App.render !== 'function') {
      console.error('Console.render is not a function. Did you build with generate:"ssr"?');
      process.exit(1);
    }
  const { html } = App.render(state);
  renderHtmlInto(root, html);
  screen.render();
}

draw();
screen.key(['space'], () => { state = { ...state, count: state.count + 1 }; draw(); });
screen.key(['r'],     () => { state = { ...state, count: 0 }; draw(); });
