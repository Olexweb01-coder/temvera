import { site } from "./site";

/* Static markup for the launch page. It is rendered on the server so search engines and
   people without JavaScript still get the full text; lib/countdown.js brings it to life. */
const waLink = `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(site.whatsappMessage)}`;
const igLink = `https://instagram.com/${site.instagram}`;

export const countdownMarkup = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8f6b28"/><stop offset=".45" stop-color="#f3dfa0"/><stop offset=".7" stop-color="#c9a24f"/><stop offset="1" stop-color="#7d5f24"/></linearGradient>
      <linearGradient id="glass" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#e9e6e1" stop-opacity=".35"/><stop offset="1" stop-color="#cfcac2" stop-opacity=".7"/></linearGradient>
      <linearGradient id="knit" x1="0" x2="1"><stop offset="0" stop-color="#7a6d60"/><stop offset=".5" stop-color="#9b8d7e"/><stop offset="1" stop-color="#6a5e52"/></linearGradient>
      <linearGradient id="leather" x1="0" x2="1"><stop offset="0" stop-color="#2b2521"/><stop offset=".55" stop-color="#4a3f37"/><stop offset="1" stop-color="#231e1a"/></linearGradient>
      <linearGradient id="stone" x1="0" x2="1"><stop offset="0" stop-color="#cfcbc4"/><stop offset=".4" stop-color="#f6f4f0"/><stop offset="1" stop-color="#bdb8b0"/></linearGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="#fff6dc" stop-opacity=".9"/><stop offset="1" stop-color="#fff6dc" stop-opacity="0"/></radialGradient>
      <pattern id="rib" width="6" height="10" patternUnits="userSpaceOnUse"><path d="M3 0v10" stroke="#5d5247" stroke-width="1.4"/></pattern>
      <symbol id="o-frag" viewBox="0 0 400 400"><rect x="130" y="170" width="140" height="190" rx="20" fill="url(#glass)" stroke="#bdb6ab"/><rect x="142" y="222" width="116" height="126" rx="12" fill="url(#gold)" opacity=".85"/><rect x="183" y="146" width="34" height="28" fill="#c9c3b9"/><rect x="164" y="88" width="72" height="62" rx="6" fill="url(#gold)"/><rect x="150" y="184" width="9" height="160" rx="4.5" fill="#fff" opacity=".6"/><text x="200" y="300" text-anchor="middle" font-family="Cormorant Garamond,serif" font-size="17" letter-spacing="4" fill="#4a3a1a">TEMVÉRA</text></symbol>
      <symbol id="o-wear" viewBox="0 0 400 400"><path d="M150 110L200 132L250 110L300 128L345 250L313 263L285 192L285 360L115 360L115 192L87 263L55 250L100 128Z" fill="url(#knit)"/><path d="M150 110L200 232L250 110" fill="none" stroke="#5d5247" stroke-width="3"/><path d="M200 232V340" stroke="#5d5247" stroke-width="2"/><rect x="115" y="338" width="170" height="22" fill="url(#rib)" opacity=".6"/><g fill="url(#gold)"><circle cx="210" cy="256" r="5"/><circle cx="210" cy="284" r="5"/><circle cx="210" cy="312" r="5"/></g></symbol>
      <symbol id="o-jewel" viewBox="0 0 400 400"><circle cx="200" cy="290" r="64" fill="none" stroke="url(#gold)" stroke-width="16"/><path d="M168 216H232L250 196L200 150L150 196Z" fill="url(#glass)" stroke="#a9a196"/><path d="M150 196H250M175 196L200 150L225 196M175 196L200 216L225 196" fill="none" stroke="#a9a196"/><path d="M172 214h56l-6 12h-44z" fill="url(#gold)"/></symbol>
      <symbol id="o-bag" viewBox="0 0 400 400"><path d="M150 196C150 108 250 108 250 196" fill="none" stroke="#2b2521" stroke-width="12"/><path d="M110 200Q110 190 122 190H278Q290 190 290 200L305 348Q306 360 294 360H106Q94 360 95 348Z" fill="url(#leather)"/><path d="M108 196H292L286 262Q200 292 114 262Z" fill="#3b322c"/><rect x="186" y="262" width="28" height="20" rx="3" fill="url(#gold)"/></symbol>
      <symbol id="o-skin" viewBox="0 0 400 400"><rect x="80" y="292" width="130" height="68" rx="14" fill="url(#stone)"/><rect x="76" y="262" width="138" height="36" rx="8" fill="url(#gold)"/><rect x="236" y="200" width="80" height="160" rx="16" fill="#b8803a" opacity=".85"/><rect x="246" y="214" width="8" height="132" rx="4" fill="#fff" opacity=".45"/><rect x="258" y="176" width="36" height="28" rx="3" fill="url(#gold)"/><rect x="263" y="118" width="26" height="62" rx="13" fill="#2b2521"/></symbol>
      <symbol id="o-life" viewBox="0 0 400 400"><ellipse cx="200" cy="168" rx="46" ry="60" fill="url(#glow)"/><path d="M200 140C188 160 190 178 200 186C210 178 212 160 200 140Z" fill="url(#gold)"/><path d="M200 186V212" stroke="#2b2521" stroke-width="2"/><rect x="138" y="210" width="124" height="150" rx="14" fill="url(#glass)" stroke="#bdb6ab"/><rect x="148" y="232" width="104" height="118" rx="8" fill="#f4efe6"/><rect x="148" y="286" width="104" height="22" fill="url(#gold)" opacity=".7"/></symbol>

</defs></svg>

 <canvas id="silk" aria-hidden="true"></canvas>
 <div class="float" id="float" aria-hidden="true"></div>
 <section class="cd rv" id="card" style="--dl:2.1s" aria-labelledby="cd-title">
  <div class="rays" aria-hidden="true"></div>
  <div class="bloom" aria-hidden="true"></div>
  <div class="frame" aria-hidden="true"></div>
  <div class="glare" aria-hidden="true"></div>
  <p class="soon rv" style="--dl:2.7s"><img class="mini" src="/assets/icon-mini.webp" alt="" width="45" height="48"><span class="foil">Launching soon</span></p>
  <div class="stage3d" id="stage3d" aria-hidden="true">
   <div class="shadow" id="shadow"></div>
   <img class="flat" src="/assets/icon.webp" alt="" width="555" height="588" loading="lazy" decoding="async">
  </div>
  <div class="info">
   <h1 id="cd-title" style="margin:0"><span class="wordw rv" style="--dl:3.1s;display:block"><img src="/assets/wordmark.webp" alt="TEMVÉRA" width="767" height="127"><span class="s2"></span></span></h1>
   <p class="cd-line rv" style="--dl:3.5s" id="cdLine">The doors open at ${site.launchLabel}</p>
   <div class="clock rv" style="--dl:3.6s" role="timer" aria-label="Time until launch" id="clock"></div>
   <div class="cd-acts rv" style="--dl:4.1s">
    <a class="btn" href="${waLink}" target="_blank" rel="noopener noreferrer">Get launch updates on WhatsApp</a>
    <a class="btn ghost" href="${igLink}" target="_blank" rel="noopener noreferrer">Follow @${site.instagram}</a>
   </div>
  </div>
  <div class="cd-foot rv" style="--dl:4.5s">
   <span>${site.categoriesLine}</span>
   <span>WhatsApp ${site.whatsappDisplay}</span>
   <a href="mailto:${site.email}">${site.email}</a>
   <button type="button" id="replay">Replay intro</button>
  </div>
 </section>
 <canvas id="dust" aria-hidden="true"></canvas>
 <div class="doors" id="doors" aria-hidden="true"><div class="door t"></div><div class="door b"></div><div class="seam"></div></div>
 <button class="skip" id="skip" type="button">Skip intro</button>
`;
