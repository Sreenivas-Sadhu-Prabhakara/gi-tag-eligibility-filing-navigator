# GI tag eligibility & filing navigator

> **A preparation aid and eligibility self-check — not legal advice.** It reads your own answers
> against the statutory definition of a geographical indication and reports the reasoning. It is
> not a decision of the Geographical Indications Registry or of IPOPHL, and it does not replace
> advice from a practitioner.

A free, single-page tool that walks a craft or produce through the statutory tests for a
**Geographical Indication** — one question at a time — and tells you which test is met, which is
not, and **the rule each answer came from**. Then it names the form, lists the evidence an
application has to contain, and shows the authorised-user path by which the artisans themselves,
rather than a trader, get the right to use the name.

Part of the **Open MSME** family of free tools for micro and small businesses in **India and the
Philippines**.

## What it does

1. **The case** — jurisdiction (India or the Philippines), the proposed indication, the goods, the
   territory, the class of goods, who would apply, and whether the indication is **already
   registered**. If it is, a fresh application is the wrong filing and the tool reroutes to the
   authorised-user path, where (in India) an individual producer may apply alone.
2. **What makes the goods different** — which of quality, reputation or other characteristic is
   claimed, and which natural factors (soil, climate, water, local raw material) and human factors
   (traditional skill, inherited method) of the place produce it.
3. **The eligibility tests** — six gates for a new registration, each a limb of the definition
   (on the India authorised-user route: goods, and whether the applicant is a producer), answered *yes / no / not
   sure*. "Not sure" holds the case open instead of guessing a verdict.
4. **Grounds of refusal** — the statutory bars. Any one of them blocks registration on its own,
   and the tool shows which clause.
5. **Evidence checklist** — the items the application must contain, marked **statutory** or
   **practice**, each with its citation.
6. **Fees & timelines** — fields you fill from the office's own current schedule. The tool states
   no fee and no deadline of its own; it just does exact arithmetic on your figures, including
   the authorised-user fee across the whole producer list.

The verdict is one of **Blocked**, **Incomplete**, **Eligible with gaps** or **Tests met** — and it
is never shown on its own. Every verdict comes with the test-by-test reasoning: the question, the
answer, what that answer means, and the rule behind it.

## Who it's for

Cluster society secretaries, NGO facilitators and proposed GI producer associations working out
whether a filing is worth starting, and what it will need — before paying a consultant to find out.

## The named rules it implements

Only what is on the face of the statute is asserted. Everything else is a field you fill in,
labelled **check current rules**.

| Rule | What it is | How the tool uses it |
|---|---|---|
| GI Act 1999, s 2(1)(e) | Definition of a geographical indication: goods with a given quality, reputation or other characteristic essentially attributable to their geographical origin; for manufactured goods, one of production, processing or preparation in that territory | Gates 3, 4 and 5 |
| GI Act 1999, s 2(1)(f) | "Goods" — agricultural, natural or manufactured goods, goods of handicraft or of industry, including foodstuff | Gate 1: a service is not registrable |
| GI Act 1999, s 2(1)(g) | "Indication" — any name, geographical or figurative representation, or a combination, conveying or suggesting geographical origin | Gate 2 |
| GI Act 1999, s 2(1)(k) | "Producer": one who produces agricultural goods (including one who processes or packages them), exploits natural goods, or makes or manufactures handicraft or industrial goods, and includes any person who trades or deals in that production, exploitation, making or manufacturing ([bare act copy](https://www.advocatekhoj.com/library/bareacts/geographicalindicationsofgoods/2.php), [gazette transcription](https://en.wikisource.org/wiki/Geographical_Indications_of_Goods_(Registration_and_Protection)_Act,_1999); read 29 Dec 2026) | Gate 7 help and its blocked text: a trader of the registered goods is not turned away from the authorised-user route |
| GI Act 1999, s 9 | Geographical indications the Registrar shall not register — clauses (a) to (g), including generic names | Step 4: each bar blocks on its own, with its clause shown |
| GI Act 1999, s 11(1) | Who may apply: an association of persons or producers, or an organisation or authority established by or under law, representing the interest of the producers | Gate 6, new registration only: an individual trader cannot hold a GI |
| GI Act 1999, s 11(2)(a)–(e) | What an application must contain: statement of case, class of goods, geographical map, particulars of the indication's appearance, particulars of the producers | The five statutory items on the evidence checklist |
| GI Act 1999, s 17(1) | Registration of authorised users — any person claiming to be the producer of the goods for which a GI is registered may apply to be registered as an authorised user ([text](https://indiankanoon.org/doc/950133)) | The authorised-user route and form GI-3A; gate 7 "is the applicant a producer?" replaces the producer-body gate there, so an individual is never blocked for not being a body |
| GI Rules 2002, rule 56(1), as substituted by the GI (Amendment) Rules 2020 | The producer applies in Form GI-3A with a statement of case; a copy is forwarded to the registered proprietor and evidence of that service is enclosed. No joint filing or consent letter ([text](https://www.legitquest.com/act/geographical-indications-of-goods-registration-and-protection-amendment-rules-2020/9525), [Form GI-3A, Goa govt copy](https://gscst.goa.gov.in/wp-content/uploads/2020/10/Authorised-User-Form-IV.pdf); checked 22 Dec 2026) | The authorised-user form note, next steps and its own three-item checklist |
| GI Act 1999, s 18 | Ten-year term, renewable for further ten-year periods | Stated in the explainer |
| RA 8293, s 4.1 (Philippines) | The Intellectual Property Code recognises geographical indications as an intellectual property right | The Philippine route |
| IPOPHL Rules and Regulations on Geographical Indications (2022) | The Philippine GI rules | Named as the governing issuance; its circular number, forms, fees and periods are **not** asserted — they are fields for you to fill |

Forms: **GI-1A** for an application for registration of goods in one class (GI-1B, GI-1C and GI-1D for a
convention country or several classes) and **GI-3A** for an authorised user ("Registration
of an authorized user of a registered G.I." in the [IP India forms list](https://ipindia.gov.in/geographical-indications-before-you-apply-forms),
published 2 May 2026, checked 29 Dec 2026). Confirm the current form number, the number of copies and
the fee before filing. No Philippine form name or number is asserted at all.

**Not asserted anywhere in this tool:** any fee amount, the number of copies, the opposition
period, the Philippine circular number, or any Philippine form. Those are amended from time to
time, and a stale number printed with confidence is worse than a blank field. Appeal routes are
not modelled — the Intellectual Property Appellate Board the Act originally provided for was
abolished and its work moved to the High Courts, so check the current position before relying on
any appeal route.

## Install and run

A static page. No build step, no dependencies, no network calls.

```sh
git clone https://github.com/Sreenivas-Sadhu-Prabhakara/gi-tag-eligibility-filing-navigator.git
cd gi-tag-eligibility-filing-navigator
python3 -m http.server 8245
```

Then open <http://localhost:8245/>. You can also open `index.html` directly, or use the hosted
copy at <https://sreenivas-sadhu-prabhakara.github.io/gi-tag-eligibility-filing-navigator/>.

Tests (the eligibility engine is a pure module with no DOM):

```sh
node --test
```

Layout: `assets/gi.js` is the whole decision engine — pure functions, no DOM, no network, loaded
both as a browser global and as a CommonJS module so `node --test` can import it. `assets/app.js`
is DOM wiring only. `test/gi.test.cjs` exercises every gate, every statutory bar, both routes,
both jurisdictions and the money arithmetic.

## Scope and accuracy

**What it does not do.** It does not file anything, does not connect to the Geographical
Indications Registry or IPOPHL, and cannot tell you whether a registration will be granted — only
whether your case meets the tests the statute sets and what an application has to contain. It does
not search the register, so "already registered" is a question you answer, not a lookup. It does
not draft the statement of case, draw the map, or model oppositions, rectification, infringement
or appeals. It does not state any fee, deadline or Philippine form.

**Accuracy.** Indian citations are to the Geographical Indications of Goods (Registration and
Protection) Act, 1999 by section. The Philippine route is grounded in the Intellectual Property
Code (Republic Act No. 8293) and names the IPOPHL Rules and Regulations on Geographical
Indications (2022), without asserting their circular number or any form, fee or period. Where a
requirement comes from office practice rather than the statute, the checklist says so and marks it
**check current rules**. Verify every citation against the current text before relying on it: this
is a tool to prepare with, not an authority to cite.

**Money** is handled in integer minor units (paise / centavos) throughout — never binary floats —
so a fee multiplied across a producer list is exact. A blank fee is shown as `—`, never as zero: a
fee nobody has looked up is not a free fee.

**Privacy.** Nothing leaves your browser. The case you type is kept in your browser's local
storage so you can come back to it, and nowhere else. There is no account, no server, no analytics
and no network call of any kind.

MIT licensed.
