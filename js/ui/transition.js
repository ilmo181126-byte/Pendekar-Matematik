// Stylised white cloud-puff transition between screens and matches.
const root = () => document.getElementById('transition');
let built = false;

function build() {
  const r = root();
  r.innerHTML = '';
  const W = window.innerWidth, H = window.innerHeight;
  const size = Math.max(W, H) * 0.32;
  const cols = Math.ceil(W / (size * 0.6)) + 1, rows = Math.ceil(H / (size * 0.6)) + 1;
  let i = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const p = document.createElement('div');
    p.className = 'puff';
    const s = size * (0.8 + Math.random() * 0.5);
    p.style.width = p.style.height = s + 'px';
    p.style.left = (x * size * 0.6 - s / 2 + (Math.random() - 0.5) * 20) + 'px';
    p.style.top = (y * size * 0.6 - s / 2 + (Math.random() - 0.5) * 20) + 'px';
    p.style.transitionDelay = ((x + y) * 0.025 + Math.random() * 0.05).toFixed(3) + 's';
    r.appendChild(p);
    i++;
  }
  built = true;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Cover the screen with clouds, run mid(), then clear. */
export async function cloudTransition(mid) {
  const r = root();
  build();
  r.style.pointerEvents = 'auto';
  r.classList.remove('out');
  void r.offsetWidth;
  r.classList.add('in');
  await sleep(620);
  try { await mid(); } catch (e) { console.error(e); }
  await sleep(80);
  r.classList.add('out');
  r.classList.remove('in');
  await sleep(650);
  r.classList.remove('out');
  r.innerHTML = '';
  r.style.pointerEvents = 'none';
}
export const transitionBuilt = () => built;
