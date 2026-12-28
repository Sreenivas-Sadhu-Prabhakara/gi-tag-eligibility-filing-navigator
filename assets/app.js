/* GI navigator — DOM wiring only. All eligibility logic lives in gi.js (pure, tested). */
(function () {
  "use strict";

  var G = window.GI;
  var KEY = "omsme-gi-navigator";
  var SYM = { INR: "₹", PHP: "₱" };

  var el = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var state = {
    jurisdiction: "IN", name: "", goods: "", territory: "", klass: "", applicant: "",
    existing: "no", characteristics: [], factors: [], gates: {}, bars: [], evidence: [],
    fees: { application: "", authorisedUser: "", producers: "", opposition: "" }
  };

  /* ---------- build the data-driven parts of the form ---------- */

  function options(map) {
    return Object.keys(map).map(function (k) {
      return '<option value="' + esc(k) + '">' + esc(map[k].label) + "</option>";
    }).join("");
  }

  function checkboxes(name, map, keys) {
    return (keys || Object.keys(map)).map(function (k) {
      var label = typeof map[k] === "string" ? map[k] : map[k].label;
      return '<label class="chk"><input type="checkbox" data-set="' + name + '" value="' + esc(k) +
        '"><span>' + esc(label) + "</span></label>";
    }).join("");
  }

  function gateHtml(gate, i) {
    return '<fieldset class="gate" data-gate="' + esc(gate.id) + '">' +
      '<legend><span class="gn">' + (i + 1) + "</span> " + esc(gate.q) + "</legend>" +
      '<div class="seg gateseg">' +
      '<button type="button" data-v="yes" aria-pressed="false">Yes</button>' +
      '<button type="button" data-v="no" aria-pressed="false">No</button>' +
      '<button type="button" data-v="unsure" aria-pressed="false">Not sure</button>' +
      "</div>" +
      '<p class="rule" data-rule></p>' +
      "<details><summary>What this test means</summary><p>" + esc(gate.help) + "</p></details>" +
      "</fieldset>";
  }

  function buildForm() {
    el("f-class").innerHTML = '<option value="">Choose…</option>' + options(G.CLASSES);
    el("f-applicant").innerHTML = '<option value="">Choose…</option>' + options(G.APPLICANTS);
    el("chars").innerHTML = checkboxes("characteristics", G.CHARACTERISTICS);
    el("factors-natural").innerHTML = checkboxes("factors", G.FACTORS, G.NATURAL_FACTORS);
    el("factors-human").innerHTML = checkboxes("factors", G.FACTORS, G.HUMAN_FACTORS);
    el("gates").innerHTML = G.GATES.map(gateHtml).join("");
    el("bars").innerHTML = G.BARS.map(function (b) {
      return '<label class="chk"><input type="checkbox" data-set="bars" value="' + esc(b.id) +
        '"><span>' + esc(b.label) + ' <span class="cl">' + esc(b.cite) + "</span></span></label>";
    }).join("");
  }

  /* The evidence list differs by jurisdiction, so it is rebuilt when the jurisdiction changes. */
  function buildEvidence() {
    var items = G.evidenceFor(state.jurisdiction, state.existing === "yes" ? "AUTHORISED_USER" : "NEW");
    el("evidence").innerHTML = items.map(function (it) {
      return '<label class="chk ev"><input type="checkbox" data-set="evidence" value="' + esc(it.id) +
        '"><span>' + esc(it.label) +
        ' <span class="badge ' + (it.statutory ? "stat" : "prac") + '">' +
        (it.statutory ? "statutory" : "practice") + "</span>" +
        ' <span class="cl">' + esc(it.cite) + "</span></span></label>";
    }).join("");
    syncSet("evidence");
  }

  /* ---------- state <-> DOM ---------- */

  var TEXT = {
    "f-name": "name", "f-goods": "goods", "f-territory": "territory"
  };
  var FEES = {
    "f-fee-app": "application", "f-fee-user": "authorisedUser",
    "f-producers": "producers", "f-opposition": "opposition"
  };

  function toDom() {
    Object.keys(TEXT).forEach(function (id) { el(id).value = state[TEXT[id]] || ""; });
    Object.keys(FEES).forEach(function (id) { el(id).value = state.fees[FEES[id]] || ""; });
    el("f-class").value = state.klass || "";
    el("f-applicant").value = state.applicant || "";
    pressed(document.querySelectorAll("[data-jur]"), "data-jur", state.jurisdiction);
    pressed(document.querySelectorAll("[data-existing] button"), "data-v", state.existing);
    G.GATES.forEach(function (g) {
      var fs = document.querySelector('[data-gate="' + g.id + '"]');
      if (fs) pressed(fs.querySelectorAll(".gateseg button"), "data-v", state.gates[g.id] || "");
    });
    ["characteristics", "factors", "bars", "evidence"].forEach(syncSet);
  }

  function pressed(nodes, attr, value) {
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].setAttribute("aria-pressed", nodes[i].getAttribute(attr) === value ? "true" : "false");
    }
  }

  function syncSet(name) {
    var list = state[name] || [];
    var boxes = document.querySelectorAll('[data-set="' + name + '"]');
    for (var i = 0; i < boxes.length; i++) boxes[i].checked = list.indexOf(boxes[i].value) >= 0;
  }

  function toggle(name, value, on) {
    var list = state[name] || (state[name] = []);
    var at = list.indexOf(value);
    if (on && at < 0) list.push(value);
    if (!on && at >= 0) list.splice(at, 1);
  }

  /* ---------- render ---------- */

  function reasonLi(r, kind) {
    return '<li class="r ' + kind + '"><div class="rq">' + esc(r.label || r.question) + "</div>" +
      '<div class="rt">' + esc(r.text) + "</div>" +
      (r.rule ? '<div class="rr">' + esc(r.rule) + "</div>" : "") + "</li>";
  }

  var OUTCOME_KIND = { pass: "ok", fail: "bad", unanswered: "warn", na: "na" };
  var OUTCOME_WORD = { pass: "met", fail: "not met", unanswered: "open", na: "not applicable" };

  function show(id, on) { el(id).hidden = !on; }

  function render() {
    var res = G.assess(state);
    var J = G.JURISDICTIONS[state.jurisdiction];
    var v = G.validate(state);

    el("jur-law").textContent = J.act + " · " + J.rules + " · " + J.office;
    el("bars-cite").textContent = state.jurisdiction === "IN"
      ? "Geographical Indications of Goods (Registration and Protection) Act, 1999, s 9 — the Registrar shall not register a geographical indication falling in any of these."
      : "Comparable grounds of refusal apply under the " + J.rules + " — check the current rules for the exact grounds and their wording.";

    var ap = G.APPLICANTS[state.applicant];
    var auIn = state.jurisdiction === "IN" && state.existing === "yes";
    show("applicant-note", !!(ap && (ap.caveat || !ap.qualifies)));
    if (auIn && ap && !ap.qualifies) {
      el("applicant-note").textContent = "The indication is already registered, so no producer body is needed: under s 17 an individual producer of the goods may apply to be an authorised user. “Producer” in s 2(1)(k) includes a person who trades or deals in the goods' production or making.";
    } else if (ap && ap.caveat) {
      el("applicant-note").textContent = "A facilitator may do the work, but the application is made by, and the registration held for, the body representing the producers — not the NGO.";
    } else if (ap && !ap.qualifies) {
      el("applicant-note").textContent = "This cannot be the applicant. A geographical indication is held by a body representing the producers.";
    }

    el("v-route").textContent = res.route === "AUTHORISED_USER"
      ? "Already registered — authorised-user route"
      : "New registration route";
    el("v-verdict").textContent = { BLOCKED: "Blocked", INCOMPLETE: "Incomplete", GAPS: "Eligible, with gaps", READY: "Tests met" }[res.verdict];
    el("v-verdict").className = "v vd-" + res.verdict.toLowerCase();
    el("v-headline").textContent = res.headline;

    show("v-errors", !v.ok);
    if (!v.ok) el("v-errors").innerHTML = "<ul>" + v.errors.map(function (e) {
      return "<li>" + esc(e) + "</li>";
    }).join("") + "</ul>";

    show("v-blockers", res.blockers.length > 0);
    el("v-blockers-list").innerHTML = res.blockers.map(function (b) { return reasonLi(b, "bad"); }).join("");

    show("v-open", res.open.length > 0);
    el("v-open-list").innerHTML = res.open.map(function (o) { return reasonLi(o, "warn"); }).join("");

    show("v-gaps", res.gaps.length > 0);
    el("v-gaps-list").innerHTML = res.gaps.map(function (g) { return reasonLi(g, "warn"); }).join("");

    el("v-reasons").innerHTML = res.decisive.map(function (r) {
      var kind = OUTCOME_KIND[r.outcome];
      return '<li class="r ' + kind + '"><div class="rq"><span class="tagw ' + kind + '">' +
        OUTCOME_WORD[r.outcome] + "</span> " + esc(r.question) + "</div>" +
        '<div class="rt">' + esc(r.text) + "</div>" +
        '<div class="rr">' + esc(r.rule) + "</div></li>";
    }).join("");

    el("v-form").innerHTML =
      (res.form.known ? '<div class="fno">' + esc(res.form.name) + "</div>" : '<div class="fno unk">form not asserted</div>') +
      '<div class="flab">' + esc(res.form.label) + "</div>" +
      (res.form.cite ? '<div class="rr">' + esc(res.form.cite) + "</div>" : "") +
      (res.form.rule ? '<div class="rr">' + esc(res.form.rule) + "</div>" : "") +
      '<div class="rt">' + esc(res.form.note) + "</div>";

    el("v-steps").innerHTML = res.nextSteps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("");
    el("v-disclaimer").textContent = res.disclaimer;

    /* fees */
    var f = res.fees;
    var syms = document.querySelectorAll(".cursym");
    for (var i = 0; i < syms.length; i++) syms[i].textContent = SYM[J.currency];
    el("fee-app").textContent = f.text.application;
    el("fee-users").textContent = f.text.users;
    el("fee-users-label").textContent = f.producers != null && f.perUser != null
      ? "Authorised users (" + f.producers + " × " + f.text.perUser + ")"
      : "Authorised users";
    el("fee-total").textContent = f.text.total;
    el("fee-note").textContent = f.known
      ? "Arithmetic on the figures you entered. It covers official fees only — not documentation, mapping, testing or professional charges."
      : "Enter the current fees and the number of producers to see an estimate. Blank is shown as —, never as zero: a fee nobody has looked up is not a free fee.";

    highlightGates(res);
    save();
  }

  function highlightGates(res) {
    res.reasons.forEach(function (r) {
      var fs = document.querySelector('[data-gate="' + r.id + '"]');
      if (!fs) return;
      fs.className = "gate g-" + OUTCOME_KIND[r.outcome];
      fs.hidden = r.id === "producer" && !!r.offRoute;
      var rule = fs.querySelector("[data-rule]");
      if (rule) rule.textContent = r.outcome === "na" ? r.text : r.rule;
      var seg = fs.querySelector(".gateseg");
      if (seg) seg.hidden = r.outcome === "na";
    });
  }

  /* ---------- persistence (local only; no network anywhere in this tool) ---------- */

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (s && typeof s === "object") {
        Object.keys(state).forEach(function (k) { if (s[k] != null) state[k] = s[k]; });
        if (!G.JURISDICTIONS[state.jurisdiction]) state.jurisdiction = "IN";
        if (!state.gates || typeof state.gates !== "object") state.gates = {};
        if (!state.fees || typeof state.fees !== "object") state.fees = { application: "", authorisedUser: "", producers: "", opposition: "" };
        ["characteristics", "factors", "bars", "evidence"].forEach(function (k) {
          if (!Array.isArray(state[k])) state[k] = [];
        });
      }
    } catch (e) { /* corrupt or unavailable: start fresh */ }
  }

  /* ---------- events ---------- */

  function wire() {
    document.addEventListener("input", function (e) {
      var id = e.target.id;
      if (TEXT[id]) { state[TEXT[id]] = e.target.value; render(); return; }
      if (FEES[id]) { state.fees[FEES[id]] = e.target.value; render(); }
    });

    document.addEventListener("change", function (e) {
      var t = e.target;
      if (t.id === "f-class") { state.klass = t.value; render(); return; }
      if (t.id === "f-applicant") { state.applicant = t.value; render(); return; }
      var set = t.getAttribute && t.getAttribute("data-set");
      if (set) { toggle(set, t.value, t.checked); render(); }
    });

    document.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("button") : null;
      if (!b) return;
      if (b.hasAttribute("data-jur")) {
        state.jurisdiction = b.getAttribute("data-jur");
        state.evidence = [];
        buildEvidence();
        toDom();
        render();
        return;
      }
      if (b.parentNode && b.parentNode.hasAttribute("data-existing")) {
        state.existing = b.getAttribute("data-v");
        pressed(b.parentNode.querySelectorAll("button"), "data-v", state.existing);
        buildEvidence();
        render();
        return;
      }
      var gateFs = b.closest(".gate");
      if (gateFs && b.hasAttribute("data-v")) {
        var id = gateFs.getAttribute("data-gate");
        var v = b.getAttribute("data-v");
        state.gates[id] = state.gates[id] === v ? "" : v;   // click again to unset
        pressed(gateFs.querySelectorAll(".gateseg button"), "data-v", state.gates[id] || "");
        render();
      }
    });

    el("b-print").addEventListener("click", function () { window.print(); });

    el("b-example").addEventListener("click", function () {
      var ex = G.clone(G.EXAMPLE);
      Object.keys(state).forEach(function (k) { if (ex[k] != null) state[k] = ex[k]; });
      buildEvidence();
      toDom();
      render();
    });

    el("b-reset").addEventListener("click", function () {
      state.name = ""; state.goods = ""; state.territory = ""; state.klass = ""; state.applicant = "";
      state.existing = "no"; state.characteristics = []; state.factors = []; state.gates = {};
      state.bars = []; state.evidence = [];
      state.fees = { application: "", authorisedUser: "", producers: "", opposition: "" };
      buildEvidence();
      toDom();
      render();
    });
  }

  buildForm();
  load();
  buildEvidence();
  toDom();
  wire();
  render();
})();
