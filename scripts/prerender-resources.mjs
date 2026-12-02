/**
 * Prerender entries for the /resources section.
 *
 * Imported by prerender-marketing.mjs and spread into its `pages`
 * array. Kept separate so the guides content (long-form) doesn't
 * bloat the main script and so concurrent edits merge cleanly.
 *
 * Article JSON-LD is embedded inside each <main> block — body
 * placement is valid for structured data and avoids touching the
 * prerender loop. SPA twins live in src/pages/resources/ (keep facts
 * in sync).
 */

import { LAW_SOCIETY_TA6_URL, REMOVED_SECTIONS, TA6_SECTIONS } from '../src/pages/resources/ta6GuideData.mjs';
import { LAW_SOCIETY_TA_FORMS_URL, TA10_EDITION, TA10_FLASHPOINTS } from '../src/pages/resources/ta10GuideData.mjs';
import {
  CORE_PACK_FROM,
  HMLR_ANNUAL_REPORT_URL,
  LLC_MIGRATION,
  SEARCHES_AT_A_GLANCE,
} from '../src/pages/resources/searchesGuideData.mjs';
import { CATEGORY_OVERVIEWS } from '../src/pages/resources/categoryOverviews.mjs';

const escHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Pillar-page meta description, shared with the React page via categoryOverviews.mjs. */
const categoryDescription = (slug) => CATEGORY_OVERVIEWS[slug].metaDescription;
/** Pillar-page overview paragraphs, shared with the React page via categoryOverviews.mjs. */
const categoryOverview = (slug) =>
  CATEGORY_OVERVIEWS[slug].overview.map((p) => `<p>${escHtml(p)}</p>`).join('\n');

const SITE = 'https://propxchain.com';
const ORG = { '@type': 'Organization', name: 'PropXchain Ltd', url: SITE };

function articleJsonLd({ route, title, description, published, modified }) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description,
    inLanguage: 'en-GB',
    datePublished: published,
    dateModified: modified,
    author: ORG,
    publisher: ORG,
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE}/${route}` },
  });
}

// BreadcrumbList helps Google render a breadcrumb trail in the SERP and clarifies
// the Home > Resources > {category} > {page} hierarchy for the deep /resources/* URLs.
function breadcrumbJsonLd(crumbs) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: `${SITE}${c.path}`,
    })),
  });
}

function appendToMain(main, ...jsonStrings) {
  const scripts = jsonStrings
    .map((j) => `<script type="application/ld+json">${j}</script>`)
    .join('\n');
  return main.replace('</main>', `${scripts}\n</main>`);
}

// Wrap a single guide: Article + BreadcrumbList (Home > Guides > {crumb}), both
// embedded in the <main> body — valid placement that avoids touching the
// prerender loop. `crumb` is the short breadcrumb leaf name (matches the H1).
function withJsonLd(page) {
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Help & Support', path: '/resources' },
    { name: page.catName, path: `/resources/${page.category}` },
    { name: page.crumb, path: `/${page.route}` },
  ];
  return {
    ...page,
    main: appendToMain(page.main, articleJsonLd(page), breadcrumbJsonLd(crumbs)),
  };
}

// SEO LIMITS — `title` ≤ 60 characters including the " · PropXchain" suffix,
// `description` 70–160 characters. Article titles must also equal the
// matching `documentTitle` in src/pages/resources/resourcesMeta.ts.
// Enforced by src/__tests__/seoMetaLengths.test.ts.
export const resourcePages = [
  {
    route: 'resources',
    title: 'Help & Support — Home Moving Guides · PropXchain',
    description: 'Plain-English guides to selling and buying a home in England and Wales: selling, buying, searches, and where the industry is heading. No jargon.',
    main: `<main id="seo-fallback" role="main" aria-label="PropXchain Help &amp; Support — hub">
<p class="muted">Loading PropXchain…</p>
<h1>Help &amp; Support</h1>
<p>You sell a house a handful of times in a lifetime; the industry does it every day and rarely stops to explain itself. These guides cover the parts of an England &amp; Wales transaction people most often ask about, organised by where you are in the transaction — without the jargon and without the sales pitch.</p>

  <h2><a href="/resources/getting-started">Getting Started</a></h2>
  <p>Registering and signing in, whichever kind of account you need.</p>
  <h3><a href="/resources/getting-started/how-to-sign-in">How to sign in, by account type</a></h3>
  <p>Sellers, buyers, conveyancers, developers and estate agents each register through a different door. What each one asks for, and the three ways to sign back in once you have an account.</p>

  <h2><a href="/resources/selling">Selling</a></h2>
  <p>The seller-side journey, from listing to completion.</p>
  <h3><a href="/resources/selling/what-is-a-property-pack">What is a sales pack?</a></h3>
  <p>Title register, searches, TA6, EPC: the documents every buyer eventually needs, gathered before you list rather than after you accept an offer. The government calls it a sales pack — you may know it as a property pack. Why upfront information sells houses faster, and what actually goes in one.</p>
  <h3><a href="/resources/selling/property-information-forms-explained">TA6, TA10 and TA7 explained</a></h3>
  <p>The three forms every seller fills in, what each one asks, why your answers are legally binding representations rather than opinions, and the questions people most often get wrong.</p>
  <h3><a href="/resources/selling/ta6-form-explained">The TA6 form explained</a></h3>
  <p>The TA6 Property Information Form (6th edition), in use since 30 March 2026: what changed, what each of the 15 sections asks, what to have ready, and how to answer without creating problems later.</p>
  <h3><a href="/resources/selling/ta10-form-explained">The TA10 form explained</a></h3>
  <p>The TA10 Fittings and Contents Form: which edition is current, what stays and what goes, the items behind most completion-day disputes, and how to fill it in room by room.</p>

  <h2><a href="/resources/buying">Buying</a></h2>
  <p>The buyer-side journey, from agreement in principle to keys.</p>
  <h3><a href="/resources/buying/how-long-does-conveyancing-take">How long does conveyancing take?</a></h3>
  <p>A realistic stage-by-stage timeline for England and Wales, the delays that genuinely cost weeks (searches, chains, enquiry ping-pong), and what sellers and buyers can do to shorten the wait.</p>

  <h2><a href="/resources/searches-and-legal">Searches &amp; Legal</a></h2>
  <p>The technical middle of the transaction, where most delay happens.</p>
  <h3><a href="/resources/searches-and-legal/property-searches-explained">Property searches explained</a></h3>
  <p>Local authority, drainage, environmental, coal: the searches a conveyancer orders before you can exchange, what each one actually tells you, why the list changes depending on where the house is, and how long they stay valid.</p>

  <h2><a href="/resources/industry-and-reform">Industry &amp; Reform</a></h2>
  <p>Where home moving is heading: data, reform, and upfront information.</p>
  <h3><a href="/resources/industry-and-reform/baspi-explained">BASPI explained</a></h3>
  <p>The Buyer's and Seller's Property Information form is the industry's blueprint for upfront information. What it covers, how it relates to the TA6 and material information rules, and where home moving is heading.</p>
<p>More sections are coming — probate and inherited property, auction, and the reform agenda. Looking for what it costs instead? See <a href="/pricing">pricing</a>, or <a href="/register">start your transaction free</a>.</p>
</main>`.replace(
      '</main>',
      `<script type="application/ld+json">${breadcrumbJsonLd([{ name: 'Home', path: '/' },
        { name: 'Help & Support', path: '/resources' },])}</script>\n</main>`,
    ),
  },
  {
    route: 'resources/getting-started',
    title: 'Getting Started Guides · PropXchain',
    description: categoryDescription('getting-started'),
    main: `<main id="seo-fallback" role="main" aria-label="PropXchain Getting Started guides">
<p class="muted">Loading PropXchain…</p>
<h1>Getting Started</h1>
<p>Registering and signing in, whichever kind of account you need.</p>
${categoryOverview('getting-started')}
  <h2><a href="/resources/getting-started/how-to-sign-in">How to sign in, by account type</a></h2>
  <p>Sellers, buyers, conveyancers, developers and estate agents each register through a different door. What each one asks for, and the three ways to sign back in once you have an account.</p>
</main>`.replace(
      '</main>',
      `<script type="application/ld+json">${breadcrumbJsonLd([{ name: 'Home', path: '/' },
        { name: 'Help & Support', path: '/resources' },
        { name: 'Getting Started', path: '/resources/getting-started' },])}</script>
</main>`,
    ),
  },
  {
    route: 'resources/selling',
    title: 'Selling Guides · PropXchain',
    description: categoryDescription('selling'),
    main: `<main id="seo-fallback" role="main" aria-label="PropXchain Selling guides">
<p class="muted">Loading PropXchain…</p>
<h1>Selling</h1>
<p>The seller-side journey, from listing to completion.</p>
${categoryOverview('selling')}
  <h2><a href="/resources/selling/what-is-a-property-pack">What is a sales pack?</a></h2>
  <p>Title register, searches, TA6, EPC: the documents every buyer eventually needs, gathered before you list rather than after you accept an offer. The government calls it a sales pack — you may know it as a property pack. Why upfront information sells houses faster, and what actually goes in one.</p>
  <h2><a href="/resources/selling/property-information-forms-explained">TA6, TA10 and TA7 explained</a></h2>
  <p>The three forms every seller fills in, what each one asks, why your answers are legally binding representations rather than opinions, and the questions people most often get wrong.</p>
  <h2><a href="/resources/selling/ta6-form-explained">The TA6 form explained</a></h2>
  <p>The TA6 Property Information Form (6th edition), in use since 30 March 2026: what changed, what each of the 15 sections asks, what to have ready, and how to answer without creating problems later.</p>
  <h2><a href="/resources/selling/ta10-form-explained">The TA10 form explained</a></h2>
  <p>The TA10 Fittings and Contents Form: which edition is current, what stays and what goes, the items behind most completion-day disputes, and how to fill it in room by room.</p>
</main>`.replace(
      '</main>',
      `<script type="application/ld+json">${breadcrumbJsonLd([{ name: 'Home', path: '/' },
        { name: 'Help & Support', path: '/resources' },
        { name: 'Selling', path: '/resources/selling' },])}</script>\n</main>`,
    ),
  },
  {
    route: 'resources/buying',
    title: 'Buying Guides · PropXchain',
    description: categoryDescription('buying'),
    main: `<main id="seo-fallback" role="main" aria-label="PropXchain Buying guides">
<p class="muted">Loading PropXchain…</p>
<h1>Buying</h1>
<p>The buyer-side journey, from agreement in principle to keys.</p>
${categoryOverview('buying')}
  <h2><a href="/resources/buying/how-long-does-conveyancing-take">How long does conveyancing take?</a></h2>
  <p>A realistic stage-by-stage timeline for England and Wales, the delays that genuinely cost weeks (searches, chains, enquiry ping-pong), and what sellers and buyers can do to shorten the wait.</p>
</main>`.replace(
      '</main>',
      `<script type="application/ld+json">${breadcrumbJsonLd([{ name: 'Home', path: '/' },
        { name: 'Help & Support', path: '/resources' },
        { name: 'Buying', path: '/resources/buying' },])}</script>\n</main>`,
    ),
  },
  {
    route: 'resources/searches-and-legal',
    title: 'Searches & Legal Guides · PropXchain',
    description: categoryDescription('searches-and-legal'),
    main: `<main id="seo-fallback" role="main" aria-label="PropXchain Searches &amp; Legal guides">
<p class="muted">Loading PropXchain…</p>
<h1>Searches &amp; Legal</h1>
<p>The technical middle of the transaction, where most delay happens.</p>
${categoryOverview('searches-and-legal')}
  <h2><a href="/resources/searches-and-legal/property-searches-explained">Property searches explained</a></h2>
  <p>Local authority, drainage, environmental, coal: the searches a conveyancer orders before you can exchange, what each one actually tells you, why the list changes depending on where the house is, and how long they stay valid.</p>
</main>`.replace(
      '</main>',
      `<script type="application/ld+json">${breadcrumbJsonLd([{ name: 'Home', path: '/' },
        { name: 'Help & Support', path: '/resources' },
        { name: 'Searches & Legal', path: '/resources/searches-and-legal' },])}</script>\n</main>`,
    ),
  },
  {
    route: 'resources/industry-and-reform',
    title: 'Industry & Reform Guides · PropXchain',
    description: categoryDescription('industry-and-reform'),
    main: `<main id="seo-fallback" role="main" aria-label="PropXchain Industry &amp; Reform guides">
<p class="muted">Loading PropXchain…</p>
<h1>Industry &amp; Reform</h1>
<p>Where home moving is heading: data, reform, and upfront information.</p>
${categoryOverview('industry-and-reform')}
  <h2><a href="/resources/industry-and-reform/baspi-explained">BASPI explained</a></h2>
  <p>The Buyer's and Seller's Property Information form is the industry's blueprint for upfront information. What it covers, how it relates to the TA6 and material information rules, and where home moving is heading.</p>
</main>`.replace(
      '</main>',
      `<script type="application/ld+json">${breadcrumbJsonLd([{ name: 'Home', path: '/' },
        { name: 'Help & Support', path: '/resources' },
        { name: 'Industry & Reform', path: '/resources/industry-and-reform' },])}</script>\n</main>`,
    ),
  },
  withJsonLd({
    route: 'resources/getting-started/how-to-sign-in',
    category: 'getting-started',
    catName: 'Getting Started',
    published: '2026-09-04',
    modified: '2026-09-04',
    crumb: 'How to sign in, by account type',
    title: 'How to Sign In to PropXchain, by Account Type',
    description: 'Sellers, buyers, conveyancers, developers and estate agents each register through a different door. What each asks for, and three ways to sign back in.',
    main: `<main id="seo-fallback" role="main" aria-label="How to sign in, by account type — guide">
<p class="muted">Loading PropXchain…</p>
<h1>How to sign in, by account type</h1>
<p>Sellers, buyers, conveyancers, developers and estate agents each register through a different door on PropXchain. Here is what each one asks for, and the three ways to sign back in once you have an account.</p>

<section aria-labelledby="si-signin">
  <h2 id="si-signin">Signing in, once you have an account</h2>
  <p>The same three methods work for every account type. Go to propxchain.com/login and choose one.</p>
  <ul>
    <li><strong>Continue with Google</strong> or <strong>Continue with Microsoft</strong> — one click, no password to remember. If the address you sign in with already has a PropXchain account, you are signed straight in; nothing new is created.</li>
    <li><strong>Continue with email</strong> — enter the email and password you registered with.</li>
    <li><strong>Continue with Internet Identity</strong> — passkey-based decentralised sign-in, for anyone who registered that way. A separate identity from an email or Google account, not interchangeable with either.</li>
  </ul>
  <p>Forgotten which one you used? Try email first — if that address already has an account, PropXchain tells you rather than creating a duplicate, and "Forgot password" on the sign-in screen resets it.</p>
</section>

<section aria-labelledby="si-register">
  <h2 id="si-register">Registering, by account type</h2>
  <p>Start at propxchain.com/register. Sellers and buyers use that page directly; conveyancers, developers and estate agents each have their own door, linked from it.</p>

  <h3>Property sellers — free</h3>
  <ul>
    <li>Go to propxchain.com/register.</li>
    <li>Choose Continue with Google, Continue with Microsoft, or Register with email.</li>
    <li>On the email path: enter your name, email, a password (minimum 8 characters), and select Property seller under "I am a&hellip;".</li>
    <li>Click Create account. A verification email arrives within a minute — click the link to activate, then sign in.</li>
  </ul>
  <p>No business or ID lookup at this stage — verification is the standard email-confirmation link.</p>

  <h3>Property buyers — free</h3>
  <ul>
    <li>Same page and same steps as sellers — propxchain.com/register &rarr; Register with email.</li>
    <li>Select Property buyer under "I am a&hellip;" instead of seller.</li>
  </ul>
  <p>Buyers use PropXchain completely free, for as long as they use it.</p>

  <h3>Conveyancers &amp; solicitors — panel application</h3>
  <ul>
    <li>Go to propxchain.com/register/conveyancer.</li>
    <li>Enter your firm's CLC practice ID (find it on the Council for Licensed Conveyancers register at clc-uk.org). PropXchain looks the firm up automatically and fills in the name.</li>
    <li>If the firm is not found in PropXchain's snapshot of the register, you can still continue — the account is marked unverified and checked manually within 24 hours.</li>
    <li>Enter your email, a password, and confirm it. Click Apply to the panel.</li>
    <li>A verification email arrives — click the link, then sign in.</li>
  </ul>

  <h3>Property developers — business verified</h3>
  <ul>
    <li>Go to propxchain.com/register/developer.</li>
    <li>Enter your Companies House number — PropXchain looks the company up live and fills in the name, status and address.</li>
    <li>A dissolved company blocks sign-up at this step; a network hiccup lets you continue unverified instead.</li>
    <li>Enter your email, a password, and confirm it. Click Create your developer account.</li>
    <li>A verification email arrives — click the link, then sign in.</li>
  </ul>

  <h3>Estate agents — business details</h3>
  <ul>
    <li>Go to propxchain.com/register/estate-agent.</li>
    <li>Enter your agency name, branch, redress scheme (PRS or TPO) and membership number. A new agency still waiting for its number can tick &ldquo;membership pending&rdquo; and add the number from the agent portal later.</li>
    <li>Companies House number is optional here — it will not block sign-up either way.</li>
    <li>Enter your email, a password, and confirm it, then create the account.</li>
    <li>A verification email arrives — click the link, then sign in.</li>
  </ul>
</section>

<p>One account per email: registering again with an address that already has a PropXchain account — through any of the five doors, by email or by Google/Microsoft — never creates a second one. Email registration shows "An account with this email already exists"; Google or Microsoft signs you straight into the existing account instead.</p>

<p>See also <a href="/register">start your transaction free</a>.</p>
</main>`,
  }),
  withJsonLd({
    route: 'resources/selling/what-is-a-property-pack',
    category: 'selling',
    catName: 'Selling',
    published: '2026-06-12',
    modified: '2026-08-14',
    crumb: 'What is a sales pack?',
    title: 'What Is a Property Pack? Buyer Packs Explained · PropXchain',
    description: 'A property pack (sales pack) gathers the title, searches, TA6 and EPC before you list, so buyers get the facts upfront and the sale moves faster.',
    main: `<main id="seo-fallback" role="main" aria-label="What is a sales pack — guide">
<p class="muted">Loading PropXchain…</p>
<h1>What is a sales pack?</h1>
<p>Most house sales start with a listing and end with a scramble for documents. A sales pack flips that order: the information a buyer will eventually demand is gathered before anyone makes an offer.</p>

<section aria-labelledby="pp-idea">
  <h2 id="pp-idea">The idea in one paragraph</h2>
  <p>A sales pack — the term used in the government's June 2026 Home Buying and Selling Reform Roadmap; also called a property pack, upfront information or material information — is a bundle of the documents and facts about a property that every buyer's conveyancer and lender will ask for sooner or later. In a traditional sale they are collected after an offer is accepted, one request at a time, while everyone waits. In a pack-led sale the seller collects them before listing, so a serious buyer can see the full picture on day one.</p>
</section>

<section aria-labelledby="pp-contents">
  <h2 id="pp-contents">What goes in a sales pack</h2>
  <h3>Title register and title plan</h3>
  <p>The official HM Land Registry record of ownership, boundaries, and anything attached to the title: mortgages, restrictions, rights of way, covenants. Pulling it early surfaces problems while there is still time to fix them calmly.</p>
  <h3>Property searches</h3>
  <p>Enquiries made to public bodies: the local authority search (planning, building control, road schemes), the drainage and water search, and the environmental search (flood risk, contaminated land, ground stability). Searches typically cost around £50–£450 as a set.</p>
  <h3>Seller's property information (TA6 and material information)</h3>
  <p>The TA6 is the Law Society's property information form: disputes, alterations and consents, guarantees, boundaries, flooding, parking. Alongside it sits the industry push for material information in listings, so facts that affect a buyer's decision are disclosed at the point of marketing. The blueprint for this is the BASPI form — see <a href="/resources/industry-and-reform/baspi-explained">BASPI explained</a>.</p>
  <h3>Energy Performance Certificate (EPC)</h3>
  <p>A legal requirement when marketing a property in England and Wales, valid for ten years.</p>
  <h3>The supporting cast</h3>
  <ul>
    <li>Fittings and contents form (TA10): what stays and what goes.</li>
    <li>Guarantees and certificates: FENSA, gas and electrical safety, building regulations sign-off.</li>
    <li>Leasehold information where relevant: the lease, ground rent and service charges, and the management pack.</li>
  </ul>
  <p>Nothing in a sales pack is extra work invented for the seller: every item is something the buyer's side will require anyway. The pack just moves the effort to the start of the sale.</p>
</section>

<section aria-labelledby="pp-why">
  <h2 id="pp-why">Why upfront information sells houses faster</h2>
  <ul>
    <li><strong>Fewer surprises, fewer fall-throughs.</strong> Sales most often collapse when something unexpected surfaces late. A pack surfaces it on day one, while it is a discussion rather than a crisis.</li>
    <li><strong>Serious offers from informed buyers.</strong> A buyer who has read the title, searches and TA6 before offering is far less likely to renegotiate or walk away after the survey.</li>
    <li><strong>Conveyancers start with answers.</strong> The legal work begins from a complete file, which shortens the enquiry stage that eats most of the calendar — see <a href="/resources/buying/how-long-does-conveyancing-take">how long conveyancing takes</a>.</li>
  </ul>
</section>

<section aria-labelledby="pp-propxchain">
  <h2 id="pp-propxchain">How PropXchain assembles your pack</h2>
  <p>Add your address and PropXchain pulls your HM Land Registry title automatically. Guided, plain-English TA6 and TA10 forms auto-save as you go. You order searches from the provider you choose, through PropXchain, at the price shown up front. Everything lives in one shared transaction view with an on-chain audit trail, so your buyer and conveyancer see the same pack you do.</p>
  <p>All of that is free — no platform fee. PropXchain's AI reads your title and search results in plain English, flags the issues that matter, and tailors your conveyancer quote request. See <a href="/pricing">pricing</a> or <a href="/sell-my-house">how to sell your house online</a>.</p>
</section>

<p>Ready to start your pack? <a href="/register">Create your free account</a>.</p>
</main>`,
  }),
  withJsonLd({
    route: 'resources/buying/how-long-does-conveyancing-take',
    category: 'buying',
    catName: 'Buying',
    published: '2026-06-12',
    modified: '2026-09-27',
    crumb: 'How long does conveyancing take?',
    title: 'How Long Does Conveyancing Take? 2026 Timeline · PropXchain',
    description: 'Rightmove puts the average at 167 days from sale agreed to completion. A week-by-week timeline for England and Wales, and how to speed it up.',
    main: `<main id="seo-fallback" role="main" aria-label="How long does conveyancing take — guide">
<p class="muted">Loading PropXchain…</p>
<h1>How long does conveyancing take?</h1>
<p>On average, about five and a half months from sale agreed to completion. Here is where that figure comes from, a week-by-week timeline for England and Wales, what makes one sale take twice as long as another, and what you can do about it.</p>

<section aria-labelledby="ct-quick">
  <h2 id="ct-quick">The quick answer</h2>
  <p>Rightmove reported that the average time from sale agreed to completion was <strong>167 days, about five and a half months</strong>, as of March 2026 (<a href="https://www.rightmove.co.uk/guides/buyer/buying-a-property/offer-accepted/" rel="noopener noreferrer">Rightmove</a>). That average covers every kind of sale, chains and leaseholds included.</p>
  <p>Conveyancers often quote 12 to 16 weeks for a simple freehold with no chain. Treat that as what a clean sale can achieve, not what most sales do. The gap between the two figures is almost entirely waiting: for searches, for lenders, for answers, and for the slowest link in the chain.</p>
  <p><strong>At a glance:</strong> average, all sales: about 5.5 months (Rightmove, March 2026). Clean, chain-free freehold: often around three months. Leasehold, long chains and slow councils: longer than average. Exchange to completion: usually one to two weeks.</p>
</section>

<section aria-labelledby="ct-weeks">
  <h2 id="ct-weeks">A realistic timeline, week by week</h2>
  <p>An illustration for a chain-free freehold bought with a mortgage, where everyone replies promptly. It is not a guarantee; each stage can stretch, and in a chain nobody exchanges until everybody can.</p>
  <table>
    <caption>Illustrative conveyancing timeline for a chain-free freehold purchase in England and Wales</caption>
    <thead><tr><th scope="col">When</th><th scope="col">What happens</th></tr></thead>
    <tbody>
      <tr><td>Week 1</td><td>Offer accepted, memorandum of sale issued, both sides instruct conveyancers and pass ID and anti-money-laundering checks.</td></tr>
      <tr><td>Weeks 1–3</td><td>Seller's conveyancer sends the draft contract pack: title, TA6, TA10 (and TA7 for leasehold). Buyer orders searches and a survey, and applies for the mortgage.</td></tr>
      <tr><td>Weeks 2–6</td><td>Searches come back, at a speed set mostly by the council. Survey done. Lender values the property.</td></tr>
      <tr><td>Weeks 4–10</td><td>Buyer's conveyancer raises enquiries and the seller answers them. Mortgage offer issued.</td></tr>
      <tr><td>Weeks 8–12</td><td>Everything is signed off, deposit paid, contracts exchanged. The sale is now legally binding.</td></tr>
      <tr><td>1–2 weeks after exchange</td><td>Completion: money moves, keys are released, the buyer is registered at HM Land Registry.</td></tr>
    </tbody>
  </table>
</section>

<section aria-labelledby="ct-stages">
  <h2 id="ct-stages">The stages, in order</h2>
  <h3>1. Instruction and identity checks</h3>
  <p>Both sides appoint a conveyancer, sign terms, and complete identity and anti-money-laundering checks. Days if everyone responds quickly; weeks if paperwork drifts. Instructing a conveyancer when you list, not when you accept an offer, takes this stage off the critical path.</p>
  <h3>2. Draft contract and seller's forms</h3>
  <p>The seller's conveyancer obtains the title from HM Land Registry and prepares the draft contract pack, including the TA6 and TA10 (see <a href="/resources/selling/property-information-forms-explained">TA6, TA10 and TA7 explained</a>). If the seller prepared these in advance (see <a href="/resources/selling/what-is-a-property-pack">what is a sales pack</a>), this stage is nearly instant.</p>
  <h3>3. Searches</h3>
  <p>The buyer's side orders local authority, drainage and water, and environmental searches (typically £50–£450 as a set). See <a href="/resources/searches-and-legal/property-searches-explained">property searches explained</a> for what each one covers.</p>
  <h3>4. Survey and mortgage offer</h3>
  <p>The buyer commissions a survey and, if borrowing, waits for the lender's valuation and formal mortgage offer. Buyers with an agreement in principle move noticeably faster.</p>
  <h3>5. Enquiries</h3>
  <p>The buyer's conveyancer raises written questions to the seller's side. Each round trip can take days or weeks, and an incomplete answer spawns another round. This is where transactions quietly lose a month or more.</p>
  <h3>6. Exchange of contracts</h3>
  <p>Once enquiries are settled and the mortgage offer is in place, contracts are exchanged: the deal becomes legally binding and the completion date is fixed. In a chain, every transaction must exchange together.</p>
  <h3>7. Completion and registration</h3>
  <p>Usually one to two weeks after exchange (same-day is possible), the money moves, keys are released, and the buyer's conveyancer registers the new owner with HM Land Registry.</p>
</section>

<section aria-labelledby="ct-searches">
  <h2 id="ct-searches">How long do conveyancing searches take?</h2>
  <p>Anything from a couple of days to several weeks. The local authority search sets the pace, and its turnaround depends on the council: some reply within days, others take weeks. Drainage, water and environmental searches are usually quicker. Searches are one of the most common single causes of delay and one of the easiest to start early, because nothing legally stops them being ordered before the other stages finish.</p>
</section>

<section aria-labelledby="ct-varies">
  <h2 id="ct-varies">What makes one sale take longer than another</h2>
  <ul>
    <li><strong>No chain vs a chain</strong> — a first-time buyer purchasing an empty home can move as fast as the paperwork allows; in a chain, your sale moves at the speed of the slowest connected transaction.</li>
    <li><strong>Freehold vs leasehold</strong> — leasehold adds a management pack from the freeholder or managing agent, which is chargeable and often slow to arrive.</li>
    <li><strong>Cash vs mortgage</strong> — a cash buyer skips the lender's valuation and offer.</li>
    <li><strong>Prepared vs unprepared seller</strong> — title, forms and certificates ready before listing remove weeks from the start and cut the number of enquiries later.</li>
  </ul>
</section>

<section aria-labelledby="ct-delays">
  <h2 id="ct-delays">What causes the big delays</h2>
  <ul>
    <li><strong>Chains</strong> — one slow buyer three links away stalls everybody.</li>
    <li><strong>Slow searches</strong> — council turnaround you cannot control; the order date you can.</li>
    <li><strong>Enquiry ping-pong</strong> — vague information up front guarantees more questions later.</li>
    <li><strong>Leasehold paperwork</strong> — management packs are chargeable and frequently slow.</li>
    <li><strong>Mortgage hiccups</strong> — expired offers, down-valuations, late evidence requests.</li>
    <li><strong>No shared visibility</strong> — when updates travel by phone between five parties, problems are spotted late.</li>
  </ul>
</section>

<section aria-labelledby="ct-speed">
  <h2 id="ct-speed">How to speed it up</h2>
  <ul>
    <li><strong>Prepare before you list</strong> — title pulled, TA6 and TA10 completed, certificates gathered.</li>
    <li><strong>Order searches early</strong> — don't wait for milestones that don't legally depend on each other.</li>
    <li><strong>Instruct your conveyancer at listing, not at offer</strong> — see <a href="/find-a-conveyancer">find a conveyancer</a>; panel firms quote directly per transaction.</li>
    <li><strong>Respond same-day</strong> — fast answers compound across the whole timeline.</li>
    <li><strong>Share one live view</strong> — when all parties see the same transaction state, chasing disappears and blockers surface the day they happen.</li>
  </ul>
  <p>The industry is moving the same way: the push for upfront information is about getting these facts in front of buyers at listing instead of weeks into the sale. See <a href="/resources/industry-and-reform/baspi-explained">BASPI explained</a>.</p>
</section>

<section aria-labelledby="ct-scotland">
  <h2 id="ct-scotland">What about Scotland?</h2>
  <p>This guide covers England and Wales. Scotland has its own legal system: the seller provides a Home Report before marketing, and the sale is concluded through an exchange of letters called missives rather than an exchange of contracts, so its timeline and its bottlenecks are different.</p>
</section>

<section aria-labelledby="ct-propxchain">
  <h2 id="ct-propxchain">Where PropXchain fits</h2>
  <p>Your transaction lives in one shared, real-time view: HM Land Registry title pulled at the start, guided forms stored as you complete them, searches tracked to the transaction, every milestone timestamped on-chain. PropXchain is free to use, with no platform fee; its AI reads your title and search results in plain English and flags issues before they become enquiries. See <a href="/pricing">pricing</a> or <a href="/sell-my-house">selling your house online</a>.</p>
</section>

<p>Ready to take the waiting out of your move? <a href="/register">Start free</a>.</p>
</main>`,
  }),
  withJsonLd({
    route: 'resources/industry-and-reform/baspi-explained',
    category: 'industry-and-reform',
    catName: 'Industry & Reform',
    published: '2026-06-12',
    modified: '2026-06-12',
    crumb: 'BASPI explained',
    title: 'BASPI Explained: The Buyer’s and Seller’s Property Information Form · PropXchain',
    description: 'What BASPI is, who created it, what the form asks and how it overlaps with the TA6 and material information rules. A plain-English guide for home sellers.',
    main: `<main id="seo-fallback" role="main" aria-label="BASPI explained — guide">
<p class="muted">Loading PropXchain…</p>
<h1>BASPI explained</h1>
<p>BASPI is the Buyer's and Seller's Property Information form, developed by the Home Buying and Selling Group (HBSG) — a cross-industry group of conveyancers, estate agents, lenders, surveyors and proptech firms working with government to make home moving faster and less prone to collapse. Its ambition: capture all the information about a property once, at the start of marketing, in a single dataset every party can rely on.</p>

<section aria-labelledby="ba-covers">
  <h2 id="ba-covers">What the form covers</h2>
  <h3>Part 1: what the seller knows</h3>
  <ul>
    <li>Ownership and tenure: freehold, leasehold, shared ownership.</li>
    <li>Disputes, complaints and notices affecting the property.</li>
    <li>Alterations and building work, and whether consents and certificates exist.</li>
    <li>Specialist issues: flooding, Japanese knotweed, asbestos, drainage, rights of way.</li>
    <li>Leasehold detail: ground rent, service charges, the managing agent.</li>
    <li>Utilities, services, parking and council tax band.</li>
  </ul>
  <h3>Part 2: the legal pack</h3>
  <ul>
    <li>Title information and supporting documents.</li>
    <li>Energy Performance Certificate and other required certificates.</li>
    <li>Guarantees, warranties and planning documentation.</li>
  </ul>
  <p>Part 1 is the seller's own disclosure; Part 2 is the supporting evidence a conveyancer assembles. Together they amount to a <a href="/resources/selling/what-is-a-property-pack">sales pack</a>: everything a buyer's side needs, gathered before an offer rather than after it.</p>
</section>

<section aria-labelledby="ba-ta6">
  <h2 id="ba-ta6">How BASPI relates to the TA6</h2>
  <p>The TA6 is the Law Society's property information form, traditionally completed after a sale is agreed. The two overlap heavily by design: BASPI was built as the umbrella dataset for the whole industry, and recent editions of the TA6 have aligned with the material information a listing is expected to disclose. A seller who has completed a BASPI-shaped dataset has already answered substantially what the TA6 asks — the difference is when. Every week of difference is conveyancing time saved or lost (see <a href="/resources/buying/how-long-does-conveyancing-take">how long conveyancing takes</a>).</p>
</section>

<section aria-labelledby="ba-material">
  <h2 id="ba-material">Material information: Parts A, B and C</h2>
  <p>Guidance published by National Trading Standards (through its Estate and Letting Agency Team, NTSELAT) set out what estate agents should disclose in listings, in three parts:</p>
  <ul>
    <li><strong>Part A:</strong> material to every property: price, tenure, council tax band, and for leaseholds the ground rent and service charges.</li>
    <li><strong>Part B:</strong> applies to most properties: utilities, heating, broadband, parking, building safety.</li>
    <li><strong>Part C:</strong> applies where relevant: flood risk, restrictive covenants, rights of way, accessibility, coastal erosion.</li>
  </ul>
  <p>The legal footing for disclosure has since moved to the Digital Markets, Competition and Consumers Act 2024, which replaced the older consumer protection regulations. The direction of travel has not changed: omitting information a buyer needs is a consumer-protection issue, and the A/B/C framing remains the clearest map of what buyers should expect to see upfront.</p>
</section>

<section aria-labelledby="ba-heading">
  <h2 id="ba-heading">Where this is all heading</h2>
  <p>The HBSG also backs the Property Data Trust Framework, a data standard that lets verified property information move digitally between platforms, agents, conveyancers and lenders instead of being retyped at every step. The destination: information collected once, verified at source, trusted by everyone downstream.</p>
  <p>That is the model PropXchain is built on. Guided forms capture your property information once, your HM Land Registry title is pulled automatically, and everything lives in one shared view with an on-chain audit trail. PropXchain is free to use, with no platform fee, and its AI reads your title and searches in plain English and tailors your conveyancer quote request. See <a href="/pricing">pricing</a> or <a href="/sell-my-house">selling your house online</a>.</p>
</section>

<p>Get ahead of where the industry is going. <a href="/register">Start free</a>.</p>
</main>`,
  }),
  withJsonLd({
    route: 'resources/searches-and-legal/property-searches-explained',
    category: 'searches-and-legal',
    catName: 'Searches & Legal',
    published: '2026-06-12',
    modified: '2026-09-27',
    crumb: 'Property searches explained',
    title: 'Property Searches Explained: What Gets Checked · PropXchain',
    description:
      'Which searches are done when you buy a house in England and Wales, what each tells you, how long they take, what they cost, and if cash buyers need them.',
    main: `<main id="seo-fallback" role="main" aria-label="Property searches explained">
<p class="muted">Loading PropXchain…</p>
<h1>Property searches explained</h1>
<p>Searches are the part of buying a house nobody explains. They arrive as a line on an invoice with an acronym attached, and most people pay without ever learning what they bought. Here is which searches are done when you buy a house, what each one tells you, how long they take, what they cost, and why the list is different for a house in Barnsley and a house in Bedfordshire.</p>

<section aria-labelledby="ps-what">
  <h2 id="ps-what">What a search actually is</h2>
  <p>A property search is a question put to an organisation that holds records about land — the council, the water company, the Coal Authority — and the written answer that comes back. It is not an inspection and nobody visits the house. It is a records check.</p>
  <p>The party really asking is usually the buyer's lender. A mortgage is secured against the property, so the lender wants to know the council has no plans to drive a road through the garden before it releases the money.</p>
</section>

<section aria-labelledby="ps-which">
  <h2 id="ps-which">What searches are done when buying a house?</h2>
  <p>Four apply to almost every purchase in England and Wales. The rest depend on where the house is.</p>
  <table>
    <caption>The property searches done when buying a house in England and Wales</caption>
    <thead><tr><th scope="col">Search</th><th scope="col">What it tells you</th><th scope="col">When it is needed</th><th scope="col">How long it takes</th></tr></thead>
    <tbody>
${SEARCHES_AT_A_GLANCE.map((s) => `      <tr><td>${escHtml(s.name)}</td><td>${escHtml(s.tells)}</td><td>${escHtml(s.when)}</td><td>${escHtml(s.speed)}</td></tr>`).join('\n')}
    </tbody>
  </table>
</section>

<section aria-labelledby="ps-core">
  <h2 id="ps-core">Local authority search (LLC1 + CON29)</h2>
  <p>Two documents that travel together. The LLC1 is a search of the local land charges register: financial obligations and restrictions that bind whoever owns the property, such as tree preservation orders, conservation area status or a council loan for improvements. The CON29 answers the Law Society's standard questions about planning and building control history, roads, and notices the council has served.</p>
  <p>A second form, the CON29O, holds optional questions about things that only matter for some properties, such as common land, public paths or pipelines. Your conveyancer decides whether any are worth asking. Each council sets its own fees for these searches.</p>
  <p>Local land charges are moving from individual councils to one national register run by HM Land Registry. By its 2025–26 annual report, ${LLC_MIGRATION.migrated} of ${LLC_MIGRATION.total} councils had moved across, with the rest due by the end of ${LLC_MIGRATION.targetYear} (<a href="${HMLR_ANNUAL_REPORT_URL}" rel="noopener noreferrer">HM Land Registry</a>). Where a council has moved, the LLC1 part comes back much faster.</p>
  <h3>Drainage and water (CON29DW)</h3>
  <p>Confirms whether the property is connected to public water and sewers, or relies on a private supply or septic tank, and whether a public sewer runs under the garden.</p>
  <h3>Environmental search</h3>
  <p>Checks contaminated land, landfill history, flood risk and radon. Under contaminated land rules a current owner can be liable for cleaning up pollution somebody else caused.</p>
  <h3>Land Registry title search</h3>
  <p>The official register and plan: who owns it, where the boundaries run, what rights cross it, and what charges are secured against it.</p>
</section>

<section aria-labelledby="ps-location">
  <h2 id="ps-location">Why the list changes with location</h2>
  <p>The four above apply almost everywhere. The rest depend on what the ground has been used for: coal mining (CON29M) over former coalfields, brine and salt extraction chiefly in Cheshire, tin and metalliferous mining in Cornwall and west Devon, and chancel repair liability in some parishes. Two identical houses in Sandy and Barnsley need different search lists.</p>
</section>

<section aria-labelledby="ps-how-long">
  <h2 id="ps-how-long">How long do local searches take?</h2>
  <p>Anything from a few days to several weeks, and the council is almost always the reason. The title register is instant, and drainage, water and environmental reports usually come back quickly. The local authority search depends on how quickly that council answers the CON29 questions and, until it moves to the national register, how it runs its local land charges. There is no official national figure, so treat any single number you see with caution.</p>
  <p>Because nothing legally stops searches being ordered early, the delay is also one of the few a seller can take off the timeline before a buyer appears (see <a href="/resources/buying/how-long-does-conveyancing-take">how long conveyancing takes</a>).</p>
</section>

<section aria-labelledby="ps-cost">
  <h2 id="ps-cost">How much do searches cost?</h2>
  <p>It depends on the council, the provider and what you add. On PropXchain, a OneSearch pack with the local authority, drainage and water, and environmental searches starts at <strong>${CORE_PACK_FROM} including VAT</strong>. Location-driven searches such as a coal report cost extra. Every price is the provider's published rate or a live quote for the property, and it is shown before you pay.</p>
</section>

<section aria-labelledby="ps-who">
  <h2 id="ps-who">Who supplies what</h2>
  <p>No single organisation holds all the records. On PropXchain, OneSearch sells the core searches as a pack: local authority, drainage and water, and an environmental report. tmGroup quotes each property individually from a wider list, including environmental, coal, chancel and flood reports.</p>
  <p>Groundsure is a data company. It sells environmental, flood, planning and regional mining reports, as bundles or one at a time, for when you want more than a pack covers. It does not carry out local authority searches. Note that the coal report, CON29M, is a different product from the CON29 local authority enquiries despite the near-identical name.</p>
</section>

<section aria-labelledby="ps-bundle">
  <h2 id="ps-bundle">Bundle, or one at a time?</h2>
  <p>A bundle is usually cheaper when you need most of what is in it, and worse value when you need two items out of six. PropXchain works out which searches your property actually needs from the postcode before showing you prices. A search you do not need is not a safety net — it is a document nobody will read.</p>
</section>

<section aria-labelledby="ps-cash">
  <h2 id="ps-cash">Do I need searches if I am buying with cash?</h2>
  <p>Not legally, and no lender will insist. But the searches exist to protect the buyer as much as the lender: a road scheme, an unpaid council charge or a contaminated plot becomes your problem the day you complete, however you paid. Most conveyancers will advise a cash buyer to order the core searches anyway, and skipping them can make the home harder to sell or mortgage later.</p>
</section>

<section aria-labelledby="ps-indemnity">
  <h2 id="ps-indemnity">Search indemnity insurance</h2>
  <p>A one-off insurance policy offered instead of some searches, usually the local authority search, when time is short. It covers certain financial losses from matters a search would have revealed. It does not tell you anything about the property, it usually stops covering you if you learn of the problem another way, and not every lender accepts it. It is a stopgap for speed, not a cheaper replacement for knowing.</p>
</section>

<section aria-labelledby="ps-timing">
  <h2 id="ps-timing">How long they last</h2>
  <p>Most searches are treated as valid for six months. A chain that drags past that can mean paying for some of them twice. Some OneSearch packs on PropXchain include a refresh: the expiry is tracked and the refresh arranged before it lapses, taking validity to 12 months. Nothing here replaces your conveyancer reading the results. Ordering is the easy half.</p>
</section>

<p>See also <a href="/resources/selling/what-is-a-property-pack">what is a sales pack</a>, or <a href="/register">start your transaction free</a>.</p>
</main>`,
  }),
  withJsonLd({
    route: 'resources/selling/property-information-forms-explained',
    category: 'selling',
    catName: 'Selling',
    published: '2026-06-12',
    modified: '2026-11-20',
    title: 'TA6, TA10 and TA7 Forms: What Sellers Fill In · PropXchain',
    description:
      'The three forms every seller fills in, what each one asks, and why your answers are legally binding representations rather than opinions.',
    main: `<main id="seo-fallback" role="main" aria-label="TA6, TA10 and TA7 explained">
<p class="muted">Loading PropXchain…</p>
<h1>TA6, TA10 and TA7 explained</h1>
<p>Three forms stand between accepting an offer and a buyer who stops asking questions. They look like paperwork and they are not: what you write on them is a set of statements your buyer is entitled to rely on, and getting one wrong can follow you long after you have moved out.</p>

<section aria-labelledby="ti-why">
  <h2 id="ti-why">Why these forms exist</h2>
  <p>English property sales run on caveat emptor — buyer beware. The seller is not obliged to volunteer everything they know, so the buyer's solicitor asks instead. These forms are the Law Society's standard set of questions, so every sale asks the same things in the same order.</p>
  <p>Your answers become the basis of the enquiries the buyer's solicitor raises. Thin or evasive answers do not make the questions go away — they turn one form into three weeks of correspondence.</p>
</section>

<section aria-labelledby="ti-ta6">
  <h2 id="ti-ta6">TA6 — Property Information</h2>
  <p>The long one. Boundaries and who maintains them, disputes and complaints, notices you have received, alterations and whether they had consent, guarantees, services, and rights of way.</p>
  <p>The questions people get wrong: disputes (a running disagreement counts even if nothing formal happened), alterations (conservatories, knocked-through walls and replacement windows all need paperwork), flooding (this asks about the property, not the postcode), and Japanese knotweed (if you are unsure what it looks like, "not known" is the honest answer).</p>
  <p>For every section of the 6th edition in detail, see <a href="/resources/selling/ta6-form-explained">the TA6 form explained</a>.</p>
</section>

<section aria-labelledby="ti-ta10">
  <h2 id="ti-ta10">TA10 — Fittings and Contents</h2>
  <p>Room by room, what stays and what goes. It reads as trivial and it is the single most common source of completion-day arguments — light fittings taken down on the morning of the move, curtains the buyer assumed were included, a shed that turned out to be going with the seller.</p>
  <p>For the items that cause most disputes and how to fill it in, see <a href="/resources/selling/ta10-form-explained">the TA10 form explained</a>.</p>
</section>

<section aria-labelledby="ti-ta7">
  <h2 id="ti-ta7">TA7 — Leasehold Information</h2>
  <p>Leasehold and share-of-freehold sales only. Service charges, ground rent, the managing agent, the lease terms and any major works planned. Most of these answers come from the freeholder or managing agent rather than from you, so requesting the management pack the week you list rather than the week you accept an offer routinely saves a fortnight.</p>
</section>

<section aria-labelledby="ti-binding">
  <h2 id="ti-binding">What "legally binding" actually means here</h2>
  <p>Your answers are representations: statements the buyer relies on when deciding to proceed and what to pay. If one turns out to be untrue and the buyer relied on it, they may have a claim for misrepresentation — and that survives completion.</p>
  <p>The remedy is simple: answer what you know, and where you do not know, say so. "Not known" is a permitted answer and it is not a weakness. What creates liability is a confident answer that turns out to be wrong.</p>
</section>

<section aria-labelledby="ti-docs">
  <h2 id="ti-docs">What to gather before you start</h2>
  <ul>
    <li>FENSA or CERTASS certificates for replacement windows and doors</li>
    <li>Building regulations completion certificates for structural work, and planning permissions where needed</li>
    <li>Guarantees: damp proofing, timber treatment, roofing, cavity wall insulation, underpinning</li>
    <li>Boiler service records, gas safety and electrical installation certificates</li>
    <li>For leasehold: the lease, recent service charge statements and any Section 20 notices</li>
  </ul>
</section>

<p>See also <a href="/resources/industry-and-reform/baspi-explained">BASPI explained</a> and <a href="/resources/selling/what-is-a-property-pack">what is a sales pack</a>, or <a href="/register">start your transaction free</a>.</p>
</main>`,
  }),
  withJsonLd({
    route: 'resources/selling/ta6-form-explained',
    category: 'selling',
    catName: 'Selling',
    published: '2026-09-27',
    modified: '2026-11-20',
    crumb: 'The TA6 form explained',
    title: 'What Is a TA6 Form? The 6th Edition Explained · PropXchain',
    description: 'What the TA6 property information form is, what each of its 15 sections asks, and what to have ready. The 6th edition replaced older forms on 30 March 2026.',
    main: `<main id="seo-fallback" role="main" aria-label="The TA6 form explained — guide">
<p class="muted">Loading PropXchain…</p>
<h1>The TA6 form explained</h1>
<p>The TA6 is the long form every seller in England and Wales fills in. The 6th edition became the standard on 30 March 2026, with 15 sections instead of 25. Here is what each section asks, what to have ready, and how to answer without creating problems for yourself later.</p>

<section aria-labelledby="t6-what">
  <h2 id="t6-what">What is the TA6 form?</h2>
  <p>The TA6 is the Law Society's <strong>Property Information Form</strong>. The seller fills it in to tell the buyer what they know about the home: boundaries, disputes, building work, guarantees, flooding, services and more. It is used for most sales of owner-occupied homes in England and Wales. It is not meant for new builds, and it may need adapting for auctions and part exchange.</p>
  <p>It usually arrives from your conveyancer once an offer is accepted, but the Law Society says it can be completed before a buyer is found. Doing it early is one of the simplest ways to take weeks off a sale (see <a href="/resources/buying/how-long-does-conveyancing-take">how long conveyancing takes</a>).</p>
</section>

<section aria-labelledby="t6-sixth">
  <h2 id="t6-sixth">The 6th edition: what changed in 2026</h2>
  <p>The TA6 (6th edition) replaced the 4th and 5th editions on 30 March 2026. Conveyancing firms in the Law Society's Conveyancing Quality Scheme must use it for any sale they were instructed on from that date (<a href="${LAW_SOCIETY_TA6_URL}" rel="noopener noreferrer">Law Society</a>).</p>
  <ul>
    <li><strong>15 sections, down from 25.</strong> The structure is closer to the 4th edition. Sections the Law Society lists as removed include: ${escHtml(REMOVED_SECTIONS.join(', ').toLowerCase())}.</li>
    <li><strong>No EPC request.</strong> The Energy Performance Certificate is now handled by the estate agent at marketing.</li>
    <li><strong>More "not known" options.</strong> More questions are phrased as "are you aware…", where "no" means the same as "not known".</li>
    <li><strong>Clearer explanatory notes.</strong> The Law Society rewrote them after user testing found the old ones too dense to read.</li>
  </ul>
</section>

<section aria-labelledby="t6-download">
  <h2 id="t6-download">Can I download the TA6 as a free PDF?</h2>
  <p>Not the current edition, legitimately. The Law Society supplies the TA6 through licensed third-party suppliers, and your conveyancer will normally send it to you. Free PDFs found online are often the 4th or 5th edition, which suppliers have withdrawn and which conveyancers in the quality scheme can no longer use for new instructions. Filling in an old edition means doing the work twice.</p>
</section>

<section aria-labelledby="t6-sections">
  <h2 id="t6-sections">The 15 sections, one by one</h2>
  <p>A plain-English summary of each section and what to dig out before you start. It paraphrases the form; the official wording is what your answers are judged against.</p>
  <table>
    <caption>The 15 sections of the TA6 Property Information Form (6th edition)</caption>
    <thead><tr><th scope="col">Section</th><th scope="col">What it asks</th><th scope="col">Have ready</th></tr></thead>
    <tbody>
${TA6_SECTIONS.map((s) => `      <tr><td>${s.n}. ${escHtml(s.title)}</td><td>${escHtml(s.asks)}</td><td>${escHtml(s.ready)}</td></tr>`).join('\n')}
    </tbody>
  </table>
</section>

<section aria-labelledby="t6-answering">
  <h2 id="t6-answering">How to answer without causing problems</h2>
  <p>A "yes" or "no" is a statement the buyer is entitled to rely on. If it turns out to be wrong and they relied on it, they may have a claim for misrepresentation, and that can follow you after completion. "Not known" is a legitimate answer when it is true, but you need honest grounds for giving it.</p>
  <ul>
    <li><strong>Answer from what you know.</strong> You are not expected to investigate, but do not guess. A confident wrong answer is worse than an honest "not known".</li>
    <li><strong>Disputes count even if they were settled.</strong> A long-running disagreement with a neighbour counts even if nothing formal happened.</li>
    <li><strong>Paperwork matters as much as the work.</strong> Missing certificates for windows, extensions or electrics are common. Say so rather than leaving a blank; your conveyancer can advise on options.</li>
    <li><strong>Knotweed and flooding are about the property.</strong> Answer for the home itself, not the postcode.</li>
  </ul>
  <p><strong>Before you start:</strong> gather the certificates and guarantees first. Most of the time spent on a TA6 is looking for documents, and most of the enquiries it triggers are about documents that were not attached.</p>
</section>

<section aria-labelledby="t6-related">
  <h2 id="t6-related">TA6, TA10 and TA7</h2>
  <p>The TA6 usually travels with the TA10 (fittings and contents, see <a href="/resources/selling/ta10-form-explained">the TA10 form explained</a>) and, for leasehold homes, the TA7 (leasehold information). See <a href="/resources/selling/property-information-forms-explained">TA6, TA10 and TA7 explained</a> for how the three fit together, and <a href="/resources/selling/what-is-a-property-pack">what is a sales pack</a> for everything else a buyer will ask for.</p>
</section>

<section aria-labelledby="t6-propxchain">
  <h2 id="t6-propxchain">Filling in your TA6 on PropXchain</h2>
  <p>On PropXchain you can fill in your TA6 answers online, free, one section at a time, with a plain-English help card above each section. Each section saves as you finish it. When you are done you can export a PDF record of them for your conveyancer, and share them with buyers and their conveyancers through a read-only link that removes personal details.</p>
  <p>PropXchain's version follows the 6th edition section by section and paraphrases the questions. The official Law Society wording is what governs your answers, and your conveyancer may still ask you to sign the official form through their supplier. See <a href="/pricing">pricing</a> for what is free and what is paid per item.</p>
</section>

<p>Ready to get your TA6 done before you list? <a href="/register">Start free</a>.</p>
</main>`,
  }),
  withJsonLd({
    route: 'resources/selling/ta10-form-explained',
    category: 'selling',
    catName: 'Selling',
    published: '2026-11-20',
    modified: '2026-11-20',
    crumb: 'The TA10 form explained',
    title: 'What Is a TA10 Form? Fittings and Contents · PropXchain',
    description: 'What the TA10 fittings and contents form covers, which items cause most completion-day disputes, and how to fill it in room by room.',
    main: `<main id="seo-fallback" role="main" aria-label="The TA10 form explained — guide">
<p class="muted">Loading PropXchain…</p>
<h1>The TA10 form explained</h1>
<p>The TA10 is the form where a seller lists what stays and what goes. It looks like the easy one, and it is behind more completion-day arguments than any other. Here is what it covers, the items that cause trouble, and how to fill it in so nobody is surprised when the keys change hands.</p>

<section aria-labelledby="t10-what">
  <h2 id="t10-what">What is the TA10 form?</h2>
  <p>The TA10 is the Law Society's <strong>Fittings and Contents Form</strong>. The seller uses it to say which items are included in the sale price and which are excluded: light fittings, curtains, appliances, carpets, garden items and anything else a buyer might expect to find. The Law Society says you will likely need one for every sale and purchase.</p>
  <p>It travels with the <a href="/resources/selling/ta6-form-explained">TA6 property information form</a>, and your conveyancer usually sends both at once. It normally goes out with the contract papers, so the buyer is entitled to expect exactly what you listed.</p>
</section>

<section aria-labelledby="t10-edition">
  <h2 id="t10-edition">Which edition is current?</h2>
  <p>The current form is the TA10 (${TA10_EDITION.edition}, ${TA10_EDITION.year}) (<a href="${LAW_SOCIETY_TA_FORMS_URL}" rel="noopener noreferrer">Law Society</a>). When the TA6 and TA7 were replaced on 30 March 2026, the TA10 was not, so the form you are sent now is the same one sellers have used for years.</p>
  <p>The Law Society does not make its transaction forms available to the public. Your conveyancer gets the TA10 through a licensed supplier and sends it to you, so there is no need to hunt for a PDF.</p>
</section>

<section aria-labelledby="t10-fixtures">
  <h2 id="t10-fixtures">Fixtures, fittings and why the form exists</h2>
  <p>As a rough rule, <strong>fixtures</strong> are attached to the building and stay with it, and <strong>fittings</strong> are free-standing and go with you. The trouble is that plenty of items sit in between: a curtain pole, a fitted wardrobe, a wall-mounted TV bracket. The TA10 removes the guesswork by asking you to decide, item by item, and write it down.</p>
</section>

<section aria-labelledby="t10-filling-in">
  <h2 id="t10-filling-in">How to fill it in</h2>
  <ul>
    <li><strong>Go room by room.</strong> Walk round the house with the form, including the loft, garage and garden, rather than filling it in from memory.</li>
    <li><strong>Mark every item.</strong> If you are taking it, mark it excluded. If you are leaving it, mark it included. A blank is what starts an argument.</li>
    <li><strong>Name anything unusual.</strong> A hot tub, a home EV charger or a bespoke light fitting needs its own line.</li>
    <li><strong>Say if something is for sale.</strong> If you would sell an item you are taking, such as a fridge or garden furniture, say so; your conveyancer can agree a price with the buyer's side.</li>
  </ul>
</section>

<section aria-labelledby="t10-flashpoints">
  <h2 id="t10-flashpoints">The items that cause the most disputes</h2>
  <table>
    <caption>TA10 items that most often cause a dispute</caption>
    <thead><tr><th scope="col">Item</th><th scope="col">Why it causes trouble</th><th scope="col">What to do</th></tr></thead>
    <tbody>
${TA10_FLASHPOINTS.map((f) => `      <tr><td>${escHtml(f.item)}</td><td>${escHtml(f.why)}</td><td>${escHtml(f.tip)}</td></tr>`).join('\n')}
    </tbody>
  </table>
  <p><strong>Changing your mind:</strong> tell your conveyancer straight away, before exchange of contracts if you can. Once contracts are exchanged the list is part of what you agreed, and removing an item you marked as included can give the buyer a claim against you.</p>
</section>

<section aria-labelledby="t10-related">
  <h2 id="t10-related">TA10, TA6 and TA7</h2>
  <p>The TA10 is one of three forms most sellers fill in. See <a href="/resources/selling/property-information-forms-explained">TA6, TA10 and TA7 explained</a> for how they fit together, and <a href="/resources/selling/what-is-a-property-pack">what is a sales pack</a> for everything else a buyer will ask for.</p>
</section>

<section aria-labelledby="t10-propxchain">
  <h2 id="t10-propxchain">Filling in your TA10 on PropXchain</h2>
  <p>On PropXchain the TA10 is a room-by-room checklist, free, with common items already listed for each room and an outdoor list for the garden. You mark each item included or excluded, add a note on condition or model, and add anything that is not on the list. You can export a PDF record for your conveyancer, and the answers go into your property pack, which you can share with buyers through a read-only link that removes personal details.</p>
  <p>PropXchain's checklist is its own record of your answers, not the official Law Society form, and your conveyancer may still ask you to sign the official TA10 through their supplier. See <a href="/pricing">pricing</a> for what is free and what is paid per item.</p>
</section>

<p>Ready to get your TA10 done before you list? <a href="/register">Start free</a>.</p>
</main>`,
  }),
];
