# Upstream backend distribution

`supabase/` is an unmodified copy of the official self-hosted Supabase Docker distribution
(`docker/` directory of https://github.com/supabase/supabase, licence Apache-2.0), without its
`dev/` and `tests/` folders.

| Item | Value |
| --- | --- |
| Git tag | `self-hosted/v0.8.6` |
| Commit | `d65dacdb74d173f73839c98c09d74ddcc88a6502` (2026-11-30) |

Every container image is pinned to an exact version tag in `supabase/docker-compose.yml`
(see also `supabase/versions.md`). RoadSource changes nothing inside `supabase/`: its
adjustments live in `docker-compose.roadsource.yml`, which the installer copies next to the
upstream files and activates through `COMPOSE_FILE` in the generated `.env`.

To move to a newer upstream release, replace `supabase/` with the new tagged `docker/` folder,
read its `CHANGELOG.md`, and test on a staging server before production.
