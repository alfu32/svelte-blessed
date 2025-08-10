import { blessed } from "./bun-blessed-shims";
import { parse } from 'node-html-parser';

// ---------- utilities ----------
const BOOL_TRUE = new Set(['', 'true', '1', 'yes', 'on']);
const BOOL_FALSE = new Set(['false', '0', 'no', 'off', null, undefined]);

const tryJSON = (v) => {
    if (typeof v !== 'string') return v;
    let s = v.trim();
    // strip one extra brace layer:  {{...}}  ->  {...}
    if (s.startsWith('{{') && s.endsWith('}}')) s = s.slice(1, -1);
    if ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'))) {
        try { return JSON.parse(s); } catch { /* keep raw */ }
    }
    return v;

const toBool = (v) => {
    if (typeof v === 'boolean') return v;
    if (v == null) return false;
    const s = String(v).trim().toLowerCase();
    if (BOOL_TRUE.has(s)) return true;
    if (BOOL_FALSE.has(s)) return false;
    return !!s;
};
const toNumOrStr = (v) => {
    if (v == null) return v;
    if (typeof v === 'number') return v;
    const s = String(v).trim();
    if (s === '') return s;
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
    // keep %, px, fractions, etc. as strings (blessed accepts)
    return s;
};
const parseCSV = (v) => {
    if (Array.isArray(v)) return v;
    if (typeof v !== 'string') return [v];
    return v.split(',').map(s => s.trim()).filter(Boolean);
};
const parseStyle = (str='') => {
    const j = tryJSON(str);
    if (j && typeof j === 'object') return j;
    const out = {};
    String(str).split(';').forEach(p => {
      const [k, v] = p.split(':').map(s => s && s.trim());
      if (k && v != null) out[k] = v;
    });
    return out;
  };
  
  // 👉 applyStyle: call this after constructing a widget
  export function applyStyle(widget, style) {
    widget.style = widget.style || {};
    const num = v => (/^-?\d+(\.\d+)?$/.test(String(v)) ? Number(v) : v);
    for (const [k, v] of Object.entries(style || {})) {
      switch (k) {
        case 'top': case 'left': case 'right': case 'bottom':
        case 'width': case 'height':
          widget[k] = num(v); break;
        case 'padding':
          widget.padding = num(v); break;
        case 'border':
          widget.border = typeof v === 'string' ? { type: v } : v; break;
        default:
          // color & text attrs live here: fg, bg, bold, underline, etc.
          widget.style[k] = v;
      }
    }
  }
// ---------- widget registry & aliases ----------
const ALIASES = {
    div: 'box',
    span: 'text',
    'radio-button': 'radiobutton',
    'radio-set': 'radioset',
    'text-area': 'textarea',
    'text-box': 'textbox',
    'list-bar': 'listbar',
    'list-table': 'listtable',
    progress: 'progressbar',
    table: 'listtable',         // blessed core doesn't have plain table
    image: 'ansiimage'          // neo-blessed supports ansiimage/w3m image
};

const REGISTRY = {
    box: blessed.box,
    text: blessed.text,
    line: blessed.line,
    layout: blessed.layout,
    form: blessed.form,
    button: blessed.button,
    checkbox: blessed.checkbox,
    radiobutton: blessed.radiobutton,
    radioset: blessed.radioset,
    progressbar: blessed.progressbar,
    list: blessed.list,
    listbar: blessed.listbar,
    listtable: blessed.listtable,
    log: blessed.log,
    textarea: blessed.textarea,
    textbox: blessed.textbox,
    scrollbar: blessed.scrollbar,       // not constructed directly usually
    filemanager: blessed.filemanager,
    prompt: blessed.prompt,
    message: blessed.message,
    loading: blessed.loading,
    ansiimage: blessed.ansiimage
};
// Per-widget option allowlists (others pass through too)
const ALLOW = {
    _common: new Set([
        'width', 'height', 'top', 'left', 'right', 'bottom', 'align', 'valign',
        'padding', 'border', 'tags', 'keys', 'mouse', 'vi', 'scrollable', 'alwaysScroll',
        'hidden', 'shadow', 'label', 'content', 'noOverflow', 'shrink', 'scrollbar',
        'style', 'name', 'id'
    ]),
    text: new Set(['content', 'shrink', 'tags']),
    button: new Set(['content', 'mouse', 'keys', 'shrink']),
    list: new Set(['items', 'keys', 'mouse', 'vi', 'scrollbar', 'invertSelected', 'interactive']),
    listbar: new Set(['items', 'keys', 'mouse']),
    listtable: new Set(['data', 'keys', 'mouse', 'interactive']),
    progressbar: new Set(['orientation', 'filled', 'value', 'padded', 'ch', 'barFg', 'barBg']),
    textarea: new Set(['inputOnFocus', 'keys', 'mouse', 'vi']),
    textbox: new Set(['inputOnFocus', 'keys', 'mouse', 'vi']),
    checkbox: new Set(['checked']),
    radiobutton: new Set(['checked']),
    form: new Set(['keys', 'mouse']),
    layout: new Set(['width', 'height', 'top', 'left', 'layout', 'scrollable'])
};

function setFromAttr(opts,k,v){

    switch (k) {
        case 'fg': case 'bg':
        case 'bold': case 'underline': case 'blink':
        case 'inverse': case 'invisible':
        case 'border': case 'focus': case 'hover':
        case 'item': case 'selected': {
            opts.style[k] = v;
            break;
        }
        case 'top': case 'left': case 'right': case 'bottom':
        case 'width': case 'height': {
            opts[k] = toNumOrStr(v);
            break;
        }
        default: {
            opts.style[k] = v;
        }
    }
}

// ---------- attribute → option mapper ----------
function attrsToOptions(tagType, attrs) {
    const opts = { style: {} };
    const allow = new Set([...(ALLOW._common || []), ...(ALLOW[tagType] || [])]);

    for (const [rawK, rawV] of Object.entries(attrs || {})) {
        const k = rawK.trim();
        let v = tryJSON(rawV);

        if (k === 'style') {
            const st = parseStyle(v);
            // map a few common style keys
            for (const [sk, sv] of Object.entries(st)) {
                switch (sk) {
                    case 'fg': case 'bg':
                    case 'bold': case 'underline': case 'blink':
                    case 'inverse': case 'invisible':
                    case 'border': case 'focus': case 'hover':
                    case 'item': case 'selected': {
                        opts.style[sk] = sv;
                        break;
                    }
                    case 'top': case 'left': case 'right': case 'bottom':
                    case 'width': case 'height': {
                        opts[sk] = toNumOrStr(sv);
                        break;
                    }
                    default: {
                        opts.style[sk] = sv;
                    }
                }
            }
            continue;
        }

        // label supports plain string or JSON {text,side}
        if (k === 'label') {
            if (typeof v === 'string') opts.label = v;
            else opts.label = v; // pass object through
            continue;
        }

        // scrollbar may be true / JSON object / style string
        if (k === 'scrollbar') {
            if (typeof v === 'object') opts.scrollbar = v;
            else if (toBool(v)) opts.scrollbar = { ch: ' ', inverse: true };
            continue;
        }

        // booleans
        if (['keys', 'mouse', 'vi', 'shadow', 'tags', 'hidden',
            'scrollable', 'alwaysScroll', 'noOverflow', 'shrink', 'interactive',
            'inputOnFocus', 'checked'].includes(k)) {
            opts[k] = toBool(v);
            continue;
        }

        // numerics / dimensions
        if (['top', 'left', 'right', 'bottom', 'width', 'height', 'value', 'padded'].includes(k)) {
            opts[k] = toNumOrStr(v);
            continue;
        }

        // list/listbar items
        if (k === 'items') {
            opts.items = Array.isArray(v) ? v : parseCSV(v);
            continue;
        }

        // listtable data (array of arrays) — CSV "a;b|c;d" → [[a,b],[c,d]]
        if (k === 'data') {
            if (Array.isArray(v)) opts.data = v;
            else if (typeof v === 'string') {
                const rows = v.split('|').map(r => r.split(';').map(s => s.trim()));
                opts.data = rows;
            }
            continue;
        }

        // border can be "line" / "bg" / JSON
        if (k === 'border') {
            if (typeof v === 'string') opts.border = { type: v };
            else if (typeof v === 'object') opts.border = v;
            continue;
        }

        // content alias
        if (k === 'text' && tagType === 'text') {
            opts.content = String(v);
            continue;
        }

        // pass through if allowed for this widget or common
        if (allow.has(k)) {
            opts[k] = v;
        } else {
            // unknown → shove into style (so fg/bg/etc. from attrs still work)
            opts[k] = v;
        }
    }

    // sensible defaults
    if (opts.style && typeof opts.style !== 'object') opts.style = {};
    if (opts.width == null && tagType !== 'text') opts.width = '100%';
    if (opts.height == null && tagType !== 'text') opts.height = '100%';
    return opts;
}

// Resolve a tag to a blessed ctor and canonical type
function resolveWidget(tag) {
    let t = (tag || '').toLowerCase();
    if (ALIASES[t]) t = ALIASES[t];
    const ctor = REGISTRY[t] || blessed.box;
    return { type: t in REGISTRY ? t : 'box', ctor };
}

// ---------- element factory ----------
export function createWidgetForTag(tag, attrs) {
    let t = (tag || '').toLowerCase();
    if (ALIASES[t]) t = ALIASES[t];
    const ctor = REGISTRY[t] || blessed.box;
  
    // pull style out, pass the rest to ctor
    const styleObj = attrs.style ? parseStyle(attrs.style) : {};
    const { style: _ignored, ...rest } = attrs;
  
    // coerce some common attrs (optional)
    const bool = k => attrs[k] != null && String(attrs[k]).toLowerCase() !== 'false';
    if ('keys' in attrs)   rest.keys = bool('keys');
    if ('mouse' in attrs)  rest.mouse = bool('mouse');
    if ('vi' in attrs)     rest.vi = bool('vi');
  
    // create with a default style bag, then applyStyle
    const w = ctor({ style: {}, ...rest });
    applyStyle(w, styleObj);
    return w;
}

// ---------- HTML → blessed render ----------
export function renderHtmlInto(rootWidget, html) {
    const dom = parse(html, { comment: false, lowerCaseTagName: true });

    // clear current children
    for (const ch of [...(rootWidget.children || [])]) ch.detach();

    function isText(n) { return n && n.nodeType === 3; }
    function isElement(n) { return n && n.nodeType === 1 && !!n.tagName; }

    function walk(node, parent) {
        if (!node) return;

        // TEXT
        if (isText(node)) {
            const txt = node.rawText;
            if (txt && txt.trim()) parent.append(blessed.text({ content: txt, shrink: true, style: {} }));
            return;
        }

        // Non-element/root wrapper
        if (!isElement(node)) {
            if (node.childNodes?.length) for (const c of node.childNodes) walk(c, parent);
            return;
        }

        // ELEMENT
        const tag = node.tagName.toLowerCase();
        const attrs = node.attributes || {};
        const w = createWidgetForTag(tag, attrs);
        parent.append(w);

        // fast paths for contentful widgets
        if (tag === 'text' || tag === 'span') {
            const textContent = node.innerText?.trim?.() ?? '';
            if (textContent) w.setContent(textContent);
        } else if ((tag === 'list' || tag === 'listbar') && attrs.items) {
            // items already parsed in attrsToOptions ctor, nothing here
        } else if ((tag === 'listtable' || tag === 'table') && attrs.data) {
            // ditto
        }

        if (node.childNodes?.length) for (const c of node.childNodes) walk(c, w);
    }

    const roots = dom.childNodes?.length ? dom.childNodes : [dom];
    for (const n of roots) walk(n, rootWidget);
}
