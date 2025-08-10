import * as neoblessed from 'neo-blessed';
import colors from 'neo-blessed/lib/colors.js';

const isBun = !!process?.versions?.bun;
const orig = neoblessed.Element.prototype.sattr;

neoblessed.Element.prototype.sattr = function (style, fg, bg) {
    // normalize inputs so Bun doesn't hit "right side cannot be destructured"
    style = style ?? {};
    let { bold = false, underline = false, blink = false, inverse = false, invisible = false, fg: sfg = '#eeeeee', bg: sbg = '#222222' } = style;

    if (fg == null && bg == null) {
        fg = sfg ?? 'default';
        bg = sbg ?? 'default';
    }

    try {
        // prefer the library implementation
        return orig.call(this, { ...style, bold, underline, blink, inverse, invisible }, fg, bg);
    } catch {
        // Bun fallback: minimal bit-pack compatible with blessed expectations
        const evalMaybe = v => (typeof v === 'function' ? v(this) : v);
        const toColor = v => colors.convert(evalMaybe(v));
        const flags =
            ((invisible ? 16 : 0) << 18) |
            ((inverse ? 8 : 0) << 18) |
            ((blink ? 4 : 0) << 18) |
            ((underline ? 2 : 0) << 18) |
            ((bold ? 1 : 0) << 18);
        return flags | (toColor(fg) << 9) | toColor(bg);
    }
};

export const blessed = neoblessed