const articles = [
  {
    id:"start", title:"Start here", category:"Getting started",
    lead:"Criterion is a local-first reading tool that surfaces observable repetitive patterns while keeping the reader in control.",
    sections:[
      {title:"What Criterion does", paragraphs:["Criterion is being built to make noisy comment sections easier to read. It looks for repeated wording, repeated emoji sequences, and a narrow promotional-link pattern. It explains each signal and gives the reader a way to restore content.","Criterion does not decide whether a person is human, whether a comment was written by AI, or whether an opinion is acceptable. It detects selected content patterns only."]},
      {title:"The default experience", list:["Clean mode: only the strongest repeated patterns may be collapsed; the first rendered copy stays visible.","Focus mode: the reader may choose to collapse moderate patterns as well.","Label only and Inspect: show evidence without automatic collapsing.","Off: leave the page alone." ]},
      {title:"Trust rules", list:["When uncertain, show the comment.","When the extension breaks, get out of the way.","Nothing is deleted, reported, or sent by Criterion.","A reader's explicit choice always beats the detector."]}
    ]
  },
  {
    id:"principles", title:"Product principles", category:"Product",
    lead:"Trust is the product. A wrong decision must be visible, explainable, and reversible.",
    sections:[
      {title:"What is in scope", list:["Repeated or near-repeated wording in the currently rendered top-level comments.","Repeated emoji patterns when the same sequence appears across multiple comments.","Promotional language paired with an external link.","Explanations, a persistent show choice, and restore-all controls."]},
      {title:"What is out of scope", list:["Bot, fake-person, AI-written, or human-authenticity labels.","Account scores, account blacklists, or cross-platform identity matching.","Political, religious, demographic, sentiment, or viewpoint judgments.","Automatic reporting, blocking, replying, voting, or other actions on a user's behalf."]},
      {title:"Why no human-authenticity score", paragraphs:["Writing style is not a reliable way to prove who or what wrote a comment. People imitate one another, use templates, copy memes, write in short phrases, mix languages, use assistive tools, and use emoji differently. An authenticity score would overstate what the evidence can establish."]}
    ]
  },
  {
    id:"rules", title:"Detection rules", category:"Detection",
    lead:"The engine emits observable content evidence. A separate reading mode decides whether the interface shows, badges, or collapses a comment.",
    sections:[
      {title:"Minimum text floor", paragraphs:["Exact-repeat matching uses at least 6 word-like segments or 30 characters. Common short phrases such as “First” and “Happy New Year” are not counted as exact-repeat evidence."]},
      {title:"Evidence tiers", list:["Exact same text twice: weak; 3–4 times: moderate; 5 or more times: strong.","Near-duplicate group of 2: weak; group of 3 or more: moderate, never strong by itself.","Any detected emoji: weak “emoji present” cue. It is deliberately visible, but never collapses a comment.","Same 3+ emoji sequence across 3 or more comments: moderate, never strong by itself.","Promotional phrase plus external link once: moderate; same phrase and host across 3 or more comments: strong.","Link alone: no signal."]},
      {title:"Group safety", list:["Keep the first rendered/observed copy visible as the example; render order is not claimed to be publish time.","Never automatically collapse a comment currently in the reader’s viewport.","A user-shown comment stays shown for the current video session.","A group signal is evidence to inspect, not proof of automation or authorship."]},
      {title:"Reading modes", list:["Clean: only strong patterns can collapse, subject to first-copy and viewport protections.","Focus: moderate and strong patterns can collapse by explicit user choice.","Label only and Inspect: show evidence without automatic collapsing.","Off: restore content, clear the session and leave the page untouched."]}
    ]
  },
  {
    id:"emoji", title:"Emoji, language & writing style", category:"Detection",
    lead:"Modern comments are expressive, multilingual, and often emoji-rich. Criterion surfaces these signals without treating them as a reason to hide speech.",
    sections:[
      {title:"Every emoji is visible to the detector", paragraphs:["The adapter reads text nodes and image alt text. Emoji sequences are segmented as grapheme clusters so flags, skin tones, variation selectors, and joined emoji are less likely to be split into unrelated pieces.","Every comment containing a detected emoji receives a weak “emoji present” cue. A repeated identical sequence of 3 or more emoji across at least 3 comments receives a separate moderate group signal. Neither signal is strong by itself, and emoji presence never causes automatic collapsing."]},
      {title:"Multilingual text", list:["Use Unicode NFKC normalization and remove zero-width formatting characters from the matching copy.","Use Intl.Segmenter word segmentation where available; avoid assuming whitespace-separated English words.","Keep the original visible comment unchanged.","Evaluate Tamil, Hindi, Telugu, Bengali, Gujarati, Hinglish, CJK, mixed-script, and emoji-heavy slices separately."]},
      {title:"Writing-style features are not authorship proof", paragraphs:["Character n-grams can represent spelling variants, spacing, punctuation, emoji sequences, and mixed-language fragments. They can help a spam-pattern classifier after it has been trained on reliable labels, but they cannot prove whether a person or a model wrote a comment.","Criterion does not output a human/AI authorship score. Emoji use, grammar, punctuation, vocabulary, or an unusual writing style must never be treated as proof that an account is automated."]}
    ]
  },
  {
    id:"architecture", title:"Architecture", category:"Engineering",
    lead:"Keep the detector pure, platform extraction isolated, and every intervention reversible.",
    sections:[
      {title:"Data flow", paragraphs:["YouTube page → adapter → session IDs and fingerprints → pure detector → policy → explanation and reversible controls."]},
      {title:"Boundaries", list:["Core logic has no browser APIs and does not mutate the page.","The adapter owns selectors, DOM extraction, link unwrapping, and mutation observation.","The detector accepts text and link hosts and returns coded evidence.","The policy receives mode, viewport state, group position, and user override.","The UI renders all page-provided content as text, never HTML."]},
      {title:"Runtime limits", list:["At most 250 comments per analysis batch.","At most 2,000 characters and 256 DOM nodes per comment.","Process only top-level comments in the current MVP.","Do not fetch rewritten or shortened links; inspect their visible href locally.","If the adapter cannot confidently identify comments, restore visibility and report that the layout is unsupported."]}
    ]
  },
  {
    id:"data", title:"Data & evaluation", category:"Research",
    lead:"The useful next dataset is not simply the biggest one. It must be recent, labelled for the task, rights-cleared, and rich in benign emoji-heavy examples.",
    sections:[
      {title:"Datasets worth understanding", list:["UCI YouTube Spam Collection: 1,956 comments from five videos; useful as a historical smoke test, not a modern benchmark.","YouTube Comments Dataset 45K: 45,005 rows, 5,918 videos, 66 channels and 55 detected languages. Its dataset card says spam labels were generated with regex/score rules and data was extracted with YouTube Data API v3. It includes author/channel fields. Quarantine it for provenance, privacy, API-terms and label-quality review; it is not ground truth.","YouTube Comment Exposure: 1.345 million comments in v1 and 7.15 million bulk comments in v2, with recent 2025–2026 coverage and several language groups. It has no spam labels and its author notes API-terms and re-identification concerns. It is not a ready-to-train spam corpus.","UCI Hinglish cookery comments: 9,800 comments from two Indian cooking channels, with seven manually assigned topic categories. Useful for language/register false-positive checks, not spam training.","SPAMID-PAIR: 72,874 Indonesian Instagram post/comment pairs with two human labelers and emoji fields. Useful for cross-platform emoji research, not as a YouTube dataset."]},
      {title:"What is missing", paragraphs:["A recent, rights-cleared, human-labelled YouTube spam benchmark was not established by this review. The 45K source is the closest candidate, but its labels are automated, its card describes API extraction, and it includes author fields. Do not confuse row count with reliable training labels."]},
      {title:"Recommended classifier", paragraphs:["Start with character TF-IDF n-grams (1–4 characters) plus Logistic Regression. Add inspectable features for emoji count/share, emoji-only status, links, punctuation, repeated character runs, and text length. Character n-grams retain emoji, spelling variants, punctuation, and mixed-script fragments without depending on English word boundaries.","Evaluate with GroupKFold by video/source. Never randomly split individual comments from the same video across train and test. Keep the classifier offline and separate from the rule engine. Its score is a decision score, not a calibrated probability."]},
      {title:"Annotation protocol", list:["Label Spam, Benign, or Unsure in context.","Use two independent reviewers and a third adjudicator for disagreements.","Include benign emoji-heavy comments, memes, celebrations, and repeated community phrases.","Report agreement and Unsure share; never label the author.","Keep train, tuning/calibration, and held-out groups separated by video/source."]},
      {title:"YouTube API and browser-policy gate", paragraphs:["The uploaded collector uses YouTube Data API v3 and derives emoji/repetition metrics. Current API policies restrict how API clients store API Data and prohibit using API Data to create new or derived metrics. The collector remains paused until its exact use has been reviewed and permitted. The API clauses govern API clients; the current browser extension does not call the API, but page modification still needs separate YouTube Terms and browser-store review.","A 30-day data refresh/delete rule is not blanket permission to train on API-sourced comments. A dataset card’s CC BY label does not by itself settle YouTube API terms, privacy, or rights of the people whose comments are included."]},
      {title:"No authenticity classifier", paragraphs:["Criterion classifies selected spam-like content patterns, not “human writing” versus “AI writing”. No text-only style classifier can reliably prove who wrote a comment."]}
    ]
  },
  {
    id:"privacy", title:"Privacy & platform policy", category:"Trust",
    lead:"Local processing is a design goal, not a substitute for platform, legal, or store-policy review.",
    sections:[
      {title:"Current privacy contract", list:["No comment text is sent to a Criterion server.","No author name or account identifier is stored by the detector.","No account reputation, cross-site profile, or blacklist.","Settings are stored locally by the browser.","The extension does not delete, report, or modify comments on the platform."]},
      {title:"Platform review gate", paragraphs:["Before public distribution, confirm that the extension's DOM reading and page modifications are permitted by applicable YouTube terms and browser-store rules. The YouTube API policy is not the only applicable rule; the official Terms of Service and store review also matter."]},
      {title:"Release safety", list:["Show a first-run disclosure before enabling local filtering.","Publish a privacy policy matching the code.","Use least-privilege extension permissions.","Verify in a browser network panel that no comment content leaves the device.","Fail open if selectors or processing fail."]}
    ]
  },
  {
    id:"roadmap", title:"Roadmap & release gates", category:"Planning",
    lead:"Each phase ends with evidence, not a calendar promise.",
    sections:[
      {title:"Phase 1 — Foundation", list:["Rebrand the extension and project portal as Criterion.","Ship the Projects and Wiki sections.","Implement conservative duplicate, emoji-pattern, and promotional-link signals.","Add unit and data-pipeline tests."]},
      {title:"Phase 2 — Adapter hardening", list:["Verify current YouTube top-level comment selectors and image alt handling.","Test progressive loading, node reuse, navigation, sorting, and edits.","Add fixture-page and real-browser tests.","Verify no network requests and test restore-all under injected failures."]},
      {title:"Phase 3 — Data evidence", list:["Resolve a compliant data source and review its licence/terms.","Label spam, benign, and unsure with two independent annotators.","Build a group-held-out evaluation baseline.","Publish error rates and language/topic slices before enabling stronger defaults."]},
      {title:"Phase 4 — Private beta", list:["Recruit a small opt-in tester group.","Collect local wrong-hide feedback without transmitting comment text.","Fix every verified false positive as a regression fixture.","Only then review public release readiness."]}
    ]
  },
  {
    id:"contributing", title:"Contributing", category:"Engineering",
    lead:"Small changes, failing tests first, and an evidence trail for every new rule.",
    sections:[
      {title:"Before opening a pull request", list:["Keep platform DOM selectors in the adapter; keep the detector pure.","Add benign examples as well as spam examples.","Explain each signal's evidence and failure modes.","Never add identity, viewpoint, or human-authenticity labels.","Do not add telemetry or remote processing without a privacy review.","Run the extension typecheck, unit tests, production build, and Python tests."]},
      {title:"Review standard", paragraphs:["Every automatic collapse needs a readable reason, a visible representative copy, and a working restore action. A false positive is a product defect, not an acceptable cost of catching more spam."]}
    ]
  }
];

const projects = [
  {
    id:"criterion-extension", mark:"C", status:"Active build", title:"Criterion browser extension",
    description:"A local-first comment reading assistant that surfaces repeated wording, repeated emoji patterns, and promotional-link evidence with reversible controls.",
    tags:["Browser extension","TypeScript","Local-first"], link:"#wiki/start", linkText:"Read product guide"
  },
  {
    id:"criterion-research", mark:"R", status:"Research track", title:"Criterion Research Lab",
    description:"A local annotation workbench, dataset source review, emoji-aware classifier baseline and group-held-out evaluation plan. No corpus is hosted in the repository.",
    tags:["Python","Annotation","Evaluation"], link:"./research-lab/", linkText:"Open local annotation"
  }
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function link(href, label, className="card-link") {
  const node = document.createElement("a");
  node.href = href;
  node.className = className;
  node.textContent = label;
  return node;
}
function sectionHeading(kicker,title,description) {
  const head=el("div","section-head");
  const left=el("div");
  left.append(el("span","eyebrow",kicker),el("h2","",title));
  head.append(left,el("p","",description));
  return head;
}
function renderOverview(root) {
  const hero=el("section","hero");
  const copy=el("div");
  copy.append(el("span","eyebrow","A Senzudan project · local-first by design"));
  const h=el("h1");
  h.textContent="Make comment sections worth reading.";
  copy.append(h,el("p","hero-copy","Criterion reduces repetitive noise without deciding which opinions belong. Every signal has evidence. Every intervention can be reversed."));
  const actions=el("div","hero-actions");
  actions.append(link("#projects","Explore projects","button button-primary"),link("#wiki","Read the wiki","button button-secondary"));
  copy.append(actions);
  const panel=el("aside","hero-panel");
  const panelTop=el("div","panel-top");
  panelTop.append(el("span","panel-tag","What Criterion looks for"),el("span","panel-tag","● Local analysis"));
  panel.append(panelTop);
  const rows=el("div","signal-list");
  const items=[
    ["↻","Repeated wording","Same text appears across a group","Evidence"],
    ["✳","Repeated emoji pattern","A reused sequence across comments","Review cue"],
    ["↗","Promotional link","Promotion phrase paired with an external link","Explainable"]
  ];
  for(const item of items){
    const row=el("div","signal-row");
    row.append(el("span","signal-icon",item[0]));
    const text=el("div");
    text.append(el("strong","",item[1]),el("small","",item[2]));
    row.append(text,el("span","signal-state",item[3]));
    rows.append(row);
  }
  panel.append(rows,el("p","panel-foot","No bot verdicts. No account scores. Weak evidence never hides a comment."));
  hero.append(copy,panel);
  root.append(hero);
  root.append(sectionHeading("The product contract","Trust before automation","A reading tool should be conservative when it is unsure and invisible when it breaks."));
  const grid=el("div","feature-grid");
  const features=[
    ["01","Evidence you can inspect","Every label explains the observed pattern, its group size, and why it was surfaced."],
    ["02","The reader stays in control","The first rendered copy stays visible. In-view comments are not auto-collapsed. Show choices stick for the session."],
    ["03","No claims about people","Criterion classifies content patterns. It does not decide whether a person is human or whether a comment was AI-written."]
  ];
  for(const f of features){const card=el("article","feature-card");card.append(el("span","number",f[0]),el("h3","",f[1]),el("p","",f[2]));grid.append(card);}
  root.append(grid);
  const call=el("section","split-callout");
  const c=el("div");c.append(el("h2","","A tool that can explain itself."),el("p","","Explore the project map, read the engineering wiki, and see how the evaluation plan avoids misleading accuracy claims."));
  call.append(c,link("#wiki/data","Open data & evaluation wiki","button button-primary"));
  root.append(call);
}
function projectCard(project){
  const card=el("article","project-card");
  const top=el("div","project-top");
  top.append(el("span","project-symbol",project.mark),el("span","status-pill",project.status));
  card.append(top,el("h3","",project.title),el("p","",project.description));
  const meta=el("div","project-meta");
  for(const tag of project.tags)meta.append(el("span","meta-tag",tag));
  card.append(meta,link(project.link,project.linkText));
  return card;
}
function renderProjects(root){
  root.append(el("div","page-title"));
  const title=root.lastChild;
  title.append(el("span","eyebrow","Project directory"),el("h1","","Projects"),el("p","","The Criterion workspace is split into a user-facing extension and a research track. Both share one rule: evidence before claims."));
  const bar=el("div","filter-bar");
  const search=el("input","search-input");search.type="search";search.placeholder="Search projects…";search.setAttribute("aria-label","Search projects");
  bar.append(search,el("span","filter-hint","Currently showing active Criterion work"));
  root.append(bar);
  const grid=el("div","project-grid");root.append(grid);
  function draw(){
    grid.replaceChildren();
    const q=search.value.trim().toLowerCase();
    const matches=projects.filter(p=>(p.title+" "+p.description+" "+p.tags.join(" ")).toLowerCase().includes(q));
    if(!matches.length){grid.append(el("div","empty-state","No projects match that search."));return;}
    for(const p of matches)grid.append(projectCard(p));
  }
  search.addEventListener("input",draw);draw();
}
function articleSection(section){
  const wrap=el("section","article-section");
  wrap.append(el("h2","",section.title));
  for(const paragraph of (section.paragraphs||[]))wrap.append(el("p","",paragraph));
  if(section.list){
    const list=el("ul");
    for(const item of section.list)list.append(el("li","",item));
    wrap.append(list);
  }
  if(section.note)wrap.append(el("div","article-note",section.note));
  return wrap;
}
function renderWiki(root, articleId){
  const page=el("div","page-title");
  page.append(el("span","eyebrow","Criterion knowledge base"),el("h1","","Wiki"),el("p","","Product decisions, detection rules, architecture, research, privacy, and release gates in one place."));
  root.append(page);
  const layout=el("div","wiki-layout");
  const sidebar=el("aside","wiki-sidebar");
  sidebar.append(el("h2","","Contents"));
  const list=el("div","wiki-list");
  const categories=[...new Set(articles.map(a=>a.category))];
  for(const category of categories){
    const label=el("div","eyebrow",category);label.style.margin="12px 8px 4px";
    list.append(label);
    for(const article of articles.filter(a=>a.category===category)){
      const btn=el("button","",article.title);
      btn.type="button";btn.setAttribute("aria-current",String(article.id===articleId));
      btn.addEventListener("click",()=>{location.hash="#wiki/"+article.id;});
      list.append(btn);
    }
  }
  sidebar.append(list);
  const main=el("div","wiki-main");
  const article=articles.find(a=>a.id===articleId)||articles[0];
  const card=el("article","article-card");
  card.append(el("span","article-kicker",article.category),el("h1","",article.title),el("p","article-lead",article.lead));
  for(const section of article.sections)card.append(articleSection(section));
  const links=el("div","article-links");
  if(article.id==="data"){
    const uci=link("https://archive.ics.uci.edu/dataset/380/youtube+spam+collection","UCI YouTube Spam Collection ↗","");uci.target="_blank";uci.rel="noreferrer";
    const policies=link("https://developers.google.com/youtube/terms/developer-policies","YouTube API Developer Policies ↗","");policies.target="_blank";policies.rel="noreferrer";
    links.append(uci,policies);
  }
  if(article.id==="privacy"){
    const policy=link("https://www.youtube.com/t/terms","YouTube Terms of Service ↗","");policy.target="_blank";policy.rel="noreferrer";links.append(policy);
  }
  if(links.childNodes.length)card.append(links);
  main.append(card);
  layout.append(sidebar,main);root.append(layout);
}
function renderResearch(root){
  const page=el("div","page-title");
  page.append(el("span","eyebrow","Data quality first"),el("h1","","Research & evaluation"),el("p","","Recent, task-correct labels matter more than a very large dataset. Criterion needs a deliberately difficult benign set with emoji-rich, code-mixed and ordinary conversational comments."));
  root.append(page);

  const lab=el("section","split-callout");
  const labCopy=el("div");
  labCopy.append(el("h2","","Build a trustworthy labelled set."),el("p","","Use the local annotation workbench to review a rights-cleared CSV and label Spam, Benign or Unsure. It makes no network requests and does not auto-save."));
  lab.append(labCopy,link("./research-lab/","Open local annotation workbench","button button-primary"));
  root.append(lab);

  const notice=el("div","notice");
  notice.textContent="Do not import a dataset just because it is publicly downloadable. YTCommentVerse has a paper/deposit licence discrepancy and was collected with custom web scrapers. The Indonesian emoji corpus has non-commercial annotation data and platform terms still apply to comment text. YouTube's default API rules restrict derived metrics and require covered comment text to be refreshed or deleted within 30 days; a separate amendment allows only specific metrics for audited, approved analytics use cases. That is not blanket permission for Criterion's spam or ML features. The uploaded API collector remains paused pending review.";
  root.append(notice);

  root.append(sectionHeading("Dataset fit","What each source can actually teach us","No single source in this review supplies a recent, independently human-labelled YouTube spam corpus with an emoji-rich benign split."));
  const grid=el("div","research-grid");
  const items=[
    ["01","YTCommentVerse · 32.2M","178,027 videos, 15 categories and 50+ languages. No spam labels. The paper describes custom web scraping; the paper says CC BY-NC-SA while the Zenodo record reports CC BY 4.0. Resolve licence scope and platform terms before reuse."],
    ["02","DravidianCodeMix","More than 60K Tamil-English, Kannada-English and Malayalam-English comments with sentiment/offensive-language labels. Useful for language false-positive checks, not spam labels."],
    ["03","TamHateX v4 · 5,313","Tamil comments collected Sep 2025–Mar 2026, with hate/non-hate labels. Recent code-mix coverage, but not spam ground truth and the licence was not clearly available in this review."],
    ["04","Indonesian emoji comments · 13,074","Every comment contains emoji; seven emotion labels across YouTube/TikTok samples. Annotation data is CC BY-NC 4.0; originating-platform terms still apply to comment text."],
    ["05","UCI YouTube Spam · 1,956","Five videos, 2015 corpus. Useful as a historical pipeline smoke test, not as a current benchmark."],
    ["06","YouTube Comment Exposure","1.345M v1 and 7.15M v2 records from 2026. Timing/rank context, no spam labels; public text is searchable and pseudonymous identifiers have privacy implications."],
    ["07","45K YouTube candidate","45,005 rows, 5,918 videos and 55 detected languages. Its spam labels are rule-generated and it includes author-related fields. Audit candidate only, not independent ground truth."],
    ["08","RemoveSpam 2026 report","1.59M comments from 30 selected client channels. Vendor-generated spam decisions, no public comment-level corpus, and CC BY-NC 4.0. Use as threat intelligence, not training truth."],
    ["09","Spanish finance study · 25K+","A 2026 paper reports 98% recall on Spanish finance-video comments, but the spam class was rule-defined. Treat the result cautiously; it is not a clean independent benchmark."],
    ["10","Indian / cross-platform checks","UCI Hinglish comments have topic labels, not spam. SPAMID-PAIR contains Indonesian Instagram pairs with human spam labels; useful for separately reported transfer work, not YouTube ground truth."]
  ];
  for(const item of items){const card=el("article","research-card");card.append(el("span","research-number",item[0]),el("h3","",item[1]),el("p","",item[2]));grid.append(card);}
  root.append(grid);

  const note=el("div","notice");
  note.textContent="Modern threat intelligence suggests link-free campaign patterns matter: finance/coin promotion can use ticker-like codes, and contact invitations can use Unicode look-alikes. Criterion now tests narrow combinations — financial context + ticker + call to action, or WhatsApp/Telegram invitation + action. Crypto discussion, a ticker, a contact-app mention or emoji alone never triggers this signal.";
  root.append(note);

  const links=el("div","article-links");
  const sourceLinks=[
    ["https://arxiv.org/html/2509.11057","YTCommentVerse paper ↗"],
    ["https://zenodo.org/records/15678816","YTCommentVerse data record ↗"],
    ["https://arxiv.org/abs/2106.09460","DravidianCodeMix ↗"],
    ["https://data.mendeley.com/datasets/rr8s9v3kg9/4","TamHateX v4 ↗"],
    ["https://github.com/Dime07/indonesian-emoji-emotion-comments","Indonesian emoji corpus ↗"],
    ["https://removespam.app/research/youtube-comment-spam-2026","RemoveSpam 2026 report ↗"],
    ["https://link.springer.com/chapter/10.1007/978-3-032-20322-9_15","2026 Spanish finance study ↗"],
    ["https://developers.google.com/youtube/terms/developer-policies","YouTube API policies ↗"]
  ];
  for(const [href,label] of sourceLinks){const a=link(href,label,"");a.target="_blank";a.rel="noreferrer";links.append(a);}
  root.append(links);

  const final=el("section","split-callout");
  const copy=el("div");
  copy.append(el("h2","","Emoji is a feature, not a verdict."),el("p","","The detector surfaces emoji presence as a weak cue and repeated emoji templates as separate group evidence. Neither is proof of spam or authorship. The classifier reports false-positive rates on emoji-bearing and emoji-dense samples."));
  final.append(copy,link("#wiki/emoji","Read emoji handling","button button-primary"));
  root.append(final);
}

function renderAbout(root){
  const page=el("div","page-title");page.append(el("span","eyebrow","Mission & standards"),el("h1","","Bring the human internet back."),el("p","","Criterion builds tools that reduce repetitive noise while respecting the people behind public conversations."));
  root.append(page);
  const grid=el("div","about-grid");
  const a=el("article","article-card");a.append(el("h2","","What we stand for"),el("p","","Less repetitive noise. Every hidden comment explained and one click away."),el("p","","The mission is ambitious. The evidence standard is deliberately modest: we observe patterns in content and never claim to know the person or intent behind it."));
  const b=el("article","article-card");b.append(el("h2","","What we will not build"),el("ul"));for(const item of ["Human-vs-AI authorship scores","Account reputation or public blacklists","Viewpoint or identity moderation","Automatic report, block, reply, or vote actions"])b.lastChild.append(el("li","",item));
  grid.append(a,b);root.append(grid);
}
function route(){
  const [path,sub]=location.hash.replace(/^#/,"").split("/");
  const active=path||"overview";
  document.querySelectorAll("[data-route]").forEach(a=>{
    if(a.dataset.route===active)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
  });
  const root=document.getElementById("app");root.replaceChildren();
  if(active==="projects")renderProjects(root);
  else if(active==="wiki")renderWiki(root,sub||"start");
  else if(active==="research")renderResearch(root);
  else if(active==="about")renderAbout(root);
  else renderOverview(root);
  const mobile=document.getElementById("mobile-nav");mobile.hidden=true;
  document.querySelector(".mobile-nav-toggle")?.setAttribute("aria-expanded","false");
  window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
}
window.addEventListener("hashchange",route);
document.querySelector(".mobile-nav-toggle")?.addEventListener("click",()=>{
  const nav=document.getElementById("mobile-nav");const hidden=nav.hidden;nav.hidden=!hidden;
  document.querySelector(".mobile-nav-toggle").setAttribute("aria-expanded",String(hidden));
});
route();
