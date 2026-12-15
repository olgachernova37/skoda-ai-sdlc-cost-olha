// Ticket X-Ray: measurement logic and rendering.
// Labels table cells on phones (the .stack tables).
new MutationObserver(() => {
  for (const c of document.querySelectorAll(".stack td:not([data-l])")) {
    let i = 0,
      p = c;
    while ((p = p.previousElementSibling)) i += p.colSpan;
    c.dataset.l = c.closest("table").rows[0].cells[i]?.textContent || "";
  }
}).observe(document, { childList: true, subtree: true });

{
  const LOC = { cs: "cs-CZ", en: "en-GB", de: "de-DE", uk: "uk-UA" },
    M = 6e4,
    GAP = 30 * M,
    PAD = 15 * M,
    STEPS = ["dev", "review", "test"],
    BOUND = { dev: ["start", "pr"], review: ["pr", "approve"], test: ["approve", "done"] };
  let lang = "cs";
  try {
    const s = localStorage.getItem("xr-lang");
    if (T[s]) lang = s;
  } catch (e) {}
  let data = SAMPLE,
    model = null,
    sel = null,
    story = null,
    exStep = 1,
    gaugeDone = false,
    rate = 700,
    price = 250;
  const $ = (id) => document.getElementById(id);
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const L = (k) => T[lang][k] ?? T.cs[k] ?? k;
  const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
  const tt = (x) => (x && typeof x === "object" ? x[lang] || x.en || x.cs || "" : String(x ?? ""));
  const nf = (n, d = 0) =>
    new Intl.NumberFormat(LOC[lang], { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
  const czk = (n) =>
    new Intl.NumberFormat(LOC[lang], { style: "currency", currency: "CZK", maximumFractionDigits: 0 }).format(
      n,
    );
  const hm = (ms) => {
    const m = Math.round(ms / M),
      h = Math.floor(m / 60),
      r = m % 60,
      H = " " + L("uh"),
      N = " " + L("um");
    return h ? (r ? h + H + " " + r + N : h + H) : r + N;
  };
  const dur = (ms) => (ms >= 864e5 ? nf(ms / 864e5, 1) + " " + L("days") : hm(ms));
  const day = (t) =>
    new Intl.DateTimeFormat(LOC[lang], { weekday: "short", day: "numeric", month: "numeric" }).format(t);
  const dm = (t) => new Intl.DateTimeFormat(LOC[lang], { day: "numeric", month: "numeric" }).format(t);
  const clock = (t) => new Intl.DateTimeFormat(LOC[lang], { hour: "2-digit", minute: "2-digit" }).format(t);
  const money = (ms, tok) => (ms / 36e5) * rate + (tok * price) / 1e6;
  const plur = (n, base) => {
    const a = n % 10,
      b = n % 100,
      k =
        lang === "uk"
          ? a === 1 && b !== 11
            ? 1
            : a > 1 && a < 5 && (b < 12 || b > 14)
              ? 2
              : 5
          : lang === "cs"
            ? n === 1
              ? 1
              : n > 1 && n < 5
                ? 2
                : 5
            : n === 1
              ? 1
              : 5;
    return n + " " + L(base + k);
  };
  const ticks = (n) => plur(n, "tick");
  const nice = (v) => {
    if (v <= 0) return 1;
    const p = 10 ** Math.floor(Math.log10(v)),
      f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  };

  function calc(d) {
    const out = d.tickets.map((tk) => {
      const ev = tk.events
        .map((a) => ({
          t: new Date(a[0]).getTime(),
          actor: String(a[1]),
          type: String(a[2]),
          x: a[3],
          y: a[4],
        }))
        .filter((e) => !isNaN(e.t))
        .sort((a, b) => a.t - b.t);
      const at = (ty) => (ev.find((e) => e.type === ty) || {}).t;
      const steps = STEPS.map((k) => ({ k, start: at(BOUND[k][0]), end: at(BOUND[k][1]) })).filter(
        (s) => s.start != null && s.end != null && s.end >= s.start,
      );
      if (!steps.length) throw new Error("steps");
      for (const e of ev)
        e.step = (
          steps.find((s) => e.t > s.start && e.t <= s.end) ||
          steps.find((s) => e.t >= s.start && e.t <= s.end) ||
          {}
        ).k;
      for (const s of steps) {
        const mine = ev.filter((e) => e.step === s.k),
          by = {};
        mine.forEach((e) => (by[e.actor] = by[e.actor] || []).push(e.t));
        s.sessions = [];
        for (const a in by) {
          let f = by[a][0],
            l = f;
          for (const t of by[a].slice(1)) {
            if (t - l > GAP) {
              s.sessions.push({ a, s: f - PAD, e: l + PAD });
              f = t;
            }
            l = t;
          }
          s.sessions.push({ a, s: f - PAD, e: l + PAD });
        }
        s.people = s.sessions.reduce((n, x) => n + x.e - x.s, 0);
        const iv = s.sessions
            .map((x) => [Math.max(x.s, s.start), Math.min(x.e, s.end)])
            .filter((x) => x[1] > x[0])
            .sort((a, b) => a[0] - b[0]),
          u = [];
        for (const x of iv) {
          const p = u[u.length - 1];
          if (p && x[0] <= p[1]) p[1] = Math.max(p[1], x[1]);
          else u.push(x.slice());
        }
        s.union = u;
        s.act = u.reduce((n, x) => n + x[1] - x[0], 0);
        s.open = s.end - s.start;
        s.wait = Math.max(0, s.open - s.act);
        s.tok = mine.filter((e) => e.type === "ai").reduce((n, e) => n + (+e.x || 0), 0);
      }
      const sum = (k) => steps.reduce((n, s) => n + s[k], 0);
      return {
        id: String(tk.id),
        title: tk.title,
        sp: +tk.sp || 0,
        ev,
        steps,
        ai: ev.some((e) => e.type === "ai"),
        start: steps[0].start,
        end: steps[steps.length - 1].end,
        people: sum("people"),
        tok: sum("tok"),
        open: sum("open"),
        wait: sum("wait"),
        act: sum("act"),
        devPeople: (steps.find((s) => s.k === "dev") || { people: 0 }).people,
      };
    });
    const avg = {};
    for (const k of STEPS) {
      const xs = out.map((t) => t.steps.find((s) => s.k === k)).filter(Boolean);
      if (xs.length)
        avg[k] = {
          wait: xs.reduce((n, s) => n + s.wait, 0) / xs.length,
          act: xs.reduce((n, s) => n + s.act, 0) / xs.length,
        };
    }
    const bn = Object.keys(avg).sort((a, b) => avg[b].wait - avg[a].wait)[0];
    return { tickets: out.sort((a, b) => a.start - b.start), avg, bn };
  }

  function grid(max, fmt) {
    return [0, 0.5, 1]
      .map((f) => `<div class="gl" style="bottom:${f * 100}%"><span>${fmt(max * f)}</span></div>`)
      .join("");
  }

  function render() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i]").forEach((e) => {
      e.textContent = L(e.dataset.i);
    });
    document.querySelectorAll("[data-i-alt]").forEach((e) => {
      e.alt = L(e.dataset.iAlt);
    });
    document.querySelectorAll("[data-i-label]").forEach((e) => {
      e.setAttribute("aria-label", L(e.dataset.iLabel));
    });
    document
      .querySelectorAll("[data-lang]")
      .forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === lang));
    const m = model,
      tk = m.tickets;
    const people = tk.reduce((n, t) => n + t.people, 0),
      tok = tk.reduce((n, t) => n + t.tok, 0),
      open = tk.reduce((n, t) => n + t.open, 0),
      sp = tk.reduce((n, t) => n + t.sp, 0);
    const pc = (people / 36e5) * rate,
      ac = (tok * price) / 1e6,
      tot = pc + ac,
      aiPct = tot ? (ac / tot) * 100 : 0,
      pct = nf(aiPct, 1) + " %";
    $("finding").textContent = L("f_" + m.bn);
    renderStory();
    renderEx();
    $("abBtn").setAttribute("aria-label", L("ab_h"));
    $("abBtn").title = L("ab_h");
    $("abX").setAttribute("aria-label", L("ab_close"));
    const wsum = tk.reduce((n, t) => n + t.wait, 0),
      asum = tk.reduce((n, t) => n + t.act, 0);
    {
      const g = open ? wsum / open : 0,
        cx = 120,
        cy = 100,
        r = 76,
        a0 = 135,
        sw = 270,
        av = a0 + sw * g,
        P = (a, q) =>
          [cx + q * Math.cos((a * Math.PI) / 180), cy + q * Math.sin((a * Math.PI) / 180)].map((v) =>
            v.toFixed(1),
          ),
        A = (a, b, q) => {
          const p = P(a, q),
            e = P(b, q);
          return `M${p[0]} ${p[1]}A${q} ${q} 0 ${b - a > 180 ? 1 : 0} 1 ${e[0]} ${e[1]}`;
        };
      let t = "";
      for (let i = 0; i <= 50; i++) {
        const a = a0 + (sw * i) / 50,
          mj = i % 5 === 0,
          p = P(a, r - (mj ? 17 : 11)),
          e = P(a, r - 6);
        t += `<line x1="${p[0]}" y1="${p[1]}" x2="${e[0]}" y2="${e[1]}" stroke="${mj ? "#8a93a0" : "#cfd5dc"}" stroke-width="${mj ? 1.6 : 1}"/>`;
        if (i % 10 === 0) {
          const l = P(a, r + 17);
          t += `<text x="${l[0]}" y="${l[1]}" text-anchor="middle" dominant-baseline="middle" font-size="10" font-family="JetBrains Mono,monospace" fill="#6b7684">${i * 2}</text>`;
        }
      }
      const n = P(av, r - 22),
        pct = nf(g * 100, 0) + " %";
      $("gauge").innerHTML =
        `<title id="gt">${esc(L("lg_wait"))} ${pct}</title><path d="${A(a0, a0 + sw, r)}" fill="none" stroke="#eadfd2" stroke-width="9"/><path class="ga" d="${A(a0, av, r)}" fill="none" stroke="#d0453f" stroke-width="9"/>${t}<text x="${cx}" y="${cy - 38}" text-anchor="middle" font-size="12" fill="#5d6878" font-family="Onest,sans-serif">${esc(L("lg_wait"))}</text><text class="gp" data-v="${(g * 100).toFixed(3)}" x="${cx}" y="${cy - 10}" text-anchor="middle" font-size="28" font-weight="600" fill="#d0453f" font-family="Unbounded,Onest,sans-serif">${pct}</text><line class="gn" data-deg="${(sw * g).toFixed(2)}" style="transform-origin:${cx}px ${cy}px;transform-box:view-box" x1="${cx}" y1="${cy}" x2="${n[0]}" y2="${n[1]}" stroke="#1f2a37" stroke-width="2.5" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="6" fill="#ffffff" stroke="#1f2a37" stroke-width="2"/>`;
    }
    $("hsub").textContent =
      ticks(tk.length) +
      " · " +
      dm(Math.min(...tk.map((t) => t.start))) +
      " – " +
      dm(Math.max(...tk.map((t) => t.end)));
    $("slg").innerHTML =
      `<span><i class="dot" style="background:var(--grn)"></i>${esc(L("lg_work"))} ${nf(open ? (asum / open) * 100 : 0, 0)} %</span><span>${esc(L("lg_wait"))} ${nf(open ? (wsum / open) * 100 : 0, 0)} %</span>`;
    $("rateo").textContent = czk(rate) + L("perh");
    $("priceo").textContent = czk(price);
    const k = (l, v, c, cc, hot) =>
      `<div class="kpi${hot ? " hot" : ""}"><div class="l">${l}</div><div class="v">${v}</div><span class="chip ${cc}">${c}</span></div>`;
    $("kpis").innerHTML =
      k(L("k_cost"), czk(tot), sp + " SP", "") +
      k(L("k_ppl"), nf(people / 36e5, 1) + " " + L("uh"), fill(L("k_open"), { d: dur(open) }), "o") +
      k(L("k_ai"), pct, czk(ac), "g") +
      k(L("k_bn"), L("s_" + m.bn), fill(L("k_bnc"), { d: dur(m.avg[m.bn].wait) }), "o", 1);

    const ks = STEPS.filter((s) => m.avg[s]),
      wmax = nice(Math.max(...ks.map((s) => m.avg[s].wait)) / 864e5) * 864e5;
    $("cw").innerHTML =
      grid(wmax, (v) => nf(v / 864e5, v % 864e5 ? 1 : 0) + " " + L("dsh")) +
      `<div class="cols">${ks.map((s) => `<div class="col"><div class="vl">${dur(m.avg[s].wait)}</div><div class="b" style="height:${(m.avg[s].wait / wmax) * 100}%;background:${s === m.bn ? "var(--red)" : "var(--gry)"}"></div></div>`).join("")}</div>`;
    $("cwx").innerHTML = ks
      .map((s) => `<div><b>${L("s_" + s)}</b>${fill(L("actl"), { t: hm(m.avg[s].act) })}</div>`)
      .join("");

    const sl = STEPS.map((s) => ({
      c: `var(--${s})`,
      n: L("s_" + s),
      v: (tk.reduce((n, t) => n + ((t.steps.find((x) => x.k === s) || {}).people || 0), 0) / 36e5) * rate,
    })).concat([{ c: "var(--ai)", n: L("ai_s"), v: ac }]);
    const R = 62,
      C = 2 * Math.PI * R;
    let off = 0;
    const arcs = sl
      .map((x) => {
        const len = tot ? (x.v / tot) * C : 0,
          s =
            len > 0
              ? `<circle r="${R}" cx="85" cy="85" fill="none" stroke="${x.c}" stroke-width="20" stroke-dasharray="${Math.max(len - 2, 1.2)} ${C}" stroke-dashoffset="${-(off + 1)}" transform="rotate(-90 85 85)"/>`
              : "";
        off += len;
        return s;
      })
      .join("");
    $("cm").innerHTML =
      `<svg viewBox="0 0 170 170" role="img" aria-label="${esc(L("ch_money"))}"><circle r="${R}" cx="85" cy="85" fill="none" stroke="rgba(31,42,55,.05)" stroke-width="22"/>${arcs}<text x="85" y="80" text-anchor="middle" fill="var(--mut)" font-size="11">${esc(L("tot_s"))}</text><text x="85" y="98" text-anchor="middle" fill="var(--ink)" font-size="15" font-weight="600">${esc(czk(tot))}</text></svg><ul>${sl.map((x) => `<li><span><i style="background:${x.c}"></i>${esc(x.n)}</span><b>${nf(tot ? (x.v / tot) * 100 : 0, 1)} %</b></li>`).join("")}</ul>`;

    $("leg").innerHTML = STEPS.map(
      (s) => `<span><i style="background:var(--${s})"></i>${L("s_" + s)}</span>`,
    ).join("");
    const d0 = new Date(Math.min(...tk.map((t) => t.start)));
    d0.setHours(0, 0, 0, 0);
    const d1 = new Date(Math.max(...tk.map((t) => t.end)));
    d1.setHours(24, 0, 0, 0);
    const t0 = d0.getTime(),
      span = d1.getTime() - t0,
      x = (t) => ((t - t0) / span) * 100,
      days = [];
    for (let d = new Date(d0); d < d1; d.setDate(d.getDate() + 1)) days.push(new Date(d));
    const we = days
      .filter((d) => d.getDay() % 6 === 0)
      .map((d) => `<span class="we" style="left:${x(d.getTime())}%;width:${(864e5 / span) * 100}%"></span>`)
      .join("");
    $("rows").innerHTML = tk
      .map(
        (t) =>
          `<button type="button" class="row${t.id === sel ? " sel" : ""}" data-id="${esc(t.id)}"><span><span class="id">${esc(t.id)}</span><span class="tt">${esc(tt(t.title))}</span></span><span class="trk">${we}${t.steps.map((s) => `<span class="seg" style="left:${x(s.start)}%;width:${x(s.end) - x(s.start)}%;background:color-mix(in srgb,var(--${s.k}) 28%,transparent)"></span>` + s.union.map((u) => `<span class="act" style="left:${x(u[0])}%;width:${x(u[1]) - x(u[0])}%;background:var(--${s.k})"></span>`).join("")).join("")}</span></button>`,
      )
      .join("");
    $("axis").innerHTML = days
      .map((d, i) => {
        const mon = d.getDay() === 1 || i === 0;
        return `<span class="${mon ? "mon" : ""}" style="left:${x(d.getTime() + 432e5)}%">${mon ? esc(dm(d)) : d.getDate()}</span>`;
      })
      .join("");

    const dk = (d) => {
      const z = new Date(d);
      z.setHours(0, 0, 0, 0);
      return z.getTime();
    };
    const per = days.map((d) => ({ t: d.getTime(), v: { dev: 0, review: 0, test: 0 } }));
    for (const t of tk)
      for (const s of t.steps)
        for (const z of s.sessions) {
          const o = per.find((p) => p.t === dk(z.s));
          if (o) o.v[s.k] += z.e - z.s;
        }
    const hmax = nice(Math.max(...per.map((p) => p.v.dev + p.v.review + p.v.test)) / 36e5) * 36e5;
    $("cd").innerHTML =
      grid(hmax, (v) => nf(v / 36e5, 0) + " " + L("uh")) +
      `<div class="cols">${per
        .map((p) => {
          const s = p.v.dev + p.v.review + p.v.test;
          return `<div class="col" title="${esc(dm(p.t))}: ${esc(hm(s))}"><div class="b" style="height:${(s / hmax) * 100}%">${STEPS.map((k) => (p.v[k] ? `<span style="height:${(p.v[k] / (s || 1)) * 100}%;background:var(--${k})"></span>` : "")).join("")}</div></div>`;
        })
        .join("")}</div>`;
    $("cdx").innerHTML = days
      .map((d, i) => {
        const mon = d.getDay() === 1 || i === 0;
        return `<div class="${mon ? "mon" : ""}${d.getDay() % 6 === 0 ? " we2" : ""}">${mon ? esc(dm(d)) : d.getDate()}</div>`;
      })
      .join("");

    const f0 = Math.min(...tk.map((t) => t.start)),
      f1 = Math.max(...tk.map((t) => t.end));
    $("fname").textContent = tt(data.feature);
    const kv = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`;
    $("fkv").innerHTML =
      kv(L("per"), esc(dm(f0) + " – " + dm(f1))) +
      kv(L("f_tk"), tk.length) +
      kv(L("f_sp"), sp) +
      kv(L("f_ai"), tk.filter((t) => t.ai).length + " / " + tk.length) +
      kv(L("f_cost"), `${czk(tot)} <span class="chip g">${pct} ${esc(L("ai_s"))}</span>`);
    $("lcount").textContent = ticks(tk.length);
    $("tlist").innerHTML = tk
      .map(
        (t) =>
          `<li><button type="button" data-id="${esc(t.id)}" aria-pressed="${t.id === sel}"><span class="sq" style="background:${t.ai ? "rgba(46,157,94,.12);color:var(--grn)" : "rgba(31,42,55,.06)"}">${t.sp}<small>SP</small></span><span><span class="t1"><span class="tid">${esc(t.id)}</span>${esc(tt(t.title))}</span><span class="t2"><span class="chip ${t.ai ? "g" : ""}">${t.ai ? L("withAI") : L("noAI")}</span></span></span><span class="r">${czk(money(t.people, t.tok))}<small>${fill(L("wshare"), { p: nf(t.open ? (t.wait / t.open) * 100 : 0, 0) + " %" })}</small></span></button></li>`,
      )
      .join("");

    const t = tk.find((t) => t.id === sel) || tk[0];
    $("hub").textContent = t.id;
    $("dh").textContent = t.id + " · " + tt(t.title);
    $("dpills").innerHTML =
      `<span class="chip ${t.ai ? "g" : ""}">${t.ai ? L("withAI") : L("noAI")}</span> <span class="chip">${t.sp} SP</span> <span class="chip o">${fill(L("wshare"), { p: nf(t.open ? (t.wait / t.open) * 100 : 0, 0) + " %" })}</span>`;
    const cols = ["c_step", "c_open", "c_act", "c_wait", "c_ppl", "c_tok", "c_cost"]
      .map((c) => `<th>${L(c)}</th>`)
      .join("");
    $("dt").innerHTML =
      `<thead><tr>${cols}</tr></thead><tbody>` +
      t.steps
        .map(
          (s) =>
            `<tr><td><span class="dot" style="background:var(--${s.k})"></span>${L("s_" + s.k)}</td><td>${dur(s.open)}</td><td>${hm(s.act)}</td><td>${dur(s.wait)}</td><td>${hm(s.people)}</td><td>${nf(s.tok)}</td><td>${czk(money(s.people, s.tok))}</td></tr>`,
        )
        .join("") +
      `<tr class="tot"><td>${L("c_tot")}</td><td>${dur(t.open)}</td><td>${hm(t.steps.reduce((n, s) => n + s.act, 0))}</td><td>${dur(t.wait)}</td><td>${hm(t.people)}</td><td>${nf(t.tok)}</td><td>${czk(money(t.people, t.tok))}</td></tr></tbody>`;
    const who = (a) => esc(T[lang]["a_" + a] || T.cs["a_" + a] || a);
    $("sessn").textContent = t.steps.reduce((n, s) => n + s.sessions.length, 0);
    $("evsn").textContent = t.ev.filter((e) => e.step).length;
    $("sess").innerHTML = t.steps
      .flatMap((s) => s.sessions.map((z) => ({ ...z, k: s.k })))
      .sort((a, b) => a.s - b.s)
      .map(
        (z) =>
          `<li><span class="when">${esc(day(z.s))}<br>${clock(z.s)}–${clock(z.e)}</span><span><span class="dot" style="background:var(--${z.k})"></span><b>${hm(z.e - z.s)}</b> · ${who(z.a)}<br><span class="who">${L("s_" + z.k)}</span></span></li>`,
      )
      .join("");
    const desc = (e) =>
      e.type === "commit"
        ? 'Commit: <span class="code">' + esc(t.id + " " + e.x) + "</span>"
        : e.type === "ai"
          ? fill(esc(L("ev_ai")), {
              p: '<span class="code">' + esc(t.id + " | " + (e.y || "")) + "</span>",
              n: nf(+e.x || 0),
            })
          : esc(T[lang]["ev_" + e.type] || e.type);
    $("evs").innerHTML = t.ev
      .filter((e) => e.step)
      .map(
        (e) =>
          `<li><span class="when">${esc(day(e.t))}<br>${clock(e.t)}</span><span><span class="dot" style="background:var(--${e.step})"></span>${desc(e)}<br><span class="who">${who(e.actor)}</span></span></li>`,
      )
      .join("");

    $("ins").textContent = fill(L("ins"), {
      step: L("s_" + m.bn),
      wait: dur(m.avg[m.bn].wait),
      act: hm(m.avg[m.bn].act),
      ai: pct,
    });
    $("pil").textContent = L("p_" + m.bn);
    $("chain").innerHTML = ["ch1", "ch2", "ch3"]
      .map((c) => `<span>${L(c)}</span>`)
      .join('<i aria-hidden="true">→</i>');
    const grp = (f) => {
      const g = tk.filter(f),
        s = g.reduce((n, t) => n + t.sp, 0);
      return s
        ? {
            h: g.reduce((n, t) => n + t.devPeople, 0) / s,
            c: g.reduce((n, t) => n + money(t.people, t.tok), 0) / s,
          }
        : null;
    };
    const A = grp((t) => t.ai),
      B = grp((t) => !t.ai);
    const bars = (fa, fb, f) => {
      const mx = Math.max(fa, fb) || 1;
      return [
        [L("withAI"), fa, "var(--grn)"],
        [L("noAI"), fb, "#c3cad3"],
      ]
        .map(
          (r) =>
            `<div class="cb"><span>${r[0]}</span><div class="t"><div style="width:${(r[1] / mx) * 100}%;background:${r[2]}"></div></div><output>${f(r[1])}</output></div>`,
        )
        .join("");
    };
    if (A && B) {
      const p = Math.round(Math.abs(1 - A.h / B.h) * 100);
      $("cmpres").innerHTML = esc(fill(L(A.h <= B.h ? "less" : "more"), { p }));
      $("cmpa").innerHTML = bars(A.h, B.h, hm);
      $("cmpb").innerHTML = bars(A.c, B.c, czk);
    } else {
      $("cmpres").textContent = L("none");
      $("cmpa").innerHTML = "";
      $("cmpb").innerHTML = "";
    }
  }

  function use(d) {
    const m = calc(d);
    data = d;
    model = m;
    const b = m.tickets
      .map((t) => ({ t, s: t.steps.find((s) => s.k === m.bn) }))
      .filter((o) => o.s)
      .sort((a, b) => b.s.wait - a.s.wait)[0];
    sel = (b ? b.t : m.tickets[0]).id;
    story = sel;
    buildBar();
    render();
  }

  // First screen: one ticket told as a story, with open time vs. real work.
  const storyT = () => model.tickets.find((x) => x.id === story) || model.tickets[0];
  function buildBar() {
    const t = model.tickets.find((x) => x.id === story) || model.tickets[0],
      span = t.end - t.start || 1,
      x = (v) => ((Math.min(Math.max(v, t.start), t.end) - t.start) / span) * 100;
    let h = "";
    const d = new Date(t.start);
    d.setHours(24, 0, 0, 0);
    for (; d.getTime() < t.end; d.setDate(d.getDate() + 1)) h += `<u style="left:${x(d.getTime()).toFixed(2)}%"></u>`;
    t.steps
      .flatMap((s) => s.union)
      .sort((a, b) => a[0] - b[0])
      .forEach((u, i) => {
        h += `<i style="left:${x(u[0]).toFixed(2)}%;width:${(x(u[1]) - x(u[0])).toFixed(2)}%;animation-delay:${(1.15 + i * 0.09).toFixed(2)}s"></i>`;
      });
    $("sbar").innerHTML = h;
  }
  function renderStory() {
    const t = storyT(),
      days = t.open / 864e5,
      hrs = t.people / 36e5,
      dTxt = days >= 1.5 ? plur(Math.round(days), "pd") : dur(t.open),
      hTxt = hrs >= 2 ? plur(Math.round(hrs), "hr") : hm(t.people);
    $("story").innerHTML = fill(esc(L("story")), {
      id: `<b>${esc(t.id)}</b>`,
      d: `<b class="r">${esc(dTxt)}</b>`,
      h: `<b class="g">${esc(hTxt)}</b>`,
    });
    $("sdays").innerHTML =
      `<span>${esc(day(t.start))} ${clock(t.start)}</span><span>${esc(day(t.end))} ${clock(t.end)}</span>`;
    const wp = t.open ? (t.wait / t.open) * 100 : 0;
    $("sleg").innerHTML =
      `<span><i class="dot" style="background:var(--grn)"></i>${esc(L("lg_work"))} ${nf(100 - Math.round(wp))} %</span><span><i class="dot" style="background:#f5d8d6;box-shadow:inset 0 0 0 1px #e7b3af"></i>${esc(L("lg_wait"))} ${nf(Math.round(wp))} %</span>`;
  }

  // "How we solve it": each step button shows a live example on the story ticket.
  const DOT = { start: "#1f2a37", pr: "#1f2a37", commit: "var(--blue)", ai: "var(--yel)" };
  function renderEx() {
    const t = storyT(),
      bn = model.bn,
      mark = (s) => esc(s).replace(esc(t.id), `<mark>${esc(t.id)}</mark>`);
    $("exh").textContent = fill(L("exh"), { id: t.id, t: tt(t.title) });
    let h = "";
    if (exStep === 1) {
      const c = t.ev.find((e) => e.type === "commit"),
        a = t.ev.find((e) => e.type === "ai");
      h =
        `<div class="idl"><span class="src">Jira</span><code>${mark(t.id + " · " + tt(t.title))}</code><span class="mut">${esc(L("e1j"))}</span></div>` +
        (c
          ? `<div class="idl"><span class="src">Git</span><code>${mark(t.id + " " + c.x)}</code><span class="mut">${esc(L("e1g"))}</span></div>`
          : "") +
        (a
          ? `<div class="idl"><span class="src">AI</span><code>${mark(t.id + " | " + (a.y || ""))}</code><span class="mut">${esc(L("e1a"))} · ${esc(fill(L("e1tok"), { n: nf(+a.x || 0) }))}</span></div>`
          : "") +
        `<p class="note">${esc(L("e1n"))}</p>`;
    } else if (exStep === 2) {
      const st = t.steps[0],
        z = st.sessions.slice().sort((a, b) => a.s - b.s)[0],
        evs = t.ev.filter((e) => e.actor === z.a && e.t >= z.s && e.t <= z.e),
        lo = z.s - 10 * M,
        hi = z.e + 10 * M,
        x = (v) => (((v - lo) / (hi - lo)) * 100).toFixed(2),
        next = t.ev.find((e) => e.actor === z.a && e.t > z.e);
      h =
        `<div class="mt"><span class="edge" style="left:${x(z.s)}%">${clock(z.s)}</span><span class="edge r" style="left:${x(z.e)}%">${clock(z.e)}</span><div class="band" style="left:${x(z.s)}%;width:${(x(z.e) - x(z.s)).toFixed(2)}%"></div>` +
        evs
          .map(
            (e) =>
              `<span class="ev" style="left:${x(e.t)}%;background:${DOT[e.type] || "var(--mut)"}" title="${esc(e.type)}"></span><span class="tm" style="left:${x(e.t)}%">${clock(e.t)}</span>`,
          )
          .join("") +
        `</div><div class="mtl"><span><i class="dot" style="background:#1f2a37"></i>${esc(L("e2l1"))}</span><span><i class="dot" style="background:var(--blue)"></i>${esc(L("e2l2"))}</span><span><i class="dot" style="background:var(--yel)"></i>${esc(L("e2l3"))}</span><span><i class="dot" style="background:#d6efdf;box-shadow:inset 0 0 0 1px var(--grn)"></i>${esc(L("lg_work"))}</span></div>` +
        `<p class="note">${esc(fill(L("e2n"), { n: plur(evs.length, "pe"), a: clock(z.s), b: clock(z.e), d: hm(z.e - z.s) }))}${next ? " " + esc(fill(L("e2x"), { t: day(next.t) + " " + clock(next.t) })) : ""}</p>`;
    } else if (exStep === 3) {
      const mx = Math.max(...t.steps.map((s) => s.open)) || 1,
        top = t.steps.slice().sort((a, b) => b.wait - a.wait)[0];
      h =
        t.steps
          .map((s) => {
            const hot = s === top;
            return `<div class="wr${hot ? " hot" : ""}"><div class="wn"><span class="dot" style="background:var(--${s.k})"></span>${esc(L("s_" + s.k))}</div><div class="wb"><i style="width:${((s.open / mx) * 100).toFixed(1)}%"><b style="width:${(s.open ? (s.act / s.open) * 100 : 0).toFixed(1)}%"></b></i></div><div class="wv">${esc(L("c_open"))} ${esc(dur(s.open))} · ${esc(L("c_act"))} ${esc(hm(s.act))} · <span class="r">${esc(L("c_wait"))} ${esc(dur(s.wait))}</span>${hot ? " · " + esc(L("e3hot")) : ""}</div></div>`;
          })
          .join("") +
        `<p class="note">${esc(fill(L("e3n"), { s: L("s_" + top.k), w: dur(top.wait), a: hm(top.act) }))}</p>`;
    } else {
      const hrs = t.people / 36e5,
        pc = hrs * rate,
        ac = (t.tok * price) / 1e6;
      h =
        `<div class="fm"><div><span>${esc(L("e4p"))}</span><code>${nf(hrs, 1)} ${esc(L("uh"))} × ${esc(czk(rate) + L("perh"))}</code><span class="v">${esc(czk(pc))}</span></div>` +
        `<div><span>${esc(L("e4a"))}</span><code>${esc(fill(L("e4tok"), { n: nf(t.tok), p: czk(price) }))}</code><span class="v">${esc(czk(ac))}</span></div>` +
        `<div class="tt"><span>${esc(L("e4t"))}</span><code></code><span class="v">${esc(czk(pc + ac))}</span></div></div>` +
        `<p class="note">${esc(L("e4n"))} <span class="ink">${esc(L("p_" + bn))}</span></p>`;
    }
    $("ex").innerHTML =
      `<p class="exd"><b>${esc(L("s" + exStep + "h"))}.</b> ${esc(L("s" + exStep))}</p>` + h;
  }
  const stps = [...document.querySelectorAll(".stp")];
  function setStep(n, focus) {
    exStep = n;
    stps.forEach((b) => {
      const on = +b.dataset.step === n;
      b.setAttribute("aria-selected", on);
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    $("ex").setAttribute("aria-labelledby", "stp" + n);
    renderEx();
    if (!RM) {
      const x = $("ex");
      x.classList.remove("sw");
      void x.offsetWidth;
      x.classList.add("sw");
    }
  }
  stps.forEach((b) => b.addEventListener("click", () => setStep(+b.dataset.step)));
  document.querySelector(".steps").addEventListener("keydown", (e) => {
    const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (k) {
      e.preventDefault();
      const cur = +(e.target.closest(".stp") || {}).dataset?.step || exStep;
      setStep(((cur - 1 + k + 4) % 4) + 1, true);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setStep(e.key === "Home" ? 1 : 4, true);
    }
  });
  stps.forEach((b) => (b.tabIndex = b.getAttribute("aria-selected") === "true" ? 0 : -1));
  const pick = (id) => {
    sel = id;
    render();
    $("detail").scrollIntoView({ behavior: "smooth", block: "start" });
  };
  document.querySelectorAll("[data-lang]").forEach((b) =>
    b.addEventListener("click", () => {
      lang = b.dataset.lang;
      try {
        localStorage.setItem("xr-lang", lang);
      } catch (e) {}
      render();
    }),
  );
  $("rows").addEventListener("click", (e) => {
    const r = e.target.closest(".row");
    if (r) {
      sel = r.dataset.id;
      render();
      if (innerWidth < 1020) $("detail").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  $("tlist").addEventListener("click", (e) => {
    const r = e.target.closest("button");
    if (r) pick(r.dataset.id);
  });
  $("rate").addEventListener("input", (e) => {
    rate = +e.target.value;
    render();
  });
  $("price").addEventListener("input", (e) => {
    price = +e.target.value;
    render();
  });
  $("json").value = JSON.stringify(SAMPLE, null, 1);
  $("load").addEventListener("click", () => {
    $("err").textContent = "";
    try {
      const d = JSON.parse($("json").value);
      if (!Array.isArray(d.tickets) || !d.tickets.length) throw 0;
      use(d);
    } catch (e) {
      $("err").textContent = L("err");
    }
  });
  $("reset").addEventListener("click", () => {
    $("err").textContent = "";
    $("json").value = JSON.stringify(SAMPLE, null, 1);
    use(SAMPLE);
  });
  $("json").addEventListener("input", () => {
    $("err").textContent = "";
  });
  use(SAMPLE);
  const ab = $("ab"),
    abB = $("abBtn");
  const abSet = (o, f) => {
    ab.hidden = !o;
    abB.setAttribute("aria-expanded", o);
    if (o) $("abX").focus();
    else if (f) abB.focus();
  };
  abB.addEventListener("click", () => abSet(ab.hidden, 1));
  $("abX").addEventListener("click", () => abSet(false, 1));
  $("abC").addEventListener("click", () => abSet(false, 1));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !ab.hidden) abSet(false, 1);
  });
  document.addEventListener("click", (e) => {
    if (!ab.hidden && !ab.contains(e.target) && !abB.contains(e.target)) abSet(false);
  });

  // Accordions open and close with a short height animation.
  document.addEventListener("click", (e) => {
    const sm = e.target.closest("details.acc > summary");
    if (!sm || RM) return;
    const d = sm.parentElement,
      b = d.querySelector(":scope > .acc-b");
    if (!b || !b.animate || d.dataset.anim) return;
    e.preventDefault();
    d.dataset.anim = 1;
    b.style.overflow = "hidden";
    const done = () => {
      b.style.overflow = "";
      delete d.dataset.anim;
    };
    if (d.open) {
      const a = b.animate([{ height: b.offsetHeight + "px", opacity: 1 }, { height: "0px", opacity: 0 }], {
        duration: 220,
        easing: "ease",
      });
      a.onfinish = () => {
        d.open = false;
        done();
      };
    } else {
      d.open = true;
      b.animate([{ height: "0px", opacity: 0 }, { height: b.offsetHeight + "px", opacity: 1 }], {
        duration: 280,
        easing: "ease",
      }).onfinish = done;
    }
  });

  // Slide thumbnails open full size in a viewer.
  const lb = $("lb");
  let lbFrom = null;
  const lbSet = (b) => {
    if (b) {
      lbFrom = b;
      $("lbi").src = b.dataset.src;
      $("lbi").alt = b.querySelector("img").alt;
      $("lbc").textContent = L(b.dataset.cap);
      lb.hidden = false;
      document.documentElement.classList.add("lbo");
      $("lbx").focus();
    } else if (!lb.hidden) {
      lb.hidden = true;
      document.documentElement.classList.remove("lbo");
      if (lbFrom) lbFrom.focus();
    }
  };
  document.querySelectorAll(".th").forEach((b) => b.addEventListener("click", () => lbSet(b)));
  $("lbx").addEventListener("click", () => lbSet(null));
  lb.addEventListener("click", (e) => {
    if (e.target !== $("lbi")) lbSet(null);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") lbSet(null);
    else if (e.key === "Tab" && !lb.hidden) {
      e.preventDefault();
      $("lbx").focus();
    }
  });

  // The waiting gauge sweeps up once, the first time it scrolls into view.
  if (!RM && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((x) => x.isIntersecting) || gaugeDone) return;
        gaugeDone = true;
        io.disconnect();
        const g = $("gauge"),
          arc = g.querySelector(".ga"),
          nd = g.querySelector(".gn"),
          pv = g.querySelector(".gp");
        if (!arc || !nd || !arc.animate) return;
        const len = arc.getTotalLength(),
          o = { duration: 1300, easing: "cubic-bezier(.2,.7,.2,1)" };
        arc.animate([{ strokeDasharray: `0 ${len + 2}` }, { strokeDasharray: `${len} ${len + 2}` }], o);
        nd.animate([{ transform: `rotate(${-nd.dataset.deg}deg)` }, { transform: "rotate(0deg)" }], o);
        if (pv) {
          const v = +pv.dataset.v,
            t0 = performance.now();
          const step = (now) => {
            const p = Math.min(1, (now - t0) / 1300),
              q = 1 - Math.pow(1 - p, 3);
            if (pv.isConnected) pv.textContent = nf(v * q, 0) + " %";
            if (p < 1 && pv.isConnected) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }
      },
      { threshold: 0.6 },
    );
    io.observe($("gauge"));
  }
}
