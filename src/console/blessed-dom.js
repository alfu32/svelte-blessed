import {blessed} from "./bun-blessed-shims";
// ---------- Blessed bootstrap ----------
export const screen = blessed.screen({ smartCSR: true });
const rootWidget   = blessed.box({ width: '100%', height: '100%' });
screen.append(rootWidget);

// quit helpers
screen.key(['escape','q','C-c'], () => process.exit(0));

// microtask-batched render
let scheduled = false;
function scheduleRender() {
  if (!scheduled) {
    scheduled = true;
    queueMicrotask(() => { scheduled = false; screen.render(); });
  }
}

// ---------- tiny VDOM enough for Svelte 4 ----------
class BaseNode {
  constructor() {
    this.parentNode = null;
    this.childNodes = [];
    this.nodeType = 0; // 1=el, 3=text, 8=comment
  }
  appendChild(n)  { return this.insertBefore(n, null); }
  insertBefore(n, ref) {
    if (n.parentNode) n.parentNode.removeChild(n);
    const i = ref ? this.childNodes.indexOf(ref) : -1;
    if (i === -1) this.childNodes.push(n); else this.childNodes.splice(i, 0, n);
    n.parentNode = this;
    this._onChildAdded?.(n, ref);
    scheduleRender();
    return n;
  }
  removeChild(n) {
    const i = this.childNodes.indexOf(n);
    if (i !== -1) {
      this.childNodes.splice(i, 1);
      n.parentNode = null;
      this._onChildRemoved?.(n);
      scheduleRender();
    }
    return n;
  }
}

class VText extends BaseNode {
  constructor(data='') {
    super(); this.nodeType = 3; this.data = String(data);
    this.widget = null; // created when attached under an element
  }
  get wholeText()  { return this.data; }
  get textContent(){ return this.data; }
  set textContent(v){ this.data = String(v); if (this.widget) this.widget.setContent(this.data); }
}

class VComment extends BaseNode {
  constructor(data='') { super(); this.nodeType = 8; this.data = String(data); }
}

class VElement extends BaseNode {
  constructor(tag, widget) {
    super(); this.nodeType = 1;
    this.tagName = tag; this.widget = widget; this.options = widget?.options || {};
    this._virtual = !widget; // only for elements like <template> (unused in Svelte 4)
    this._listeners = new Map(); // event -> Set(handlers)
  }

  // Svelte 4 uses attr(node, name, value)
  setAttribute(name, value) {
    if (this._virtual) return;
    if (value == null || value === false) {
      delete this.options[name];
      return;
    }
    // very light mapping; extend as needed
    if (name === 'style' && typeof value === 'string') {
      // parse "key:val; key2:val2"
      value.split(';').forEach(pair => {
        const [k, v] = pair.split(':').map(s=>s && s.trim());
        if (k && v) this._applyStyle(k, v);
      });
    } else if (name === 'class') {
      // ignore or map to styles if you want
    } else {
      this.options[name] = value;
      this.widget?.set?.(name, value);
    }
    scheduleRender();
  }
  _applyStyle(k, v) {
    if (!this.widget) return;
    const w = this.widget;
    const numOrStr = x => /^\d+$/.test(x) ? Number(x) : x;
    switch (k) {
      case 'width':  w.width  = v; break;
      case 'height': w.height = v; break;
      case 'top':    w.top    = numOrStr(v); break;
      case 'left':   w.left   = numOrStr(v); break;
      case 'border':
        w.border = typeof v === 'string' ? { type: v } : v; break;
      default:
        w.style = w.style || {};
        w.style[k] = v;
    }
  }

  get textContent() { return this.childNodes.map(n => n.textContent ?? '').join(''); }
  set textContent(v) {
    for (const c of [...this.childNodes]) this.removeChild(c);
    this.appendChild(new VText(String(v)));
  }

  addEventListener(type, handler) {
    if (!this.widget) return;
    let set = this._listeners.get(type);
    if (!set) { set = new Set(); this._listeners.set(type, set); }
    set.add(handler);
    const wrapped = (...args) => handler(...args);
    handler.__blessedWrapped = wrapped;
    this.widget.on(type, wrapped);
  }
  removeEventListener(type, handler) {
    if (!this.widget) return;
    const wrapped = handler.__blessedWrapped;
    if (wrapped) this.widget.off(type, wrapped);
    const set = this._listeners.get(type);
    if (set) set.delete(handler);
  }

  _onChildAdded(n) {
    if (this._virtual) return;
    if (n.nodeType === 3) { // text
      if (!n.widget) n.widget = blessed.text({ content: n.data, screen });
    } else if (n.nodeType === 8) {
      // comments are anchors only
      return;
    }
    this._rebuildChildren();
  }
  _onChildRemoved() { if (!this._virtual) this._rebuildChildren(); }

  _rebuildChildren() {
    if (!this.widget) return;
    for (const ch of [...(this.widget.children || [])]) ch.detach();
    for (const c of this.childNodes) {
      if (c.nodeType === 1 && c.widget) this.widget.append(c.widget);
      if (c.nodeType === 3 && c.widget) this.widget.append(c.widget);
    }
  }
}

// ---------- document for Svelte runtime ----------
class BlessedDocument {
  constructor() {
    this.body = new VElement('div', rootWidget); // mount target
  }
  createElement(tag) {
    // map HTML-ish tags to Blessed
    const map = {
      div:  () => blessed.box({ screen }),
      span: () => blessed.text({ screen }),
      box:  () => blessed.box({ screen }),
      text: () => blessed.text({ screen })
    };
    const factory = map[tag] || map.div;
    return new VElement(tag, factory());
  }
  createTextNode(data)    { return new VText(String(data)); }
  createComment(data='')  { return new VComment(String(data)); }
}

const document = new BlessedDocument();
global.document = document;
global.window   = { document }; // some libs look for window.document

// Make Svelte’s runtime helpers happy (they use node.parentNode/appendChild/etc.)
export { document };
