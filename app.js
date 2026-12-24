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
  let shown = 0, target = 0, frame = 0, state = 0;

  const draw = p => {
    const x = 40 + p * 1125;
    marker.style.left = x / 12 + '%';
    marker.style.top = yAt(x) / 1.6 + '%';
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
    if (still.matches) { shown = target; draw(shown); return; }
    if (!frame) { last = performance.now() - 16; frame = requestAnimationFrame(tick); }
  };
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
