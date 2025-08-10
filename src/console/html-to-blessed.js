import {blessed} from "./bun-blessed-shims";
import { parse } from 'node-html-parser';


function parseStyle(str='') {
    const out = {};
    str.split(';').forEach(p => {
      const [k, v] = p.split(':').map(s => s && s.trim());
      if (k && v) out[k] = v;
    });
    return out;
  }
  
  function applyStyle(widget, style) {
    widget.style = widget.style || {};
    const num = v => (/^\d+$/.test(v) ? Number(v) : v);
    for (const [k, v] of Object.entries(style)) {
      switch (k) {
        case 'top':    widget.top = num(v); break;
        case 'left':   widget.left = num(v); break;
        case 'width':  widget.width = v; break;
        case 'height': widget.height = v; break;
        case 'padding': widget.padding = num(v); break;
        case 'border': widget.border = typeof v === 'string' ? { type: v } : v; break;
        default: widget.style[k] = v;
      }
    }
  }
  
  function createWidgetForTag(tag, attrs) {
    const style = attrs.style ? parseStyle(attrs.style) : {};
    if (tag === 'span' || tag === 'text') {
      const w = blessed.text({ content: '', shrink: true, style: {} });
      applyStyle(w, style);
      return w;
    }
    const w = blessed.box({ width: '100%', height: '100%', style: {} });
    applyStyle(w, style);
    return w;
  }
  
  export function renderHtmlInto(rootWidget, html) {
    // lowerCaseTagName helps consistency
    const dom = parse(html, { comment: false, lowerCaseTagName: true });
  
    // clear current children
    for (const ch of [...(rootWidget.children || [])]) ch.detach();
  
    function isText(n)     { return n && n.nodeType === 3; }
    function isElement(n)  { return n && n.nodeType === 1 && !!n.tagName; } // tagName must exist
  
    function walk(node, parent) {
      if (!node) return;
  
      // TEXT
      if (isText(node)) {
        const txt = node.rawText;
        if (txt && txt.trim()) parent.append(blessed.text({ content: txt, style: {} }));
        return;
      }
  
      // Non-element or “document-like element” with no tagName → just descend
      if (!isElement(node)) {
        if (node.childNodes?.length) {
          for (const c of node.childNodes) walk(c, parent);
        }
        return;
      }
  
      // REAL ELEMENT
      const tag = node.tagName.toLowerCase();
      const attrs = node.attributes || {};
      const w = createWidgetForTag(tag, attrs);
      parent.append(w);
  
      if (node.childNodes?.length) {
        for (const c of node.childNodes) walk(c, w);
      }
    }
  
    // Start from dom.childNodes (document root can have null tagName)
    const roots = dom.childNodes?.length ? dom.childNodes : [dom];
    for (const n of roots) walk(n, rootWidget);
  }