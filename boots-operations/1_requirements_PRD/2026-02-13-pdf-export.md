# PDF Export — Feature Requirements Document

**Status**: AUTHORITATIVE
**Created**: February 13, 2026
**Goal**: Document the complete PDF export pipeline for Proposals, Contracts, and Reports — current implementation, known gaps, and future server-side generation spec.

---

## Current Implementation: Browser Print-to-PDF

### Architecture

The system uses **zero PDF libraries**. All PDF generation is delegated to the browser's native `window.print()` API with custom `@media print` CSS stylesheets.

```
User clicks "Export PDF" button
    |
    v
ProposalToolbar.handleExport()
    |
    v
document.title = "{projectName} - {suffix}"   // Sets filename suggestion
    |
    v
window.print()
    |
    v
Browser print dialog opens
    |
    v
@media print CSS rules activate
    |
    v
User selects "Save as PDF" or printer
    |
    v
Browser PDF engine renders HTML → PDF
    |
    v
PDF downloaded to user's machine
```

### No Server-Side Components

- No Puppeteer, jsPDF, html2pdf, pdfkit, or react-pdf
- No API endpoint for PDF generation
- No PDF storage in Supabase
- Entire pipeline runs client-side in the browser

---

## Component Inventory

### Export Button

**File**: `components/ProposalToolbar.tsx` (23 lines)

Single shared component used on all three document types:

```typescript
function handleExport() {
  document.title = `${projectName} - ${BRAND.meta.proposalSuffix}`;
  window.print();
}
```

- Floating button: bottom-right corner, fixed position
- Gold background with navy text (brand colors)
- Hidden on print via `print:hidden` Tailwind class
- Sets `document.title` before printing for filename suggestion

### Renderers (Data → HTML)

| Renderer | File | Lines | Sections |
|----------|------|-------|----------|
| **ProposalRenderer** | `components/ProposalRenderer.tsx` | 335 | Cover, Summary, Problem, Features, Architecture, Tech Stack, Timeline, Pricing, About, Next Steps |
| **ContractRenderer** | `components/ContractRenderer.tsx` | 282 | Parties, Scope, Payment, IP, Revisions, Timeline, Change Orders, Integrations, Maintenance, Confidentiality, Termination, Dispute, Governing Law, Signatures |
| **ReportRenderer** | `components/ReportRenderer.tsx` | 59 | Cover, Table of Contents, Dynamic Sections, Footer |

### Print Stylesheets (HTML → PDF-Ready)

| Stylesheet | File | Print Rules | Key Features |
|-----------|------|-------------|-------------|
| **Proposal** | `components/proposal-renderer.css` | Lines 821-957 | Full-page cover, color preservation, page breaks, image handling, table styling |
| **Contract** | `components/contract-renderer.css` | Lines 162+ | Serif font (Georgia), signature blocks, scope backgrounds, 13px body |
| **Report** | `components/report-renderer.css` | Lines 129-147 | Cover page break, section breaks, TOC formatting |

### Preview Pages (Where Export Lives)

| Page | File | Document Type |
|------|------|--------------|
| `/preview/[id]` | `app/preview/[id]/page.tsx` | Proposals |
| `/contract-preview/[id]` | `app/contract-preview/[id]/page.tsx` | Contracts |
| `/report-preview/[id]` | `app/report-preview/[id]/page.tsx` | Reports |

All three pages render: back button (print:hidden) + ProposalToolbar + Renderer component.

---

## Data Types

### ProposalData (`lib/types.ts` lines 103-160)

| Field | Type | Used In Section |
|-------|------|----------------|
| `project_name` | string | Cover |
| `client_name` | string | Cover |
| `subtitle` | string | Cover |
| `prepared_for` | string | Cover |
| `cover_footer_text` | string | Cover |
| `date` | string | Cover |
| `version` | string | Cover |
| `images.cover` | string (URL) | Cover |
| `images.architecture` | string (URL) | Architecture |
| `images.about` | string (URL) | About |
| `executive_summary` | object | Summary (paragraphs + cards) |
| `problem_section` | object | Problem (title + paragraphs) |
| `comparison` | object (optional) | Problem (3-column table) |
| `features` | object | Features (intro + card grid) |
| `architecture` | object | Architecture (rows + diagram) |
| `tech_stack` | array | Tech Stack (4-column grid) |
| `timeline` | array | Timeline (phases + dots) |
| `pricing` | object | Pricing (table + notes) |
| `about_section` | object | About (paragraphs + stats) |
| `next_steps` | object | Next Steps (numbered steps + footer) |

### ContractData (`lib/types.ts` lines 276-305)

| Field | Type | Used In Section |
|-------|------|----------------|
| `title` | string | Header |
| `effective_date` | string | Header |
| `provider_name` | string | Parties |
| `client_name` | string | Parties |
| `project_name` | string | Parties |
| `scope_description` | string | Scope |
| `scope_deliverables` | string[] | Scope (checklist) |
| `total_value` | string | Payment |
| `payment_deposit/prototype/final` | string | Payment (3-row table) |
| `payment_methods` | string | Payment |
| `late_fee_terms` | string | Payment |
| `ip_option` | 'A' / 'B' / 'C' | IP Ownership |
| `ip_details` | string | IP Ownership |
| `revision_rounds` | number | Revisions |
| `revision_rate` | string | Revisions |
| `timeline_days` | string | Timeline |
| `prototype_review_days` | number | Timeline |
| `maintenance_tier` | enum | Maintenance |
| `maintenance_rate` | string | Maintenance |
| `confidentiality_years` | number | Confidentiality |
| `termination_notice_days` | number | Termination |
| `governing_state` | string | Dispute/Governing Law |
| `signed_date` | string | Signatures |

---

## Print CSS Specifications

### Proposal Print Rules

**Color Preservation**:
```css
-webkit-print-color-adjust: exact !important;
print-color-adjust: exact !important;
```
Forces backgrounds, gradients, and colors to render in PDF (browsers strip these by default).

**Page Breaks**:
- Cover: `page-break-after: always` (full first page)
- Sections: `page-break-inside: avoid`
- Section titles: `page-break-after: avoid` (title stays with content)
- Images: `break-inside: avoid`

**Layout**:
- Section padding: `50px 60px` for print
- Full-width: `max-width: none`
- Hidden elements: `.proposal-toolbar { display: none !important }`

**Colors Preserved**:
- Navy background (`var(--navy)`) on cover and dark sections
- Gold accents (`var(--gold)`) on numbers, dividers, pricing highlights
- Teal badges for completion status
- Gray backgrounds on alternating sections

### Contract Print Rules

**Typography**:
- Body: 13px, Georgia serif font
- Tables: 12px

**Layout**:
- `max-width: none; padding: 0; margin: 0`
- `@page { margin: 0.75in }` (only contract has page margins)
- Scope background: `#f9f9f9` preserved
- Signatures: `page-break-inside: avoid` with 32px gap

### Report Print Rules

- Cover: `page-break-after: always`
- TOC: `page-break-after: always`
- Sections: `page-break-inside: avoid`
- Padding: 40px, no box-shadow

---

## Known Limitations

| # | Limitation | Impact | Severity |
|---|-----------|--------|----------|
| 1 | No direct download — user must go through print dialog and select "Save as PDF" | Friction, confusing for non-technical users | P1 |
| 2 | No free-tier watermark — pricing page says "Watermark" for free but not enforced | Revenue leakage, no upgrade incentive | P2 |
| 3 | Browser-dependent rendering — Chrome, Safari, Firefox produce slightly different PDFs | Inconsistent output across browsers | P2 |
| 4 | No PDF metadata — no title, author, creation date embedded in PDF file | Unprofessional, poor for document management | P2 |
| 5 | No programmatic PDF generation — cannot email PDFs, batch export, or generate via API | Blocks email delivery, automation features | P1 |
| 6 | No PDF storage — generated PDFs are not saved anywhere | Cannot share direct PDF links | P2 |
| 7 | Print dialog localization — "Save as PDF" option label varies by browser/OS/language | User confusion in non-English environments | P3 |
| 8 | Page break issues — long sections may split awkwardly despite `page-break-inside: avoid` | Poor PDF layout for large proposals | P2 |

---

## Future Spec: Server-Side PDF Generation

### Phase 5+ Feature: Direct PDF Download

**Goal**: Replace browser print dialog with a "Download PDF" button that generates and downloads a PDF file directly, with support for watermarking, batch export, and email attachment.

### Architecture

```
User clicks "Download PDF"
    |
    v
POST /api/pdf/generate
  - requireSession()
  - checkLimit(orgId, 'pdf_exports') (enforce tier)
  - INSERT INTO jobs (job_type: 'generate_pdf')
  - Return { id, status: 'queued' }
    |
    v
Frontend polls GET /api/jobs/{id}
    |                                    |
    v                                    v
                              FLY.IO WORKER
                                claim job
                                   |
                              Fetch document data from Supabase
                                   |
                              Render HTML (same Renderer components)
                                   |
                              Puppeteer/Playwright renders to PDF
                                   |
                              Apply watermark (if free tier)
                                   |
                              Upload to Supabase Storage
                                   |
                              writeResult(jobId, { storage_path, size_bytes })
    |                              |
    v                              |
Frontend receives storage_path <---+
Downloads via Supabase Storage signed URL
```

### Technology Options

| Option | Pros | Cons | Recommended |
|--------|------|------|-------------|
| **Puppeteer (headless Chrome)** | Pixel-perfect match to browser rendering, same CSS works | Heavy Docker image (~400MB), resource intensive | Yes (matches existing CSS) |
| **Playwright** | Same as Puppeteer, multi-browser support | Similar weight | Alternative |
| **@react-pdf/renderer** | Lightweight, pure Node | Cannot reuse existing CSS, requires rewrite of all renderers | No |
| **jsPDF + html2canvas** | Client-side, no server needed | Poor CSS support, rasterizes HTML (blurry text) | No |
| **wkhtmltopdf** | Lightweight binary | Outdated WebKit engine, poor CSS Grid/Flexbox support | No |

**Recommendation**: Puppeteer on Fly.io worker. Reuses existing CSS print rules. Same rendering engine as Chrome "Save as PDF".

### Worker Implementation

New job type: `generate_pdf`

**Payload**:
```typescript
{
  document_type: 'proposal' | 'contract' | 'report',
  document_id: string,
  org_id: string,
  watermark: boolean,  // true if free tier
  format: 'letter' | 'a4'
}
```

**Result**:
```typescript
{
  storage_path: string,      // e.g., "pdfs/{org_id}/{doc_id}.pdf"
  size_bytes: number,
  pages: number,
  generated_at: string
}
```

### Watermarking (Tier Enforcement)

| Tier | Watermark | Download |
|------|-----------|----------|
| Free | "Generated with Boots Proposals" diagonal overlay | Yes |
| Starter | None | Yes |
| Professional | None + custom branding | Yes |
| Enterprise | None + custom branding + batch | Yes |

Watermark applied as a CSS overlay or Puppeteer page.evaluate() injection before rendering.

### Database Changes

**New job type**: Add `generate_pdf` to:
1. `jobs_job_type_check` CHECK constraint
2. `claim_next_job()` RPC default array
3. Worker switch statement

**New Supabase Storage bucket**: `pdfs`
- RLS: read access scoped to org
- Retention: 30 days (auto-cleanup via cron or Supabase lifecycle)

**New columns on `proposals`/`contracts`/`reports`** (optional):
- `last_pdf_path` (text) — most recent PDF storage path
- `last_pdf_at` (timestamptz) — when last PDF was generated

### API Endpoints

| Method | Route | Purpose |
|--------|-------|---------|
| POST | `/api/pdf/generate` | Create PDF generation job |
| GET | `/api/pdf/[id]/download` | Get signed download URL from Supabase Storage |

### Fly.io Worker Changes

**Docker image update**: Install Chromium for Puppeteer
```dockerfile
RUN apt-get update && apt-get install -y chromium
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
```

**Memory**: Increase from 256MB to 512MB (Chromium requires ~300MB)

### Test Requirements

| # | Test Case | Type |
|---|-----------|------|
| 1 | POST /api/pdf/generate returns job ID for valid proposal | unit |
| 2 | POST /api/pdf/generate returns 401 without session | unit |
| 3 | POST /api/pdf/generate enforces tier limit | unit |
| 4 | Worker generates PDF from proposal data (mocked Puppeteer) | unit |
| 5 | Worker applies watermark for free-tier orgs | unit |
| 6 | Worker uploads PDF to Supabase Storage | unit |
| 7 | GET /api/pdf/[id]/download returns signed URL | unit |
| 8 | Free tier proposal PDF contains watermark | integration |
| 9 | Paid tier proposal PDF has no watermark | integration |

### Implementation Estimate

| Task | Effort | Depends On |
|------|--------|-----------|
| Add Puppeteer to worker Docker image | 1 hour | — |
| PDF generation handler (`generate-pdf.ts`) | 4 hours | Puppeteer in Docker |
| Watermark overlay logic | 2 hours | Handler |
| API routes (generate + download) | 2 hours | Handler |
| DB migration (job type + storage bucket) | 30 min | — |
| Tests (9 test cases) | 3 hours | All above |
| **Total** | **~12 hours** | |

---

## Appendix: Current Print CSS Coverage

### Proposal Sections Verified for Print

| Section | Background | Colors | Page Break | Images | Tables |
|---------|-----------|--------|-----------|--------|--------|
| Cover | Navy ✅ | Gold text ✅ | After ✅ | Cover hero ✅ | — |
| Summary | White ✅ | Navy text ✅ | Avoid ✅ | — | — |
| Problem | Gray (#F9FAFB) ✅ | Navy text ✅ | Avoid ✅ | — | Comparison ✅ |
| Features | White ✅ | Navy text ✅ | Avoid ✅ | — | — |
| Architecture | White ✅ | Navy boxes ✅ | Avoid ✅ | Arch image ✅ | — |
| Tech Stack | Gray ✅ | Navy text ✅ | Avoid ✅ | — | — |
| Timeline | White ✅ | Gold dots ✅ | Avoid ✅ | — | — |
| Pricing | White ✅ | Gold highlights ✅ | Avoid ✅ | — | Pricing table ✅ |
| About | White ✅ | Navy text ✅ | Avoid ✅ | Team photo ✅ | — |
| Next Steps | Navy ✅ | White text ✅ | — | — | — |

### Contract Sections Verified for Print

| Section | Font | Page Break | Special |
|---------|------|-----------|---------|
| All sections | Georgia serif ✅ | Avoid ✅ | — |
| Payment | — | — | Milestone table ✅ |
| Scope | — | — | Gray background ✅ |
| Signatures | — | Avoid ✅ | Blank lines for signing ✅ |
