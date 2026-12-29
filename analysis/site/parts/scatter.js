// Quality vs cost: one point per configuration, a line from each single model to the pairs it is compared with. Partial
// rows are faint dots that show their names and lines when they are pointed at.
(function (OB) {
  'use strict';

  // ---------------------------------------------------------------- what is plotted

  /**
   * The panels of a suite, one per task set with at least two points: [{ id, title, metric, unit, points, links }], where `unit` names
   * the judging unit of the scores if some row was judged in another one. A point is
   * { key, entry, note, x, y, pair, primary, provider, dot, assumed, place }: `provider` colours the mark and its lines and
   * `dot` a pair's inner dot, x the mean cost per task, y the suite's own measure
   * of quality, `assumed` whether x rests on an assumed price and `place` the row's place in the leaderboard, best 0.
   */
  OB.scatterPanels = (suite) => {
    const metric = OB.qualityMetric(suite);
    return OB.groups(suite)
      .map((g) => {
        const notes = OB.notes(g.entries),
          { primary, partial } = OB.ordered(suite, g.entries, metric),
          order = [...primary, ...partial];
        const points = g.entries
          .map((entry) => ({
            key: OB.key(entry),
            entry,
            note: notes.get(OB.key(entry)),
            x: entry.cost_per_task_usd,
            y: metric.of(entry),
            pair: OB.isPair(entry),
            primary: OB.isPrimary(suite, entry),
            provider: OB.targetColours(entry).ring,
            dot: OB.targetColours(entry).dot,
            assumed: Boolean(entry.price_assumed),
            place: order.indexOf(entry),
          }))
          .filter((p) => p.x > 0 && p.y != null);
        return {
          id: g.id,
          title: g.title,
          metric,
          unit: metric.value === 'judge' ? OB.unitNote(g) : '',
          points,
          links: OB.scatterLinks(suite, points),
        };
      })
      .filter((g) => g.points.length > 1);
  };
  /**
   * The lines: { from: the single model's key, to: the pair's key, first, strong }, only where both ends are plotted.
   * `first` is in the first view: both rows are. `strong` also takes in a ranked pair's line to a partial row.
   * A pair that pools batches has a comparison for each; they are one line.
   */
  OB.scatterLinks = (suite, points) => {
    const at = new Map(points.map((p) => [p.key, p]));
    const lines = new Map(
      OB.comparisons(suite).map((x) => [
        `${OB.key(x.baseline)} ${OB.key(x.pair)}`,
        { from: OB.key(x.baseline), to: OB.key(x.pair), full: x.c.pair_ranked },
      ]),
    );
    return [...lines.values()]
      .filter((l) => at.has(l.from) && at.has(l.to))
      .map((l) => {
        const first = at.get(l.from).primary && at.get(l.to).primary;
        return { from: l.from, to: l.to, first, strong: first || l.full };
      });
  };

  // ---------------------------------------------------------------- scales

  /** The cost axis: the data's range with a tenth more on each side, in log space. */
  OB.costDomain = (values) => {
    const a = Math.log10(Math.min(...values)),
      b = Math.log10(Math.max(...values)),
      pad = Math.max(0.06, (b - a) * 0.1);
    return [10 ** (a - pad), 10 ** (b + pad)];
  };
  /** Cost ticks: the finest of these ladders that has at most `count` values in the domain. The last serves a domain too narrow for the others. */
  OB.costTicks = ([min, max], count) => {
    let out = [];
    const narrow = [1, 1.2, 1.4, 1.6, 1.8, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9];
    for (const ladder of [[1], [1, 3], [1, 2, 5], [1, 1.5, 2, 3, 5, 7], [1, 1.5, 2, 3, 4, 5, 6, 8], narrow]) {
      if (ladder === narrow && out.length > 2) break;
      const ticks = [];
      for (let p = Math.floor(Math.log10(min)); p <= Math.log10(max); p++)
        for (const k of ladder) {
          const v = Number((k * 10 ** p).toPrecision(6));
          if (v >= min && v <= max) ticks.push(v);
        }
      if (ticks.length > count && out.length > 1) break;
      out = ticks;
    }
    return out;
  };
  /** The quality axis: { domain, ticks }, round values around the data, so it does not always start at zero. Never past the metric's own end. */
  OB.qualityAxis = (values, max, count = 5) => {
    const lo = Math.min(...values),
      hi = Math.max(...values),
      span = Math.max(hi - lo, max * 0.02);
    const to = Math.min(max, lo + span),
      from = Math.max(0, to - span);
    const near = OB.niceTicks(from, to, count),
      step = near.length > 1 ? near[1] - near[0] : span;
    const round = (v) => Number(v.toPrecision(12));
    const domain = [
      round(Math.max(0, Math.floor(from / step + 1e-9) * step)),
      round(Math.min(max, Math.ceil(to / step - 1e-9) * step)),
    ];
    return { domain, ticks: OB.niceTicks(domain[0], domain[1], count + 1) };
  };

  // ---------------------------------------------------------------- lines

  /** The marks are Targets, smaller for a partial row. `r` in a layout is the mark's outer radius. */
  const size = (primary) => (primary ? 1 : 0.8),
    PX = 7 / (OB.TARGET.ring + OB.TARGET.stroke / 2);
  const core = (d) => (d.pair ? OB.TARGET.dot : OB.TARGET.single) * PX * size(d.primary);
  const toSegment = (x, y, [x1, y1], [x2, y2]) => {
    const dx = x2 - x1,
      dy = y2 - y1,
      k = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - x1 - k * dx, y - y1 - k * dy);
  };
  const STEPS = 16;
  /** The curve a → c → b as a polyline, or its two ends when it is straight. */
  const curve = (a, c, b) =>
    c
      ? Array.from({ length: STEPS + 1 }, (_, i) => {
          const t = i / STEPS,
            q = (k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t ** 2 * b[k];
          return [q(0), q(1)];
        })
      : [a, b];
  /** The marks a line passes under: near its end more room is needed, for the arrowhead. */
  OB.scatterCovered = (path, others) => {
    // Most marks are outside even the bounding box. Only nearby segments need a distance check.
    const tip = path.at(-1);
    let left = tip[0],
      right = left,
      top = tip[1],
      bottom = top;
    for (const [x, y] of path) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    return others.filter(({ cx, cy, r }) => {
      const pad = r + 5;
      if (cx < left - pad || cx > right + pad || cy < top - pad || cy > bottom + pad) return false;
      if (Math.hypot(cx - tip[0], cy - tip[1]) < pad) return true;
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1],
          b = path[i];
        if (
          cx < Math.min(a[0], b[0]) - r - 2 ||
          cx > Math.max(a[0], b[0]) + r + 2 ||
          cy < Math.min(a[1], b[1]) - r - 2 ||
          cy > Math.max(a[1], b[1]) + r + 2
        )
          continue;
        if (toSegment(cx, cy, a, b) < r + 2) return true;
      }
      return false;
    });
  };
  /**
   * How a line runs from a single model's dot to a pair's ring: { kind, path, bend, head }. `path` is a polyline, `bend`
   * the control point of a curved line, `head` its last pixels. A line that would pass under another mark is bowed, or
   * meets the ring from the side, but never left out: with no better way it runs straight. Kind 'arrow' has room for an arrowhead and 'plain' has not; where the marks almost
   * touch, a 'bridge' is drawn over them from core to core.
   */
  OB.scatterRoute = (from, to, dots, plot) => {
    const a = [from.cx, from.cy],
      b = [to.cx, to.cy],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    const ra = from.r + 1,
      rb = to.r + 2,
      room = d - ra - rb,
      along = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
    if (room < 6) {
      const start = core(from),
        end = d - core(to),
        mid = (start + end) / 2,
        half = Math.max(2, (end - start) / 2 + 0.5);
      const path = [along(a, u, mid - half), along(a, u, mid + half)];
      return { kind: 'bridge', path, bend: null, head: path };
    }
    const others = dots.filter((o) => o !== from && o !== to),
      angle = Math.atan2(-u[1], -u[0]);
    // Often no line can avoid a mark that nearly touches one of its ends.
    const against = (o) => [from, to].some((e) => Math.hypot(o.cx - e.cx, o.cy - e.cy) < o.r + e.r + 6);
    let best = null;
    // If every centred curve crosses a mark, try moving the bend towards either end.
    for (const fraction of [0.5, 1 / 3, 2 / 3, 0.15, 0.85]) {
      if (best && !best.under) break;
      const centre = along(a, u, d * fraction);
      search: for (const bow of [
        0, 8, -8, 12, -12, 16, -16, 22, -22, 30, -30, 35, -35, 40, -40, 45, -45, 55, -55, 75, -75, 100, -100,
      ])
        for (const turn of [0, 25, -25, 50, -50, 60, -60, 70, -70]) {
          if (Math.abs(bow) > Math.min(d, plot.bottom - plot.top) * 0.48) continue;
          if (best && best.cost <= Math.abs(bow) / 10) break search;
          if (best && best.cost <= Math.abs(bow) / 10 + Math.abs(turn) / 40) continue;
          const end = along(
            b,
            [Math.cos(angle + (turn * Math.PI) / 180), Math.sin(angle + (turn * Math.PI) / 180)],
            rb,
          );
          const bend = bow ? along(centre, [-u[1], u[0]], 2 * bow) : null;
          const aim = bend ?? end,
            far = Math.hypot(aim[0] - a[0], aim[1] - a[1]) || 1,
            start = along(a, [(aim[0] - a[0]) / far, (aim[1] - a[1]) / far], ra);
          const path = curve(start, bend, end);
          // A tight turn must still meet the target from outside its ring.
          if (turn && path.some(([x, y]) => Math.hypot(x - to.cx, y - to.cy) < to.r)) continue;
          const outside = path.some(
            (p) => p[1] < plot.top + 3 || p[1] > plot.bottom - 3 || p[0] < plot.left + 2 || p[0] > plot.right - 2,
          );
          // With no way round, a line goes under a partial row's mark first, then under one against its ends.
          const under = OB.scatterCovered(path, others).reduce(
              (n, o) => n + (!o.primary ? 100 : against(o) ? 900 : 1000),
              0,
            ),
            cost = (outside ? 1e4 : 0) + under + Math.abs(bow) / 10 + Math.abs(turn) / 40;
          if (!best || cost < best.cost) best = { cost, under, kind: room < 10 ? 'plain' : 'arrow', path, bend };
        }
    }
    const tip = best.path.at(-1),
      back = best.bend ?? best.path[0],
      l = Math.hypot(tip[0] - back[0], tip[1] - back[1]) || 1;
    return {
      kind: best.kind,
      path: best.path,
      bend: best.bend,
      head: [along(tip, [(back[0] - tip[0]) / l, (back[1] - tip[1]) / l], Math.min(22, l)), tip],
    };
  };

  /**
   * The area in which a pointer picks each dot: a disc cut where a neighbour is nearer, so the areas never overlap and
   * every mark's centre picks its own row. A list of polygons.
   */
  OB.scatterHits = (dots, reach = 16) =>
    dots.map((d) => {
      let shape = Array.from({ length: 24 }, (_, i) => [
        d.cx + reach * Math.cos((i * Math.PI) / 12),
        d.cy + reach * Math.sin((i * Math.PI) / 12),
      ]);
      for (const o of dots) {
        // A bisector farther than the disc's radius cannot clip it.
        if (o === d || (o.cx - d.cx) ** 2 + (o.cy - d.cy) ** 2 > 4 * reach ** 2) continue;
        const nx = o.cx - d.cx,
          ny = o.cy - d.cy,
          side = ([x, y]) => (x - (d.cx + o.cx) / 2) * nx + (y - (d.cy + o.cy) / 2) * ny;
        shape = shape.flatMap((p, i) => {
          const q = shape[(i + 1) % shape.length],
            sp = side(p),
            sq = side(q),
            k = sp / (sp - sq);
          return [
            ...(sp <= 0 ? [p] : []),
            ...(sp < 0 !== sq < 0 && sp !== sq ? [[p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]] : []),
          ];
        });
      }
      return shape;
    });

  // ---------------------------------------------------------------- labels

  const LINE = 15,
    MARK = 12,
    GAP = 6;
  /**
   * A label as lines of runs, [[{ mark | arrow | text, kind, provider, dx }]], with its size. Stacked, the executor and the note
   * take their own lines. `measure(text, kind)` gives a run's width; kind is 'name', 'quiet' (the name
   * of a partial row), 'effort' or 'note'.
   */
  OB.scatterLabel = (point, stacked, measure) => {
    const lines = [[]],
      name = point.primary ? 'name' : 'quiet';
    const put = (run, width) => {
      const l = lines.at(-1);
      l.push({ ...run, dx: l.w ?? 0 });
      l.w = (l.w ?? 0) + width;
    };
    for (const r of OB.roles(point.entry)) {
      if (r.part !== 'planner') {
        if (stacked) lines.push([]);
        else put({ text: '' }, 5);
        if (r.part === 'executor') put({ arrow: true }, 15);
        else put({ text: '+', kind: 'effort' }, measure('+', 'effort') + 5);
      }
      put({ mark: r.provider }, MARK + 4);
      put({ text: r.model, kind: name, provider: r.provider }, measure(r.model, name));
      const rest = [r.effort, r.part === 'scout' ? 'scout' : ''].filter(Boolean).join(' ');
      if (rest) put({ text: rest, kind: 'effort' }, measure(rest, 'effort') + 4);
      if (rest) lines.at(-1).at(-1).dx += 4;
    }
    if (point.note) {
      if (stacked) lines.push([]);
      const dx = stacked ? 0 : 7;
      put({ text: point.note, kind: 'note' }, measure(point.note, 'note') + dx);
      lines.at(-1).at(-1).dx += dx;
    }
    return {
      lines: lines.map((l) => [...l].filter((r) => r.text !== '')),
      widths: lines.map((l) => l.w),
      w: Math.max(...lines.map((l) => l.w)),
      h: lines.length * LINE,
    };
  };

  const hit = (a, b, px = 0, py = px) =>
    a.x < b.x + b.w + px && b.x < a.x + a.w + px && a.y < b.y + b.h + py && b.y < a.y + a.h + py;
  const fromBox = (b, x, y) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));
  /** Whether the segment a–b passes through a box (Liang–Barsky). */
  const crosses = (b, [x1, y1], [x2, y2]) => {
    let t0 = 0,
      t1 = 1;
    for (const [p, q] of [
      [x1 - x2, x1 - b.x],
      [x2 - x1, b.x + b.w - x1],
      [y1 - y2, y1 - b.y],
      [y2 - y1, b.y + b.h - y1],
    ]) {
      if (p === 0) {
        if (q < 0) return false;
      } else if (p < 0) t0 = Math.max(t0, q / p);
      else t1 = Math.min(t1, q / p);
    }
    return t0 < t1;
  };
  const turns = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  /** Whether the segments a–b and c–d cross. */
  const meet = (a, b, c, d) => turns(a, b, c) !== turns(a, b, d) && turns(c, d, a) !== turns(c, d, b);
  const crossesPath = (b, path) => path.slice(1).some((p, i) => crosses(b, path[i], p));
  /** The hairline from a dot to a label's box: [start, end], by the shortest way or to a `corner`, a point of its edge as shares of its size. */
  const leaderOf = (dot, { x, y, w, h }, corner) => {
    const to = corner
        ? [x + w * corner[0] + (corner[0] === 0 ? -5 : corner[0] === 1 ? 5 : 0), y + h * corner[1]]
        : [Math.max(x - 5, Math.min(dot.cx, x + w + 5)), Math.max(y, Math.min(dot.cy, y + h))],
      far = Math.hypot(to[0] - dot.cx, to[1] - dot.cy) || 1,
      k = (dot.r + 1) / far;
    return [[dot.cx + (to[0] - dot.cx) * k, dot.cy + (to[1] - dot.cy) * k], to];
  };
  /** The point `far` pixels along a segment. */
  const along = ([a, b], far) => {
    const k = far / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  const CORNERS = [
    [0, 0],
    [0.25, 0],
    [0.5, 0],
    [0.75, 0],
    [1, 0],
    [0, 0.5],
    [1, 0.5],
    [0, 1],
    [0.25, 1],
    [0.5, 1],
    [0.75, 1],
    [1, 1],
  ];
  /**
   * Every free place for a dot's label, each with a cost: beside the dot is best, far away or across a line is worse. A
   * place away from its dot, or about as near to another one, has a leader, and is left out where that has no room.
   */
  const places = (dot, dots, lines, plot, wide) => {
    const out = [],
      others = dots.filter((d) => d !== dot);
    /** Adds a place if it is free, with its cost. */
    const consider = (form, f, extra, [x, y, k, align], corner, clear = 2, over = false, across = false) => {
      if (k + extra + 1.2 * f >= dot.weight) return;
      const { w, h } = form,
        box = { x, y, w, h };
      if (x < plot.left + 4 || x + w > plot.right - 2 || y < plot.top + 2 || y + h > plot.bottom - 2) return;
      if (dots.some((d) => hit(box, { x: d.cx - d.r, y: d.cy - d.r, w: 2 * d.r, h: 2 * d.r }, 3, 1))) return;
      const own = fromBox(box, dot.cx, dot.cy),
        unclear = others.some((d) => fromBox(box, d.cx, d.cy) < own + 4);
      if (unclear && own < dot.r + 12) return;
      // The page's colour around a label's text would cut a line in two, so no label stands on a first-view line.
      if (
        !over &&
        lines.some(
          (l) => l.first && hit(box, l.bounds) && crossesPath({ x: x - 3, y: y + 1, w: w + 6, h: h - 2 }, l.path),
        )
      )
        return;
      const leader = unclear || own > dot.r + 11 ? leaderOf(dot, box, corner) : null;
      if (corner && (!leader || crosses(box, ...leader))) return;
      if (leader && others.some((d) => (d.primary || !across) && toSegment(d.cx, d.cy, ...leader) < d.r + clear))
        return;
      // Right beside another first-view mark a label reads as that mark's, leader or not.
      let cost =
        k +
        extra +
        1.2 * f +
        (corner ? 2 + Math.hypot(leader[1][0] - leader[0][0], leader[1][1] - leader[0][1]) / 6 : 0) +
        (unclear ? 4 : 0) +
        (unclear && others.some((d) => d.primary && fromBox(box, d.cx, d.cy) < d.r + 10) ? 12 : 0);
      if (cost >= dot.weight) return;
      for (const l of lines) {
        // A leader over a line of the first view would read as a branch of it: only where the label has no other place.
        if (leader && l.strong && l.path.some((p, i) => i && meet(leader[0], leader[1], l.path[i - 1], p)))
          cost += l.first ? 40 : 2.5;
        if (leader && l.strong && toSegment(...l.path.at(-1), ...leader) < 6) cost += 3;
        // A leader that sets out along an interval would read as a longer one.
        if (leader && l.bar && toSegment(...along(leader, 8), ...l.path) < 3) cost += 30;
        if (!hit(box, l.bounds)) continue;
        if (crossesPath(box, l.path)) cost += l.strong ? 3 : 1;
        if (l.strong && crossesPath({ x: x - 4, y: y - 1, w: w + 8, h: h + 2 }, l.head)) cost += 6;
      }
      out.push({ ...box, form, align, leader, cost });
    };
    dot.forms.forEach((form, f) => {
      const { w, h } = form;
      for (const [far, extra] of [
        [0, 0],
        [7, 2.5],
        [15, 4.5],
        [26, 6],
        [40, 7.5],
        [58, 9.5],
        [80, 12],
      ]) {
        if (extra >= dot.weight) break;
        const g = dot.r + GAP + far,
          spots = [];
        for (const [k, dy] of [
          [0, 0],
          [1.2, -0.34],
          [1.3, 0.34],
        ])
          spots.push(
            [dot.cx + g, dot.cy - h / 2 + dy * h, k, 'start'],
            [dot.cx - g - w, dot.cy - h / 2 + dy * h, k + 0.6, 'end'],
          );
        for (const [k, slide] of [
          [0, 0.5],
          [0.4, 0.25],
          [0.5, 0.75],
          [0.6, 0],
          [0.7, 1],
        ]) {
          const x = dot.cx - w * slide + (slide === 0 ? -dot.r : slide === 1 ? dot.r : 0),
            side = slide < 0.4 ? 'start' : slide > 0.6 ? 'end' : 'middle';
          spots.push([x, dot.cy - g - h + 2, k + 0.8, side], [x, dot.cy + g - 2, k + 0.9, side]);
        }
        if (far)
          for (const deg of [25, 45, 65]) {
            const gx = g * Math.cos((deg * Math.PI) / 180),
              gy = g * Math.sin((deg * Math.PI) / 180);
            for (const up of [1, 0]) {
              const y = up ? dot.cy - gy - h : dot.cy + gy;
              spots.push([dot.cx + gx, y, 0.9, 'start'], [dot.cx - gx - w, y, 1.2, 'end']);
            }
          }
        for (const spot of spots) consider(form, f, extra, spot);
      }
    });
    // The best row is never without its label: any free place in the plot will do, the nearest first. In a crowd that
    // leaves none, its leader may pass close by a mark, and at last the label may stand on a line and its leader
    // may cross partial rows.
    // `wide` adds the free places of the whole plot for a row whose near ones all went to its neighbours. At level 2 its
    // leader may also cross partial rows.
    for (const [clear, over, across] of [
      [2, false],
      [0.5, false],
      [0.5, true],
      [0.5, true, true],
    ])
      if (wide ? clear === 2 || (wide === 2 && across) : dot.first && !out.length)
        dot.forms.forEach((form, f) => {
          for (let y = plot.top + 2; y + form.h <= plot.bottom - 2; y += wide ? 10 : 5)
            for (let x = plot.left + 4; x + form.w <= plot.right - 2; x += wide ? 16 : 8)
              for (const corner of [null, ...CORNERS]) {
                consider(
                  form,
                  f,
                  12,
                  [x, y, fromBox({ ...form, x, y }, dot.cx, dot.cy) / 6, corner?.[0] > 0.5 ? 'end' : 'start'],
                  corner,
                  clear,
                  over,
                  across,
                );
              }
        });
    return out.sort((a, b) => a.cost - b.cost);
  };
  const clashes = (p, q) =>
    hit(p, q, 16, 4) ||
    (p.leader && crosses({ x: q.x - 3, y: q.y, w: q.w + 6, h: q.h }, ...p.leader)) ||
    (q.leader && crosses({ x: p.x - 3, y: p.y, w: p.w + 6, h: p.h }, ...q.leader)) ||
    (p.leader && q.leader && meet(...p.leader, ...q.leader));
  /**
   * Places labels so that none covers another or a dot. `dots`: [{ cx, cy, r, weight, forms }], where weight is what
   * leaving the label out costs, and a dot that has a `label` keeps it; one that `must` have a label gets a second and a third try over the whole plot (`wide`, its level by dot); `routes`: [{ path, head, strong, first, bar }], where `bar` is an interval. Returns a box or null for each dot. A label may push
   * others out when the whole gets better, which is repeated until nothing improves.
   */
  OB.placeLabels = (dots, routes, plot, wide = new Map()) => {
    const lines = routes.map((l) => {
      const [xs, ys] = [0, 1].map((k) => l.path.map((p) => p[k])),
        x = Math.min(...xs) - 6,
        y = Math.min(...ys) - 3;
      return { ...l, bounds: { x, y, w: Math.max(...xs) + 6 - x, h: Math.max(...ys) + 3 - y } };
    });
    let count = 0;
    const options = dots.map((d, i) =>
      (d.label ? [d.label] : places(d, dots, lines, plot, wide.get(i)))
        // A label that must show takes a far place on its later tries, whatever that costs.
        .filter((p) => p.cost < d.weight || (d.must && wide.has(i)))
        .slice(0, wide.has(i) ? 400 : 160)
        .map((p) => ({ ...p, id: count++ })),
    );
    // Each pair of places is compared many times.
    const known = new Int8Array(count * count),
      clash = (p, q) => {
        const i = p.id * count + q.id;
        return (known[i] ||= clashes(p, q) ? 1 : -1) > 0;
      };
    const cost = (at, i) => at[i]?.cost ?? dots[i].weight,
      price = (at) => at.reduce((n, _, i) => n + cost(at, i), 0);
    const free = (at, i, p) => at.every((q, j) => j === i || !q || !clash(p, q));
    const order = dots
      .map((_, i) => i)
      .sort((a, b) => dots[b].weight - dots[a].weight || options[a].length - options[b].length);
    const fill = (at) => {
      for (const i of order) if (!at[i]) at[i] = options[i].find((p) => free(at, i, p)) ?? null;
      return at;
    };
    let best = fill(dots.map(() => null));
    for (let round = 0, better = true; better && round < 12; round++) {
      better = false;
      for (const i of order) {
        for (const p of options[i]) {
          // Moving this label cannot gain more than the others would at their best places.
          const gain = order.reduce(
            (n, j) => n + (j === i ? 0 : cost(best, j) - Math.min(dots[j].weight, options[j][0]?.cost ?? Infinity)),
            0,
          );
          if (p.cost - cost(best, i) >= gain) break;
          if (p === best[i]) continue;
          const next = fill(best.map((q, j) => (j === i ? p : q && clash(p, q) ? null : q)));
          if (price(next) < price(best) - 1e-9) {
            best = next;
            better = true;
          }
        }
      }
    }
    const left = dots.flatMap((d, i) => (d.must && !best[i] ? [i] : []));
    const level = 1 + Math.max(0, ...wide.values());
    if (left.length && level < 3)
      return OB.placeLabels(dots, routes, plot, new Map([...wide, ...left.map((i) => [i, level])]));
    return best;
  };

  // ---------------------------------------------------------------- layout

  const chartHeight = (OB.scatterHeight = (width, points) => {
    const extra = Math.max(0, points.filter((p) => p.primary).length - 10);
    return width < 600 ? 372 + 9 * extra : 452 + 20 * extra;
  });
  const roughly = (text, kind) => text.length * (kind === 'note' ? 6.2 : 6.9);
  /**
   * Moves dots that would hide each other apart sideways until each shows: only where they coincide, and each as little
   * as the others allow. A crowd stands a little closer where that keeps every dot within 10px of its value.
   */
  OB.scatterSpread = (dots, plot) => {
    const by = [...dots].sort((a, b) => a.cx - b.cx || a.cy - b.cy),
      back = [...by].reverse();
    const settle = (apart) => {
      // The room two dots need sideways; none where their heights keep them apart.
      const gap = (a, b) => Math.sqrt(apart ** 2 - (a.cy - b.cy) ** 2) || -Infinity;
      // Where each dot stands when only those before it push it, and the mirror image: when only those after it do.
      const push = (list, at) =>
        list.reduce((out, d) => [...out, Math.max(at(d), ...out.map((v, j) => v + gap(list[j], d)))], []);
      const pull = (at) =>
        push(back, (d) => -at(d))
          .reverse()
          .map((v) => -v);
      const right = push(by, (d) => d.cx),
        left = pull((d) => d.cx),
        min = push(by, (d) => plot.left + d.r),
        max = pull((d) => plot.right - d.r);
      // Halfway between the two, no dot moves farther than it must; the frame comes first.
      return by.map((_, i) => Math.min(max[i], Math.max(min[i], (right[i] + left[i]) / 2)));
    };
    const to = [5, 4.6].map(settle).find((xs, k) => k || xs.every((x, i) => Math.abs(x - by[i].cx) <= 10));
    by.forEach((d, i) => {
      d.cx = to[i];
    });
  };
  /** More full-coverage rows than this make a plot crowded: it then names only the rows that OB.scatterBeaten spares. */
  OB.SCATTER_NAMES = 16;
  OB.scatterCrowded = (points) => points.filter((p) => p.primary).length > OB.SCATTER_NAMES;
  /** Whether another full-coverage row is at least as cheap and as good as this one, and better on one of the two. */
  OB.scatterBeaten = (point, points) =>
    points.some(
      (o) => o.primary && o.key !== point.key && o.x <= point.x && o.y >= point.y && (o.x < point.x || o.y > point.y),
    );
  /** A panel in pixels, its plot starting at `left`: { height, plot, x, y, xTicks, yTicks, dots, lines }. Each dot carries its label's box in `label`, or null, and its pointer area in `area`. */
  OB.scatterLayout = (panel, width, measure = roughly, left = 58) => {
    const narrow = width < 420,
      height = chartHeight(width, panel.points);
    const plot = { left, right: width - 1, top: 26, bottom: height - 46 };
    // A crowded plot names few rows and reveals the comparison lines that a name would cross on focus.
    const crowded = OB.scatterCrowded(panel.points);
    const quality = OB.qualityAxis(
      panel.points.map((p) => p.y),
      panel.metric.max,
      width < 600 ? 4 : 5,
    );
    // The scale stops short of the frame, so a point at the metric's end is not cut by it.
    const y = OB.linear(quality.domain, [
      plot.bottom - (quality.domain[0] === 0 ? 0 : 14),
      plot.top + (crowded && !narrow ? 96 : narrow ? 24 : 32),
    ]);
    const domain = OB.costDomain(panel.points.map((p) => p.x)),
      x = OB.log(domain, [plot.left, plot.right]);
    const linked = new Set(panel.links.filter((l) => l.strong).flatMap((l) => [l.from, l.to]));
    const dots = panel.points.map((p) => ({ ...p, cx: x(p.x), cy: y(p.y), r: (p.pair ? 7 : 5) * size(p.primary) }));
    OB.scatterSpread(dots, plot);
    const at = new Map(dots.map((d) => [d.key, d]));
    const lines = panel.links.map((l) => {
      const from = at.get(l.from),
        to = at.get(l.to);
      return { ...l, provider: to.provider, ...OB.scatterRoute(from, to, dots, plot) };
    });
    OB.scatterHits(dots).forEach((area, i) => {
      dots[i].area = area;
    });
    for (const d of dots) {
      const wide = OB.scatterLabel(d, false, measure),
        tall = OB.scatterLabel(d, true, measure);
      d.forms = wide.h === tall.h ? [wide] : narrow ? [tall, wide] : [wide, tall];
    }
    // The first view's labels are placed as if the others had none, so those that appear on hover move nothing. A partial row's
    // label is worth its place only where it is free, more so when a ranked pair is compared with it or when nothing
    // else would name its provider.
    const named = new Set(
      OB.scatterProviders(panel.points).map(
        (id) =>
          dots
            .filter((d) => d.provider === id || d.dot === id)
            .sort(
              (a, b) =>
                Number(b.primary) - Number(a.primary) ||
                Number(a.pair) - Number(b.pair) ||
                Number(linked.has(b.key)) - Number(linked.has(a.key)),
            )[0].key,
      ),
    );
    // The best row always has its label, wherever there is room, and a better one goes before a worse one.
    const top = Math.min(...dots.filter((d) => d.primary).map((d) => d.place));
    for (const d of dots) d.first = d.primary && d.place === top;
    const worth = (d) => (d.first ? 1000 : 100 + Math.max(0, 20 - d.place));
    const put = (weight, routes) =>
      OB.placeLabels(
        dots.map((d) => ({ ...d, weight: weight(d) })),
        routes,
        plot,
      ).forEach((box, i) => {
        dots[i].label = box;
      });
    // On a crowded plot only the rows that no other beats on both cost and quality have a name, and the best one. The
    // others say who they are on hover or tap. A provider that would be left without a name keeps its best row's.
    const spared = (d) => d.primary && (!crowded || d.first || !OB.scatterBeaten(d, dots));
    const lone = new Set(
      OB.scatterProviders(panel.points)
        .map((id) => dots.filter((d) => d.primary && (d.provider === id || d.dot === id)))
        .filter((mine) => mine.length && !mine.some(spared))
        .map((mine) => mine.sort((a, b) => a.place - b.place)[0].key),
    );
    const due = (d) => spared(d) || lone.has(d.key);
    // At full width every row of a plot that is not crowded has its name, if need be at a far place.
    for (const d of dots) d.must = lone.has(d.key) || (!crowded && width >= 900 && d.primary);
    // A listed row with an estimate stands in the first view too. Where the plot is not crowded it is named after the
    // full-coverage rows.
    const opens = (d) => !d.primary && !crowded && OB.isEstimated(d.entry) && d.entry.listed !== false,
      weigh = (d) => (due(d) ? worth(d) : opens(d) ? 60 : 0);
    put(weigh, crowded ? [] : lines.filter((l) => l.strong));
    // Keep unobstructed lines visible. Others still appear when either end is selected.
    if (crowded)
      for (const l of lines)
        if (
          l.first &&
          dots.some(
            ({ label: b }) =>
              b &&
              (crossesPath({ x: b.x - 3, y: b.y, w: b.w + 6, h: b.h }, l.path) ||
                (b.leader && l.path.some((p, i) => i && meet(...b.leader, l.path[i - 1], p)))),
          )
        )
          l.first = false;
    if (dots.some((d) => !d.primary && !opens(d)))
      put(
        (d) =>
          d.primary || opens(d)
            ? d.label
              ? weigh(d)
              : 0
            : named.has(d.key)
              ? 20
              : crowded
                ? 0
                : linked.has(d.key)
                  ? 8
                  : narrow
                    ? 3
                    : 8,
        lines,
      );
    return {
      height,
      plot,
      x,
      y,
      xTicks: OB.costTicks(domain, narrow ? 5 : width < 600 ? 6 : 8).filter((v) => x(v) < width - 15),
      yTicks: quality.ticks,
      dots,
      lines,
    };
  };
  /** The order in which the keyboard visits the points: the full-coverage rows best first, then the partial ones. */
  OB.scatterTour = (panel) => {
    const by = OB.byMetric(panel.metric),
      sorted = (list) => [...list].sort((a, b) => by(a.entry, b.entry)),
      of = (primary) => sorted(panel.points.filter((p) => p.primary === primary));
    return [...of(true), ...of(false)].map((p) => p.key);
  };
  /** The providers whose colours a set of points shows, in the page's fixed order. */
  OB.scatterProviders = (points) =>
    Object.keys(OB.PROVIDERS).filter((id) => points.some((p) => p.provider === id || p.dot === id));
  /** The pair that shows the two colours in the legend, a full-coverage one first, or null where every pair has one colour. */
  OB.scatterExample = (points) =>
    points
      .filter((p) => p.pair && p.provider !== p.dot)
      .sort((a, b) => Number(b.primary) - Number(a.primary) || a.place - b.place)[0] ?? null;

  if (typeof document === 'undefined') return;
  const { h, s } = OB;

  let root;
  let pen;
  /** Text widths as the browser will draw them; the fonts here are those of scatter.css. */
  const measure = (OB.scatterMeasure = (text, kind) => {
    pen ??= document.createElement('canvas').getContext('2d');
    const css = getComputedStyle(document.documentElement);
    pen.font =
      kind === 'note'
        ? `400 10.5px ${css.getPropertyValue('--mono')}`
        : `${kind === 'name' ? 500 : 400} 12px ${css.getPropertyValue('--sans')}`;
    return pen.measureText(text).width;
  });
  const n = (v) => Number(v.toFixed(2));
  const moneyTick = (v) => `$${v}`;
  // As many decimals as the step between ticks needs, the same for every tick.
  const qualityTick = (metric, ticks) => {
    const step = (ticks[1] ?? 1) - ticks[0],
      scaled = metric.max === 1 ? step * 100 : step;
    const digits = [0, 1, 2].find((d) => Math.abs(scaled * 10 ** d - Math.round(scaled * 10 ** d)) < 1e-6) ?? 2;
    return (v) => (metric.max === 1 ? OB.fmt.pct(v, digits) : v.toFixed(digits));
  };

  /** A point's Target. Partial coverage is smaller and paler. An assumed price breaks the outline. Without providers it takes the colour around it. */
  const shape = (OB.scatterShape = (cx, cy, { pair, primary, assumed, provider, dot }) => {
    const cls = (name, id, broken) => [name, id && `p-${id}`, broken && 'assumed'].filter(Boolean).join(' '),
      k = PX * size(primary);
    return [
      pair
        ? s('circle', {
            class: cls('sc-ring', provider, assumed),
            cx,
            cy,
            r: n(OB.TARGET.ring * k),
            'stroke-width': n(OB.TARGET.stroke * k),
          })
        : null,
      s('circle', { class: cls('sc-core', dot, assumed && !pair), cx, cy, r: n(core({ pair, primary })) }),
    ];
  });
  const at = ([x, y]) => `${n(x)} ${n(y)}`;
  const label = (OB.scatterText = (d, attrs) =>
    s(
      'g',
      attrs,
      d.label.leader ? s('path', { class: 'sc-leader', d: `M${d.label.leader.map(at).join('L')}` }) : null,
      d.label.form.lines.map((runs, i) => {
        const box = d.label,
          left = box.x + (box.align === 'start' ? 0 : (box.w - box.form.widths[i]) / (box.align === 'end' ? 1 : 2)),
          mid = box.y + LINE * (i + 0.5);
        return runs.map((r) => {
          const x = n(left + r.dx);
          if (r.mark) return OB.mark(r.mark, { size: MARK, x, y: n(mid - MARK / 2) });
          if (r.arrow) {
            const a = OB.icon('arrow', 11);
            a.setAttribute('x', x);
            a.setAttribute('y', n(mid - 5.5));
            return a;
          }
          return s('text', {
            class: `sc-${r.kind}${r.provider ? ` p-${r.provider}` : ''}`,
            x,
            y: n(mid + 4.2),
            text: r.text,
          });
        });
      }),
    ));
  /** The line from the single model to the pair: it gains strength towards the pair and ends in a small arrowhead. */
  const link = (l, id) => {
    const start = l.path[0],
      tip = l.path.at(-1),
      back = l.bend ?? start,
      d = Math.hypot(tip[0] - back[0], tip[1] - back[1]),
      ux = (tip[0] - back[0]) / d,
      uy = (tip[1] - back[1]) / d;
    const barb = (side) => at([tip[0] - ux * 5 + side * uy * 3, tip[1] - uy * 5 - side * ux * 3]);
    const attrs = {
      class: `sc-link p-${l.provider}${l.strong ? '' : ' part'}${l.first ? '' : ' more'}`,
      'data-cfg-in': `${l.from} ${l.to}`,
    };
    if (l.kind === 'bridge') return s('g', attrs, s('path', { class: 'sc-bridge', d: `M${at(start)}L${at(tip)}` }));
    return s(
      'g',
      attrs,
      s(
        'linearGradient',
        { id, gradientUnits: 'userSpaceOnUse', x1: n(start[0]), y1: n(start[1]), x2: n(tip[0]), y2: n(tip[1]) },
        s('stop', { offset: 0, 'stop-opacity': 0.3 }),
        s('stop', { offset: 1 }),
      ),
      s('path', { d: `M${at(start)}${l.bend ? `Q${at(l.bend)} ` : 'L'}${at(tip)}`, stroke: `url(#${id})` }),
      l.kind === 'arrow' ? s('path', { class: 'sc-tip', d: `M${barb(1)}L${at(tip)}L${barb(-1)}` }) : null,
    );
  };

  /** One tab stop per chart; the arrow keys move over `list`, its points in order. */
  const arrows = (OB.scatterArrows = (svg, list) => {
    let at = null;
    const rest = (m) => {
      at?.setAttribute('tabindex', '-1');
      at = m;
      at.setAttribute('tabindex', '0');
    };
    svg.addEventListener('focusin', (e) => {
      const m = e.target.closest('.sc-dot');
      if (m) rest(m);
    });
    svg.addEventListener('keydown', (e) => {
      const i = list.indexOf(e.target),
        step = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 }[
          e.key
        ];
      if (i < 0 || step === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      list[Math.max(0, Math.min(list.length - 1, step))].focus();
    });
    rest(list[0]);
  });

  const chart = (panel, suite, width, left) => {
    const lay = OB.scatterLayout(panel, width, measure, left),
      { plot, height, metric = panel.metric } = lay;
    const tick = qualityTick(metric, lay.yTicks);
    const related = new Map(lay.dots.map((d) => [d.key, []]));
    for (const l of lay.lines) {
      related.get(l.from).push(l.to);
      related.get(l.to).push(l.from);
    }
    // Rows that count are drawn last, over the partial ones.
    const lines = [...lay.lines].sort((a, b) => Number(a.strong) - Number(b.strong));
    const dots = [...lay.dots].sort((a, b) => Number(a.primary) - Number(b.primary));
    const cls = (d) => `p-${d.provider}${d.primary ? '' : ' part'}`;
    const svg = s(
      'svg',
      {
        class: 'sc-svg',
        viewBox: `0 0 ${width} ${height}`,
        width,
        height,
        role: 'group',
        'aria-label': [suite.short, panel.title, `${metric.label} by cost per task`].filter(Boolean).join(', '),
      },
      s(
        'g',
        { 'aria-hidden': 'true' },
        lay.yTicks.map((v) => [
          s('path', { class: 'gridline', d: `M${plot.left} ${n(lay.y(v))}H${plot.right}` }),
          s('text', { class: 'axis', x: plot.left - 10, y: n(lay.y(v) + 4), 'text-anchor': 'end', text: tick(v) }),
        ]),
        lay.xTicks.map((v) => [
          s('path', { class: 'gridline', d: `M${n(lay.x(v))} ${plot.top}V${plot.bottom}` }),
          s('text', {
            class: 'axis',
            x: n(lay.x(v)),
            y: plot.bottom + 18,
            'text-anchor': 'middle',
            text: moneyTick(v),
          }),
        ]),
        s('path', {
          class: 'gridline sc-frame',
          d: `M${plot.left} ${plot.top}H${plot.right}V${plot.bottom}H${plot.left}Z`,
        }),
        s('text', {
          class: 'sc-title',
          x: plot.left,
          y: 12,
          text: [metric.label, panel.unit].filter(Boolean).join(', '),
        }),
        s('text', {
          class: 'sc-title',
          x: plot.right,
          y: height - 6,
          'text-anchor': 'end',
          text: 'Cost per task, log scale',
        }),
        lines.filter((l) => l.kind !== 'bridge').map((l, i) => link(l, `sc-${panel.id}-${i}`)),
      ),
      dots.map((d) =>
        OB.tip(
          s(
            'g',
            {
              class: `sc-dot ${cls(d)}`,
              'data-cfg': d.key,
              'data-cfg-in': related.get(d.key).join(' '),
              tabindex: -1,
              role: 'img',
              'aria-label': `${[OB.label(d.entry), d.note].filter(Boolean).join(', ')}: ${metric.format(d.y)}, ${OB.valueText(
                OB.metricOf('cost'),
                d.entry,
              )}`,
            },
            s('path', { class: 'sc-hit', d: `M${d.area.map(at).join('L')}Z` }),
            s('circle', { class: 'sc-focus', cx: n(d.cx), cy: n(d.cy), r: 11 }),
            shape(n(d.cx), n(d.cy), d),
          ),
          () => OB.entryTip(d.entry, 'point', metric),
        ),
      ),
      s(
        'g',
        { 'aria-hidden': 'true' },
        lines.filter((l) => l.kind === 'bridge').map((l) => link(l)),
      ),
      s(
        'g',
        { 'aria-hidden': 'true' },
        dots
          .filter((d) => d.label)
          .map((d) =>
            OB.tip(
              label(d, { class: `sc-label ${cls(d)}`, 'data-cfg': d.key, 'data-cfg-in': related.get(d.key).join(' ') }),
              () => OB.entryTip(d.entry, 'point', metric),
            ),
          ),
      ),
    );
    const marks = new Map([...svg.querySelectorAll('.sc-dot')].map((m) => [m.dataset.cfg, m]));
    arrows(
      svg,
      OB.scatterTour(panel).map((key) => marks.get(key)),
    );
    return svg;
  };
  /** What the colours and shapes of these points mean. `more` are further items for the shapes. */
  const legend = (OB.scatterLegend = (points, left, more = [], partial = 'Partial coverage') => {
    const key = (point, ...text) =>
      h(
        'li',
        null,
        s(
          'svg',
          {
            class: `sc-key${point.primary ? '' : ' part'}`,
            viewBox: '0 0 16 16',
            width: 16,
            height: 16,
            'aria-hidden': 'true',
          },
          shape(8, 8, point),
        ),
        text,
      );
    const two = OB.scatterExample(points);
    return h(
      'div',
      { class: 'sc-legend', style: { 'margin-left': `${left}px` } },
      h(
        'ul',
        { 'aria-label': 'Providers' },
        OB.scatterProviders(points).map((id) =>
          h('li', { class: `p-${id}` }, h('i', { class: 'sc-swatch' }), OB.mark(id, { size: 13 }), OB.PROVIDERS[id]),
        ),
      ),
      h(
        'ul',
        { 'aria-label': 'Shapes' },
        key({ primary: true }, 'Single'),
        points.some((p) => p.pair)
          ? key(
              { pair: true, primary: true, provider: two?.provider, dot: two?.dot },
              h('span', null, 'Pair ', h('span', { class: 'muted', text: 'planner ring, executor dot' })),
            )
          : null,
        points.some((p) => !p.primary) ? key({}, partial) : null,
        points.some((p) => p.assumed)
          ? key({ pair: points.every((p) => !p.assumed || p.pair), primary: true, assumed: true }, 'Assumed price')
          : null,
        more,
      ),
    );
  });

  // Reserve the exact plot heights so a jump to a later section stays put.
  // Keep only the latest layout request while the plot is off screen.
  let observer, pending;
  const renderPlots = () => {
    if (!pending) return;
    observer.disconnect();
    pending();
    pending = null;
    if (OB.state.hover) OB.paintHover();
  };
  const draw = (state, ctx) => {
    observer.disconnect();
    pending = null;
    const suite = OB.view(ctx.data, state),
      panels = OB.scatterPanels(suite),
      points = panels.flatMap((p) => p.points);
    if (!panels.length) return root.replaceChildren();
    const total = Math.floor(ctx.width()),
      across = panels.length > 1 && total >= 860 ? panels.length : 1,
      gap = 40,
      left = total < 700 ? 44 : 58;
    const width = Math.floor((total - gap * (across - 1)) / across);
    const slots = panels.map((p) => h('div', { style: { height: `${chartHeight(width, p.points)}px` } }));
    const plots = h(
      'div',
      { class: 'sc-panels', style: { '--n': across } },
      panels.map((p, i) => h('div', null, p.title ? h('h3', { class: 'group', text: p.title }) : null, slots[i])),
    );
    root.replaceChildren(plots, legend(points, left));
    pending = () => panels.forEach((p, i) => slots[i].replaceWith(chart(p, suite, width, left)));
    observer.observe(plots);
  };
  OB.register({
    id: 'scatter',
    mount(el) {
      root = el;
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting && root.contains(e.target))) renderPlots();
        },
        { rootMargin: '480px 0px' },
      );
      addEventListener('beforeprint', renderPlots);
      el.closest('section').addEventListener('focusin', renderPlots);
    },
    update(state, changed, ctx) {
      if (['mount', 'suite', 'all', 'width'].some((k) => changed.has(k))) draw(state, ctx);
    },
  });
})(globalThis.OB);
