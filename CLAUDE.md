# Care Insights — Oracle Health Integration

## What we're building

Integrating Vim's **Care Insights** app into Oracle Health (Cerner Millennium) EHRs for ~1,600 Optum providers on PowerWorks ASP domains. These are risk-bearing IPA providers. The goal is to surface HEDIS/risk gaps from Optum's quality and risk engines directly inside the Oracle Health EHR workflow — no new logins, no portal-hopping.

## Target architecture

Two modes, both needed:

### Mode 1 — CDS Hooks → SMART launch (alert-driven, builds first)
1. Vim registers a CDS service that fires on `patient-view` when a provider opens a chart in PowerChart
2. If Optum gaps exist, the CDS card surfaces an alert with a SMART app link
3. Clicking launches the Care Insights SMART app inside PowerChart's embedded browser
4. Provider reviews gap recommendations, accepts/modifies/declines
5. Write-back records the decision into the EHR

**Key constraint:** CDS service must respond in under 5 seconds. Gap scores must be pre-computed and cached.

### Mode 2 — MPages persistent embedding (ambient, Vim Canvas equivalent)
MPages is Cerner's mechanism for embedding persistent third-party web apps inside PowerChart — the equivalent of Epic's background SMART app. A Vim Canvas MPage component would stay resident across patient context changes, showing the Vim Hub rail with Care Insights and other apps.

- Requires `cerner-smart-embeddable-lib` npm package for secure iframe embedding
- Must set `SameSite=None; Secure` on cookies for Edge/Chromium (MPages 9.0+)
- Patient context updates automatically as provider navigates charts
- Requires per-site deployment — handled by Oracle Health Consulting for PowerWorks ASP domains (not self-service)

**Cerner does NOT have a background SMART app mechanism like Epic.** MPages is the only path to persistent ambient embedding. CDS Hooks alone are event-triggered and cannot sustain a persistent UI.

---

## OPN deployment path for PowerWorks ASP

PowerWorks ASP (Ambulatory ASP) is a **multi-tenant** environment — "Implement directly with customer" is explicitly not available per Oracle's program lifecycle. Self-service SMART app provisioning is also not available for ASP customers.

The scale deployment path:
1. Vim joins OPN + Healthcare Path ($5,000/year) → gets full PowerChart test environment
2. Vim completes FHIR validation ($8,500 one-time) → earns Marketplace listing
3. Optum + Oracle negotiate deployment across ~1,600 PowerWorks ASP domains
4. **Oracle Health Consulting** handles per-site provisioning at scale — Vim does not implement directly

Vim's SOC 2 + HITRUST certifications fast-track the security portion of validation.

Do not start OPN validation until G1 (Task write) and G2 (custom FHIR extension scope) are confirmed in the Oracle technical working session.

---

## Current build plan

### Phase 1 — Prerequisites ✅
- [x] Create CernerCare account at code.cerner.com (Oracle Account at oracle.com)
- [x] Fork https://github.com/cerner/smart-on-fhir-tutorial to GitHub (daveb-del/smart-on-fhir-tutorial, gh-pages branch)
- [x] Enable GitHub Pages on the fork

### Phase 2 — Cerner SMART on FHIR sample app ✅
- [x] Confirm app is live at https://daveb-del.github.io/smart-on-fhir-tutorial/example-smart-app/health
- [x] Register app in Code Console (code-console.cerner.com) — Provider, SMART v1, FHIR R4, Millennium, User Product APIs
- [x] Add client ID (dc84b2ba-aa0a-4ccb-9a30-c2297f8ac81d) to launch.html, deployed
- [x] Tested launch from Code Console with Wilma SMART — Patient + Observation reads succeeded
- [ ] Validate against SMART Health IT sandbox at launch.smarthealthit.org

**Scope finding:** Code Console "User Product APIs" maps to `user/` scopes, not `patient/` scopes. Use `user/Patient.read` etc. in launch.html. For `patient/` scopes, select "Patient Product APIs" section in registration.
**R4 compat fix:** `patient.name[0].family` is a string in R4 (not array) — do not call `.join()` on it.

### Phase 3 — Vim SDK integration ✅
- [x] Created Canvas application "Care Insights Oracle (dev)" in Vim Console (daveb+zus@getvim.com org)
- [x] Client ID confirmed: 9UAusutgQjVmqFMhW7GXJR8TWkJQywYL
- [x] Built token server (~/care-insights-oracle/token-server/) with /launch and /api/generate-token endpoints
- [x] Confirmed Zus app launches correctly in Vim Sandbox EHR with full patient data (Bruno Zhang) — platform works
- [x] App now launches, token exchange succeeds, `sdk.hub.setActivationStatus('ENABLED')` called — icon active
- [x] Patient EHR context received: ehrPatientId, vimPatientId, demographics (Bruno Zhang), insurance (memberId: 1234)
- [ ] Swap daveb+zus credentials for daveb@getvim.com once provisioned

**Key fixes applied:**
- SDK script: use versioned URL `https://connect.getvim.com/vim-os-sdk/ver--454dd86d37--2026-02-26_11-06-27/vim-sdk.js`
- API: `window.vimSdk.initializeVimSDK()` not `VimOS.loadSdk()`; `sdk.hub.setActivationStatus()` not `sdk.setActivationStatus()`
- **Critical:** `appTokenEndpoint` must be an absolute URL — pass `window.location.origin + '/api/generate-token'`, not `'/api/generate-token'` (SDK calls `new URL(endpoint)` which rejects relative paths)
- Add explicit CSP headers in Express allowing `connect-src` to `*.getvim.com` and `*.trycloudflare.com`
- `scope=openid` required in authorize redirect; `redirect_uri` required in token exchange body

**Vim Canvas in Cerner:** Vim Canvas is not a persistent ambient layer in Cerner (no Epic-style background SMART app). In Cerner, the Vim Canvas experience is delivered via MPages embedding (Mode 2) or as the SMART app launched by a CDS card (Mode 1). The Vim Sandbox EHR simulates the iframe/SMART app context for testing.

### Phase 4 — Sandbox API testing ✅
Run against the public open sandbox: `https://fhir-open.cerner.com/r4/ec2458f2-1e24-41c8-b71b-0e701af7583d`

- [x] Pull CapabilityStatement (/metadata) — FHIR 4.0.1; all expected resources present (read + search); batch supported
- [x] Confirm Task resource availability via GET — **404 Not Found — G1 confirmed, Task not supported**
- [x] Test Communication resource write — open sandbox is read-only (404 on POST); write test requires authenticated sandbox
- [x] Test Patient read + search — Patient/12724066 reads successfully; identifier OIDs are internal Cerner OIDs (not standard MBI system); production mapping TBD (G5)
- [x] Test Encounter search by patient — works; outpatient encounters returned; Period.start not populated in test data
- [x] Test Condition search — 0 results for test patient (test data gap, not an API issue); clinicalStatus filter param confirmed supported
- [x] Test Observation search by category — laboratory category works; A1c (LOINC 4548-4) returns 0 for test patient (test data); use `code=http://loinc.org|4548-4` param syntax
- [x] Test MedicationRequest, Procedure, Coverage — all work; Coverage returns payor name (Medicare, Blue Cross, etc.); Procedure returns SNOMED + CPT codes
- [x] Test Bundle batch GET — CapabilityStatement confirms batch supported; POST to open sandbox returns empty (read-only endpoint limitation)
- [ ] Stand up CDS service endpoint, test patient-view hook response in Code Console
- [ ] Build Care Insights SMART app UI (reads Cerner FHIR + calls Vim APIs for gap data)

### Phase 5 — OPN + Millennium Platform environment (next)
- [ ] Join OPN at Level 1 ($5,000/year) at oracle.com/partner — subscribe to Healthcare Path
- [ ] Get full PowerChart environment: 5 named users, 3 test patients, SMART launch points
- [ ] Test MPages embedding with cerner-smart-embeddable-lib
- [ ] Test CDS Hooks registration in full PowerChart environment
- [ ] Complete FHIR validation ($8,500) once G1 + G2 resolved with Oracle

---

## Open architectural gaps — do not design around these until resolved with Oracle

| ID | Gap | Risk |
|----|-----|------|
| G1 | `Task` resource write support — **confirmed absent** from open sandbox as of 2026-04-21; raise in Oracle technical working session | High |
| G2 | Custom FHIR extension for gap decision codes — Oracle committed verbally, scope TBD | High |
| G3 | PowerWorks ASP multi-tenancy — unknown if one FHIR base URL or many until NPI list arrives | High |
| G4 | CDS Hook registration process per Millennium instance — may be manual and site-by-site; resolved at scale via Oracle Consulting | High |
| G5 | Optum member ID ↔ Millennium patient ID mapping — identity matching design not started | Medium |
| G6 | Condition write-back visibility — where does a written Condition surface in PowerChart? | Medium |
| G7 | encounterId availability in ambulatory PowerWorks ASP SMART launch context | Medium |
| G8 | Gen 2 migration compatibility — will SMART registration + CDS hooks + MPages carry forward? | Medium |
| G9 | MPages deployment model across PowerWorks ASP — Oracle Consulting scope and cost TBD; triggered by NPI list from Ed Bennett | High |
| G10 | ~~Vim Canvas activation in Vim Sandbox EHR~~ — **RESOLVED 2026-04-22**: app activates correctly; root cause was relative URL passed to `appTokenEndpoint` | ~~High~~ Closed |

---

## Key reference URLs

| Resource | URL |
|----------|-----|
| Cerner SMART on FHIR tutorial | https://engineering.cerner.com/smart-on-fhir-tutorial/ |
| Cerner Code Console | https://code.cerner.com/developer/smart-on-fhir/apps |
| Public open sandbox (no auth required for reads) | https://fhir-open.cerner.com/r4/ec2458f2-1e24-41c8-b71b-0e701af7583d |
| Oracle FHIR R4 endpoint reference | https://docs.oracle.com/en/industries/health/millennium-platform-apis/mfrap/rest-endpoints.html |
| Oracle SMART app overview | https://docs.oracle.com/en/industries/health/millennium-platform-apis/smart-developer-overview/ |
| Oracle authorization framework | https://docs.oracle.com/en/industries/health/millennium-platform-apis/fhir-authorization-framework/ |
| Oracle build + test SMART apps | https://docs.oracle.com/en/industries/health/millennium-platform-apis/build-smart-on-fhir-apps/ |
| Oracle MPages embeddable lib | https://github.com/oracle-samples/cerner-smart-embeddable-lib |
| Oracle program lifecycle diagram | https://www.oracle.com/health/developer/program/ |
| SMART Health IT sandbox | https://launch.smarthealthit.org |
| Vim SDK docs | https://docs.getvim.com/vim-os-js/setting-up |
| Vim Console | https://console.getvim.com |
| Vim Canvas developer account docs | https://docs.getvim.com/testing/managing-account |
| Vim OAuth authorize | https://api.getvim.com/v1/oauth/authorize |
| Vim OAuth token | https://api.getvim.com/v1/oauth/token |
| Vim OAuth userinfo | https://api.getvim.com/v1/oauth/userinfo |
| CDS Hooks spec | https://cds-hooks.org/quickstart/ |
| OPN enrollment | https://www.oracle.com/partner/ |
| Notion: OPN + Integration Plan | https://www.notion.so/3481448fbbba81d0a5f0dff67ecae8bb |

---

## Key contacts

| Name | Role | Org |
|------|------|-----|
| Josh Hayes | Lead Business Developer | Oracle Health |
| Michele Mieuli | Sr. Director, Product Partnerships | Oracle Health |
| Mick Hubner | Technical Lead | Oracle Health |
| Nathan Loveless | Technical | Oracle Health |
| Ed Bennett | Partner (NPI list owner) | Optum |
| Tom Maister | Program Lead | Vim |
| Dave Boerner | Technical Lead | Vim |
| Nicola Braginsky | Product | Vim |

---

## OPN enrollment status

- **OPN membership:** Not yet joined — $5,000/year, subscribe to Healthcare Path at oracle.com/partner
- **FHIR validation:** Not yet started — $8,500 one-time fee; do not start until G1 and G2 are resolved
- **Oracle contact for OPN:** Josh Hayes (josh.hayes@oracle.com)
- **Vim certifications:** SOC 2 + HITRUST — fast-tracks the security portion of OPN validation
- **PowerWorks ASP deployment:** Not self-service; requires Oracle Health Consulting via Optum commercial agreement

---

## SMART on FHIR scopes (proposed — write scopes pending Oracle confirmation)

**Read:**
`patient/Patient.read` `patient/Encounter.read` `patient/Condition.read`
`patient/Observation.read` `patient/MedicationRequest.read` `patient/DiagnosticReport.read`
`patient/Procedure.read` `patient/Coverage.read` `patient/CareTeam.read` `user/Practitioner.read`

**Write (to be confirmed with Oracle):**
`patient/Condition.write` `patient/Observation.write` `patient/Communication.write`
`patient/DocumentReference.write` `patient/Task.write` ← G1: confirm availability first

**Launch:**
`launch` `openid` `fhirUser` `online_access`

---

## Notes for Claude Code

- Do not hardcode FHIR base URLs — always discover from `/.well-known/smart-configuration`
- Do not use `patient/*.read` wildcard scopes — Cerner does not allow wildcards; specify each resource explicitly
- For MPages embedding, include `cerner-smart-embeddable-lib` and set `SameSite=None; Secure` on cookies
- Vim SDK context events should drive UI updates reactively — do not poll
- Keep credentials (client ID, client secret) out of source code and out of this file — use environment variables
- Token server lives at ~/care-insights-oracle/token-server/; expose via cloudflare tunnel for testing
- Phase 5 (OPN) unlocks the real PowerChart environment needed to test MPages and full CDS Hooks
