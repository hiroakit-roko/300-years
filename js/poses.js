// 立つ・歩く・座るなどの姿勢（全身の関節の角度）。cast.js と wardrobe.js で共通。
const { sin, cos, PI, abs, max } = Math;
export function makePoses({ rig, hy, shin, A = 0, seat = 0.11, low = 0.14 }) {
  const { root, hips, spine, chest, neck, head } = rig, P = {}, set = (o, x = 0, y = 0, z = 0) => o.rotation.set(x, y, z);
  return Object.assign(P, {
    stand(t) { root.position.y = 0; set(hips); set(spine, 0.03 + 0.22 * A, 0, 0); set(chest, 0.012 * sin(t * 1.5) + 0.16 * A, 0, 0); set(neck, 0.02 + 0.1 * A); set(head, -0.04 - 0.4 * A); for (const s of [-1, 1]) { const n = s < 0 ? 'R' : 'L'; set(rig['arm' + n], -0.02 - 0.3 * A + 0.015 * sin(t * 1.5), 0, s * 0.12); set(rig['fore' + n], -0.22, 0, 0); set(rig['hand' + n]); set(rig['thigh' + n], 0, 0, s * 0.02); set(rig['knee' + n], 0.02); set(rig['foot' + n], 0, s * 0.18); } },
    walk(t, k = 1) { P.stand(t); const w = t * 6.2 * k, S = sin(w); root.position.y = 0.022 * abs(cos(w)) - 0.018; set(hips, 0, S * 0.09, 0); set(spine, 0.06 + 0.22 * A, -S * 0.12, 0); for (const s of [-1, 1]) { const n = s < 0 ? 'R' : 'L', q = S * s; set(rig['thigh' + n], -0.46 * q * k ** 0.5, 0, s * 0.02); set(rig['knee' + n], 0.08 + 0.75 * max(0, cos(w) * s) * k ** 0.5); set(rig['foot' + n], 0.12 * q); set(rig['arm' + n], 0.42 * q, 0, s * 0.1); set(rig['fore' + n], -0.3 - 0.15 * max(0, -q)); } },
    sit(t) { P.stand(t); root.position.y = -hy + shin + seat; for (const s of [-1, 1]) { const n = s < 0 ? 'R' : 'L'; set(rig['thigh' + n], -1.5, 0, s * 0.1); set(rig['knee' + n], 1.45); set(rig['foot' + n], 0, s * 0.1); set(rig['arm' + n], -0.5, 0, s * 0.1); set(rig['fore' + n], -0.85); } set(spine, 0.1 + 0.1 * A); },
    ground(t) { P.stand(t); root.position.y = -hy + low; set(spine, 0.2); set(chest, 0.12); for (const s of [-1, 1]) { const n = s < 0 ? 'R' : 'L'; set(rig['thigh' + n], -2.05, 0, s * 0.14); set(rig['knee' + n], 1.85); set(rig['foot' + n], 0.15, 0, 0); set(rig['arm' + n], -1.05, 0, s * -0.02); set(rig['fore' + n], -0.75); } },
    lie(t) { P.stand(t); root.position.y = -hy + low + 0.03; root.position.z = 0; set(hips, -PI / 2); set(spine, 0.02 + 0.02 * sin(t * 1.6)); set(neck, 0.1); set(head, 0.12, 0.5, 0); set(rig.armL, 0.1, 0, 0.9); set(rig.foreL, -0.4); set(rig.armR, -0.1, 0, -0.7); set(rig.foreR, -0.9); set(rig.thighL, -0.05, 0, 0.12); set(rig.thighR, -0.3, 0, -0.1); set(rig.kneeR, 0.5); },
    /** 両ひざをつく。毛皮や腰布の人用（片ひざを立てると、短い裾がももの上で縮れる） */
    knees(t) { P.stand(t); root.position.y = -hy + shin * 0.98 + 0.03; for (const n of ['L', 'R']) { set(rig['thigh' + n], n === 'L' ? 0.02 : 0.1, 0, n === 'L' ? 0.05 : -0.05); set(rig['knee' + n], n === 'L' ? 1.62 : 1.7); set(rig['foot' + n], 0.9); } set(spine, 0.1); },
    kneel(t) { P.stand(t); root.position.y = -hy + shin * 0.98 + 0.03; set(rig.thighR, 0.12); set(rig.kneeR, 1.7); set(rig.footR, 0.9); set(rig.thighL, -1.5); set(rig.kneeL, 1.5); set(spine, 0.18); },
  });
}
