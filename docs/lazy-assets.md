# Lazy loading heavy assets

`client/lazy-assets.js` defers charts, maps, organization tree and non-critical panels until they enter the viewport (or are explicitly requested).

## Usage

1. Include the script early in `UnifiedCenter.html` / `Workflow.html` (or via Apps Script include):
   ```html
   <script src="client/lazy-assets.js"></script>
   ```
   Or paste the contents if you prefer a single-file deploy.

2. Mark heavy sections:
   ```html
   <div data-lazy="panel" class="exec-panel">
     <!-- content or placeholder -->
   </div>

   <div data-lazy="script" data-src="https://cdn.example.com/echarts.min.js">
     <div class="dash-chart"></div>
   </div>
   ```

3. Listen for readiness:
   ```js
   document.addEventListener('mz:lazy-ready', (e) => {
     if (e.target.matches('.dash-chart')) {
       // init ECharts / map / org tree here
     }
   });
   ```

4. Force load (e.g. on tab click):
   ```js
   mzLazy.loadNow('.org-chart');
   ```

## Recommended targets
- Executive dashboard charts
- Organization chart tree
- Geo map / Leaflet container
- Large evidence galleries
- Non-critical ISO / analytics panels

Initial page load only needs the shell + daily workflow actions. Everything else can wait until the user scrolls or opens the section.
