// 敵と航の掛け合い：頭上の吹き出しと、上の帯に出る「作戦」の札（中身は tactics.js が決める）
import { RES } from './data.js';
import { PLAYS } from './tactics.js';
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export class Talk {
  constructor(hud, strip) { this.hud = hud; this.strip = strip; this.list = []; this.bags = new Map(); this.now = null; }
  clear() { for (const q of this.list) q.el.remove(); for (const el of this.bags.values()) el.remove(); this.list = []; this.bags.clear(); this.now = null; this.strip.hidden = true; }
  /** 一言を出す。同じ者の前の言葉は消える */
  say(e) {
    this.list = this.list.filter((q) => (q.uid === e.uid ? (q.el.remove(), false) : true));
    while (this.list.length >= (innerWidth < 720 ? 2 : 4)) { const k = Math.max(0, this.list.findIndex((q) => !q.main)); this.list.splice(k, 1)[0].el.remove(); }
    const el = document.createElement('div'); el.className = `fsay${e.hero ? ' hero' : ''}${e.big ? ' big' : ''}${e.boss ? ' boss' : ''}`;
    el.innerHTML = `<div class="fb">${e.boss || e.hero ? `<small>${esc(e.name)}</small>` : ''}<p>${esc(e.line)}</p></div>`;
    this.hud.append(el); this.list.push({ el, uid: e.uid, hero: !!e.hero, main: !!e.main, t: 0, life: Math.max(1.1, e.sec) });
    if (!e.main) return;
    const p = e.plan && PLAYS[e.plan], keep = this.now && !p && this.now.sq === e.sq ? this.now.plan : null;   /* 同じ隊が話しつづけているあいだは、作戦の札を残す */
    this.now = { uid: e.uid, sq: e.sq, hero: !!e.hero, x: e.x, y: e.y, t: 0, life: Math.max(p ? 6 : 2.6, e.sec + 0.6), plan: p || keep, aim: p ? e.aim : keep ? this.now.aim : null };
    const P = this.now.plan;
    this.strip.className = e.boss ? 'boss' : ''; this.strip.hidden = false;
    this.strip.innerHTML = `<span class="ic">${e.icon}</span><span class="tx"><span class="ln"><b>${esc(e.name)}</b>「${esc(e.line)}」</span>${P ? `<span class="pl"><b>${P.icon} ${P.name}</b>${this.now.aim ? `<b class="aim">狙い：${esc(this.now.aim)}</b>` : ''}${P.tip}</span>` : ''}</span>`;
  }
  /** いま話している者の場所（札を押したときに画面を動かす先） */
  where(s) { const n = this.now; if (!n) return null; const o = (n.hero ? s.units : s.foes).find((q) => q.uid === n.uid); return o ? { x: o.x, y: o.y } : { x: n.x, y: n.y }; }
  step(dt, speed, s, view, visible) {
    if (!s) return;
    const k = dt * Math.min(1.6, speed);   /* 早送りでも読めるように、言葉の消える速さは少ししか上げない。止めているあいだは消えない */
    let shown = false;
    const at = (o) => { const top = view.war.ents.get(o.uid)?.top ?? 0.5; return view.project(o.x - 0.5, o.y - 0.5, top + 0.16); };
    const inside = (p) => p.z < 1 && p.x > 30 && p.x < innerWidth - 30 && p.y > 96 && p.y < innerHeight - 90;
    this.list = this.list.filter((q) => {
      q.t += k; const o = (q.hero ? s.units : s.foes).find((f) => f.uid === q.uid && !f.dead && !f.down);
      if (!o || q.t > q.life) { q.el.remove(); return false; }
      const p = at(o), see = p.z < 1 && (q.hero || visible(o.x, o.y));
      q.el.style.visibility = see ? '' : 'hidden'; if (see) q.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      q.el.classList.toggle('out', q.t > q.life - 0.25);
      if (see && inside(p) && this.now && q.uid === this.now.uid) shown = true;
      return true;
    });
    if (this.now) { this.now.t += k; if (this.now.t > this.now.life) { this.now = null; this.strip.hidden = true; } else { this.strip.classList.toggle('seen', shown); this.strip.hidden = shown && !this.now.plan; } }   /* 吹き出しが見えているあいだ、帯には作戦だけを出す */
    /* 奪った荷：持って逃げる敵の頭上に印 */
    const has = new Set();
    for (const f of s.foes) { if (!f.bag || f.dead) continue; has.add(f.uid); let el = this.bags.get(f.uid);
      if (!el) { el = document.createElement('div'); el.className = 'fbag'; el.innerHTML = `<i>${RES[f.bag.k].icon}<b>${f.bag.n}</b></i>`; this.hud.append(el); this.bags.set(f.uid, el); }
      const p = at(f); el.style.visibility = p.z < 1 && visible(f.x, f.y) ? '' : 'hidden'; el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; }
    for (const [u, el] of this.bags) if (!has.has(u)) { el.remove(); this.bags.delete(u); }
  }
}
