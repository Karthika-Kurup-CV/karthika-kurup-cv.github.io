(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- loader: CSS hides it on its own, this only lets people skip ---------- */
  const loader = $('#loader');
  const skip = () => loader.classList.add('gone');
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(e => addEventListener(e, skip, { once: true, passive: true }));

  /* ---------- hero: scroll scrubs the incident ---------- */
  const pts = [[0,30],[60,28],[110,33],[160,60],[200,54],[250,96],[290,90],[340,128],[390,120],[440,136],[490,128],[540,134],[600,112],[650,116],[710,74],[760,66],[820,40],[880,30],[960,26],[1040,24],[1120,26],[1200,22]];
  const d = 'M' + pts.map(p => p.join(' ')).join('L');
  $$('.line path').forEach(p => p.setAttribute('d', d));
  const yAt = x => {
    const i = Math.max(1, pts.findIndex(p => p[0] >= x));
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  };
  const hero = $('.hero'), pin = $('.hero-pin'), photo = $('#hero-photo'), warm = $('.light-alert'), cool = $('.light-ok'), marker = $('#marker'), live = $('.line-live'), states = $$('.state');
  const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  // Portrait framing at each state: [turn, zoom, shift x %, shift y %]
  const shots = [[-7, 1, 0, 0], [6, 1.16, 3, 5], [0, 1.05, -4, 1]];
  let shown = 0, target = 0, frame = 0, state = 0, water = null;

  const draw = p => {
    const x = 40 + p * 1125;
    marker.style.left = x / 12 + '%';
    if (!water) marker.style.top = yAt(x) / 1.6 + '%';
    live.style.clipPath = `inset(-20px ${100 - x / 12}% -20px -20px)`;
    const s = p * 2, i = Math.min(1, Math.floor(s)), t = s - i;
    const [r, z, tx, ty] = shots[i].map((v, n) => mix(v, shots[i + 1][n], t));
    if (!still.matches) photo.style.transform = `perspective(1400px) translate(${tx}%, ${ty}%) scale(${z}) rotateY(${r}deg)`;
    const alert = Math.max(0, 1 - Math.abs(p - .3) / .26);
    warm.style.opacity = alert.toFixed(3);
    cool.style.opacity = mix(0, 1, (p - .55) / .3).toFixed(3);
    marker.style.setProperty('--c', p > .1 && p < .55 ? '#F2A63A' : '#58C9B0');
  };
  let last = 0;
  const tick = now => {
    shown += (target - shown) * (1 - Math.exp(-Math.max(0, Math.min(100, now - last)) / 110)); // same feel at any frame rate
    last = now;
    if (Math.abs(target - shown) < .0005) shown = target;
    draw(shown);
    frame = shown === target ? 0 : requestAnimationFrame(tick);
  };
  const scrub = () => {
    const room = hero.offsetHeight - pin.offsetHeight;
    target = room > 0 ? Math.max(0, Math.min(1, -hero.getBoundingClientRect().top / room)) : 0;
    // The role follows the scroll itself, so it changes even if animation is slowed or switched off.
    const n = target < .3 ? 0 : target < .72 ? 1 : 2;
    if (n !== state) { state = n; states.forEach((el, k) => el.classList.toggle('on', k === n)); }
    if (still.matches) { shown = target; draw(shown); if (water) water.paint(); return; }
    if (!frame) { last = performance.now() - 16; frame = requestAnimationFrame(tick); }
  };

  /* ---------- liquid: the incident curve is the surface of the water ---------- */
  const makeWater = () => {
    const cv = $('#liquid'), box = $('#scrub'), c = cv.getContext('2d');
    if (!c) return null;
    const N = 96, lift = new Float32Array(N + 1), speed = new Float32Array(N + 1), top = new Float32Array(N + 1);
    // Water has no corners: soften the incident curve before using it as the surface.
    let calm = Array.from({ length: N + 1 }, (_, i) => yAt(i / N * 1200));
    for (let n = 0; n < 14; n++) calm = calm.map((y, i) => (calm[Math.max(0, i - 1)] + 2 * y + calm[Math.min(N, i + 1)]) / 4);
    let w = 0, h = 0, boxH = 0, time = 0, prev = 0, was = 0, raf = 0, visible = true;
    const size = () => {
      const k = Math.min(devicePixelRatio || 1, 1.5);
      w = cv.clientWidth; h = cv.clientHeight; boxH = box.clientHeight;
      cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      c.setTransform(k, 0, 0, k, 0, 0);
      paint();
    };
    const splash = (at, power) => { // at: 0 to 1 across the screen
      const mid = at * N;
      for (let i = Math.max(0, Math.floor(mid - 6)); i <= Math.min(N, mid + 6); i++) speed[i] += power * Math.exp(-((i - mid) ** 2) / 8);
    };
    const step = () => {
      for (let i = 0; i <= N; i++) {
        const l = lift[Math.max(0, i - 1)], r = lift[Math.min(N, i + 1)];
        speed[i] = (speed[i] + (l + r - 2 * lift[i]) * .22 - lift[i] * .018) * .965;
      }
      for (let i = 0; i <= N; i++) lift[i] = Math.max(-26, Math.min(26, lift[i] + speed[i]));
    };
    const area = (from, to, drop) => {
      c.beginPath(); c.moveTo(from * w / N, h);
      for (let i = from; i <= to; i++) c.lineTo(i * w / N, top[i] + drop(i));
      c.lineTo(to * w / N, h); c.closePath();
    };
    const paint = () => {
      const heat = Math.max(0, Math.min(1, 1.5 - Math.abs(shown - .32) / .17)); // 1 while the service is down
      const rgb = [88 + 154 * heat, 201 - 35 * heat, 176 - 118 * heat].map(Math.round).join();
      const chop = boxH / 96 * (2.4 + heat * 2.6);
      for (let i = 0; i <= N; i++) top[i] = 40 + calm[i] / 160 * boxH + lift[i] + chop * (1.3 * Math.sin(i * .17 + time * 1.5) + .7 * Math.sin(i * .29 - time * 2.1));
      const x = (40 + shown * 1125) / 1200 * w, flat = () => 0;
      c.clearRect(0, 0, w, h);
      const fill = (a) => { const g = c.createLinearGradient(0, 40, 0, h); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); return g; };
      area(0, N, i => 12 + 5 * Math.sin(i * .16 - time)); c.fillStyle = fill(.16); c.fill();   // deeper layer
      area(0, N, flat); c.fillStyle = fill(.12); c.fill();
      c.save(); c.beginPath(); c.rect(0, 0, x, h); c.clip();                                   // part already lived through
      area(0, N, flat); c.fillStyle = fill(.42); c.fill();
      c.restore();
      const surface = (color, width) => { c.beginPath(); for (let i = 0; i <= N; i++) c.lineTo(i * w / N, top[i]); c.strokeStyle = color; c.lineWidth = width; c.lineJoin = 'round'; c.stroke(); };
      surface('#4A5B5C', 2);
      c.save(); c.beginPath(); c.rect(0, 0, x, h); c.clip(); surface(`rgb(${rgb})`, 3.5); c.restore();
      const at = x / w * N, i = Math.min(N - 1, Math.floor(at));
      marker.style.top = top[i] + (top[i + 1] - top[i]) * (at - i) - 40 + 'px';
    };
    const loop = now => {
      const dt = Math.max(0, Math.min(50, now - prev)); prev = now; time += dt / 1000;
      const push = shown - was; was = shown;
      if (push) splash((40 + shown * 1125) / 1200, Math.max(-7, Math.min(7, push * 160)));
      for (let n = Math.max(1, Math.round(dt / 16.7)); n--;) step();
      paint();
      raf = requestAnimationFrame(loop);
    };
    const run = () => {
      const go = visible && !document.hidden && !still.matches;
      if (go && !raf) { prev = performance.now(); was = shown; raf = requestAnimationFrame(loop); }
      if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
    };
    new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; run(); }).observe(pin);
    document.addEventListener('visibilitychange', run);
    still.addEventListener?.('change', run);
    addEventListener('resize', size);
    let px = 0;
    const touch = (e, power) => {
      const b = cv.getBoundingClientRect(), at = (e.clientX - b.left) / b.width;
      if (e.clientY > b.top - 30 && at >= 0 && at <= 1) splash(at, power);
    };
    pin.addEventListener('pointermove', e => { touch(e, Math.min(3, Math.abs(e.clientX - px) * .08)); px = e.clientX; }, { passive: true });
    pin.addEventListener('pointerdown', e => touch(e, 7), { passive: true });
    size(); run();
    return { paint };
  };
  water = makeWater();
  if (water) hero.classList.add('wet');

  draw(0);
  scrub();
  addEventListener('scroll', scrub, { passive: true });
  addEventListener('resize', scrub);

  /* ---------- reveal ---------- */
  // Watch the parent: a fully clipped element never counts as visible itself.
  const seen = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    [...e.target.children].forEach(c => c.classList.contains('reveal') && c.classList.add('in'));
    seen.unobserve(e.target);
  }), { rootMargin: '0px 0px -12% 0px' });
  new Set($$('.reveal').map(el => el.parentElement)).forEach(el => seen.observe(el));

  new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('in', e.isIntersecting)), { threshold: .35 }).observe($('.giant'));

  /* ---------- marquee: duplicate each row for a seamless loop ---------- */
  $$('#marquee ul').forEach(ul => [...ul.children].forEach(li => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); ul.append(c); }));

  /* ---------- project rail ---------- */
  const rail = $('#rail');
  const slide = dir => rail.scrollBy({ left: dir * (rail.firstElementChild.offsetWidth + 24), behavior: still.matches ? 'auto' : 'smooth' });
  const ends = () => {
    $('#prev').disabled = rail.scrollLeft < 8;
    $('#next').disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8;
  };
  $('#prev').addEventListener('click', () => slide(-1));
  $('#next').addEventListener('click', () => slide(1));
  rail.addEventListener('scroll', ends, { passive: true });
  addEventListener('resize', ends);
  ends();

  /* ---------- skills and evidence (all from the CV) ---------- */
  const GA = 'Ghasan Aboud Holdings', DV = 'Deriv', WT = 'Willis Towers Watson', IN = 'Infosys';
  const skills = [
    ['Incident management', 'detect', [[GA, 'Developing major incident procedures and stakeholder updates.'], [DV, 'Led response end to end, from war rooms to escalations.'], [WT, 'Led incident management for business-critical applications.'], [IN, 'Triaged L1 and L2 incidents and ran major incident bridges.']]],
    ['Service management', 'service', [[GA, 'Defining governance, roles, SLAs and KPIs.'], [WT, 'Primary service owner, leading service reviews with stakeholders.'], [IN, 'Managed ITSM processes in ServiceNow and met SLA targets.']]],
    ['Problem management', 'problem', [[DV, 'Drove root cause analysis, postmortems and trend analysis.'], [WT, 'Put preventive actions and knowledge articles in place.'], [IN, 'Managed the problem process in ServiceNow.']]],
    ['Change management', 'change', [[GA, 'Establishing a standard change process.'], [IN, 'Managed the change process in ServiceNow.']]],
    ['Performance monitoring', 'monitor', [[GA, 'Supporting KPI development and ITSM reporting.'], [WT, 'Tracked availability, MTTR and incident volume.'], [IN, 'Monitored infrastructure and correlated events with the NOC.']]],
    ['Process optimisation', 'optimise', [[GA, 'Finding process gaps and standardising workflows.'], [DV, 'Automated major incident workflows in Incident.io.'], [WT, 'Removed bottlenecks to improve throughput and quality.']]],
    ['Application support', 'app', [[WT, 'Coordinated product, engineering, support and vendors.'], [IN, "Supported McDonald's users in the US, UK and Singapore."]]],
    ['ITIL', 'itil', [[GA, 'Aligning processes and policies with ITIL best practice.'], [DV, 'Applied ITIL problem management to reduce recurrence.'], [WT, 'Optimised service delivery and SOPs using ITIL.'], [IN, 'Ran incident, request, problem and change processes.']]]
  ];
  const list = $('#skill-list'), proof = $('#skill-proof');
  const show = i => {
    $$('button', list).forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    proof.innerHTML = skills[i][2].map(([who, what], n) => `<div class="proof" style="--n:${n}"><b>${who}</b><p>${what}</p></div>`).join('');
  };
  list.innerHTML = skills.map(([name, icon]) => `<button type="button"><svg class="icon"><use href="#i-${icon}"/></svg>${name}</button>`).join('');
  $$('button', list).forEach((b, i) => b.addEventListener('click', () => show(i)));
  show(0);

  /* ---------- nav ---------- */
  const nav = $('#nav'), toggle = $('#nav-toggle'), links = $$('#menu a');
  const menu = open => { nav.classList.toggle('open', open); toggle.setAttribute('aria-expanded', open); };
  toggle.addEventListener('click', () => menu(!nav.classList.contains('open')));
  links.forEach(a => a.addEventListener('click', () => menu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); toggle.focus(); } });
  const onScroll = () => {
    nav.classList.toggle('solid', $('#about').getBoundingClientRect().top < 80);
    let here = '';
    links.forEach(a => { if ($(a.hash).getBoundingClientRect().top < innerHeight * .4) here = a.hash; });
    links.forEach(a => a.classList.toggle('here', a.hash === here));
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- contact: live preview, then hand over to the visitor's email app ---------- */
  const form = $('#form'), out = $('#payload'), done = $('#done');
  const f = form.elements;
  const preview = () => {
    out.textContent = JSON.stringify({
      to: 'Karthika Kurup', first_name: f.first_name.value, last_name: f.last_name.value,
      email: f.email.value, message: f.message.value, consent: f.consent.checked
    }, null, 2);
  };
  const problems = {
    first: () => f.first_name.value.trim() ? '' : 'Enter your first name',
    last: () => f.last_name.value.trim() ? '' : 'Enter your last name',
    email: () => f.email.value.trim() && f.email.validity.valid ? '' : 'Enter an email address like name@example.com',
    message: () => f.message.value.trim() ? '' : 'Write a short message',
    consent: () => f.consent.checked ? '' : 'Tick the box so Karthika can reply'
  };
  const check = id => {
    const msg = problems[id](), el = $('#' + id);
    $(`#${id}-e`).textContent = msg;
    el.setAttribute('aria-invalid', !!msg);
    el.setAttribute('aria-describedby', id + '-e');
    return !msg;
  };
  form.addEventListener('input', e => { preview(); done.textContent = ''; if (e.target.getAttribute('aria-invalid') === 'true') check(e.target.id); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const bad = Object.keys(problems).filter(id => !check(id));
    if (bad.length) return $('#' + bad[0]).focus();
    const name = `${f.first_name.value.trim()} ${f.last_name.value.trim()}`;
    location.href = 'mailto:karthikakurup20@gmail.com?subject=' + encodeURIComponent('Portfolio message from ' + name) +
      '&body=' + encodeURIComponent(`${f.message.value.trim()}\n\n${name}\n${f.email.value.trim()}`);
    done.textContent = 'Your email app should open with the message ready. Press send there to finish.';
    const box = $('.payload'); box.classList.remove('pulse'); void box.offsetWidth; box.classList.add('pulse');
  });
  preview();

  /* ---------- copy email ---------- */
  $('#copy').addEventListener('click', async e => {
    const label = $('span', e.currentTarget);
    try { await navigator.clipboard.writeText('karthikakurup20@gmail.com'); label.textContent = 'Email copied'; }
    catch { label.textContent = 'Copy it from the link above'; }
    setTimeout(() => { label.textContent = 'Copy email'; }, 2500);
  });
})();
