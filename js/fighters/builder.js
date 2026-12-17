// Builds a chibi pesilat from Three.js primitives: big round head, short body, black baju silat with collar,
// folds and coloured trim, sash (bengkung) with hanging tails, mitten hands, bare feet, hair or tudung.
import * as THREE from 'three';
import { toonMaterial, addOutlines } from '../render/toon.js';
import { clothTexture } from '../render/textures.js';
import { Face } from './face.js';
import { Chain } from './secondary.js';

const BLACK = 0x1c1b24;

/** Lathe from [radius, y] profile pairs. */
function lathe(profile, segs = 20) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
}
function mesh(geo, mat, opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = opts.shadow !== false; m.receiveShadow = false;
  if (opts.outline === false) m.userData.outline = false;
  return m;
}
const joint = (name, parent, x = 0, y = 0, z = 0) => {
  const j = new THREE.Group(); j.name = name; j.position.set(x, y, z); parent.add(j); return j;
};

export function buildFighterModel(def, { outline = true } = {}) {
  const flash = { value: 0 };
  const skin = toonMaterial(def.skin, { flash });
  const cloth = toonMaterial(0xffffff, { flash, map: clothTexture('#1e1d27') });
  const clothPlain = toonMaterial(BLACK, { flash });
  const sashMat = toonMaterial(def.sash, { flash });
  const trimMat = toonMaterial(new THREE.Color(def.color).lerp(new THREE.Color(0xffd27a), 0.35), { flash });
  const hairMat = toonMaterial(def.hair.color, { flash, rim: 1.3 });

  const root = new THREE.Group(); root.name = 'fighter-' + def.id;
  const body = joint('body', root);               // squash & stretch + knockdown rotation
  const hips = joint('hips', body, 0, 0.47, 0);
  const J = { root, body, hips };

  // ---- pelvis / seluar ----
  const pelvis = mesh(new THREE.SphereGeometry(0.2, 20, 14), clothPlain);
  pelvis.scale.set(1.05, 0.7, 0.85); pelvis.position.y = 0.02;
  hips.add(pelvis);

  // ---- torso ----
  const spine = joint('spine', hips, 0, 0.04, 0); J.spine = spine;
  const torso = mesh(lathe([[0.001, 0], [0.19, 0.0], [0.205, 0.06], [0.215, 0.18], [0.232, 0.27], [0.2, 0.33], [0.12, 0.37], [0.06, 0.38], [0.001, 0.38]], 22), cloth);
  torso.scale.set(1.05, 1, 0.82);
  spine.add(torso);
  // baju hem (flare over the hips)
  const hem = mesh(lathe([[0.2, 0.06], [0.225, -0.02], [0.245, -0.08]], 22), cloth);
  hem.scale.set(1.05, 1, 0.85);
  hem.material = cloth; hem.geometry.computeVertexNormals();
  spine.add(hem);
  // front placket trim + V collar trim in the signature colour
  const plack = mesh(new THREE.BoxGeometry(0.035, 0.28, 0.02), trimMat, { outline: false });
  plack.position.set(0, 0.17, 0.19); plack.rotation.x = -0.12;
  spine.add(plack);
  for (const s of [-1, 1]) {
    const v = mesh(new THREE.BoxGeometry(0.03, 0.13, 0.02), trimMat, { outline: false });
    v.position.set(s * 0.045, 0.315, 0.165); v.rotation.set(-0.5, 0, s * 0.55);
    spine.add(v);
  }
  // collar
  const collar = mesh(new THREE.TorusGeometry(0.085, 0.028, 8, 20), clothPlain);
  collar.rotation.x = Math.PI / 2; collar.position.y = 0.37;
  spine.add(collar);
  // fold lines (darker creases)
  const creaseMat = toonMaterial(0x0f0f15, { flash });
  for (let i = 0; i < 3; i++) {
    const c = mesh(new THREE.TorusGeometry(0.205, 0.006, 4, 20, Math.PI * 0.5), creaseMat, { outline: false, shadow: false });
    c.rotation.set(Math.PI / 2, 0, Math.PI * (0.15 + i * 0.6));
    c.position.y = 0.1 + i * 0.05; c.scale.set(1.05, 0.82, 1);
    spine.add(c);
  }

  // ---- sash (bengkung) ----
  const sash = mesh(new THREE.TorusGeometry(0.205, 0.045, 10, 26), sashMat);
  sash.rotation.x = Math.PI / 2; sash.scale.set(1.04, 0.84, 1.25); sash.position.y = 0.035;
  spine.add(sash);
  const knot = mesh(new THREE.SphereGeometry(0.05, 12, 10), sashMat);
  knot.position.set(0.15, 0.03, 0.12); knot.scale.set(1, 0.8, 0.7);
  spine.add(knot);
  J.sashKnot = knot;

  // ---- neck & head ----
  const neck = joint('neck', spine, 0, 0.37, 0); J.neck = neck;
  const neckM = mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.08, 10), skin, { outline: false });
  neckM.position.y = 0.02; neck.add(neckM);
  const head = joint('head', neck, 0, 0.05, 0); J.head = head;
  const HR = 0.4;
  const headM = mesh(new THREE.SphereGeometry(HR, 32, 24), skin);
  headM.scale.set(1, 0.94, 0.96); headM.position.y = HR * 0.92;
  head.add(headM);
  J.headCenter = headM;
  // ears (not under a tudung)
  if (def.hair.type !== 'tudung') {
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.SphereGeometry(0.06, 10, 8), skin);
      ear.scale.set(0.5, 1, 0.8); ear.position.set(s * HR * 0.98, HR * 0.86, 0);
      head.add(ear);
    }
  }
  // face decal (sphere patch in front of the head)
  const face = new Face(def);
  const faceMat = toonMaterial(0xffffff, { flash, map: face.texture, transparent: true });
  faceMat.depthWrite = false; faceMat.polygonOffset = true; faceMat.polygonOffsetFactor = -4;
  const faceGeo = new THREE.SphereGeometry(HR * 1.004, 32, 20, Math.PI / 2 - 0.95, 1.9, 0.85, 1.35);
  const faceM = mesh(faceGeo, faceMat, { outline: false, shadow: false });
  faceM.rotation.y = -Math.PI / 2 + Math.PI / 2; // patch centred on +z
  faceM.scale.copy(headM.scale); faceM.position.copy(headM.position);
  faceM.renderOrder = 1;
  // SphereGeometry's phi=π/2 points to +z? x=-cos(phi)sin(theta), z=sin(phi)sin(theta) → yes.
  head.add(faceM);
  // small nose highlight
  const nose = mesh(new THREE.SphereGeometry(0.018, 8, 6), skin, { outline: false, shadow: false });
  nose.position.set(0, HR * 0.78, HR * 0.95); head.add(nose);

  const chains = [];
  buildHair(def, head, HR, hairMat, flash, chains, root, J);

  // ---- arms ----
  for (const side of [1, -1]) {
    const S = side === 1 ? 'L' : 'R';  // L = character's left = +x
    const sh = joint('sh' + S, spine, side * 0.225, 0.3, 0); J['sh' + S] = sh;
    const shoulder = mesh(new THREE.SphereGeometry(0.085, 12, 10), clothPlain);
    sh.add(shoulder);
    const upper = mesh(new THREE.CylinderGeometry(0.07, 0.078, 0.2, 12), cloth);
    upper.position.y = -0.1; sh.add(upper);
    const el = joint('el' + S, sh, 0, -0.2, 0); J['el' + S] = el;
    const elbow = mesh(new THREE.SphereGeometry(0.075, 10, 8), clothPlain, { outline: false }); el.add(elbow);
    // wide baju silat sleeve
    const fore = mesh(new THREE.CylinderGeometry(0.075, 0.098, 0.18, 12, 1, true), cloth);
    fore.material = cloth; fore.position.y = -0.09; el.add(fore);
    const cuff = mesh(new THREE.TorusGeometry(0.095, 0.012, 6, 16), trimMat, { outline: false });
    cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.18; el.add(cuff);
    const wrist = mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.06, 8), skin, { outline: false });
    wrist.position.y = -0.18; el.add(wrist);
    const ha = joint('ha' + S, el, 0, -0.2, 0); J['ha' + S] = ha;
    const mitt = mesh(new THREE.SphereGeometry(0.075, 14, 10), skin);
    mitt.scale.set(0.95, 1.1, 0.85); mitt.position.y = -0.04; ha.add(mitt);
    const thumb = mesh(new THREE.SphereGeometry(0.032, 8, 6), skin);
    thumb.scale.set(1, 1.4, 1); thumb.position.set(-side * 0.055, -0.01, 0.035); thumb.rotation.z = side * 0.5; ha.add(thumb);
    const tip = joint('tip' + S, ha, 0, -0.1, 0); J['handTip' + S] = tip;
  }

  // ---- legs ----
  for (const side of [1, -1]) {
    const S = side === 1 ? 'L' : 'R';
    const th = joint('th' + S, hips, side * 0.1, 0, 0); J['th' + S] = th;
    const thigh = mesh(new THREE.CylinderGeometry(0.105, 0.098, 0.21, 12), clothPlain);
    thigh.position.y = -0.1; th.add(thigh);
    const kn = joint('kn' + S, th, 0, -0.2, 0); J['kn' + S] = kn;
    const knee = mesh(new THREE.SphereGeometry(0.098, 10, 8), clothPlain, { outline: false }); kn.add(knee);
    const shin = mesh(new THREE.CylinderGeometry(0.096, 0.118, 0.2, 12, 1, true), cloth);
    shin.position.y = -0.1; kn.add(shin);
    const ankle = mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.07, 8), skin, { outline: false });
    ankle.position.y = -0.2; kn.add(ankle);
    const ft = joint('ft' + S, kn, 0, -0.21, 0); J['ft' + S] = ft;
    const foot = mesh(new THREE.SphereGeometry(0.07, 14, 10), skin);
    foot.scale.set(0.85, 0.55, 1.55); foot.position.set(0, -0.025, 0.045); ft.add(foot);
    const toes = mesh(new THREE.SphereGeometry(0.04, 10, 8), skin, { outline: false });
    toes.scale.set(1.4, 0.7, 1); toes.position.set(0, -0.025, 0.14); ft.add(toes);
    const tip = joint('ftip' + S, ft, 0, -0.02, 0.17); J['footTip' + S] = tip;
  }

  // sash tails hang from the knot
  chains.push(new Chain(root, knot, new THREE.Vector3(0, -0.02, 0), { segments: 4, length: 0.36, width: 0.07, thickness: 0.018, color: def.sash, flash, rest: new THREE.Vector3(0.25, -1, -0.05), stiffness: 5 }));
  chains.push(new Chain(root, knot, new THREE.Vector3(0.02, -0.02, -0.02), { segments: 4, length: 0.3, width: 0.06, thickness: 0.018, color: def.sash, flash, rest: new THREE.Vector3(0.45, -1, -0.25), stiffness: 5 }));

  if (outline) addOutlines(root, 0.014);

  return { root, joints: J, face, chains, flash, materials: { skin, cloth, sashMat, hairMat } };
}

function buildHair(def, head, HR, hairMat, flash, chains, root, J) {
  const H = def.hair;
  const cy = HR * 0.92;
  const cap = (thetaLen, r = 1.06) => {
    const m = mesh(new THREE.SphereGeometry(HR * r, 32, 18, 0, Math.PI * 2, 0, thetaLen), hairMat);
    m.position.y = cy; m.scale.set(1, 0.94, 0.96);
    head.add(m); return m;
  };
  const backShell = (thetaLen, r = 1.05, open = 1.9) => {
    // covers sides and back, leaving the face open
    const m = mesh(new THREE.SphereGeometry(HR * r, 32, 18, Math.PI / 2 + open / 2, Math.PI * 2 - open, 0, thetaLen), hairMat);
    m.position.y = cy; m.scale.set(1, 0.94, 0.96);
    head.add(m); return m;
  };

  if (H.type === 'tudung') {
    const tud = toonMaterial(H.color, { flash, rim: 1.2 });
    const top = mesh(new THREE.SphereGeometry(HR * 1.07, 32, 18, 0, Math.PI * 2, 0, 0.95), tud);
    top.position.y = cy; top.scale.set(1, 0.95, 0.97); head.add(top);
    const shell = mesh(new THREE.SphereGeometry(HR * 1.07, 32, 18, Math.PI / 2 + 0.9, Math.PI * 2 - 1.8, 0, 2.55), tud);
    shell.position.y = cy; shell.scale.set(1, 0.95, 0.97); head.add(shell);
    // chin wrap under the face
    const chin = mesh(new THREE.SphereGeometry(HR * 1.07, 32, 12, 0, Math.PI * 2, 2.35, 0.8), tud);
    chin.position.y = cy; chin.scale.set(1, 0.95, 0.97); head.add(chin);
    // drape over shoulders and chest
    const drape = mesh(lathe([[0.2, 0.02], [0.3, -0.06], [0.37, -0.16], [0.4, -0.26]], 26), tud);
    drape.position.set(0, 0.06, 0.02); head.add(drape);
    // face-framing trim in the sash colour
    const trim = mesh(new THREE.TorusGeometry(HR * 0.86, 0.016, 6, 30, Math.PI * 1.05), toonMaterial(H.trim, { flash }), { outline: false });
    trim.position.set(0, cy + 0.02, HR * 0.55); trim.rotation.set(-0.2, 0, -Math.PI * 0.025);
    trim.scale.set(0.92, 1.05, 1);
    head.add(trim);
    // tudung tail hanging behind
    const anchor = joint('tudungTail', head, 0, cy - HR * 0.4, -HR * 0.95);
    chains.push(new Chain(root, anchor, new THREE.Vector3(), { segments: 3, length: 0.3, width: 0.28, thickness: 0.02, color: H.color, flash, rest: new THREE.Vector3(0, -1, -0.35), stiffness: 7, taper: 0.1 }));
  } else if (H.type === 'bun') {
    cap(1.25); backShell(2.05);
    // bangs
    for (let i = -2; i <= 2; i++) {
      const b = mesh(new THREE.SphereGeometry(0.11, 10, 8), hairMat);
      b.scale.set(0.9, 1.25, 0.6);
      const a = i * 0.32;
      b.position.set(Math.sin(a) * HR * 0.9, cy + HR * 0.55 - Math.abs(i) * 0.025, Math.cos(a) * HR * 0.82);
      b.rotation.set(0.5, a, -i * 0.15);
      head.add(b);
    }
    const bun = mesh(new THREE.SphereGeometry(0.15, 16, 12), hairMat);
    bun.position.set(0, cy + HR * 0.95, -HR * 0.35); head.add(bun);
    const band = mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 16), toonMaterial(def.sash, { flash }), { outline: false });
    band.position.set(0, cy + HR * 0.83, -HR * 0.3); band.rotation.x = Math.PI / 2 + 0.6; head.add(band);
    // side locks that swing
    for (const s of [-1, 1]) {
      const anchor = joint('lock', head, s * HR * 0.82, cy + HR * 0.05, HR * 0.3);
      chains.push(new Chain(root, anchor, new THREE.Vector3(), { segments: 3, length: 0.26, width: 0.07, thickness: 0.04, color: H.color, flash, rest: new THREE.Vector3(0, -1, 0.05), stiffness: 8 }));
    }
    // bun ribbon tails
    const ra = joint('ribbon', head, 0, cy + HR * 0.85, -HR * 0.45);
    chains.push(new Chain(root, ra, new THREE.Vector3(), { segments: 3, length: 0.28, width: 0.06, thickness: 0.015, color: def.sash, flash, rest: new THREE.Vector3(0.1, -1, -0.5), stiffness: 6 }));
  } else if (H.type === 'headband' || H.type === 'short') {
    cap(1.3, 1.07); backShell(1.95, 1.06);
    // spikes
    const spikes = H.type === 'headband' ? 9 : 7;
    for (let i = 0; i < spikes; i++) {
      const sp = mesh(new THREE.ConeGeometry(0.09, 0.24, 8), hairMat);
      const a = (i / spikes) * Math.PI * 2;
      const tilt = H.type === 'headband' ? 0.9 : 0.6;
      sp.position.set(Math.sin(a) * HR * 0.55, cy + HR * 0.85, Math.cos(a) * HR * 0.5 - 0.05);
      sp.rotation.set(Math.cos(a) * tilt, 0, -Math.sin(a) * tilt);
      head.add(sp);
    }
    // fringe
    for (let i = -2; i <= 2; i++) {
      const f = mesh(new THREE.ConeGeometry(0.075, 0.2, 6), hairMat);
      const a = i * 0.3;
      f.position.set(Math.sin(a) * HR * 0.85, cy + HR * 0.6, Math.cos(a) * HR * 0.8);
      f.rotation.set(2.4, a * 0.4, i * 0.2);
      head.add(f);
    }
    if (H.type === 'headband') {
      const bandMat = toonMaterial(H.band, { flash });
      const band = mesh(new THREE.CylinderGeometry(HR * 1.085, HR * 1.085, 0.085, 30, 1, true), bandMat);
      band.position.y = cy + HR * 0.42; band.scale.set(1, 1, 0.96); band.rotation.x = -0.12;
      head.add(band);
      const knotB = joint('bandKnot', head, 0, cy + HR * 0.46, -HR * 1.02);
      for (const s of [-1, 1]) {
        chains.push(new Chain(root, knotB, new THREE.Vector3(s * 0.03, 0, 0), { segments: 4, length: 0.42, width: 0.07, thickness: 0.015, color: H.band, flash, rest: new THREE.Vector3(s * 0.35, -0.6, -1), stiffness: 4 }));
      }
    } else {
      // ahoge — the little antenna lock
      const ah = joint('ahoge', head, 0, cy + HR * 1.0, 0.02);
      chains.push(new Chain(root, ah, new THREE.Vector3(), { segments: 2, length: 0.16, width: 0.05, thickness: 0.03, color: H.color, flash, rest: new THREE.Vector3(0, 1, 0.6), stiffness: 14 }));
    }
  }
}
