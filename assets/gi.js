/* GI tag eligibility & filing navigator — pure logic. No DOM, no network.
   Loaded as a browser global (window.GI) and as a CommonJS module for node --test.

   This is a PREPARATION AID AND ELIGIBILITY SELF-CHECK, NOT LEGAL ADVICE. It walks the
   statutory definition of a geographical indication gate by gate and reports which gate
   passed, which failed, and the rule each gate comes from. It never returns a bare
   yes/no: every verdict carries the reasoning that produced it.

   India is grounded in the Geographical Indications of Goods (Registration and
   Protection) Act, 1999 — the definition in s 2(1)(e), the prohibitions in s 9, who may
   apply in s 11(1), the application contents in s 11(2), authorised users in s 17 and the
   term in s 18. The Philippines is grounded in the Intellectual Property Code (Republic
   Act No. 8293), which recognises geographical indications as an intellectual property
   right in s 4.1, read with the IPOPHL Rules and Regulations on Geographical Indications
   (2022); the circular number, forms, fees and windows there are NOT asserted — they are
   user-editable fields labelled "check current rules".

   Money is integer minor units (paise / centavos). Never binary floats. */
(function (root) {
  "use strict";

  var MAX_MINOR = 1e13;          // ₹/₱ 100 billion — anything larger is a typo
  var MAX_USERS = 1000000;       // producers in one authorised-user batch

  var JURISDICTIONS = {
    IN: {
      code: "IN", name: "India", currency: "INR",
      act: "Geographical Indications of Goods (Registration and Protection) Act, 1999",
      actShort: "GI Act 1999",
      rules: "Geographical Indications of Goods (Registration and Protection) Rules, 2002",
      office: "Geographical Indications Registry (Office of the Controller General of Patents, Designs and Trade Marks)",
      newForm: "GI-1A", userForm: "GI-3A", formsAsserted: true,
      /* Authorised-user filing. Rule 56(1) as substituted by the GI (Amendment) Rules, 2020;
         form title from the IP India forms list published 2 May 2026:
         https://ipindia.gov.in/geographical-indications-before-you-apply-forms (checked 29 Dec 2026).
         https://www.legitquest.com/act/geographical-indications-of-goods-registration-and-protection-amendment-rules-2020/9525 */
      userRule: "Geographical Indications of Goods (Registration and Protection) Rules, 2002, rule 56(1) as substituted by the Amendment Rules, 2020",
      termCite: "GI Act 1999, s 18 — registration is for ten years and may be renewed for further periods of ten years",
      barsCite: "GI Act 1999, s 9"
    },
    PH: {
      code: "PH", name: "Philippines", currency: "PHP",
      act: "Intellectual Property Code of the Philippines (Republic Act No. 8293)",
      actShort: "RA 8293",
      rules: "IPOPHL Rules and Regulations on Geographical Indications (2022)",
      office: "Intellectual Property Office of the Philippines (IPOPHL)",
      newForm: "", userForm: "", formsAsserted: false,
      termCite: "",
      barsCite: "IPOPHL Rules and Regulations on Geographical Indications (2022)"
    }
  };

  /* Goods classes. The manufactured-goods activity test in s 2(1)(e) bites only where the
     goods are manufactured — agricultural and natural goods are not caught by it. */
  var CLASSES = {
    agricultural: { label: "Agricultural goods", manufactured: false },
    natural: { label: "Natural goods", manufactured: false },
    handicraft: { label: "Handicraft goods", manufactured: true },
    manufactured: { label: "Manufactured / industrial goods", manufactured: true },
    foodstuff: { label: "Foodstuff (processed)", manufactured: true }
  };

  var APPLICANTS = {
    society: { label: "Registered society / producer co-operative of the producers", qualifies: true },
    association: { label: "Association of persons or producers (registered body)", qualifies: true },
    authority: { label: "Organisation or authority established by or under law", qualifies: true },
    govt: { label: "Government department or statutory board representing the producers", qualifies: true },
    ngo: { label: "NGO or facilitator applying with/for the producer group", qualifies: true, caveat: true },
    firm: { label: "A single firm, trader, exporter or individual", qualifies: false },
    unformed: { label: "No producer body formed yet", qualifies: false }
  };

  /* The link to the territory. s 2(1)(e) speaks of a quality, reputation or other
     characteristic "essentially attributable" to the geographical origin — the inherent
     natural and human factors of the geographical environment (s 11(2)(a)). */
  var FACTORS = {
    soil: "Soil, terrain or geology",
    climate: "Climate, altitude or rainfall",
    water: "Water source",
    rawmaterial: "Local raw material or breed/variety",
    skill: "Traditional skill or technique of the local producers",
    method: "Method or process handed down in the locality"
  };
  var NATURAL_FACTORS = ["soil", "climate", "water", "rawmaterial"];
  var HUMAN_FACTORS = ["skill", "method"];

  var CHARACTERISTICS = {
    quality: "A given quality (measurable: taste, strength, fibre, purity, finish)",
    reputation: "A reputation (the name is known in trade for goods from this place)",
    other: "Another distinguishing characteristic (appearance, texture, motif, form)"
  };

  /* Statutory prohibitions. India: GI Act 1999, s 9 — the registrar shall not register a
     geographical indication falling in any of these. */
  var BARS = [
    { id: "deceive", label: "Its use would be likely to deceive or cause confusion", cite: "s 9(a)" },
    { id: "unlawful", label: "Its use would be contrary to any law in force", cite: "s 9(b)" },
    { id: "scandalous", label: "It comprises or contains scandalous or obscene matter", cite: "s 9(c)" },
    { id: "religious", label: "It contains matter likely to hurt the religious susceptibilities of any class or section of citizens", cite: "s 9(d)" },
    { id: "disentitled", label: "It would otherwise be disentitled to protection in a court", cite: "s 9(e)" },
    { id: "generic", label: "The name has become the generic name of the goods, or has ceased to be protected or fallen into disuse in its country of origin", cite: "s 9(f)" },
    { id: "falserep", label: "Though literally true as to the place, it falsely represents to people that the goods come from another place", cite: "s 9(g)" }
  ];

  /* The gates. Each is a question with the rule it comes from, so a failed gate can say
     which test failed and why — never a bare verdict. `needs` is the answer that passes. */
  var GATES = [
    {
      id: "goods", needs: "yes",
      q: "Is the subject of the application a good rather than a service?",
      help: "Agricultural, natural or manufactured goods, goods of handicraft or of industry, and foodstuff are all goods. A service — a tourism circuit, a style of music, a festival — is not registrable as a geographical indication.",
      cite: {
        IN: "GI Act 1999, s 2(1)(f) — “goods” means any agricultural, natural or manufactured goods or any goods of handicraft or of industry and includes foodstuff",
        PH: "RA 8293, s 4.1 recognises geographical indications as an intellectual property right; the IPOPHL GI Rules (2022) apply to goods — check the current rules for the goods they cover"
      },
      pass: "The subject is a good, so it is capable of carrying a geographical indication.",
      fail: "A geographical indication protects goods. A service cannot be registered as one, however strongly it is tied to the place."
    },
    {
      id: "indication", needs: "yes",
      q: "Does the name or sign identify the goods as coming from a particular territory, region or locality?",
      help: "The indication can be a place name, a figurative representation (a map, a landmark, a motif) or a combination. An invented brand name that suggests no place is a trade mark question, not a geographical indication.",
      cite: {
        IN: "GI Act 1999, s 2(1)(g) — “indication” includes any name, geographical or figurative representation or any combination of them conveying or suggesting the geographical origin of the goods",
        PH: "IPOPHL Rules and Regulations on Geographical Indications (2022) — the sign must identify the goods as originating in a defined place"
      },
      pass: "The indication conveys a geographical origin, which is what a geographical indication must do.",
      fail: "If the name conveys no geographical origin, there is nothing for a geographical indication to attach to. A brand or logo with no place in it belongs in the trade marks system instead."
    },
    {
      id: "character", needs: "yes",
      q: "Do the goods have a given quality, reputation or other characteristic that sets them apart?",
      help: "Any one of the three is enough — reputation alone can carry a geographical indication. But it must be the goods from this place that are distinguished, not one producer's brand.",
      cite: {
        IN: "GI Act 1999, s 2(1)(e) — the goods must have “a given quality, reputation or other characteristic”",
        PH: "IPOPHL Rules and Regulations on Geographical Indications (2022) — a given quality, reputation or other characteristic of the goods"
      },
      pass: "At least one distinguishing quality, reputation or characteristic is claimed.",
      fail: "Without a quality, reputation or other characteristic to point to, the definition is not met. Collect what makes the goods from this place different before applying."
    },
    {
      id: "link", needs: "yes",
      q: "Is that quality, reputation or characteristic essentially attributable to the geographical origin?",
      help: "This is the heart of the test: the natural factors (soil, climate, water, local raw material) and human factors (skill and method of the local producers) of that geographical environment must be what makes the goods what they are. A characteristic produced only by one firm's machinery, recipe or marketing is not attributable to the place.",
      cite: {
        IN: "GI Act 1999, s 2(1)(e) — “essentially attributable to its geographical origin”; s 11(2)(a) requires the statement to show it is due exclusively or essentially to the geographical environment with its inherent natural and human factors",
        PH: "IPOPHL Rules and Regulations on Geographical Indications (2022) — the quality, reputation or characteristic must be essentially attributable to the geographical origin"
      },
      pass: "The distinguishing feature is tied to the place, not only to a single producer.",
      fail: "If the feature would travel with the producer to any other place, it is not attributable to the geographical origin and a geographical indication is the wrong instrument."
    },
    {
      id: "activity", needs: "yes", onlyIfManufactured: true,
      q: "For these manufactured or handicraft goods, does at least one of production, processing or preparation happen in that territory?",
      help: "Agricultural and natural goods are not caught by this test — it applies where the goods are manufactured. One qualifying activity in the territory is enough; all of it need not be local.",
      cite: {
        IN: "GI Act 1999, s 2(1)(e) — where the goods are manufactured, one of the activities of either the production or of processing or preparation of the goods concerned must take place in such territory, region or locality",
        PH: "IPOPHL Rules and Regulations on Geographical Indications (2022) — the production steps carried out in the defined area; check the current rules"
      },
      pass: "A qualifying production, processing or preparation step takes place in the territory.",
      fail: "For manufactured goods the statutory definition needs at least one of production, processing or preparation inside the territory. Goods merely branded or packed there do not qualify.",
      na: "These goods are not manufactured goods, so the manufactured-goods activity test does not apply to them."
    },
    {
      id: "applicant", needs: "yes",
      q: "Is the applicant a body that represents the interest of the producers?",
      help: "A geographical indication is a collective right. An association of persons or producers, or an organisation or authority established by or under law, representing the interest of the producers may apply — a single trader or exporter may not.",
      cite: {
        IN: "GI Act 1999, s 11(1) — any association of persons or producers or any organisation or authority established by or under law representing the interest of the producers of the concerned goods may apply",
        PH: "IPOPHL Rules and Regulations on Geographical Indications (2022) — the applicant must represent the producers in the defined area; check the current rules for who may apply"
      },
      pass: "The applicant is a body representing the producers, which is who the law lets apply.",
      fail: "A single firm, trader, exporter or individual cannot hold a geographical indication. Form or join a producer society or association first — this is exactly how geographical indications end up with traders rather than artisans.",
      /* s 11(1) governs a NEW registration only; s 17 governs authorised users. */
      routes: { IN: ["NEW"] },
      naRoute: "Not asked on this route. The producer-body test in s 11(1) is for registering a new indication. For one already registered, s 17 lets any person claiming to be a producer of the goods apply to be an authorised user — an individual weaver, artisan or grower included."
    },
    {
      id: "producer", needs: "yes",
      q: "Is the applicant a producer of the goods covered by the registered geographical indication?",
      help: "An individual weaver, artisan or grower may apply on their own; no society or association is needed. Under s 2(1)(k) a producer is a person who produces agricultural goods (including one who processes or packages them), exploits natural goods, or makes or manufactures handicraft or industrial goods, and it includes any person who trades or deals in that production, exploitation, making or manufacturing. The statement of case has to show how the applicant is that producer.",
      cite: {
        PH: "",
        IN: "GI Act 1999, s 17(1) — any person claiming to be the producer of the goods in respect of which a geographical indication has been registered may apply in writing to the Registrar to be registered as an authorised user; “producer” as defined in s 2(1)(k)"
      },
      pass: "The applicant claims to be a producer of the registered goods, which is who s 17 lets apply as an authorised user.",
      fail: "Only a person claiming to be a producer of the registered goods, as s 2(1)(k) defines it, can apply to be its authorised user. That definition includes a person who trades or deals in the goods' production or making, so a trader of the goods is not shut out by it.",
      routes: { IN: ["AUTHORISED_USER"], PH: [] },
      naRoute: "This question is for the authorised-user route in India."
    }
  ];

  /* Evidence the application must carry. India: the five statutory items of s 11(2),
     plus items the Registry asks for in practice (labelled as practice, not statute). */
  var EVIDENCE = {
    IN: [
      { id: "statement", label: "Statement of case: how the indication designates the goods as originating from the territory in respect of a specific quality, reputation or other characteristic due exclusively or essentially to the geographical environment with its inherent natural and human factors", cite: "GI Act 1999, s 11(2)(a)", statutory: true },
      { id: "class", label: "The class of goods to which the geographical indication applies", cite: "GI Act 1999, s 11(2)(b)", statutory: true },
      { id: "map", label: "Geographical map of the territory, region or locality the goods come from", cite: "GI Act 1999, s 11(2)(c)", statutory: true },
      { id: "appearance", label: "Particulars of the appearance of the indication — whether it is words, figurative elements, or both", cite: "GI Act 1999, s 11(2)(d)", statutory: true },
      { id: "producers", label: "Particulars of the producers proposed to be initially registered along with the geographical indication", cite: "GI Act 1999, s 11(2)(e)", statutory: true },
      { id: "inspection", label: "Inspection structure / quality-control mechanism showing how conformity with the specification will be checked", cite: "Registry practice — check current rules", statutory: false },
      { id: "history", label: "Documentary proof of the reputation and history — gazetteers, trade records, surveys, publications, affidavits of senior producers", cite: "Registry practice — check current rules", statutory: false },
      { id: "specification", label: "Product specification: raw material, method, measurable parameters, what a conforming good must be", cite: "Registry practice — check current rules", statutory: false }
    ],
    /* India, authorised-user route: what rule 56(1) (as substituted in 2020) and the
       declaration on Form GI-3A ask for. Distinct ids, so ticks on one route never count
       on the other. */
    IN_AU: [
      { id: "au-statement", label: "Statement of case showing how the applicant is a producer of the goods covered by the registered geographical indication", cite: "GI Rules 2002, rule 56(1) as substituted in 2020; GI Act 1999, s 17(1)", statutory: true },
      { id: "au-service", label: "Proof that a copy of the application was served on (forwarded to) the registered proprietor — the form's declaration encloses this evidence of service", cite: "GI Rules 2002, rule 56(1) as substituted in 2020; declaration on Form GI-3A", statutory: true },
      { id: "au-area", label: "Records showing you produce inside the registered area and to the registered specification", cite: "Registry practice — check current rules", statutory: false }
    ],
    PH: [
      { id: "name", label: "The geographical indication itself and the goods it applies to", cite: "IPOPHL GI Rules (2022) — check current rules", statutory: false },
      { id: "specification", label: "Product specification: raw material, method, measurable parameters, what a conforming good must be", cite: "IPOPHL GI Rules (2022) — check current rules", statutory: false },
      { id: "map", label: "Delimited geographical area with a map", cite: "IPOPHL GI Rules (2022) — check current rules", statutory: false },
      { id: "statement", label: "Statement of the link between the quality, reputation or characteristic and the defined area", cite: "IPOPHL GI Rules (2022) — check current rules", statutory: false },
      { id: "producers", label: "Proof that the applicant represents the producers in the area, with the list of producers", cite: "IPOPHL GI Rules (2022) — check current rules", statutory: false },
      { id: "inspection", label: "Control and verification plan showing how conformity with the specification will be checked", cite: "IPOPHL GI Rules (2022) — check current rules", statutory: false }
    ]
  };

  /* Worked example used in the README, the tests and the "Load example" button. */
  var EXAMPLE = {
    jurisdiction: "IN",
    name: "Kondapalli Bommalu (Kondapalli toys)",
    goods: "Hand-carved and painted wooden toys",
    territory: "Kondapalli, Krishna district, Andhra Pradesh",
    klass: "handicraft",
    applicant: "society",
    existing: "no",
    characteristics: ["reputation", "other"],
    factors: ["rawmaterial", "skill", "method"],
    gates: { goods: "yes", indication: "yes", character: "yes", link: "yes", activity: "yes", applicant: "yes" },
    bars: [],
    evidence: ["statement", "class", "map", "appearance", "producers", "inspection", "history", "specification"],
    fees: { application: "", authorisedUser: "", producers: "180" }
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* "1,234.5" -> 123450 (integer minor units). Up to 2 decimals, no sign.
     "" -> null (unknown, not zero: a fee nobody has checked is not a free fee). */
  function parseMoney(s) {
    var t = String(s == null ? "" : s).replace(/[,\s₹₱]/g, "");
    if (t === "") return null;
    var m = /^(\d*)(?:\.(\d{0,2}))?$/.exec(t);
    if (!m || (m[1] === "" && !m[2])) return null;
    var v = Number(m[1] || "0") * 100 + Number(((m[2] || "") + "00").slice(0, 2));
    return v > MAX_MINOR ? null : v;
  }

  function parseCount(s) {
    var t = String(s == null ? "" : s).replace(/[,\s]/g, "");
    if (t === "") return null;
    if (!/^\d+$/.test(t)) return null;
    var v = Number(t);
    return v > MAX_USERS ? null : v;
  }

  function formatMinor(minor, currency) {
    if (minor == null) return "—";
    var sym = currency === "PHP" ? "₱" : "₹";
    var whole = Math.floor(minor / 100), cents = minor % 100;
    var locale = currency === "PHP" ? "en-PH" : "en-IN";
    var s = whole.toLocaleString(locale);
    return sym + s + "." + String(cents).padStart(2, "0");
  }

  /* Fee estimate: one application fee plus the authorised-user fee for each producer.
     Integer minor units throughout; null anywhere means "not known", not zero. */
  function feeTotal(fees, currency) {
    var app = parseMoney(fees && fees.application);
    var per = parseMoney(fees && fees.authorisedUser);
    var n = parseCount(fees && fees.producers);
    var users = (per == null || n == null) ? null : per * n;
    var total = (app == null || users == null) ? null : app + users;
    if (users != null && users > MAX_MINOR) { users = null; total = null; }
    return {
      application: app, perUser: per, producers: n, users: users, total: total,
      currency: currency || "INR",
      known: total != null,
      text: {
        application: formatMinor(app, currency), perUser: formatMinor(per, currency),
        users: formatMinor(users, currency), total: formatMinor(total, currency)
      }
    };
  }

  function isManufactured(klass) {
    return !!(CLASSES[klass] && CLASSES[klass].manufactured);
  }

  function applicantQualifies(applicant) {
    var a = APPLICANTS[applicant];
    return a ? !!a.qualifies : null;
  }

  function routeOf(state) {
    return state && state.existing === "yes" ? "AUTHORISED_USER" : "NEW";
  }

  /* A gate tied to a route in a jurisdiction is skipped on the other route. */
  function gateOnRoute(gate, state) {
    var jur = state && JURISDICTIONS[state.jurisdiction] ? state.jurisdiction : "IN";
    var allowed = gate.routes && gate.routes[jur];
    return !allowed || allowed.indexOf(routeOf(state)) >= 0;
  }

  function gateApplies(gate, state) {
    if (!gateOnRoute(gate, state)) return false;
    if (!gate.onlyIfManufactured) return true;
    if (!state || !CLASSES[state.klass]) return true;   // class not chosen yet: still ask
    return isManufactured(state.klass);
  }

  function citeFor(gate, jur) {
    var c = gate.cite || {};
    return Object.prototype.hasOwnProperty.call(c, jur) ? c[jur] : (c.IN || "");
  }

  /* The link test needs factors to stand on: s 11(2)(a) speaks of the geographical
     environment "with its inherent natural and human factors". Answering "yes" with no
     factor ticked is a gap, not a failure — it is an unevidenced claim. */
  function factorSplit(factors) {
    var list = Array.isArray(factors) ? factors : [];
    var natural = list.filter(function (f) { return NATURAL_FACTORS.indexOf(f) >= 0; });
    var human = list.filter(function (f) { return HUMAN_FACTORS.indexOf(f) >= 0; });
    return { natural: natural, human: human, any: natural.length + human.length > 0 };
  }

  function barsHit(barIds, jur) {
    var picked = Array.isArray(barIds) ? barIds : [];
    return BARS.filter(function (b) { return picked.indexOf(b.id) >= 0; }).map(function (b) {
      return {
        id: b.id, label: b.label,
        rule: jur === "IN"
          ? JURISDICTIONS.IN.barsCite + ", " + b.cite + " — the Registrar shall not register such a geographical indication"
          : JURISDICTIONS.PH.barsCite + " — comparable grounds of refusal; check the current rules for the exact ground"
      };
    });
  }

  /* Reasoning line for one gate: the rule, the answer, and what that means. */
  function gateReason(gate, state, jur) {
    var answers = (state && state.gates) || {};
    var a = answers[gate.id];
    var applies = gateApplies(gate, state);
    var r = { id: gate.id, question: gate.q, rule: citeFor(gate, jur), answer: a || "" };
    if (!applies) {
      r.outcome = "na";
      r.offRoute = !gateOnRoute(gate, state);
      r.text = (r.offRoute ? gate.naRoute : gate.na) || "This test does not apply to these goods.";
      return r;
    }
    if (a === gate.needs) { r.outcome = "pass"; r.text = gate.pass; return r; }
    if (a === "no") { r.outcome = "fail"; r.text = gate.fail; return r; }
    r.outcome = "unanswered";
    r.text = a === "unsure"
      ? "Marked “not sure”. This gate decides eligibility, so it has to be settled before filing: " + gate.help
      : "Not answered yet.";
    return r;
  }

  function validate(state) {
    var errs = [];
    var jur = state && state.jurisdiction;
    if (!JURISDICTIONS[jur]) errs.push("Choose a jurisdiction (India or the Philippines).");
    if (!state || !String(state.name || "").trim()) errs.push("Enter the indication — the name proposed for registration.");
    if (!state || !String(state.territory || "").trim()) errs.push("Enter the territory, region or locality the goods come from.");
    if (!state || !CLASSES[state.klass]) errs.push("Choose the class of goods.");
    if (!state || !APPLICANTS[state.applicant]) errs.push("Choose who would apply.");
    if (parseCount(state && state.fees && state.fees.producers) === null &&
        String((state && state.fees && state.fees.producers) || "").trim() !== "") {
      errs.push("Number of producers must be a whole number.");
    }
    return { ok: errs.length === 0, errors: errs };
  }

  /* The verdict. Routes:
       AUTHORISED_USER — the indication is already registered for these goods, so the
                         path is authorised-user registration, not a fresh application.
       NEW             — a fresh application for registration of the indication.
     Verdicts: BLOCKED (a gate failed or a statutory bar applies), INCOMPLETE (a gate that
     decides eligibility is unanswered), GAPS (gates pass, evidence missing), READY. */
  function assess(state) {
    var s = state || {};
    var jur = JURISDICTIONS[s.jurisdiction] ? s.jurisdiction : "IN";
    var J = JURISDICTIONS[jur];
    var route = routeOf(s);

    var reasons = GATES.map(function (g) { return gateReason(g, s, jur); });
    var bars = barsHit(s.bars, jur);

    /* On the authorised-user route the registration has already settled the definitional
       gates; what remains is that the applicant is a producer of those goods in the area. */
    var decisive = (route === "AUTHORISED_USER"
      ? reasons.filter(function (r) { return r.id === "goods" || r.id === "applicant" || r.id === "producer"; })
      : reasons
    ).filter(function (r) { return !(r.id === "producer" && r.offRoute); });

    var blockers = decisive.filter(function (r) { return r.outcome === "fail"; }).map(function (r) {
      var g = GATES.filter(function (x) { return x.id === r.id; })[0];
      return { id: r.id, label: g.q, rule: r.rule, text: r.text };
    });
    bars.forEach(function (b) {
      blockers.push({ id: "bar:" + b.id, label: b.label, rule: b.rule,
        text: "This is a statutory ground for refusing registration. Registration cannot proceed while it applies." });
    });

    var open = decisive.filter(function (r) { return r.outcome === "unanswered"; }).map(function (r) {
      return { id: r.id, label: r.question, rule: r.rule, text: r.text };
    });

    /* Gaps: things that do not defeat eligibility but will sink the application. */
    var gaps = [];
    var chars = Array.isArray(s.characteristics) ? s.characteristics : [];
    var fsplit = factorSplit(s.factors);
    if (route === "NEW") {
      if (chars.length === 0) {
        gaps.push({ id: "characteristics",
          label: "No quality, reputation or characteristic has been named",
          rule: jur === "IN" ? "GI Act 1999, s 2(1)(e)" : J.rules,
          text: "The statement of case has to say which it is — a given quality, a reputation, or another characteristic — and show it." });
      }
      if (!fsplit.any) {
        gaps.push({ id: "factors",
          label: "No natural or human factor of the place has been identified",
          rule: jur === "IN" ? "GI Act 1999, s 11(2)(a)" : J.rules,
          text: "The link to the territory rests on the inherent natural factors (soil, climate, water, local raw material) and human factors (traditional skill and method) of the geographical environment. Name the ones that apply." });
      }
    }

    var items = evidenceFor(jur, route);
    var done = Array.isArray(s.evidence) ? s.evidence : [];
    var checklist = items.map(function (it) {
      return { id: it.id, label: it.label, cite: it.cite, statutory: it.statutory,
        done: done.indexOf(it.id) >= 0 };
    });
    var missing = checklist.filter(function (c) { return !c.done; });
    var missingStatutory = missing.filter(function (c) { return c.statutory; });

    /* Every outstanding checklist item is a gap. The statutory ones must be in the
       application; the rest are what the office asks for in practice — both stop a filing,
       so neither is quietly dropped from the verdict. */
    missing.forEach(function (c) {
      gaps.push({ id: "evidence:" + c.id, label: c.label, rule: c.cite,
        text: c.statutory
          ? "Required content of the application. It is not optional."
          : "Asked for in practice rather than by the statute — confirm with the office whether it is required for this filing (check current rules)." });
    });

    var verdict, headline;
    if (blockers.length) {
      verdict = "BLOCKED";
      headline = blockers.length === 1
        ? "One test is not met"
        : blockers.length + " tests are not met";
    } else if (open.length) {
      verdict = "INCOMPLETE";
      headline = open.length === 1
        ? "One question still decides this"
        : open.length + " questions still decide this";
    } else if (gaps.length) {
      verdict = "GAPS";
      headline = "The eligibility tests are met — the paperwork is not complete";
    } else {
      verdict = "READY";
      /* "Ready" is about the tests and the checklist, never about the outcome of a filing. */
      headline = "The eligibility tests are met and every item on the checklist is in hand";
    }

    var form = formFor(jur, route);

    return {
      jurisdiction: jur, law: J.act, rulesName: J.rules, office: J.office,
      route: route, verdict: verdict, headline: headline,
      reasons: reasons, decisive: decisive, blockers: blockers, open: open, gaps: gaps,
      bars: bars, checklist: checklist, missing: missing, missingStatutory: missingStatutory,
      characteristics: chars.map(function (c) { return CHARACTERISTICS[c] || c; }),
      factors: fsplit,
      form: form,
      fees: feeTotal(s.fees, J.currency),
      nextSteps: nextSteps(jur, route, verdict, blockers, open, missing),
      disclaimer: "A preparation aid and eligibility self-check, not legal advice. The verdict is this tool reading your own answers against the definition in " + J.act + "; it is not a decision of the " + J.office + "."
    };
  }

  function evidenceFor(jur, route) {
    if (jur === "IN" && route === "AUTHORISED_USER") return EVIDENCE.IN_AU;
    return EVIDENCE[jur] || EVIDENCE.IN;
  }

  function formFor(jur, route) {
    var J = JURISDICTIONS[jur];
    if (!J.formsAsserted) {
      return {
        name: "", known: false,
        label: route === "AUTHORISED_USER"
          ? "Authorised-user / producer registration under the " + J.rules
          : "Application for registration of a geographical indication under the " + J.rules,
        note: "The form name and number are not stated here — confirm the current form with " + J.office + " (check current rules)."
      };
    }
    return route === "AUTHORISED_USER"
      ? { name: J.userForm, known: true,
          label: "Application to register as an authorised user of a registered geographical indication",
          cite: "GI Act 1999, s 17 — a person claiming to be the producer of goods for which a geographical indication is registered may apply to be registered as an authorised user",
          rule: J.userRule,
          note: "The producer files alone, with a statement of case showing how they are the producer. A copy of the application is forwarded to the registered proprietor, and proof of that service goes with the application. No joint filing or consent letter is required. The proprietor may still oppose once the application is advertised, so contacting them first is sensible but optional. Confirm the current fee with the " + J.office + " (check current rules)." }
      : { name: J.newForm, known: true,
          label: "Application for registration of a geographical indication",
          cite: "GI Act 1999, s 11(1) — application by an association of persons or producers, or an organisation or authority representing the producers' interest",
          note: "GI-1A is for goods in one class. Use GI-1B from a convention country, GI-1C for goods in several classes, or GI-1D for several classes from a convention country (IP India forms list, published 2 May 2026). Confirm the number of copies and the fee with the " + J.office + " (check current rules)." };
  }

  function nextSteps(jur, route, verdict, blockers, open, missing) {
    var J = JURISDICTIONS[jur];
    var steps = [];
    if (verdict === "BLOCKED") {
      steps.push("Fix or re-scope what is blocking this before spending anything on a filing — each blocker above names the test and the rule it comes from.");
      if (route === "AUTHORISED_USER" && blockers.some(function (b) { return b.id === "producer"; })) {
        steps.push("Only a producer of the registered goods, as defined in s 2(1)(k), can be its authorised user. That includes a person who trades or deals in their production, making or manufacture: if that describes the applicant, answer yes. A person with no part in producing, processing, packaging or trading the goods cannot apply.");
      }
      if (blockers.some(function (b) { return b.id === "applicant"; })) {
        steps.push("Form or join a producer body. A geographical indication is a collective right: it is held for the producers, and an individual trader cannot hold it.");
      }
      return steps;
    }
    if (verdict === "INCOMPLETE") {
      steps.push("Settle the open questions above. Each one is a limb of the statutory definition, so the answer decides eligibility.");
      return steps;
    }
    if (route === "AUTHORISED_USER") {
      steps.push("Confirm the registration: check the entry for this geographical indication in the register kept by the " + J.office + " — the goods it covers and the area it defines.");
      steps.push("Check that your producers fall inside the registered area and that what they make conforms to the registered specification.");
      steps.push(J.formsAsserted
        ? "Apply in " + J.userForm + " yourself, with a statement of case showing how you are a producer of the goods. Send a copy to the registered proprietor (the body that holds the geographical indication) and keep proof of that service: it goes with the application."
        : "Prepare the producer / authorised-user application with the body that holds the geographical indication (check current rules for the form).");
      if (missing.length) steps.push("Collect the " + missing.length + " outstanding item(s) listed in the checklist.");
      steps.push("Keep the producer list and the conformity records current — authorised-user registration is how the artisans, not the traders, hold the right to use the indication.");
      return steps;
    }
    if (missing.length) {
      steps.push("Collect the " + missing.length + " outstanding item(s) in the checklist — the statutory ones must be in the application itself.");
    }
    steps.push("Write the statement of case around the link: name the natural and human factors of the place and show, with records, how they produce the quality or reputation you claim.");
    steps.push("Draw the boundary of the territory on a map and list the producers inside it who will be registered with the indication.");
    steps.push("Set out the inspection structure: who checks conformity with the specification, how often, and what happens when a batch fails.");
    steps.push(J.formsAsserted
      ? "File " + J.newForm + " with the " + J.office + ", then plan for advertisement of the application and the opposition window that follows (check current rules for the period and the fee)."
      : "File with the " + J.office + ", then plan for publication and the opposition window that follows (check current rules for the form, period and fee).");
    steps.push("Register the producers as authorised users once the geographical indication is registered — registration of the indication alone does not give an individual artisan the right to use it.");
    return steps;
  }

  var api = {
    JURISDICTIONS: JURISDICTIONS, CLASSES: CLASSES, APPLICANTS: APPLICANTS, FACTORS: FACTORS,
    NATURAL_FACTORS: NATURAL_FACTORS, HUMAN_FACTORS: HUMAN_FACTORS,
    CHARACTERISTICS: CHARACTERISTICS, BARS: BARS, GATES: GATES, EVIDENCE: EVIDENCE,
    EXAMPLE: EXAMPLE, MAX_MINOR: MAX_MINOR, MAX_USERS: MAX_USERS,
    clone: clone, parseMoney: parseMoney, parseCount: parseCount, formatMinor: formatMinor,
    feeTotal: feeTotal, isManufactured: isManufactured, applicantQualifies: applicantQualifies,
    gateApplies: gateApplies, gateOnRoute: gateOnRoute, evidenceFor: evidenceFor, citeFor: citeFor, factorSplit: factorSplit, barsHit: barsHit,
    gateReason: gateReason, validate: validate, formFor: formFor, nextSteps: nextSteps,
    assess: assess
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GI = api;
})(typeof self !== "undefined" ? self : this);
