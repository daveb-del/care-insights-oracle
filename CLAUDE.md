# Care Insights — Oracle Health Integration

## What we're building

Integrating Vim's **Care Insights** app into Oracle Health (Cerner Millennium) EHRs for ~1,600 Optum providers on PowerWorks ASP domains. These are risk-bearing IPA providers. The goal is to surface HEDIS/risk gaps from Optum's quality and risk engines directly inside the Oracle Health EHR workflow — no new logins, no portal-hopping.

## Target architecture (agreed)

**CDS Hooks `patient-view` → SMART EHR launch (hybrid)**

1. Vim registers a CDS service that fires on `patient-view` when a provider opens a patient chart in PowerChart
2. If Optum gaps exist for the patient, the CDS card surfaces an alert with a SMART app link
3. Clicking launches the full Care Insights app inside PowerChart's embedded browser, with patient + encounter context already loaded via the SMART launch token
4. Provider reviews gap recommendations, accepts/modifies/declines
5. Write-back records the decision into the EHR

**Key constraint:** The CDS service must respond in under 5 seconds. Gap scores from Optum must be pre-computed and cached — never computed on demand when the hook fires.

---

## Current build plan

### Phase 1 — Prerequisites
- [ ] Create CernerCare account at code.cerner.com
- [ ] Fork https://github.com/cerner/smart-on-fhir-tutorial to GitHub (work on gh-pages branch)
- [ ] Enable GitHub Pages on the fork (edit index.html, commit to gh-pages)

### Phase 2 — Cerner SMART on FHIR sample app
- [ ] Confirm app is live at https://<gh-username>.github.io/smart-on-fhir-tutorial/example-smart-app/health
- [ ] Register app in Cerner Code Console — set Launch URI, Redirect URI, App Type: Provider, FHIR Spec: R4
- [ ] Add client ID to launch.html, redeploy
- [ ] Wait ~10 min, then test launch from Code Console with a test patient
- [ ] Validate against SMART Health IT sandbox at launch.smarthealthit.org

### Phase 3 — Vim SDK integration
- [ ] Activate Vim Canvas developer account (console.getvim.com) — account is ready
- [ ] Create Canvas application, get client ID + secret from My Account tab
- [ ] Install and initialize VimOS.js (npm or script tag) with client ID
- [ ] Subscribe to EHR context events (patient, encounter) via vimOS.ehr.ehrState
- [ ] Test in Vim Sandbox EHR — create test patient + encounter, confirm context events fire

### Phase 4 — Sandbox API testing (after Phases 2 + 3)
Run against the public open sandbox: `https://fhir-open.cerner.com/r4/ec2458f2-1e24-41c8-b71b-0e701af7583d`

- [ ] Pull CapabilityStatement (/metadata) — map all supported resources and operations
- [ ] Confirm Task resource availability via GET (critical — unresolved gap G1)
- [ ] Test Communication resource write (POST/PATCH) as write-back fallback
- [ ] Test Patient read + search — note identifier systems (MRN, MBI, etc.)
- [ ] Test Encounter search by patient — confirm encounterId in ambulatory context
- [ ] Test Condition search — note ICD-10/SNOMED coding and clinical-status filtering
- [ ] Test Observation search by category (lab-results, vital-signs) — confirm A1c, BP codes
- [ ] Test MedicationRequest, Procedure, Coverage search by patient
- [ ] Test Bundle batch GET — Patient + Encounter + Condition + Observation in one round trip
- [ ] Register app in Code Console, test SMART EHR launch with sandbox patient
- [ ] Stand up minimal CDS service endpoint, test patient-view hook response

---

## Open architectural gaps — do not design around these until resolved with Oracle

| ID | Gap | Risk |
|----|-----|------|
| G1 | `Task` resource write support not confirmed in Oracle's public endpoint list | High |
| G2 | Custom FHIR extension for gap decision codes — Oracle committed verbally, scope TBD | High |
| G3 | PowerWorks ASP multi-tenancy — unknown if one FHIR base URL or many until NPI list arrives | High |
| G4 | CDS Hook registration process per Millennium instance — may be manual and site-by-site | High |
| G5 | Optum member ID ↔ Millennium patient ID mapping — identity matching design not started | Medium |
| G6 | Condition write-back visibility — where does a written Condition surface in PowerChart? | Medium |
| G7 | encounterId availability in ambulatory PowerWorks ASP SMART launch context | Medium |
| G8 | Gen 2 migration compatibility — will SMART registration + CDS hooks carry forward? | Medium |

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
| SMART Health IT sandbox | https://launch.smarthealthit.org |
| Vim SDK docs | https://docs.getvim.com/vim-os-js/setting-up |
| Vim Console | https://console.getvim.com |
| Vim Canvas developer account docs | https://docs.getvim.com/testing/managing-account |
| CDS Hooks spec | https://cds-hooks.org/quickstart/ |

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

Do not start OPN validation until G1 (Task write) and G2 (custom FHIR extension scope) are confirmed in the Oracle technical working session.

---

## SMART on FHIR scopes (proposed — write scopes pending Oracle confirmation)

**Read:**
`patient/Patient.read` `patient/Encounter.read` `patient/Condition.read`
`patient/Observation.read` `patient/MedicationRequest.read` `patient/DiagnosticReport.read`
`patient/Procedure.read` `patient/Coverage.read` `patient/CareTeam.read` `user/Practitioner.read`

**Write (to be confirmed with Oracle):**
`patient/Condition.write` `patient/Observation.write` `patient/Communication.write`
`patient/DocumentReference.write` `patient/Task.write` ← confirm availability first

**Launch:**
`launch` `openid` `fhirUser` `online_access`

---

## Notes for Claude Code

- Phases 2 and 3 are independent and can run in parallel
- Do not hardcode FHIR base URLs — always discover from `/.well-known/smart-configuration`
- Do not use `patient/*.read` wildcard scopes — Cerner does not allow wildcards; specify each resource explicitly
- For MPages embedding, include the `cerner-smart-embeddable-lib` and set `SameSite=None; Secure` on cookies
- Vim SDK context events should drive UI updates reactively — do not poll
- Keep credentials (client ID, client secret) out of source code and out of this file — use environment variables
