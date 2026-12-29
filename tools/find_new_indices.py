"""Looks for papers and preprints that present a new epigenetic index, and writes a list to check by hand.

Usage: python3 tools/find_new_indices.py [start] [end]      dates as 2027-01-31; without them: since the last search
Reads:  data.js (papers already on the site) and updates/found.json (papers already listed)
Writes: updates/found.json and, if something was found, issue.md

Search: Europe PMC, which covers journals and preprint servers. Abstracts come from PubMed, those of preprints from Europe PMC.
Nothing is added to the site by itself: an index also needs public weights and a check of how it was trained.
"""
import concurrent.futures, datetime, json, os, re, sys, time, urllib.parse, urllib.request, xml.etree.ElementTree as ET

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); FOUND = os.path.join(ROOT, "updates", "found.json")
EPMC = "https://www.ebi.ac.uk/europepmc/webservices/rest/searchPOST"
PUBMED = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi"
LIKELY, UNSURE = 4, 3      # points a paper needs for the main list and for the list below it

# ---------- Search ----------
SUBJECT = "methylation DNAm epigenetic epigenomic".split()
INDEX = "clock clocks predictor predictors estimator estimators surrogate surrogates score scores EpiScore EpiScores biomarker biomarkers calculator timepiece model models algorithm proxy signature signatures tool".split()
QUERY = f"TITLE_ABS:({' OR '.join(SUBJECT)}) AND TITLE_ABS:({' OR '.join(INDEX)})"      # one field for all words: much faster than one field per word

def ask(url, data, wait=150, tries=5):
    """One request with several attempts, because the services are sometimes slow or busy."""
    for k in range(tries):
        try:
            with urllib.request.urlopen(url, urllib.parse.urlencode(data).encode(), timeout=wait) as r: return r.read()
        except Exception as e: error = e; time.sleep(4 * 2 ** k)
    raise ConnectionError(f"No answer from {url}: {error}")

def search(query, kind, size=1000):
    out, cursor = [], "*"
    while True:
        r = json.loads(ask(EPMC, {"query": query, "resultType": kind, "pageSize": size, "format": "json", "cursorMark": cursor})); page = r["resultList"]["result"]; out += page
        if not page or len(out) >= r["hitCount"] or r.get("nextCursorMark") in (None, cursor): return out
        cursor = r["nextCursorMark"]

clean = lambda s: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", s or "")).strip()
words = lambda e: re.sub(r"\s+", " ", "".join(e.itertext())).strip() if e is not None else ""

def from_pubmed(ids):
    out = []
    for i in range(0, len(ids), 300):
        for a in ET.fromstring(ask(PUBMED, {"db": "pubmed", "retmode": "xml", "id": ",".join(ids[i:i + 300])})).iter("PubmedArticle"):
            art = a.find("MedlineCitation/Article"); doi = [x.text for x in a.findall("PubmedData/ArticleIdList/ArticleId") if x.get("IdType") == "doi" and x.text]; pmid = a.findtext("MedlineCitation/PMID")
            out.append({"id": pmid, "doi": doi[0].lower() if doi else "", "title": words(art.find("ArticleTitle")), "abstract": " ".join(words(x) for x in art.findall("Abstract/AbstractText")), "where": art.findtext("Journal/ISOAbbreviation") or art.findtext("Journal/Title") or "Journal",
                        "link": f"https://doi.org/{doi[0]}" if doi else f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/", "types": "; ".join(x.text or "" for x in art.findall("PublicationTypeList/PublicationType"))})
        time.sleep(1)
    return out

def from_epmc(ref):
    """One preprint, or None if it cannot be read."""
    try: x = json.loads(ask(EPMC, {"query": f"EXT_ID:{ref['id']} AND SRC:{ref['source']}", "resultType": "core", "pageSize": 1, "format": "json"}, 25, 2))["resultList"]["result"][0]
    except (ConnectionError, LookupError): return None
    doi = (x.get("doi") or "").lower()
    return {"id": x["id"], "doi": doi, "title": clean(x.get("title")), "abstract": clean(x.get("abstractText")), "where": ((x.get("bookOrReportDetails") or {}).get("publisher") or "Preprint server") + ", preprint" if x["source"] == "PPR" else "Journal",
            "link": f"https://doi.org/{doi}" if doi else f"https://europepmc.org/article/{x['source']}/{x['id']}", "types": ""}

def papers(start, end):
    """Everything on DNA methylation that Europe PMC first listed between two dates."""
    ids = search(f"{QUERY} AND FIRST_IDATE:[{start} TO {end}]", "idlist"); print(start, "to", end, len(ids), "papers", flush=True)
    out = from_pubmed([x["id"] for x in ids if x["source"] == "MED"])
    left = [x for x in ids if x["source"] != "MED"]
    for k in range(3):      # what could not be read is tried again
        with concurrent.futures.ThreadPoolExecutor(6) as pool: got = list(pool.map(from_epmc, left))
        out += [p for p in got if p]; left = [x for x, p in zip(left, got) if not p]; print(len(out), "read,", len(left), "left", flush=True)
        if not left: break
        time.sleep(20)
    return out, len(left)

# ---------- Which papers build an index? ----------
METHYL = re.compile(r"methyl|epigen|DNAm|CpG|EpiScore", re.I)
KIND = r"(?:predictors?|estimators?|calculators?|scores?|index|indices|surrogates?|proxy|proxies|biomarkers?|timepieces?|algorithms?)"
NOUN = rf"(?:clocks?|(?:age|aging|ageing|mortality|risk|trait|DNAm|methylation|epigenetic|epigenomic|multi-tissue|lifespan|healthspan|CVD|phenotype|blood|DNAm-based|methylation-based)[ -](?:based )?(?:{KIND[3:-1]}|signatures?)|{KIND} (?:of|for|based on|from)|EpiScores?|MRSs?|MPS|MethylScores?|timepieces?|(?:statistical|prediction|predictive|regression|age|aging|ageing|quantitative) models?|models? of (?:aging|ageing|age)|age (?:prediction|estimation)s?|(?:tools?|models?|methods?|signatures?) (?:for|to|that) (?:predict|estimat)\w*)"
MAKE = r"(?:develop(?:ed|s|ing|ment)?|construct(?:ed|s|ing|ion)?|buil[dt](?:s|ing)?|train(?:ed|s|ing)?|deriv(?:ed?|es|ing|ation)|creat(?:ed?|es|ing)|generat(?:ed?|es|ing)|introduc(?:ed?|es|ing)|propos(?:ed?|es|ing)|establish(?:ed|es|ing)?|presents?|design(?:ed|s|ing)?|novel|new|next-generation|recalibrat\w+|re-?train\w*|optimi[sz]e)"
BUILDS = re.compile(rf"\b{MAKE}\b[^.;]{{0,140}}?\b{NOUN}\b|\b{NOUN}\b[^.;]{{0,90}}?\b(?:was|were|is|are|we|I|by|called|termed)\b[^.;]{{0,25}}\b(?:develop|construct|buil[dt]|train|deriv|creat|generat|establish|design)\w*|\b(?:scores?|predictors?|clocks?|estimators?|models?)\b (?:based on|from|using|of|comprising|with) (?:\w+ ){{0,2}}(?:\d+|ten|twenty|thirty|\w+teen) (?:\w+ ){{0,2}}CpG", re.I)
IN_TITLE = re.compile(rf"^(?:an?|the)\b.*\b{NOUN}\b|\b(?:clock|predictor|estimator|score|biomarker|proxy|calculator|surrogate|algorithm)s? (?:for|of)\b|\b(?:clock|predictor|estimator|score|calculator|index)\b.*: |^[A-Z][\w-]+(?: [Aa]ge)?(?: \(\w+\))?[:,] ", re.I)
TRAINING = re.compile(r"elastic[- ]?net|\blasso\b|penali[sz]ed (?:\w+ )?regression|ridge regression|machine[- ]learning|deep[- ]learning|neural networks?|random forest|gradient boosting|xgboost|support vector|transformer|principal components?|training (?:set|data|sample|cohort)|trained (?:on|in|using|with)|cross-validat(?:ion|ed)", re.I)
AGING = re.compile(r"\bclocks?\b|epigenetic ag|biological ag|\bag(?:e|ing|eing)[ -](?:predict|estimat|acceler)|pace of ag|DNAm ?age|methylation age|mortality|lifespan|EpiScore", re.I)
TUMOUR = re.compile(r"tumou?rs?\b|carcinoma|cancers?\b|glioma|glioblastoma|leuk[a]?emia|lymphoma|melanoma|cell-free|cfDNA|liquid biops|oncolog|sarcoma|malignan|neoplas|metasta", re.I)
ANIMAL = re.compile(r"\b(?:mouse|mice|murine|rats?|dogs?|canine|cats?|feline|cattle|bovine|cows?|pigs?|porcine|sheep|goats?|horses?|equine|chickens?|poultry|birds?|finch|fish|bass|penguins?|teleost|halibut|zebrafish|killifish|salmon|sharks?|whales?|dolphins?|seals?|bats?|monkeys?|macaques?|baboons?|chimpanzees?|marmosets?|lemurs?|deer|bears?|wolves|elephants?|turtles?|frogs?|insects?|bees?|drosophila|elegans|yeast|plants?|arabidopsis|rice|maize|wheat|trees?|bacteria\w*|wildlife|wild|livestock|broilers?|rodents?|lobsters?|oysters?)\b", re.I)
HUMAN = re.compile(r"\b(?:humans?|participants?|cohorts?|patients?|individuals|adults|children|women|men|people)\b", re.I)
NO_STUDY = re.compile(r"review|comment|editorial|erratum|correction|corrigendum|retract|expression of concern|protocol|\breply\b", re.I)
COUNT = re.compile(r"\b\d[\d,]*[ -](?:\w+ )?CpGs?\b|\b\d[\d,]*[ -](?:DNAm |methylation |DNA methylation )?(?:loci|sites?|probes)\b", re.I)
OWN = re.compile(r"\b(?:we|here|our|this study|I|results|methods|aim\w*|conclusion\w*|novel|new)\b", re.I)
SOFTWARE = re.compile(r"github|zenodo|R package|python package|web ?(?:app|tool|server|site)|freely available|publicly available", re.I)
NAME = re.compile(r"\b(?:[A-Z][A-Za-z0-9]*[a-z0-9](?:Age|PACE|Clocks?|Score|MRS)|DNAm[A-Z]\w+|Epi[A-Z]\w+|PC[A-Z][a-z]\w+)\b")
OLD_NAMES = {w.lower() for w in "GrimAge GrimAge2 PhenoAge DunedinPACE DunedinPoAm DNAmPhenoAge DNAmGrimAge DNAmAge EpiScore EpiScores PCGrimAge PCPhenoAge PCHorvath PCHannum PCDNAmTL DNAmTL HannumAge HorvathAge SkinBloodAge EpiAge EpiTOC MethylScore DNAmFitAge ZhangAge AdaptAge DamAge CausAge SystemsAge IntrinClock AltumAge CheekAge InflammAge BioAge EpiDISH EpiCheck EpiSign EpiMap EpiTect PCClocks".split()}

def judge(p):
    """Points for how much a paper looks like it builds a new index for people, and what was found."""
    t, a = (re.sub(r"(?:circadian|molecular|segmentation) clocks?", "", clean(p[k]), flags=re.I) for k in ("title", "abstract")); full = t + ". " + a; none = (0, {})
    if not METHYL.search(full) or NO_STUDY.search(p["types"]) or NO_STUDY.search(t) or TUMOUR.search(t) and not AGING.search(t): return none
    if ANIMAL.search(full) and not HUMAN.search(full) or ANIMAL.search(t) and not HUMAN.search(t): return none
    hits = [s for s in re.split(r"(?<=[.!?:]) (?=[A-Z0-9(])", a) if BUILDS.search(s)]; own = any(OWN.search(s) for s in hits)
    names = sorted({w for s in [t, *hits] for w in NAME.findall(s) if w.lower() not in OLD_NAMES}); training = sorted({x.lower().replace("-", " ").replace("elasticnet", "elastic net") for x in TRAINING.findall(full)}); count = COUNT.search(full)
    title = 3 if BUILDS.search(t) or IN_TITLE.search(t) and re.search(rf"\b{NOUN}\b", t, re.I) else 1 if re.search(rf"\b{NOUN}\b", t, re.I) else 0
    points = title + (2 if own else 1 if hits else 0)
    if not points: return none
    few = count and re.search(r"cpg", count[0], re.I) and int(re.sub(r"\D", "", re.match(r"[\d,]+", count[0])[0])) < 10      # too few CpGs for Vera
    return points + 2 * bool(names) + min(len(training), 2) + bool(AGING.search(full)) + (-2 if few else bool(count)), {"names": names[:4], "training": training[:4], "count": count and count[0], "software": bool(SOFTWARE.search(a))}

# ---------- List ----------
key = lambda title: re.sub(r"[^a-z0-9]", "", title.lower())[:90]
safe = lambda s: re.sub(r"([\\`*_\[\]<>#|])", r"\\\1", s.replace("@", "")).strip().rstrip(".")

def line(p):
    d = p["signs"]; o = []
    if d["names"]: o.append("Possible name: " + safe(", ".join(d["names"])))
    if d["count"]: o.append("In the abstract: " + safe(d["count"]))
    method = [x for x in d["training"] if not re.match(r"train|cross", x)] or ["a trained model"]
    o.append("Training: " + safe(", ".join(method)) if d["training"] else "Training: not mentioned in the abstract, so check whether it reuses weights from an association study")
    if d["software"]: o.append("Mentions a tool, code or available data")
    return f"- [ ] **[{safe(p['title'])}]({p['link']})** ({safe(p['where'])})<br>{'. '.join(o)}."

def main():
    state = json.load(open(FOUND)) if os.path.exists(FOUND) else {"until": None, "papers": []}; today = datetime.date.today(); a = [x for x in sys.argv[1:] if x]
    end = a[1] if len(a) > 1 else str(today - datetime.timedelta(1)); start = a[0] if a else str(datetime.date.fromisoformat(state["until"]) - datetime.timedelta(3)) if state["until"] else str(today - datetime.timedelta(31))
    site = {d.lower() for d in re.findall(r'"(10\.\d{4,}/[^"]+)"', open(os.path.join(ROOT, "data.js"), encoding="utf-8").read())}; old = {x["link"].lower() for x in state["papers"]}; titles = {key(x["title"]) for x in state["papers"]}; new = []
    found, unread = papers(start, end)
    for p in found:
        points, signs = judge(p)
        if points < UNSURE or p["doi"] in site or p["link"].lower() in old or key(p["title"]) in titles: continue
        titles.add(key(p["title"])); new.append({**p, "points": points, "signs": signs})
    new.sort(key=lambda p: -p["points"]); likely = [p for p in new if p["points"] >= LIKELY]; unsure = [p for p in new if p["points"] < LIKELY]; print(len(likely), "likely,", len(unsure), "unsure")
    if new:
        text = [f"Papers and preprints first listed in Europe PMC from {start} to {end} that may present a new epigenetic index. They were chosen by the words in their titles and abstracts, so some will not fit.", "",
                "An index can be added to Vera when it was trained on an outcome, when it is not just an average of CpGs or a reuse of association study weights, when its weights are available, and when at least ten of its CpGs have been reported in the studies used here.", "", f"### Likely ({len(likely)})", "", *(map(line, likely) if likely else ["None this time."])]
        if unsure: text += ["", f"<details><summary>Less likely ({len(unsure)})</summary>", "", *map(line, unsure), "", "</details>"]
        if unread: text += ["", f"{unread} preprints could not be read this time, because Europe PMC did not answer."]
        open(os.path.join(ROOT, "issue.md"), "w", encoding="utf-8").write("\n".join(text)[:64000] + "\n")
    state["until"] = max(end, state["until"] or end); state["papers"] += [{"title": p["title"], "link": p["link"], "listed": str(today)} for p in new]
    os.makedirs(os.path.dirname(FOUND), exist_ok=True); json.dump(state, open(FOUND, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

if __name__ == "__main__": main()
