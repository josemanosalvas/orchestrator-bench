// A small JavaScript/TypeScript scanner for the repository checks: it finds
// comments, string literals, template literals and regex literals with their
// positions, so that a check can read what a comment or message says, or the
// literal strings a test passes, without matching inside code by accident.
// It is not a parser: a `/` is read as the start of a regex after an operator,
// an opening bracket, a comma or a keyword, and as division otherwise.

const REGEX_AFTER_WORD = /^(return|typeof|instanceof|case|do|else|in|of|new|delete|void|throw|yield|await)$/;

function unescape(body) {
  return body.replace(
    /\\(?:u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|(\r?\n)|(.))/gs,
    (all, cp, u4, x2, nl, ch) => {
      if (cp) return String.fromCodePoint(parseInt(cp, 16));
      if (u4 || x2) return String.fromCharCode(parseInt(u4 ?? x2, 16));
      if (nl) return '';
      return { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' }[ch] ?? ch;
    },
  );
}

/**
 * Tokens of `src` that are not plain code, in order:
 * { type: 'comment' | 'string' | 'template' | 'regex', value, start, end, interpolated? }.
 * `value` is the comment text, the string's value, or a template's text with
 * each `${...}` kept as written (`interpolated: true` then).
 */
export function jsTokens(src) {
  const out = [];
  scan(0, false);
  return out;

  // Scans from `i`; inside a template placeholder (`inPlaceholder`), stops after its closing `}`.
  function scan(i, inPlaceholder) {
    let prev = ''; // last significant word or punctuation
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) {
        i++;
        continue;
      }
      if (c === '/' && src[i + 1] === '/') {
        const nl = src.indexOf('\n', i);
        const end = nl < 0 ? src.length : nl;
        out.push({ type: 'comment', value: src.slice(i + 2, end), start: i, end });
        i = end;
        continue;
      }
      if (c === '/' && src[i + 1] === '*') {
        const close = src.indexOf('*/', i + 2);
        const end = close < 0 ? src.length : close + 2;
        out.push({ type: 'comment', value: src.slice(i + 2, close < 0 ? src.length : close), start: i, end });
        i = end;
        continue;
      }
      if (c === '"' || c === "'") {
        let j = i + 1;
        while (j < src.length && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
        out.push({ type: 'string', value: unescape(src.slice(i + 1, j)), start: i, end: j + 1 });
        i = j + 1;
        prev = 'literal';
        continue;
      }
      if (c === '`') {
        const start = i;
        let j = i + 1;
        let text = '';
        let interpolated = false;
        while (j < src.length && src[j] !== '`') {
          if (src[j] === '\\') {
            text += unescape(src.slice(j, j + 2));
            j += 2;
            continue;
          }
          if (src[j] === '$' && src[j + 1] === '{') {
            interpolated = true;
            const after = scan(j + 2, true);
            text += src.slice(j, after);
            j = after;
            continue;
          }
          text += src[j++];
        }
        out.push({ type: 'template', value: text, start, end: j + 1, interpolated });
        i = j + 1;
        prev = 'literal';
        continue;
      }
      if (c === '/' && (prev === '' || /^[(,=:[!&|?{};+\-*%<>~^]$/.test(prev) || REGEX_AFTER_WORD.test(prev))) {
        let j = i + 1;
        let cls = false;
        while (j < src.length && src[j] !== '\n' && (cls || src[j] !== '/')) {
          if (src[j] === '\\') j++;
          else if (src[j] === '[') cls = true;
          else if (src[j] === ']') cls = false;
          j++;
        }
        j++;
        while (j < src.length && /[a-z]/i.test(src[j])) j++;
        out.push({ type: 'regex', value: src.slice(i, j), start: i, end: j });
        i = j;
        prev = 'literal';
        continue;
      }
      if (/[\w$]/.test(c)) {
        let j = i;
        while (j < src.length && /[\w$]/.test(src[j])) j++;
        prev = src.slice(i, j);
        i = j;
        continue;
      }
      if (inPlaceholder && c === '{') depth++;
      if (inPlaceholder && c === '}') {
        if (depth === 0) return i + 1;
        depth--;
      }
      prev = c;
      i++;
    }
    return i;
  }
}

/** `src` with every comment and literal blanked to spaces (newlines and offsets kept), for matching code only. */
export function codeOnly(src, tokens = jsTokens(src)) {
  const chars = src.split('');
  for (const t of tokens)
    for (let k = t.start; k < t.end && k < chars.length; k++) if (chars[k] !== '\n') chars[k] = ' ';
  return chars.join('');
}

/** Index of the bracket that closes the one at `open` in `code` (from codeOnly), or -1. */
export function closingBracket(code, open) {
  const pairs = { '(': ')', '[': ']', '{': '}' };
  const stack = [];
  for (let k = open; k < code.length; k++) {
    if (pairs[code[k]]) stack.push(pairs[code[k]]);
    else if (code[k] === stack.at(-1)) {
      stack.pop();
      if (!stack.length) return k;
    }
  }
  return -1;
}
