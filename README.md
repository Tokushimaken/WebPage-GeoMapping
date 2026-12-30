# Digital Object Biography — GeoMapping Platform

A no-code Digital Humanities cartography and exhibition platform for capturing, filtering, analyzing, and narrating global object biographies, provenance stops, and historical movement routes.

## Key Capabilities

- **Two-Stage Workflow**:
  - **Research Workspace (No-Code)**: Drag-and-drop CSV (UTF-8 / BOM), Excel (`.xlsx`), GeoJSON, Project JSON, or public Google Sheets import; batch address geocoding (OpenStreetMap Nominatim + Photon); visual Objects & Geo-Points editor with interactive map click-to-place coordinates; spatial research annotations; visual Story Builder.
  - **Public Exhibition & Explore Mode**: Interactive MapLibre GL JS map with curved geodesic movement routes & directional arrows, multimedia detail drawers (photos, PDFs, audio, video), Time-Series chronological timeline playback, **Sidecar Scrollytelling**, and **Guided Map Tours**.
- **Dynamic Attribute Filtering**:
  - Quick-filter ribbon above the map + collapsible faceted filter sidebar (Person, Market, Material, Creator/Culture, Current Owner, Location Type, Permanent Exhibition toggle, full-text search including Umlauts & Korean Hangul, plus **any custom attributes** added via CSV or editor).
  - Shareable filtered URLs (`?person=...&market=...`).
- **Interoperability (Open GIS Standards)**:
  - 1-click export to **GeoJSON** (Points + Route LineStrings for **QGIS**, **Felt**, and **ArcGIS StoryMaps**), **UTF-8 CSV (with BOM for Excel)**, **Excel (`.xlsx`)**, and `dataset.json` for GitHub Pages publishing.
- **User Accounts & Role-Based Access (`Viewer` / `Contributor` / `Admin`)**:
  - Public **Viewer** read-only mode (Explore Map & Exhibition Stories), **Contributor** editing mode (add/edit objects & geo-points, merge CSV/Excel, geocoding, research notes), and **Admin** curatorial control (deletions, dataset replacement, Story Builder, GA4 & publishing, and User Accounts management).
- **Google Analytics 4 (GA4) + GDPR Consent**:
  - Opt-in cookie consent banner; GA4 script loads only after explicit consent.
  - Activated custom events: `filter_applied`, `object_viewed`, `story_chapter_viewed`, and `data_exported`.

## Local Development

```bash
npm install
npm run dev
```

## Publishing to GitHub Pages

1. Push to the `main` branch — the included [deploy.yml](.github/workflows/deploy.yml) workflow automatically builds and deploys `dist/` to GitHub Pages.
2. In your GitHub repository, open **Settings → Pages** and select **Source: GitHub Actions**.
3. **Updating Published Geo-Points (Phase 1 Self-Maintenance)**:
   - Edit your data in Excel/Google Sheets or directly inside **Research Workspace → Objects & Geo-Points**.
   - Click **Research Workspace → Export, Publish & GA4 → Download `dataset.json`**.
   - Commit the downloaded file to `public/data/dataset.json` and push to `main`.
4. **Activating Google Analytics 4**:
   - Once you have your GA4 Measurement ID (`G-XXXXXXXXXX`), add it as a repository variable `VITE_GA_MEASUREMENT_ID` under **Settings → Secrets and variables → Actions → Variables** (or configure it directly in the browser under **Research Workspace → Export, Publish & GA4**).
