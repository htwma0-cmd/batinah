#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batinah image relevance gate (v8 audit).

Decides whether a Wikimedia-Commons image record is *directly* about the
disease it is filed under.  Accepted: imaging / ECGs / endoscopy / ultrasound,
histopathology / microbiology / lab microscopy, clinical signs and patient
photographs of the disease, anatomical or pathophysiological illustrations,
gross pathology specimens.  Rejected: epidemiology maps and statistics, trial
and treatment flow-charts, drug chemistry, awareness/campaign photographs,
portraits and event photographs, historical paintings/watercolours/woodcuts,
buildings/places/vehicles, astronomy, animals (veterinary), commercial
products, icons/logos.

Pure-python, no I/O.  Used by scripts/refine_images.py and scripts/audit_images.py.
"""
import re
from urllib.parse import unquote


def w(*terms):
    """Whole-word alternation regex from terms/phrases (spaces become \\s+)."""
    parts = []
    for t in terms:
        p = re.escape(t).replace(r"\ ", r"\s+").replace(r"\-", r"[- ]?")
        parts.append(p)
    return r"\b(?:%s)\b" % "|".join(parts)


def title_of(rec):
    p = (rec or {}).get("page", "") or ""
    m = re.search(r"/wiki/File:(.*)$", p)
    t = m.group(1) if m else p
    return unquote(t).replace("_", " ")


# ---------------------------------------------------------------- junk rules
BAD_RULES = [
 ("epi", re.compile(w("world map", "map of", "maps of", "map showing", "maps showing", "per country", "by country", "by region",
      "by state", "by sex", "by age group", "DALY", "DALYs", "disability adjusted", "prevalence", "incidence", "death rate",
      "death rates", "mortality rate", "mortality rates", "epidemiology", "epidemiological", "statistics", "demographics",
      "kaplan meier", "kaplan-meier", "survival curve", "survival rate", "survival analysis", "survival tree", "forest plot",
      "forest plots", "odds ratio", "hazard ratio", "meta analysis", "meta-analysis", "percentage of", "number of cases",
      "number of new cases", "our world in data", "OWID", "GBD", "who 2004", "who 2012", "who 2014", "who 2018", "who 2019",
      "who 2020", "who 2021", "who 2022", "who 2023", "choropleth", "rate per 100", "projection", "projections", "drugstats",
      "trend chart", "graph", "graphs", "chart", "charts", "infographic", "infographics", "flow chart", "flowchart",
      "flowcharts", "consort", "prisma", "noun", "disease tile", "hospitalisierungen", "death toll", "new cases", "case fatality",
      "epidemic curve", "age-standardised", "age-standardized", "age standardised", "age standardized", "bar chart",
      "pie chart", "line graph", "scatter plot", "box plot", "correlation of", "share of", "trend of", "trend in", "trends in",
      "chronological trend", "costs chart", "prescriptions chart", "nursing care plan", "care plan", "nclex", "goodnurse",
      "management of", "treatment algorithm", "diagnostic algorithm", "guidelines for", "staging chart", "risk stratification",
      "risk of", "comparison of", "comparative", "timeline", "diagnosepfad", "pfad", "exam question", "mcq", "case report"), re.I)),

 ("awareness", re.compile(w("awareness", "awareness month", "awareness week", "awareness day", "awareness ribbon",
      "awareness campaign", "awareness year", "campaign", "campaigns", "fundraising", "charity", "parade", "lit up",
      "light-up", "stand-down", "stand down", "commemorat", "memorial", "ribbon", "ribbons", "flags on", "flag on"), re.I)),

 ("people_event", re.compile(w("speaks at", "speech", "seminar", "conference", "symposium", "ceremony", "signing ceremony",
      "minister", "governor", "senator", "president", "mayor", "signing", "press information", "press conference",
      "delegation", "workshop", "committee", "hearing", "lecture", "keynote", "participants", "delegates", "award",
      "award-winning", "graduation", "staff sgt", "petty officer", "navy", "marine corps", "air force", "soldier",
      "soldiers", "troops", "portrait of", "headshot", "photoshoot", "poses", "group photo", "press release",
      "spokesperson", "ambassador", "chief executive", "director of", "assistant secretary", "secretary", "congress", "conference", "convention", "summit", "conferencia", "conferin", "taller de", "sensibilizacion", "sensibilisation", "symposia"), re.I)),

 ("art_history", re.compile(w("watercolour", "watercolours", "watercolor", "watercolors", "water colour", "oil on canvas",
      "painting", "paintings", "engraving", "engravings", "etching", "lithograph", "lithographs", "woodcut", "woodcuts",
      "woodblock", "iconographic", "rijksmuseum", "stipple", "aquatint", "caricature", "cartoon", "cartoons", "statue",
      "sculpture", "bust", "mosaic", "fresco", "manuscript", "manuscripts", "book illustration", "book-illustration",
      "plate", "front page", "title page", "cover of", "first edition", "newspaper", "poster", "handbill", "advertisement",
      "trade card", "postcard", "postcards", "stamp", "coin", "banknote", "medal", "print", "prints", "carving", "stele",
      "relief", "reliefs", "scroll", "emblem", "saint", "virgin", "christ", "angel", "god-like", "mythology", "allegory",
      "satire", "illuminated", "bestiary", "apothecary", "cabinet card", "daguerreotype", "ambrotype", "tintype", "imbecile", "idiot", "feeble-minded", "feeble minded", "lunatic", "asylum", "cretin", "eugenics")
      + r"|wellcome\s+[lvwm]\d|wellcome\s+images|wellcome\s+collection|wellcome\s+librar|wellcome\s+museum|from\s+lankester", re.I)),

 ("astronomy", re.compile(w("supernova", "supernovae", "pulsar", "pulsars", "nebula", "constellation", "exoplanet", "galaxy",
      "galaxies", "hubble", "milky way", "asteroid", "comet", "telescope", "bow shock", "cosmic", "astronaut",
      "solar wind", "solar flare", "star cluster", "messier", "planet", "planets", "space observatory", "astrophysical"), re.I)),

 ("animal_vet", re.compile(w("veterinary", "feline", "canine", "puppy", "kitten", "dog", "dogs", "cat", "cats", "bovine",
      "cow", "cows", "cattle", "equine", "horse", "horses", "pony", "ewe", "ewes", "sheep", "lamb", "ovine", "porcine",
      "pig", "pigs", "piglet", "mouse", "mice", "murine", "rat", "rats", "zebrafish", "drosophila", "rabbit", "rabbits",
      "monkey", "macaque", "primate", "reptile", "beetle", "moth", "butterfly", "poultry", "chicken", "shark", "frog",
      "toad", "nematode", "herd", "flock", "postparturient", "calves", "bull", "mare", "stallion", "goat", "camel",
      "bird", "birds", "insect", "insects", "spider", "scorpion") + r"|\bin a (?:dog|cat|cow|ewe|mare|horse)\b", re.I)),

 ("place_build", re.compile(w("railway station", "train station", "bus station", "airport", "aircraft", "boeing",
      "airbus", "airliner", "hospital building", "medical college", "university building", "university of", "storefront",
      "castle", "cathedral", "basilica", "chapel", "shrine", "temple", "mosque", "museum", "monument", "factory",
      "warehouse", "shop front", "waterfall", "national park", "mountain", "lake", "river", "island", "province",
      "county", "district hospital", "village", "town hall", "city hall", "headquarters", "estate", "campus",
      "port of", "harbour", "harbor", "bridge", "street", "avenue", "road", "railway", "geo graph", "geograph",
      "monastery", "abbey", "palace", "fort", "tower", "ruins", "municipality", "government", "ministry",
      "parliament", "embassy", "court house", "courthouse", "school", "high school", "college", "institute of technology",
      "university", "department building", "ward building", "outpatient department", "opd", "bhaban", "building",
      "buildings", "hospital wing", "clinic building", "health centre building", "health center building"), re.I)),

 ("object_prod", re.compile(w("packshot", "product photo", "product shot", "box of", "bottle of", "bottles", "pack of",
      "packet", "packets", "blister pack", "vial of", "vials", "packaging", "brand", "brands", "logo", "logos", "logotype",
      "trademark", "company website", "stereomicroscope", "zeiss", "casio", "g-shock", "dualshock", "gamepad",
      "controller", "watch", "watches", "skeletal formula", "skeletal formulae", "ball-and-stick", "space-filling model",
      "chemical structure", "2D structure", "SMILES", "InChI", "beer", "bière", "wine", "whisky", "whiskey", "cigar",
      "cigarette", "cigarettes", "coffee", "café", "cafe", "restaurant", "menu", "recipe", "cooking", "bakery",
      "soft drink", "liquor", "stethoscope", "ambulance", "wheelchair", "stretcher", "crutches", "sphygmomanometer",
      "glucometer", "thermometer", "otoscope", "laryngoscope", "ventilator", "dialysis machine", "box of", "product box", "test kit box", "pill shot", "generic medicine", "pre-filled syringe", "prefilled syringe", "blister"), re.I)),

 ("icon_symbol", re.compile(w("icon", "noun project", "symbol", "clipart", "clip art", "emoji", "sticker", "pictogram",
      "vector", "logo", "logos", "watermark", "wordmark", "flag of", "coat of arms", "silhouette", "doodle"), re.I)),

 ("sport_misc", re.compile(w("football", "soccer", "rugby", "basketball", "baseball", "cricket", "tournament", "olympic",
      "stadium", "athlete", "player", "players", "world cup"), re.I)),
]

# explicit exceptions: if the matched label is in this map and allow-pattern matches, do not reject
ALLOW_IF = {
    "place_build": re.compile(w("nasal bridge", "bridge of the nose", "hospital-acquired", "hospital acquired", "hospital-acquired pneumonia",
                                 "hospital course", "in hospital", "hospitalised", "hospitalized", "hospitalisation",
                                 "street drugs", "clinic patient", "outpatient clinic", "clinic visit"), re.I),
    "object_prod": re.compile(w("blood blister", "blistering", "blister formation", "fever blister"), re.I),
    "animal_vet": re.compile("micrograph|histolog|smear|stain|microscop|radiograph|x[- ]?ray|\\bct\\b|\\bmri\\b|ultrasound|specimen|cat scan|mousewheel|mouse drag|in mice with|mouse model|rats were|rat model", re.I),
}

# ---------------------------------------------------------------- medical evidence
MED = re.compile(
    r"(radiograph|x[ -]?ray|cxr|computed tomograph|\bct\b|\bctpa\b|\bmri\b|magnetic resonance|\bmrt\b|hrct|ultrasound|sonograph|"
    r"echocardiogra|echocardiogram|\becg\b|\bekg\b|electrocardiogra|\beeg\b|electroencephalogra|electromyogra|\bemg\b|"
    r"angiogra|angiogram|arteriograph|venograph|scintigraph|fluoroscop|ecgpedia|echopedia|cardionetworks|rhythm strip|"
    r"histolog|histopatholog|micrograph|microscop|biopsy|biopsie|patholog|smear|stain|stained|giemsa|wright|"
    r"gram[- ]?(negative|positive|stain)|ziehl|auramine|autopsy|gross pathology|gross specimen|specimen|"
    r"endoscop|colonoscop|gastroscop|bronchoscop|fundoscop|ophthalmoscop|slit[- ]lamp|dermatoscop|otoscop|"
    r"laryngoscop|sialograph|laboratory|serolog|assay|immunofluor|elisa|western blot|blood film|"
    r"\bscan\b|imaging|symptom|symptoms|lesion|ulcer|ulceration|ulcers|rash|edema|oedema|swelling|erythema|cyanosis|"
    r"jaundice|icterus|clubbing|deformity|nodule|nodules|\bmass\b|effusion|haemorrhage|hemorrhage|fracture|thrombus|"
    r"embolus|embolism|stenosis|regurgitation|prolapse|valvular|aneurysm|abscess|\bcysts?\b|tumour|tumor|carcinoma|"
    r"sarcoma|lymphoma|leukaemia|leukemia|granuloma|fibrosis|necrosis|inflammation|infection|disease|syndrome|disorder|"
    r"deficiency|poisoning|overdose|toxicity|trauma|injury|wound|\bburns?\b|\bbite\b|anaphyla|seizure|stroke|infarct|"
    r"ischaem|ischem|diabet|thyroid|anaemia|anemia|platelet|coagul|antibod|antigen|virus|viral|bacteri|fung|parasit|"
    r"\bcells?\b|tissue|\borgan\b|patient|clinical|\bmale\b|\bfemale\b|year[- ]old|aged \d|case of|presented with|"
    r"diagnos|treatment|therapy|surgery|surgical|procedure|catheter|stent|drain|\btube\b|ventilat|intubat|resuscitat|"
    r"defibrillat|pacemaker|dialysis|transplant|transfus|vaccin|inject|infusion|capsule|tablet|syringe|anatomy|"
    r"anatomical|diagram|illustration|schematic|3d medical|3d animation|3d render|model of|structure of|mechanism|"
    r"pathway|pathophysiolog|pathogenesis|physiology|embryolog|development of|layers of|cross[- ]section|anatomy of|"
    r"\bsigns?\b|physician|surgeon|nurse|hospital|clinic|dosage|dose|mmol|mmhg|blood pressure|heart rate|pulse|"
    r"reflex|pupil|gait|hypertens|hypotens|tachycard|bradycard|arrhythm|murmur|murmurs|wheeze|crackles|crepitation|"
    r"hepatomegaly|splenomegaly|lymphadenopathy|ascites|pallor|petechiae|purpura|vesicle|pustule|plaque|scaling|"
    r"atrophy|hypertrophy|dystrophy|hypoplasia|hyperplasia|metaplasia|dysplasia|neoplas|malignan|benign|metasta|"
    r"stage [iv0-9]|grade [iv0-9]|classification|criteria|score|embryo|foetus|fetus|neonat|infant|child|boy|girl|"
    r"man\b|woman\b|adult|elderly|mucosa|mucous|serosa|epithel|endothel|stroma|parenchyma|vessel|artery|arteries|vein|"
    r"capillar|neuron|nerve|muscle|tendon|ligament|joint|bone|cartilage|skin|cornea|retina|kidney|renal|hepatic|liver|"
    r"lung|pulmonary|cardiac|heart|brain|cerebral|spinal|spine|adrenal|pituitary|pancrea|gastric|stomach|intestin|colon|"
    r"bladder|prostat|uterus|ovary|breast|marrow|pneumon|tubercul|cavity|cavit|consolidation|opacity|opacities|"
    r"interstitial|alveolar|pleural|bronch|trachea|hyperinflation|hyperinflated|cyanotic|dyspnoea|dyspnea|orthopnoea|"
    r"tachycardia|bradycardia|hypoxia|acidosis|alkalosis|ketoacidosis|hyperkalaemia|hypokalaemia|hyponatraemia|"
    r"hypercalcaemia|hypocalcaemia|hormone|endocrine|enzyme|hydroxylase|dehydrogenase|genetic|mutation|gene|chromosome|"
    r"karyotype|syndactyly|prognathism|microcephaly|hydrocephalus|staging|stage|grade|score|index|classification|"
    r"vestibular|retinopathy|neuropathy|myopathy|arthropathy|dermatosis|erythema|ichthyosis|alopecia|vitiligo|"
    r"fever|pyrexia|sepsis|septic|shock|coma|syncope|palpitation|fatigue|weight loss|cough|haemoptysis|hemoptysis|"
    r"haematemesis|hematemesis|melaena|melena|haematuria|hematuria|oliguria|polyuria|polydipsia|nocturia|"
    r"haemoptysis|splinter|clubbing|koilonychia|leukonychia|telangiectasia|purpura|ecchymosis|haematoma|hematoma|"
    r"gangrene|amputation|eschar|scab|vesicles|bullae|pustules|crust|erosion|excoriation|fissure|sinus|fistula|"
    r"abscess|cellulitis|osteomyelitis|septic arthritis|endocarditis|pericarditis|myocarditis|meningitis|encephalitis|"
    r"pneumonia|bronchitis|sinusitis|otitis|pharyngitis|gastritis|colitis|enteritis|pancreatitis|hepatitis|nephritis|"
    r"cystitis|pyelonephritis|urethritis|cervicitis|salpingitis|orchitis|prostatitis|conjunctivitis|keratitis|"
    r"retinitis|uveitis|dermatitis|eczema|psoriasis|urticaria|angioedema|anaphylaxis|asthma|emphysema|bronchiectasis|"
    r"fibrosis|cirrhosis|steatosis|hepatomegaly|splenomegaly|nephropathy|nephrotic|azotaemia|uraemia|dialysis|"
    r"transplantation|graft|rejection|transplantation|chemotherapy|radiotherapy|immunotherapy|targeted therapy|"
    r"resection|biopsy|excision|amputation|bypass|angioplasty|stenting|pacemaker|ablation|drainage|thoracentesis|"
    r"paracentesis|lumbar puncture|intubation|tracheostomy|ventilation|resuscitation|defibrillation|cardioversion|"
    r"catheterisation|catheterization|percutaneous|surgical|operative|postoperative|preoperative|intraoperative|"
    r"complication|complications|prognosis|outcome|remission|relapse|recurrence|screening|surveillance|"
    r"immunisation|immunization|vaccination|antibiotic|antiviral|antifungal|anticoagulant|antiplatelet|diuretic|"
    r"insulin|steroid|corticosteroid|immunosuppress|analgesic|opioid|antidepressant|antiepileptic|antihypertensive|"
    r"statin|beta blocker|calcium channel|ACE inhibitor|proton pump|H2 blocker|NSAID|paracetamol|acetaminophen|"
    r"pneumothorax|pneumothoraces|pneumoperitoneum|pneumomediastinum|arthritis|arthrosis|spondyl|osteopor|osteoarthr|"
    r"headache|migraine|vertigo|dizziness|tinnitus|aura|scotoma|defect|closure|occluder|enuresis|nocturnal|"
    r"ventricular|atrial|premature|contraction|contractions|interval|bundle branch|sinus rhythm|axis|waveform|"
    r"stenotic|calcific|calcification|occlusion|occluded|perforation|perforated|rupture|dissection|"
    r"karyotype|chromosome|translocation|mutation|deletion|duplication|aneuploidy|follicle|follicular|"
    r"biopsy|histology|immunohistochem|immunocytochem|flow cytometry|cytogenet|molecular|expression|promoter|"
    r"sonografi|sonografie|doppler|torsion|volvulus|intussusception|hernia|obstruction|perforated|fistula|stricture|"
    r"atresia|agenesis|aplasia|dysgenesis|malformation|anomaly|tetralogy|coarctation|transposition|hypoplasia)",
    re.I)

TYPES = [
    ("ecg", re.compile(r"electrocardiogra|\becg\b|\bekg\b|holter|rhythm strip|ecgpedia|cardionetworks", re.I)),
    ("imaging", re.compile(r"radiograph|x[ -]?ray|\bcxr\b|computed tomograph|\bct\b|\bctpa\b|\bmri\b|magnetic resonance|"
                           r"ultrasound|sonograph|echocardiogra|angiogra|scintigraph|\bpet\b|fluoroscop|hrct", re.I)),
    ("path", re.compile(r"histolog|histopatholog|micrograph|microscop|biopsy|gross patholog|autopsy|smear|blood film|"
                        r"specimen|stain|cytolog", re.I)),
    ("diagram", re.compile(r"diagram|illustration|schematic|drawing|animation|render|model", re.I)),
    ("clinical", re.compile(r"patient|clinical|presented|photograph|rash|ulcer|lesion|swelling|edema|oedema|year[- ]old", re.I)),
]


def judge(rec, extra_neg=None):
    """Return (keep: bool, label: str).  extra_neg is an optional compiled regex."""
    title = title_of(rec)
    cap = ((rec.get("caption") or {}).get("en") or "")
    credit = (rec.get("credit") or "")
    text = title + " | " + cap
    for label, rx in BAD_RULES:
        m = rx.search(text)
        if not m:
            continue
        allow = ALLOW_IF.get(label)
        if allow is not None and allow.search(text):
            continue
        return False, label
    if extra_neg is not None and extra_neg.search(text):
        return False, "neg"
    if not MED.search(text):
        return False, "nonmedical"
    return True, "ok"


def classify(rec):
    text = title_of(rec) + " | " + (((rec.get("caption") or {}).get("en")) or "")
    for name, rx in TYPES:
        if rx.search(text):
            return name
    return "other"
