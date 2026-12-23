# Current request
- [x] Reuse Align CV editing and PDF preview for ITROAD CV generation; retain PDF/DOCX profile exports and add Edit for saved CVs.
- [x] Replace exported branding with ITROAD Consulting, including portable self-hosted branding and favicon.
- [x] Keep the manual CV language selector.
- [x] Verify conversion (134 unit tests), HRBP English desktop/French mobile editing and PDF/DOCX downloads; PDF visual inspection passed.
- Not exercised: real AI extraction, profile-save requests, and the external self-hosted server.

# CV branding without job specification (Dec 23)
- [x] Brand-only reading keeps the full CV content and shows it in CV content before export (checked with the user's TEST-CV.pdf).
- [x] Job specification optional in both Align CV and Generate ITROAD CV.
- [x] Candidate ticket CV button opens the latest generated ITROAD CV.
- Not exercised: alignment with a job specification after this change, a stored-PDF candidate in Generate ITROAD CV, French screens, the self-hosted server.
- [x] CV language defaults to the source document language and remains editable.

# Source-language alignment and post-alignment translation
- [x] Always align in the original CV language, independent of UI language.
- [x] Add English/French content translation with original-version restore and safe failures.
- [x] Verify translation, preserved facts, permissions and bilingual controls: real French→English translation and restore, French controls, 147 unit tests, clean security review.
- Not exercised: real self-hosted OpenAI calls or French translation with the live provider.
