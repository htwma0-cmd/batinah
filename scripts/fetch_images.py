#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batinah image pipeline v6 — Wikimedia Commons.

Fetches free-licensed medical images for every disease of a section and writes
data/images/<section>.json as:
    {"<disease-id>": [ {"thumb", "page", "caption": {"en", "ar"}, "credit", "license", "licenseUrl"}, ... ]}

Usage (from the repository root):
    python3 scripts/fetch_images.py heart
    python3 scripts/fetch_images.py chest git renal endocrine
    BATINAH_IMG_MAX=20 python3 scripts/fetch_images.py heart
    BATINAH_IMG_WORKERS=5 python3 scripts/fetch_images.py chest

Rules:
  * licences accepted: CC0, CC BY, CC BY-SA, Public domain (anything else is rejected,
    including Fair use, GFDL, CC BY-NC, CC BY-ND).
  * every image is checked for relevance against the disease (English name + synonyms);
    Commons category members first, then searches with imaging/science modifiers.
  * up to 20 images per disease (BATINAH_IMG_MAX), max 800px thumbnails.
  * v3: no maxlag aborts, global throttle + parallel disease workers
    (BATINAH_IMG_WORKERS, default 5), fewer queries, robust retry on 429/5xx.
  * v4: medical-context gate (drops aircraft/place-name/photo-of-people junk) and extra
    non-medical blacklist entries.
  * v5/v6: neuro/rheum cleanup — delirium, HIV neurocognitive, MCTD (bus fleet),
    CPPD, viral arthritis, Sjogren, erythema nodosum, fibromyalgia, Paget, Takayasu
    exclusions plus extra synonyms for diseases that had zero images.
"""
import concurrent.futures as cf
import html
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

API = "https://commons.wikimedia.org/w/api.php"
UA = "BatinahMedicalApp/1.3 (https://github.com/htwma0-cmd/batinah; educational medical app)"
MAX_PER_DISEASE = int(os.environ.get("BATINAH_IMG_MAX", "20"))
SEARCH_LIMIT = int(os.environ.get("BATINAH_IMG_SEARCH_LIMIT", "50"))
WORKERS = max(1, int(os.environ.get("BATINAH_IMG_WORKERS", "5")))
MIN_INTERVAL = float(os.environ.get("BATINAH_IMG_INTERVAL", "0.12"))
MIN_SCORE = 4.0
MAX_QUERIES = 10

MODIFIERS = [
    "radiograph", "x-ray", "CT", "MRI", "ultrasound", "ECG", "histology",
    "clinical sign", "illustration", "diagram",
]
SYN_MODS = ["radiograph", "CT", "ultrasound"]

# Extra search terms per section/disease where the English display name alone is too narrow.
EXTRA_TERMS = {
    "heart": {
        "acute-coronary-syndrome": ["acute coronary syndrome", "myocardial infarction", "STEMI"],
        "heart-failure": ["heart failure", "congestive heart failure", "cardiomegaly"],
        "atrial-fibrillation": ["atrial fibrillation", "atrial fibrillation ECG"],
        "aortic-stenosis": ["aortic stenosis", "aortic valve stenosis"],
        "infective-endocarditis": ["infective endocarditis", "endocarditis"],
        "acute-pericarditis": ["pericarditis", "pericardial effusion", "electrical alternans"],
        "rheumatic-fever": ["rheumatic fever", "rheumatic heart disease", "erythema marginatum", "Sydenham chorea"],
        "kawasaki-disease": ["Kawasaki disease"],
        "vsd": ["ventricular septal defect"],
        "tetralogy-of-fallot": ["tetralogy of Fallot"],
        "hypertension": ["hypertension", "hypertensive retinopathy", "sphygmomanometer"],
        "dyslipidaemia": ["dyslipidemia", "hypercholesterolemia", "atherosclerosis"],
        "dilated-cardiomyopathy": ["dilated cardiomyopathy"],
        "hypertrophic-cardiomyopathy": ["hypertrophic cardiomyopathy"],
        "myocarditis": ["myocarditis", "myocardial inflammation"],
        "mitral-stenosis": ["mitral stenosis", "mitral valve stenosis"],
        "mitral-regurgitation": ["mitral regurgitation", "mitral valve prolapse"],
        "aortic-regurgitation": ["aortic regurgitation", "aortic insufficiency", "aortic valve regurgitation"],
        "pulmonary-stenosis": ["pulmonary stenosis", "pulmonic stenosis"],
        "coarctation-of-aorta": ["coarctation of the aorta", "coarctation of aorta"],
    },
    "chest": {
        "abpa": ["allergic bronchopulmonary aspergillosis", "aspergillosis"],
        "ards": ["acute respiratory distress syndrome", "ARDS chest radiograph"],
        "hap": ["hospital-acquired pneumonia", "healthcare-associated pneumonia", "nosocomial pneumonia"],
        "tb": ["pulmonary tuberculosis", "tuberculosis chest x-ray"],
        "silicosis-asbestosis": ["silicosis", "asbestosis"],
        "obesity-hypoventilation": ["obesity hypoventilation syndrome", "Pickwickian syndrome"],
        "cor-pulmonale": ["cor pulmonale", "right heart failure pulmonary"],
        "high-altitude-illness": ["altitude sickness", "high altitude pulmonary edema"],
        "diving-barotrauma": ["decompression sickness", "barotrauma diving"],
        "croup-epiglottitis": ["croup", "acute epiglottitis"],
        "diffuse-alveolar-haemorrhage": ["diffuse alveolar hemorrhage", "pulmonary hemorrhage"],
        "tropical-pulmonary-eosinophilia": ["pulmonary eosinophilia", "eosinophilic lung"],
        "bronchopulmonary-sequestration": ["pulmonary sequestration"],
        "tracheomalacia": ["tracheomalacia"],
        "vocal-cord-dysfunction": ["vocal cord dysfunction", "vocal cords laryngoscopy"],
        "chronic-cough": ["chronic cough", "cough"],
        "drug-induced-lung-disease": ["drug-induced interstitial lung disease", "pneumonitis"],
    },
    "neuro": {
        "delirium": ["delirium", "delirium tremens", "acute confusional state", "confusion assessment method", "CAM-ICU", "delirium encephalopathy", "ICU delirium"],
        "hiv-associated-neurocognitive-disorder": ["HIV encephalopathy", "HIV encephalitis", "AIDS dementia complex", "HIV-associated dementia", "HIV neurocognitive disorder", "HIV brain MRI"],
        "migraine": ["migraine", "migraine aura", "hemiplegic migraine", "migraine headache"],
        "tension-headache": ["tension-type headache", "tension headache", "chronic tension headache"],
        "status-epilepticus": ["status epilepticus", "nonconvulsive status epilepticus", "status epilepticus EEG", "convulsive status epilepticus"],
        "brain-tumour": ["brain tumor", "brain tumour", "brain tumour MRI", "glioma", "glioblastoma", "brain metastasis", "meningioma"],
        "spina-bifida": ["spina bifida", "myelomeningocele", "meningomyelocele", "neural tube defect", "spina bifida occulta"],
        "restless-legs-syndrome": ["restless legs syndrome", "Willis-Ekbom disease", "periodic limb movement disorder"],
        "huntington-disease": ["Huntington disease", "Huntington's disease", "Huntington chorea"],
        "cerebral-palsy": ["cerebral palsy", "spastic diplegia", "spastic hemiplegia", "cerebral palsy MRI"],
        "essential-tremor": ["essential tremor", "essential tremor spiral", "orthostatic tremor"],
        "lewy-body-dementia": ["dementia with Lewy bodies", "Lewy body dementia", "Lewy body pathology"],
        "spinal-muscular-atrophy": ["spinal muscular atrophy", "SMN1 spinal muscular atrophy", "Werdnig-Hoffmann disease"],
        "motor-neuron-disease": ["motor neuron disease", "amyotrophic lateral sclerosis", "ALS motor neuron"],
        "narcolepsy": ["narcolepsy", "narcolepsy cataplexy", "hypocretin narcolepsy", "multiple sleep latency test"],
    },
    "rheum": {
        "mctd": ["mixed connective tissue disease", "anti-U1 RNP antibody", "overlap connective tissue disease", "scleroderma myositis overlap"],
        "dermatomyositis-polymyositis": ["dermatomyositis", "polymyositis", "Gottron papules", "heliotrope rash dermatomyositis", "dermatomyositis muscle biopsy"],
        "cppd": ["calcium pyrophosphate deposition disease", "pseudogout", "chondrocalcinosis", "CPPD crystals", "crowned dens syndrome"],
        "viral-arthritis": ["viral arthritis", "viral arthropathy", "chikungunya arthritis", "parvovirus arthritis", "Ross River virus arthritis"],
        "enteropathic-arthritis": ["enteropathic arthritis", "enteropathic arthropathy", "arthritis inflammatory bowel disease", "Crohn arthritis", "ulcerative colitis arthritis"],
        "polymyalgia-rheumatica": ["polymyalgia rheumatica", "polymyalgia rheumatica ultrasound", "PMR bursitis"],
        "antisynthetase-syndrome": ["antisynthetase syndrome", "anti-synthetase syndrome", "mechanic hands dermatomyositis", "Jo-1 antibody"],
        "adult-still-disease": ["adult-onset Still's disease", "adult Still disease", "AOSD rash", "Still disease adult"],
        "cryoglobulinemic-vasculitis": ["cryoglobulinemic vasculitis", "cryoglobulinemia vasculitis", "mixed cryoglobulinemia", "cryoglobulins purpura"],
        "sapho-syndrome": ["SAPHO syndrome", "SAPHO hyperostosis", "pustulosis palmoplantar hyperostosis"],
        "palindromic-rheumatism": ["palindromic rheumatism", "palindromic arthritis"],
        "rs3pe-syndrome": ["RS3PE syndrome", "remitting seronegative symmetrical synovitis pitting oedema", "pitting edema hands arthritis"],
        "hypermobility-spectrum-disorder": ["hypermobility spectrum disorder", "joint hypermobility", "Beighton score", "hypermobile Ehlers-Danlos"],
        "haemochromatosis-arthropathy": ["hemochromatosis arthropathy", "haemochromatosis arthropathy", "hemochromatosis arthritis", "hemochromatosis joints"],
        "sjogren-syndrome": ["Sjogren syndrome", "Sjögren syndrome", "sicca syndrome", "Sjogren salivary gland biopsy"],
        "erythema-nodosum": ["erythema nodosum", "erythema nodosum legs", "erythema nodosum sarcoidosis"],
        "takayasu-arteritis": ["Takayasu arteritis", "Takayasu disease", "pulseless disease", "aortic arch syndrome", "Takayasu angiography"],
        "fibromyalgia": ["fibromyalgia", "fibromyalgia pain sites", "fibromyalgia tender points"],
    },
}

STOP = {"of", "the", "in", "and", "with", "for", "to", "a", "an", "disease", "syndrome", "disorder"}

BAD_TEXT = re.compile(
    r"(sacred heart|immaculate heart|valentine|heart symbol|heart shape|heart-shaped|"
    r"bleeding heart|heart leaf|love heart|heart of jesus|"
    r"\bchurch\b|\bcathedral\b|\bbasilica\b|\bchapel\b|\bshrine\b|\bstatue\b|\bsculpture\b|"
    r"\bpainting\b|\bfresco\b|\bmosaic\b|stained glass|\blogo\b|\bflag\b|coat of arms|"
    r"\bstamp\b|\bcoin\b|\bbanknote\b|\bcemetery\b|\bgrave\b|\btomb\b|\bstreet\b|"
    r"hospital building|waiting room|\bnurses\b|conference|\bposter\b|book cover|"
    r"\bcartoon\b|\bmeme\b|\bmascot\b|stethoscope|ambulance|"
    r"aircraft|boeing|airbus|airline|airport|flughafen|lufthansa|\belection|constituency|townland|parish|river|mountain|"
    r"\bstaff sgt\b|mass communication|\bu\.?s\.? (navy|army|air force)\b|senator|senate|air base|\buss \w|"
    r"awareness ribbon|logotipo|music video|railway station|fleuron|disease tile|hospitalisierungen|ambigram|"
    r"bill signing|signing ceremony|ceremonial bill|train alzheimer|annual report cover|"
    r"manchester corporation|logoazenta|gobihadros|hadrosaur|\bdinosaur\b|\bfossil\b|crystallograph|"
    r"\bbuses?\b|\bpoultry\b|\bflock\b)", re.I)

# A candidate must read like medicine/anatomy somewhere (English + a few common European terms).
MED_CONTEXT = re.compile(
    r"medical|medicine|clinical|patient|disease|diseases|syndrome|disorder|"
    r"radiograph|radiolog|x-ray|xray|röntgen|roentgen|tomograph|computed tomography|\bct\b|\bctpa\b|"
    r"\bmri\b|magnetic resonance|\bmrt\b|ultrasound|sonograph|echocardiograph|echocardiogram|\becg\b|\bekg\b|electrocardiogra|"
    r"histolog|histopatholog|micrograph|microscop|biopsy|biopsie|patholog|"
    r"anatomy|anatomie|diagram|illustration|schematic|zeichnung|\bschema\b|\bfigure\b|"
    r"lung|lungs|lunge|pulmonary|pulmonar|bronch|thorax|chest|respiratory|breath|"
    r"surgery|surgical|chirurg|treatment|therapy|therapie|diagnos|"
    r"symptom|clinical sign|zeichen|syndrom|krankheit|erkrankung|maladie|enfermedad|"
    r"infection|infectious|infektion|inflammation|entzündung|pain|schmerz|"
    r"cancer|carcinoma|sarcoma|lymphoma|leukaemia|leukemia|tumour|tumor|geschwulst|krebs|"
    r"\bcell\b|\bcells\b|zelle|tissue|gewebe|\borgan\b|"
    r"medizin|health|gesundheit|klinik|clinic|hospital|doctor|nurse|\barzt\b|"
    r"virus|bacterial|bakteri|antibiotic|vaccine|impf|"
    r"fracture|fraktur|bleeding|blutung|haemorrhage|hemorrhage|"
    r"neuron|nerve|kidney|renal|nephro|heart|cardiac|cardio|kardio|\bherz\b|"
    r"liver|hepatic|hepato|leber|diabetes|diabetic|thyroid|schilddr|"
    r"stomach|gastric|intestin|\bdarm\b|colon|bowel|pancrea|"
    r"blood|blut|anemia|anaemia|platelet|thromb|"
    r"muscle|joint|gelenk|bone|knochen|skin|\bhaut\b|eye|\bauge\b|brain|gehirn|"
    r"lesion|hipertrof|hypertroph|zapalen|chorob|nowotw|tętnic|niedokrw|tomograf|"
    r"untersuchung|darstellung|aufnahme|\bscan\b|imaging| ultrasound|مريض|مرض|تشريح|علاج|صورة|"
    r"eeg|electroencephalogra|epilep|seizure|encephalopathy|delirium|dementia|cognitive|"
    r"spinal|spine|arthritis|arthrit|rheumat|autoimmune|newborn|infant", re.I)

ALLOW_LICENSE = re.compile(
    r"^(cc0|cc[ -]?zero|cc[ -]?by([ -]?sa)?([ -]?\d(\.\d)?)?|public domain|pd([ -][a-z0-9. +-]+)?)$", re.I)
BAD_LICENSE = re.compile(r"\b(nc|nd|nc-sa|nc-nd|non-?commercial|no-?deriv\w*|gfdl|gpl|fal)\b|fair use|non-?free|copyright", re.I)

LICENSE_URL = {
    "CC0": "https://creativecommons.org/publicdomain/zero/1.0/",
    "CC BY 1.0": "https://creativecommons.org/licenses/by/1.0/",
    "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
    "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
    "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
    "CC BY-SA 1.0": "https://creativecommons.org/licenses/by-sa/1.0/",
    "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
    "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
    "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
}

ANIMAL_RE = re.compile(
    r"\b(dog|dogs|canine|puppy|mouse|mice|murine|rat|rats|zebrafish|drosophila|"
    r"bovine|cow|calf|equine|horse|feline|cat|kitten|rabbit|pig|porcine|sheep|ovine|monkey|primate)\b", re.I)

NEG_RULES = {
    "heart": {
        "hypertension": r"pulmonary (arterial )?hypertension|portal hypertension|preeclampsia|pregnancy",
        "heart-failure": r"veterinary|in a dog|canine",
        "dilated-cardiomyopathy": r"in a dog|canine|CXorf",
        "mitral-stenosis": r"in a dog|canine",
    },
    "neuro": {
        "delirium": r"railway station|album|logotipo|logo|music video|3d animation|fleuron|poeticum|yangming|woodcut|wellcome|l0039612|l0038037|medication chart|urgencies|lustige|blaetter|wellner|gunn|diaries|diary|11-22-23|caricature|satire|postcard|souvenir|\bicon\b",
        "hiv-associated-neurocognitive-disorder": r"\bhand(s)?\b|\bpalm\b|wrist|finger|sanitiz|ambigram|bracelet|macaca|macaque|amputat|dissection|pots|dysautonomia|tanner|bone age|skin close|gripping|jeu d'enfant|power stone|speaks at|speech title|nihninds|symposium|lecture|speaker|gene expression|upf0488",
        "cluster-headache": r"drug addiction|substance abuse|ginseng|panax",
        "migraine": r"multitask|laptop|elderly woman|cyborg|artificial eye|prosthetic|living room|indoor setting|couch|depressed woman|stressed woman|middle-aged woman",
        "huntington-disease": r"slabika|neuro balance|postural stability|nancy wexler|landwehrmeyer|neurologist|scientist",
        "alzheimer": r"noun chronic|amnesia icon|world map|death rates|review article|book cover|1ere-couv|yockey|glowing emptiness|trajectories of repeated",
        "hydrocephalus": r"nude man walking|muybridge|awareness ribbon|ribbon",
        "narcolepsy": r"\bdog\b|canine|bear the|crystallograph|empty bottle|pemoline|ritalin",
        "status-epilepticus": r"\bdog\b|canine",
        "brain-tumour": r"\bdog\b|canine|mouse|rat\b",
        "ms": r"animal locomotion|muybridge|plate 541",
        "epilepsy": r"autism spectrum|overlapping clinical phenotypes|headline|newspaper",
        "cerebral-palsy": r"faridul|prof|monzoor|muhit|ceremony|world cerebral palsy day|maa sarada|clinic",
        "spinal-muscular-atrophy": r"\bmouse\b|\bmice\b|murine",
        "essential-tremor": r"\bmouse\b|\bmice\b|purkinje neurons of wt",
        "ich": r"\bmouse\b|\bmice\b|transplanted|b10 cells",
        "peripheral-neuropathy": r"postacute covid|covid-19 composite|risks and 12-month|cancer pain|tissue regeneration|exercise-induced",
        "lewy-body-dementia": r"niaid|scientists|memantine",
    },
    "rheum": {
        "mctd": r"awareness ribbon|ribbon|logo|flag|emu|manchester corporation|\bbuses?\b|transport",
        "dermatomyositis-polymyositis": r"hospitalisierung|epidemiolog|disease tile|graphik|statistic|deutschland",
        "familial-mediterranean-fever": r"flame lily|gloriosa|rhodamnia|plant|flower",
        "anca-vasculitis": r"cyborg|insect",
        "sle": r"\bdog\b|canine|mouse|murine",
        "raynaud-phenomenon": r"\bdog\b|canine",
        "rheumatoid-arthritis": r"\bdog\b|canine",
        "osteoarthritis": r"\bdog\b|canine",
        "hypermobility-spectrum-disorder": r"\bdog\b|canine|cat\b",
        "cppd": r"gobihadros|hadrosaur|dinosaur|fossil",
        "viral-arthritis": r"\bflock\b|poultry|\bchicken\b|avian|bovine|bubblegram|purified viruses|virus structure|cryo-electron|djonturite",
        "sjogren-syndrome": r"larsson|pbb_ge|gene chip|affymetrix",
        "erythema-nodosum": r"leprosy|lepra|multiforme|thalidomide",
        "fibromyalgia": r"logo|autophagy|monocite",
        "paget-disease": r"lymphoma",
        "takayasu-arteritis": r"on_?legs|on the legs",
        "gout": r"porcelain|meissen",
        "osteoporosis": r"morbus fabry",
    },
}

TYPE_RULES = [
    (re.compile(r"electrocardiogra|\becg\b|\bekg\b|\bholter\b", re.I), "تخطيط قلب"),
    (re.compile(r"echocardiogra|\bultrasound\b|\bsonogra|\becho\b", re.I), "موجات صوتية (إيكو)"),
    (re.compile(r"computed tomograph|\bct\b|\bctpa\b", re.I), "أشعة مقطعية"),
    (re.compile(r"magnetic resonance|\bmri\b|\bmr\b", re.I), "رنين مغناطيسي"),
    (re.compile(r"angiogra|angiogram|coronarograph|catheter", re.I), "تصوير وعائي"),
    (re.compile(r"radiograph|x-ray|xray|chest film|plain film|\bcxr\b", re.I), "صورة شعاعية"),
    (re.compile(r"histolog|microscop|biopsy|patholog", re.I), "صورة نسيجية"),
    (re.compile(r"diagram|illustrat|schematic|drawing|schematic|vector", re.I), "رسم توضيحي"),
    (re.compile(r"clinical|patient|photograph|\bphoto\b|\bsign\b", re.I), "صورة سريرية"),
]

_RATE_LOCK = threading.Lock()
_LAST_REQ = [0.0]


def clean(s):
    s = re.sub(r"<[^>]+>", " ", str(s or ""))
    s = html.unescape(s)
    s = s.replace("\u00a0", " ")
    return re.sub(r"\s+", " ", s).strip()


def cut(s, n):
    if len(s) <= n:
        return s
    part = s[:n]
    if " " in part:
        part = part[:part.rfind(" ")]
    return part.rstrip(" ,;:.") + "…"


def tokens(s):
    return set(t for t in re.findall(r"[a-z0-9]+", s.lower()) if len(t) > 1 and t not in STOP)


def strip_query(url):
    return (url or "").split("?", 1)[0]


def license_ok(name):
    n = re.sub(r"\s+", " ", str(name or "").strip())
    if not n:
        return False
    if BAD_LICENSE.search(n):
        return False
    return bool(ALLOW_LICENSE.match(n))


def image_type_ar(text):
    for rx, label in TYPE_RULES:
        if rx.search(text or ""):
            return label
    return "صورة توضيحية"


def _throttle():
    with _RATE_LOCK:
        now = time.time()
        wait = _LAST_REQ[0] + MIN_INTERVAL - now
        if wait > 0:
            time.sleep(wait)
            now = time.time()
        _LAST_REQ[0] = now


def api(params):
    params = dict(params)
    params.setdefault("format", "json")
    params.setdefault("formatversion", "2")
    url = API + "?" + urllib.parse.urlencode(params)
    last = None
    for attempt in range(5):
        _throttle()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "gzip"})
            with urllib.request.urlopen(req, timeout=25) as r:
                raw = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    import gzip
                    raw = gzip.decompress(raw)
                data = json.loads(raw.decode("utf-8"))
            if isinstance(data, dict) and data.get("error"):
                code = str((data.get("error") or {}).get("code") or "")
                last = "api error: " + code
                time.sleep(1.5 * (attempt + 1))
                continue
            return data
        except urllib.error.HTTPError as e:  # noqa: PERF203
            last = e
            wait = 1.5 * (attempt + 1)
            try:
                ra = e.headers.get("Retry-After")
                if ra and ra.isdigit():
                    wait = min(20.0, max(wait, float(ra)))
            except Exception:  # noqa: BLE001
                pass
            time.sleep(wait)
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 * (attempt + 1))
    sys.stderr.write("api failed: %s\n" % last)
    return {}


def meta(info, key):
    em = info.get("extmetadata") or {}
    v = em.get(key)
    if isinstance(v, dict):
        return str(v.get("value") or "")
    return str(v or "")


ACRONYM_SKIP = {
    "HAND", "PAIN", "CARE", "RISK", "TUBE", "WALL", "CELL", "BONE", "LUNG", "FEET",
    "HEAD", "NECK", "SKIN", "DRUG", "TEST", "SCAN", "GENE", "MIND", "CASE", "SIGN",
    "HAIR", "NAIL", "SOLE", "ARMS", "LEGS", "JAWS",
}


def name_variants(en):
    """English name plus its base (no parentheses) and a >=4-letter acronym in parentheses."""
    out = []

    def add(x):
        x = re.sub(r"\s+", " ", x or "").strip()
        if x and x.lower() not in [o.lower() for o in out]:
            out.append(x)

    add(en)
    add(re.sub(r"\s*\([^)]*\)\s*", " ", en).strip())
    for m in re.finditer(r"\(([^)]+)\)", en):
        inner = re.sub(r"\s+", " ", m.group(1)).strip()
        if 4 <= len(inner) <= 7 and inner.isupper() and inner not in ACRONYM_SKIP:
            add(inner)
    return out


def disease_terms(d, sid):
    names = []
    en = (d.get("name_en") or d.get("id") or "").strip()
    for n in name_variants(en):
        if n.lower() not in [x.lower() for x in names]:
            names.append(n)
    for t in EXTRA_TERMS.get(sid, {}).get(d.get("id"), []):
        if t.lower() not in [x.lower() for x in names]:
            names.append(t)
    terms = []
    for n in names:
        toks = tokens(n)
        if toks:
            terms.append((n.lower(), toks))
    return terms


def score_text(text_l, title_l, terms):
    """Return (score, matched_full) for a text against a disease's terms."""
    tt = tokens(text_l)
    ti = tokens(title_l)
    best = 0.0
    matched = False
    for phrase, toks in terms:
        s = 0.0
        if phrase in title_l:
            s += 14.0
        elif phrase in text_l:
            s += 8.0
        hit_t = sum(1 for t in toks if t in ti or any(x.startswith(t) for x in ti))
        hit_b = sum(1 for t in toks if t in tt or any(x.startswith(t) for x in tt))
        if hit_t == len(toks):
            s += 6.0
        elif hit_b == len(toks):
            s += 4.0
        else:
            s += 1.0 * hit_t + 0.5 * hit_b
        if s >= 4.0:
            matched = True
        best = max(best, s)
    return best, matched


def build_record(info, ar_name):
    thumb = strip_query(info.get("thumburl") or "")
    page = info.get("descriptionurl") or ""
    if not thumb or not page:
        return None
    title = re.sub(r"^File:", "", info.get("title") or "").replace("_", " ")
    desc = clean(meta(info, "ImageDescription"))
    text = (title + " " + desc).strip()
    cap_en = cut(desc, 170) or cut(re.sub(r"\.(jpe?g|png|gif|svg|tiff?|webp)$", "", title, flags=re.I), 170)
    cap_ar = ar_name + " — " + image_type_ar(text)
    artist = clean(meta(info, "Artist")) or clean(meta(info, "Credit"))
    credit = cut(artist, 90) or "Wikimedia Commons"
    lic = re.sub(r"\s+", " ", clean(meta(info, "LicenseShortName")))
    lic_url = clean(meta(info, "LicenseUrl")) or LICENSE_URL.get(lic, "")
    rec = {
        "thumb": thumb,
        "page": page,
        "caption": {"en": cap_en, "ar": cap_ar},
        "credit": credit,
        "license": lic,
    }
    if lic_url:
        rec["licenseUrl"] = lic_url
    return rec


def title_key(title):
    k = re.sub(r"^File:", "", title or "").replace("_", " ").lower()
    k = re.sub(r"\.(jpe?g|png|gif|svg|tiff?|webp)$", "", k)
    k = re.sub(r"\s*\((cropped|\d+)\)\s*$", "", k)
    return k.strip()


def category_names(d, sid):
    """Candidate Commons categories for a disease (base English name title-cased)."""
    names = []
    en = (d.get("name_en") or "").strip()
    variants = name_variants(en)
    base = variants[1] if len(variants) > 1 else (variants[0] if variants else "")
    for term in [base] + EXTRA_TERMS.get(sid, {}).get(d.get("id"), [])[:1]:
        t = term.strip()
        if not t:
            continue
        t = t[0].upper() + t[1:]
        if t.lower() not in [x.lower() for x in names]:
            names.append(t)
    return ["Category:" + n for n in names][:2]


def gather_for_disease(d, sid, terms_by_id):
    """Network phase for one disease: Commons categories + searches -> ranked candidates."""
    did = d["id"]
    own_terms = terms_by_id[did]
    neg_re = NEG_RULES.get(sid, {}).get(did)
    neg_rx = re.compile(neg_re, re.I) if neg_re else None
    names = [t[0] for t in own_terms]
    primary = names[0] if names else did
    cands = {}
    calls = [0]

    def consider(title, info, idx):
        key = title_key(title)
        if not key or key in cands:
            return
        mime = (info.get("mime") or "").lower()
        if not mime.startswith("image/") or mime in ("image/vnd.djvu", "image/x-icon"):
            return
        if not info.get("thumburl") or not info.get("descriptionurl"):
            return
        lic_name = re.sub(r"\s+", " ", clean(meta(info, "LicenseShortName")))
        if not license_ok(lic_name):
            return
        desc = clean(meta(info, "ImageDescription"))
        text = (re.sub(r"^File:", "", title).replace("_", " ") + " " + desc + " " +
                clean(meta(info, "Categories")))
        title_l = re.sub(r"^File:", "", title).replace("_", " ").lower()
        if BAD_TEXT.search(text):
            return
        if not MED_CONTEXT.search(text):
            return
        if neg_rx and neg_rx.search(text):
            return
        sc, matched = score_text(text.lower(), title_l, own_terms)
        if not matched or sc < MIN_SCORE:
            return
        other_best = 0.0
        for oid, oterms in terms_by_id.items():
            if oid == did:
                continue
            osc, _ = score_text(text.lower(), title_l, oterms)
            other_best = max(other_best, osc)
        if other_best > sc + 1.0:
            return
        bonus = 0.0
        if re.search(r"\b(ecg|ekg|radiograph|x-ray|ct|mri|ultrasound|echocardiogra|histolog|microscop|angiogra|diagram|illustration)\b", text, re.I):
            bonus += 1.5
        if re.search(r"\b(ecg|ekg|x-ray|radiograph|ct|mri|ultrasound|histolog)\b", title_l):
            bonus += 1.0
        if ANIMAL_RE.search(text):
            bonus -= 5.0
        cands[key] = (sc + bonus, idx, info)

    def parse_pages(res):
        pages = ((res.get("query") or {}).get("pages")) or []
        for p in pages:
            infos = p.get("imageinfo") or []
            if not infos:
                continue
            consider(p.get("title") or infos[0].get("title") or "", infos[0], p.get("index") or 500)

    # 1) category members first (high precision)
    for cat in category_names(d, sid):
        if len(cands) >= MAX_PER_DISEASE * 2:
            break
        res = api({
            "action": "query", "generator": "categorymembers", "gcmtitle": cat,
            "gcmtype": "file", "gcmlimit": "50",
            "prop": "imageinfo", "iiprop": "url|mime|size|extmetadata",
            "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|ImageDescription|Credit|Categories",
            "iiurlwidth": "800",
        })
        calls[0] += 1
        parse_pages(res)

    # 2) text searches: base name, acronym/synonyms, then name + modifiers (capped)
    queries = [primary]
    for syn in names[1:]:
        queries.append(syn)
    for m in MODIFIERS:
        queries.append(primary + " " + m)
    for syn in names[1:]:
        for m in SYN_MODS:
            queries.append(syn + " " + m)
    queries = queries[:MAX_QUERIES]

    for q in queries:
        if len(cands) >= MAX_PER_DISEASE * 2:
            break
        res = api({
            "action": "query", "generator": "search", "gsrsearch": q,
            "gsrnamespace": "6", "gsrlimit": str(SEARCH_LIMIT),
            "prop": "imageinfo", "iiprop": "url|mime|size|extmetadata",
            "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|ImageDescription|Credit|Categories",
            "iiurlwidth": "800",
        })
        calls[0] += 1
        parse_pages(res)

    ranked = sorted(cands.items(), key=lambda kv: (-kv[1][0], kv[1][1]))
    out = [(key, sc, idx, info) for key, (sc, idx, info) in ranked]
    print("%-36s %3d candidates (%d queries)" % (did, len(out), calls[0]), flush=True)
    return out


def fetch_section(sid):
    base = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    doc = json.load(open(os.path.join(base, "data", sid + ".json"), encoding="utf-8"))
    diseases = doc.get("diseases") or []
    terms_by_id = {d["id"]: disease_terms(d, sid) for d in diseases}
    out = {}
    used_titles = set()
    stats = {"section": sid, "max": MAX_PER_DISEASE, "workers": WORKERS, "diseases": {}}
    lic_hist = {}
    t0 = time.time()

    def work(d):
        try:
            return d["id"], gather_for_disease(d, sid, terms_by_id), None
        except Exception as e:  # noqa: BLE001
            sys.stderr.write("disease %s failed: %s: %s\n" % (d.get("id"), type(e).__name__, e))
            return d["id"], [], "%s: %s" % (type(e).__name__, e)

    results = {}
    with cf.ThreadPoolExecutor(max_workers=WORKERS) as ex:
        for did, cand_list, err in ex.map(work, diseases):
            results[did] = (cand_list, err)

    for d in diseases:
        did = d["id"]
        ar_name = d.get("name") or did
        cand_list, err = results.get(did, ([], "missing"))
        chosen = []
        for key, sc, _idx, info in cand_list:
            if key in used_titles:
                continue
            rec = build_record(info, ar_name)
            if not rec:
                continue
            chosen.append((key, rec))
            if len(chosen) >= MAX_PER_DISEASE:
                break
        for key, _ in chosen:
            used_titles.add(key)
        out[did] = [r for _, r in chosen]
        for r in out[did]:
            lic_hist[r["license"]] = lic_hist.get(r["license"], 0) + 1
        st = {
            "n": len(out[did]),
            "candidates": len(cand_list),
            "samples": [r["caption"]["en"][:80] for r in out[did][:4]],
        }
        if err:
            st["error"] = err
        stats["diseases"][did] = st
        print("  -> %-34s %2d images" % (did, len(out[did])), flush=True)

    out_dir = os.path.join(base, "data", "images")
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, sid + ".json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    stats["total"] = sum(len(v) for v in out.values())
    stats["with_images"] = sum(1 for v in out.values() if v)
    stats["zero"] = [k for k, v in out.items() if not v]
    stats["licenses"] = lic_hist
    stats["elapsed_s"] = round(time.time() - t0, 1)
    stats["generated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    with open(os.path.join(out_dir, sid + ".stats.json"), "w", encoding="utf-8") as f:
        json.dump(stats, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("wrote %s.json: %d images for %d/%d diseases (%d zero) in %ss" % (
        sid, stats["total"], stats["with_images"], len(out), len(stats["zero"]), stats["elapsed_s"]), flush=True)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    if not args:
        args = ["heart"]
    for sid in args:
        fetch_section(sid)


if __name__ == "__main__":
    main()
