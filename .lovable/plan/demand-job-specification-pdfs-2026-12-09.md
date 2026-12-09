# Demand job-specification PDFs

## What changes
- Add an optional **Job specification / Fiche de poste (PDF)** upload to the new-demand form for HRBP and Operations.
- Store each PDF privately and attach its path and original filename to the demand.
- Show **Preview** and **Download** actions on the demand page whenever a PDF is attached, for Sourceurs, HRBP, Operations, and other roles already allowed to read that demand.
- Let HRBP and Operations add, replace, or remove the PDF from the existing demand-edit form.
- Provide identical English and French labels, validation, errors, and mobile-friendly dialogs.

## Technical approach
- Add nullable `job_spec_path` and `job_spec_name` fields to `public.demands`; existing demands remain unchanged.
- Create a private `demand-specs` storage bucket limited to PDF files.
- Restrict file reads to authenticated users who can read the matching demand; restrict uploads, replacements, and deletion to HRBP/Operations and the matching demand folder.
- Upload only after the demand exists, then save its file path. If uploading fails, report clearly that the demand was created without the PDF rather than reporting full success.
- Reuse the existing PDF preview viewer with short-lived signed links; never make the files public.

## Verification
- Add focused tests for PDF type/signature/size and demand-folder path rules.
- Check HRBP, Operations, and Sourceur access, plus unauthorized write denial.
- Exercise create-with-PDF, preview, download, replacement, and French mobile behavior with a real signed-in test account; clean up test data afterward.
- Check the preview build and rerun relevant existing permission/workflow tests.
