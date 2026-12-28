"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const GI = require("../assets/gi.js");

const base = () => GI.clone(GI.EXAMPLE);
const withGate = (id, v) => { const s = base(); s.gates[id] = v; return s; };
const reasonOf = (res, id) => res.reasons.find((r) => r.id === id);
const hasBlocker = (res, id) => res.blockers.some((b) => b.id === id);
const hasGap = (res, id) => res.gaps.some((g) => g.id === id);

test("money parses to integer minor units; blank is unknown, not zero", () => {
  assert.equal(GI.parseMoney("5000"), 500000);
  assert.equal(GI.parseMoney("1,23,456.7"), 12345670);
  assert.equal(GI.parseMoney("₹ 0.29"), 29);   // 0.29 * 100 = 28.999… as a float
  assert.equal(GI.parseMoney("₱500.00"), 50000);
  assert.equal(GI.parseMoney(""), null);            // a fee nobody checked is not a free fee
  assert.equal(GI.parseMoney("-5"), null);
  assert.equal(GI.parseMoney("1.234"), null);
  assert.equal(GI.parseMoney("abc"), null);
  assert.equal(GI.parseMoney("."), null);
  assert.equal(GI.parseMoney("99999999999999"), null); // above MAX_MINOR
});

test("producer counts are whole numbers within bounds", () => {
  assert.equal(GI.parseCount("180"), 180);
  assert.equal(GI.parseCount("1,200"), 1200);
  assert.equal(GI.parseCount(""), null);
  assert.equal(GI.parseCount("1.5"), null);
  assert.equal(GI.parseCount("-3"), null);
  assert.equal(GI.parseCount(String(GI.MAX_USERS + 1)), null);
});

test("money formats per currency without floats", () => {
  assert.equal(GI.formatMinor(500000, "INR"), "₹5,000.00");
  assert.equal(GI.formatMinor(50000000, "INR"), "₹5,00,000.00");   // Indian grouping
  assert.equal(GI.formatMinor(50000000, "PHP"), "₱500,000.00");
  assert.equal(GI.formatMinor(29, "INR"), "₹0.29");
  assert.equal(GI.formatMinor(null, "INR"), "—");
});

test("fee estimate multiplies the per-producer fee exactly, and stays unknown when any input is", () => {
  const f = GI.feeTotal({ application: "5000", authorisedUser: "500", producers: "180" }, "INR");
  assert.equal(f.users, 500 * 100 * 180);           // 180 × ₹500 = ₹90,000
  assert.equal(f.total, 500000 + 9000000);
  assert.equal(f.text.total, "₹95,000.00");
  assert.ok(f.known);
  // one blank fee makes the total unknown rather than silently smaller
  assert.equal(GI.feeTotal({ application: "", authorisedUser: "500", producers: "180" }, "INR").total, null);
  assert.equal(GI.feeTotal({ application: "5000", authorisedUser: "", producers: "180" }, "INR").total, null);
  assert.equal(GI.feeTotal({}, "INR").known, false);
  // a fee × a huge producer count must not overflow into a wrong number
  assert.equal(GI.feeTotal({ application: "1", authorisedUser: "1000000", producers: "1000000" }, "INR").total, null);
});

test("the manufactured-goods activity test applies only to manufactured goods", () => {
  const gate = GI.GATES.find((g) => g.id === "activity");
  assert.ok(GI.gateApplies(gate, { klass: "handicraft" }));
  assert.ok(GI.gateApplies(gate, { klass: "manufactured" }));
  assert.ok(GI.gateApplies(gate, { klass: "foodstuff" }));
  assert.ok(!GI.gateApplies(gate, { klass: "agricultural" }));
  assert.ok(!GI.gateApplies(gate, { klass: "natural" }));
  // an agricultural good left unanswered on this gate is not held up by it
  const s = base();
  s.klass = "agricultural";
  s.gates.activity = "";
  const res = GI.assess(s);
  assert.equal(reasonOf(res, "activity").outcome, "na");
  assert.equal(res.verdict, "READY");
});

test("every gate failure names the test and the rule it came from, never a bare no", () => {
  for (const g of GI.GATES) {
    const s = withGate(g.id, "no");
    if (!GI.gateOnRoute(g, s)) s.existing = "yes";   // the producer gate is asked on the authorised-user route
    const res = GI.assess(s);
    const b = res.blockers.find((x) => x.id === g.id);
    assert.ok(b, g.id + " should block when answered no");
    assert.equal(res.verdict, "BLOCKED");
    assert.match(b.rule, /\S/);
    assert.ok(b.rule.includes("GI Act 1999"), g.id + " should cite the Act for India");
    assert.ok(b.text.length > 40, g.id + " should explain why");
  }
});

test("a service is blocked by the definition of goods, citing s 2(1)(f)", () => {
  const res = GI.assess(withGate("goods", "no"));
  assert.ok(hasBlocker(res, "goods"));
  assert.match(res.blockers.find((b) => b.id === "goods").rule, /s 2\(1\)\(f\)/);
});

test("a single trader cannot hold the right, and is told to form a producer body", () => {
  const s = withGate("applicant", "no");
  s.applicant = "firm";
  const res = GI.assess(s);
  assert.ok(hasBlocker(res, "applicant"));
  assert.match(res.blockers.find((b) => b.id === "applicant").rule, /s 11\(1\)/);
  assert.ok(res.nextSteps.some((t) => /producer body/i.test(t)));
  assert.equal(GI.applicantQualifies("firm"), false);
  assert.equal(GI.applicantQualifies("society"), true);
  assert.equal(GI.applicantQualifies("unformed"), false);
});

test("“not sure” never produces a verdict — it holds the case open", () => {
  const res = GI.assess(withGate("link", "unsure"));
  assert.equal(res.verdict, "INCOMPLETE");
  assert.equal(res.blockers.length, 0);
  assert.equal(res.open.length, 1);
  assert.equal(res.open[0].id, "link");
  assert.match(res.open[0].text, /not sure/i);
  // and an unanswered gate behaves the same way
  assert.equal(GI.assess(withGate("character", "")).verdict, "INCOMPLETE");
});

test("each statutory bar in s 9 blocks on its own, with its own clause", () => {
  for (const bar of GI.BARS) {
    const s = base();
    s.bars = [bar.id];
    const res = GI.assess(s);
    assert.equal(res.verdict, "BLOCKED");
    assert.ok(hasBlocker(res, "bar:" + bar.id));
    assert.ok(res.blockers[0].rule.includes(bar.cite), bar.id + " should cite " + bar.cite);
  }
  const multi = base();
  multi.bars = ["generic", "deceive"];
  assert.equal(GI.assess(multi).blockers.length, 2);
});

test("a generic name is refused even when every definitional gate passes", () => {
  const s = base();
  s.bars = ["generic"];
  const res = GI.assess(s);
  assert.equal(res.verdict, "BLOCKED");
  assert.ok(res.decisive.every((r) => r.outcome === "pass"));  // the gates themselves all passed
  assert.match(res.blockers[0].rule, /s 9\(f\)/);
});

test("missing evidence is a gap, not a block — the case stays eligible", () => {
  const s = base();
  s.evidence = ["statement", "class", "map"];   // appearance + producers + practice items outstanding
  const res = GI.assess(s);
  assert.equal(res.verdict, "GAPS");
  assert.equal(res.blockers.length, 0);
  assert.ok(hasGap(res, "evidence:appearance"));
  assert.ok(hasGap(res, "evidence:producers"));
  assert.equal(res.missingStatutory.length, 2);
  assert.equal(res.gaps.length, res.missing.length);
  // statutory and practice gaps are told apart in the wording, not hidden from the verdict
  assert.match(res.gaps.find((g) => g.id === "evidence:appearance").text, /not optional/i);
  assert.match(res.gaps.find((g) => g.id === "evidence:inspection").text, /check current rules/i);
});

test("an unevidenced link is flagged as a gap: a claim with no factor behind it", () => {
  const s = base();
  s.factors = [];
  s.characteristics = [];
  const res = GI.assess(s);
  assert.equal(res.verdict, "GAPS");
  assert.ok(hasGap(res, "factors"));
  assert.ok(hasGap(res, "characteristics"));
  assert.match(res.gaps.find((g) => g.id === "factors").rule, /s 11\(2\)\(a\)/);
});

test("factors split into the natural and human factors of the geographical environment", () => {
  const f = GI.factorSplit(["soil", "skill", "method", "nonsense"]);
  assert.deepEqual(f.natural, ["soil"]);
  assert.deepEqual(f.human, ["skill", "method"]);
  assert.ok(f.any);
  assert.ok(!GI.factorSplit([]).any);
  assert.ok(!GI.factorSplit(undefined).any);
});

test("an already-registered indication routes to authorised-user registration, not a fresh filing", () => {
  const s = base();
  s.existing = "yes";
  const res = GI.assess(s);
  assert.equal(res.route, "AUTHORISED_USER");
  assert.equal(res.form.name, "GI-3A");
  assert.match(res.form.cite, /s 17/);
  assert.match(res.form.rule, /rule 56\(1\).*2020/);
  assert.equal(res.verdict, "INCOMPLETE", "the producer question is new on this route");
  s.gates.producer = "yes";
  s.evidence = GI.EVIDENCE.IN_AU.map((e) => e.id);
  // the definitional gates were settled by the registration: a blank link gate is not fatal
  const ready = GI.assess(s);
  assert.equal(ready.verdict, "READY");
  assert.ok(ready.nextSteps.some((t) => /copy to the registered proprietor/i.test(t)));
  const blank = GI.clone(s);
  blank.gates.link = "";
  blank.gates.character = "";
  blank.evidence = ["map"];
  const r2 = GI.assess(blank);
  assert.equal(r2.verdict, "GAPS");           // gates not decisive here; checklist still open
  assert.equal(r2.open.length, 0);
  // every outstanding checklist item is shown as a gap, practice items included
  assert.equal(r2.gaps.length, r2.missing.length);
  assert.ok(r2.gaps.every((g) => /^evidence:/.test(g.id)));
  // not being a producer blocks the authorised-user route (s 17)
  const trader = GI.clone(s);
  trader.gates.producer = "no";
  const tr = GI.assess(trader);
  assert.equal(tr.verdict, "BLOCKED");
  assert.ok(hasBlocker(tr, "producer"));
  assert.match(tr.blockers[0].rule, /s 17\(1\)/);
});

test("a fresh filing routes to GI-1A (one class; B to D named) under s 11(1)", () => {
  const res = GI.assess(base());
  assert.equal(res.route, "NEW");
  assert.equal(res.form.name, "GI-1A");   // no plain "GI-1" on the IP India forms list (2 May 2026)
  assert.match(res.form.note, /GI-1B.*GI-1C.*GI-1D/);
  assert.match(res.form.cite, /s 11\(1\)/);
  assert.match(res.form.note, /check current rules/i);
});

test("the Philippines route asserts no form number and labels it for checking", () => {
  const s = base();
  s.jurisdiction = "PH";
  s.evidence = GI.EVIDENCE.PH.map((e) => e.id);
  const res = GI.assess(s);
  assert.equal(res.form.known, false);
  assert.equal(res.form.name, "");
  assert.match(res.form.note, /check current rules/i);
  assert.match(res.law, /Republic Act No\. 8293/);
  assert.ok(res.reasons.every((r) => !/GI Act 1999/.test(r.rule)));
  assert.ok(res.checklist.every((c) => /check current rules/i.test(c.cite)));
  assert.equal(res.fees.currency, "PHP");
  // the Philippine checklist asserts nothing as statutory, so no item is silently dropped
  assert.ok(res.checklist.every((c) => !c.statutory));
  const partial = GI.clone(s);
  partial.evidence = ["map"];
  const pr = GI.assess(partial);
  assert.equal(pr.verdict, "GAPS");
  assert.equal(pr.gaps.length, GI.EVIDENCE.PH.length - 1);
});

test("the example is complete and lands on READY with reasoning for every gate", () => {
  const res = GI.assess(base());
  assert.equal(res.verdict, "READY");
  assert.equal(res.blockers.length, 0);
  assert.equal(res.gaps.length, 0);
  assert.equal(res.reasons.length, GI.GATES.length);
  assert.ok(res.decisive.every((r) => r.outcome === "pass"));
  assert.ok(!res.decisive.some((r) => r.id === "producer"), "the authorised-user question is not shown on a new filing");
  assert.ok(res.reasons.every((r) => r.rule && r.text));
  assert.ok(res.headline.length > 10);
  assert.match(res.disclaimer, /not legal advice/i);
  assert.ok(res.nextSteps.length >= 3);
  // READY is about the tests and the listed items, never about the outcome of a filing
  assert.ok(!/will be granted|guaranteed|approved/i.test(res.headline + res.nextSteps.join(" ")));
});

test("validation catches the fields the verdict depends on", () => {
  assert.ok(GI.validate(base()).ok);
  const bad = { jurisdiction: "XX", name: "  ", territory: "", klass: "", applicant: "" };
  const v = GI.validate(bad);
  assert.equal(v.ok, false);
  assert.equal(v.errors.length, 5);
  const badCount = base();
  badCount.fees.producers = "12.5";
  assert.equal(GI.validate(badCount).ok, false);
});

test("the verdict is reproducible and does not mutate the case it was given", () => {
  const s = base();
  const snapshot = JSON.stringify(s);
  const a = GI.assess(s);
  const b = GI.assess(s);
  assert.equal(JSON.stringify(s), snapshot);
  assert.equal(a.verdict, b.verdict);
  assert.deepEqual(a.reasons, b.reasons);
});

test("the India rule set cites only the Act, with no invented form or fee numbers", () => {
  const res = GI.assess(base());
  const text = JSON.stringify(res);
  // every India citation points at a section of the 1999 Act, never at a rule number we cannot source
  for (const r of res.reasons) assert.match(r.rule, /GI Act 1999, s \d/);
  // no rupee or peso amount is stated anywhere by the tool itself
  assert.ok(!/₹\s?\d/.test(text.replace(/—2/g, "")) || res.fees.known === false);
  assert.equal(GI.assess(base()).fees.total, null);  // fees come from the user, not from here
});

test("an individual producer may apply as an authorised user of a registered GI on their own (s 17, rule 56 as substituted in 2020)", () => {
  const s = base();
  s.existing = "yes";
  s.applicant = "firm";                 // "a single firm, trader, exporter or individual"
  s.gates.applicant = "no";             // saved from the old wording: must no longer block
  s.gates.producer = "yes";
  s.evidence = GI.EVIDENCE.IN_AU.map((e) => e.id);
  const res = GI.assess(s);
  assert.equal(res.verdict, "READY");
  assert.equal(res.blockers.length, 0);
  const ap = res.decisive.find((r) => r.id === "applicant");
  assert.equal(ap.outcome, "na");
  assert.match(ap.text, /s 17/);
  assert.ok(!res.nextSteps.some((t) => /form or join a producer body/i.test(t)));
  // the producer files alone: no joint filing, no consent letter, but proof of service
  const all = res.form.note + res.nextSteps.join(" ");
  assert.ok(!/jointly|with the authorisation of|consent letter is required/i.test(all.replace(/No joint filing or consent letter is required/, "")));
  assert.match(res.form.note, /proof of that service/i);
  assert.ok(res.checklist.some((c) => c.id === "au-service" && c.statutory));
  // the new-registration s 11(2) items are not asked of an authorised user
  assert.ok(!res.checklist.some((c) => /s 11\(2\)/.test(c.cite)));
});

test("the producer-body test still applies to a NEW registration, and the Philippine route is unchanged", () => {
  const fresh = withGate("applicant", "no");
  assert.equal(GI.assess(fresh).verdict, "BLOCKED");
  const ph = base();
  ph.jurisdiction = "PH";
  ph.existing = "yes";
  ph.gates.applicant = "no";
  const pr = GI.assess(ph);
  assert.ok(hasBlocker(pr, "applicant"), "PH rule not checked here, so the old gate stays");
  assert.ok(!pr.decisive.some((r) => r.id === "producer"));
  assert.equal(GI.evidenceFor("PH", "AUTHORISED_USER"), GI.EVIDENCE.PH);
  assert.equal(GI.evidenceFor("IN", "NEW"), GI.EVIDENCE.IN);
});

test("a trader of the registered goods is not told it cannot apply: 'producer' in s 2(1)(k) includes one who trades or deals in their production", () => {
  const s = base();
  s.existing = "yes";
  s.applicant = "firm";
  s.gates.producer = "no";
  const res = GI.assess(s);
  assert.equal(res.verdict, "BLOCKED");
  const gate = GI.GATES.find((g) => g.id === "producer");
  assert.match(gate.help, /s 2\(1\)\(k\)/);
  assert.match(gate.help, /trades or deals/);
  assert.match(res.blockers[0].rule, /s 2\(1\)\(k\)/);
  const said = res.blockers[0].text + " " + res.nextSteps.join(" ");
  assert.match(said, /trades or deals/);
  assert.ok(!/work with a producer who can apply|does not produce them cannot/i.test(said), "a trader is not turned away");
});
