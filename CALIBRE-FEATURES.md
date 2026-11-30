# Calibre clone feature survey

**Purpose:** research notes on useful capabilities in `C:\Apps\calibre` that could inform Yuzread. This is an inventory, not an approved implementation plan. EPUB/reflowable-reader design is deliberately left open for later discussion.

**Source inspected:** calibre checkout at `C:\Apps\calibre`, HEAD `f714ec93fcc1ca26be1099eb29009f79ea26b0ad`; developer guide at <https://manual.calibre-ebook.com/develop.html>; viewer guide at `C:\Apps\calibre\manual\viewer.rst`; source areas listed below. The guide describes calibre as a modular Python/C++ application, with plugin-based format conversion and a Qt WebEngine ebook viewer.

**Yuzread baseline:** `C:\Apps\yuzread` at implementation commit `f5bbe3135acb479e25a6970e6b95506e2b440409`. Its Reader currently opens CBZ image archives through `electron/reader/CbzArchive.cts`, and its screen consumes a page-image contract in `ShellHost.d.ts`. The latest source change adds Library title-screen Resume from History; no EPUB feature is implemented. This survey did not change either project’s implementation.

## Source map and what it owns

```text
C:\Apps\calibre\src\calibre\
├── gui2\viewer\                 Desktop reader features and coordination
│   ├── ui.py                     Window, book load, panels, preferences and feature wiring
│   ├── web_view.py               HTML rendering, local book-resource protocol and JS bridge
│   ├── toc.py                    Hierarchical table of contents and navigation
│   ├── search.py                 In-book search query model and results
│   ├── bookmarks.py              Saved in-book locations and import/export
│   ├── highlights.py             Text selections, styles, notes and annotation panel
│   ├── annotations.py            Annotation persistence and EPUB/library exchange
│   ├── tts.py                    Text-to-speech lifecycle and reader controls
│   ├── lookup.py                 Selected-word lookup and configurable sources
│   ├── page_flip.py              Page-turn animation
│   ├── config.py                 Viewer preferences, profiles and reading-rate data
│   ├── book_storage.py           Durable viewer state stored per book
│   ├── convert_book.py           Cached preparation of books for viewer presentation
│   ├── printing.py               Print/export current book to PDF
│   └── llm.py                    Optional selected-text/book chat actions
├── srv\render_book.py            Extract, normalize and safely serve book resources
├── pyj\read_book\                Browser-side flow/paged layouts, CFI, selection and gestures
├── ebooks\epub\                 EPUB container, navigation and EPUB CFI support
├── ebooks\oeb\                  Format-neutral book model and transformations
├── ebooks\conversion\plugins\  Format-specific readers and writers
├── ebooks\metadata\             Format metadata readers/writers and lookup sources
├── gui2\actions\                 Library actions: import, metadata, search, conversion, etc.
└── web\feeds\recipes\           News/feed-to-book acquisition framework
```

The main architectural lesson is separation of **book preparation** from **book presentation**. calibre converts varied source formats into a structured publication model, then serves its HTML/resources to a browser engine. Its visible reader logic is split again: Python/Qt coordinates the desktop panels and a custom bridge, while `src/pyj/read_book/*.pyj` implements in-book browser behavior and is compiled to JavaScript. Its screen does not need to understand every source format. That is a useful design pattern; it is not a recommendation to import calibre’s Python runtime into Yuzread.

The smaller modules reinforce that split: `gui2/viewer/integration.py` and `annotations.py` connect viewer state to calibre’s library/content server; `book_storage.py` persists book-scoped browser storage through coalesced background writes; `shortcuts.py` and `widgets.py` own reusable input/search controls; `overlay.py` owns loading feedback; `control_sleep.py` adapts OS sleep prevention; and `main.py` starts the standalone viewer and forwards later open requests. These are useful ownership patterns, not independent drop-in libraries.

## Reader capabilities worth considering

Effort estimates are relative for Yuzread (small / medium / large), assuming native Electron + React, no calibre runtime, and an independent implementation. They are planning estimates, not measured commitments.

| Capability | What calibre does | Yuzread relevance | Effort / dependency |
|---|---|---|---|
| Reflowable book surface | Displays book HTML in Qt WebEngine, allowing text selection and dynamic font/layout changes. | Required foundation for EPUB and other text-first books. It is a different presentation surface from Pixi’s image canvas. | **Large**: isolated browser surface, resource/security policy, reader-position model and UI integration. Electron already bundles Chromium; no separate Qt runtime should be needed. |
| Live reading controls | Changes font size and supports themes/colors, margins, page layout, scrolling or paged modes, style overrides, and viewer profiles. | Dynamic font/family/spacing controls are the key advantage over turning each text page into a bitmap. Profiles could save a named combination of settings. | **Medium** after a reflow surface exists; mostly CSS/persisted preferences. |
| TOC and section navigation | Reads publication navigation and exposes a nested TOC, current section, section search, and direct jumps. | Maps well to EPUB spine/navigation and later Library/Reader chapter navigation. | **Small–medium** after EPUB parsing; file and navigation locator contracts needed. |
| Reading progress and exact locations | Saves a position per book, jumps by percentage/location, supports back/forward link navigation, and can copy a location reference. | Extends Yuzread History beyond CBZ’s page-relative checkpoint. A stable text locator is needed so font changes do not invalidate progress. | **Medium–large**; storage is straightforward, robust locators and restoration are the hard part. |
| Bookmarks | Adds named locations, sorting, editing, and import/export. EPUB bookmarks can be stored with the book. | Useful for returning to passages; separate from Library’s current “last reading position” History entry. | **Medium** after stable text locations; in-file writes add format and data-integrity scope. |
| Highlights and notes | Select text, apply configurable highlight styles/colors, attach notes, browse them by chapter, edit/delete/filter, and export/sync annotations. | Strong reading feature once text selection exists. Notes attached to stable locations can coexist with the current Library History model. | **Large**; selection anchoring, persistence, migration, export and UI all matter. |
| In-book search | Searches the whole publication or a section; supports forgiving text matching, whole words, nearby words, case options and regular expressions; lists navigable results. | High-value feature for novels, reference books, and later manga text/OCR if that ever becomes a goal. | **Medium–large**; extract/index text and map each result to a durable locator. |
| Dictionary lookup | Looks up selected words using built-in or user-defined URL templates, optionally restricted by book language. | Useful for EPUB; custom sources could support online or local/offline dictionary services. | **Medium**; selection UI is moderate, but external pages/services need strict navigation and network boundaries. |
| Read aloud | Speaks book text, highlights the current word/sentence, supports voice/backend configuration and a sleep timer. | Useful accessibility feature; the timer/resume affordance is a small, distinctive UX idea. | **Medium–large**; browser/OS speech quality varies. Piper adds a bundled model/runtime and licensing, download size, and offline behavior decisions. |
| Accessibility metadata | Shows EPUB accessibility summary, reading/navigation modes and declared hazards, distinguishing absent declarations from declared absence of hazards. | Good metadata panel and a useful Library detail field; especially relevant when selecting books. | **Small–medium** once EPUB metadata parsing exists. |
| Keyboard and touch navigation | Extensive shortcuts; link-hints mode for keyboard-only link activation; touch selection handles and margin paging. | Yuzread already has strong keyboard/mouse scrolling. Hints mode and a per-reader shortcut editor are reusable interaction ideas for reflow content. | **Small–medium** per capability; selection handles depend on the browser surface. |
| Page presentation options | Continuous flow or paged layout; optional slide/fade/cover/curl turns; multiple pages per screen. | A toggle between scroll and paged reading may fit text books. Page curl is visual polish, not an EPUB prerequisite. | Flow/paged: **medium**. Curl: **medium–large** and separate from the current CBZ momentum engine. |
| Reference and paper-page modes | Assigns stable paragraph references; can synchronize ebook locations with printed-edition page markers. | Reference numbers can help citations; print-page sync is useful only for books carrying the metadata. | **Small–medium**, dependent on correctly parsed publication metadata. |
| Image and layout helpers | Opens embedded images larger; handles content too wide to reflow and offers CSS overrides. | Useful for illustrations, diagrams, fixed-layout sections and malformed/wide content. | **Small–medium** after browser rendering; needs a clear return-to-reading-position behavior. |
| Print to PDF | Lays out a book and exports/prints it. | Potentially useful, but not central to Yuzread’s current manga-reader purpose. | **Medium–large**; print settings, page breaks and permissions/format edge cases. |
| Optional text assistant | Offers configurable prompts over selected text/book metadata, chat and saving responses as notes. | Could be a later extension point, not a core reader requirement. | **Large/optional**; requires explicit provider, privacy, credentials, cost and network decisions. |
| Reading stats and progress estimates | Stores per-book reading-rate samples in a bounded cache and derives reading-time/progress displays. | Could enrich History with a time-left estimate after reflowable text and measured progress exist. | **Medium**; estimates must be transparent and not confuse reading rate with scroll speed. |
| Embedded image viewer and footnotes | Opens images larger and detects common EPUB note links to show note content in a focused popup. | Useful polish for illustrated books and endnotes; especially relevant if chapter links feel like navigation away from the book. | **Medium**; requires safe resource loading and reliable return-to-origin behavior. |

### Best early candidates (not yet approved)

1. **EPUB open + reflowable HTML surface**, because that is the capability requested and unlocks dynamic fonts, real text, TOC, links and search. The choice of how this surface sits beside the current CBZ view remains for later discussion.
2. **EPUB metadata and cover extraction**, which also benefits Library discovery and presentation without requiring the whole viewer feature set.
3. **TOC navigation and durable resume**, once there is a stable book-location representation.
4. **In-book search, bookmarks, then highlights/notes**, as staged capabilities that depend on text and stable locations.
5. **Dictionary lookup and read aloud**, after selection and language metadata are reliable.

Do not start with image snapshots as the EPUB source of truth: they lose selectable text and require a repagination/render pass when reading settings change. They can be useful as disposable caches or for fixed-layout content, but are not equivalent to a reflowable book surface.

## Format and conversion inventory

calibre’s `ebooks/conversion/plumber.py` builds a pipeline around format-specific input/output plugins and shared transforms. The normalized internal model is `OEBBook` (`ebooks/oeb/base.py`): metadata plus manifest, reading order/spine, TOC, guide and HTML resources. EPUB input is not just “unzip and show”: `ebooks/conversion/plugins/epub_input.py` resolves the container/package document, navigation/landmarks and cover conventions, handles font obfuscation, and post-processes content. The EPUB container and metadata helpers are under `ebooks/metadata/epub.py`; reusable publication format code is spread across `ebooks/oeb/`.

Input plugin modules present in the clone:

- Text/web: `epub_input.py` (EPUB/KEPUB), `fb2_input.py`, `html_input.py`, `htmlz_input.py`, `txt_input.py` (plain text, Markdown and Textile variants), `rtf_input.py`, `pml_input.py`.
- Office/document: `docx_input.py`, `odt_input.py`.
- Amazon/legacy ebook: `mobi_input.py`, `azw4_input.py`, `lit_input.py`, `lrf_input.py`, `pdb_input.py`, `rb_input.py`, `snb_input.py`, `tcr_input.py`.
- Archives and page/document formats: `comic_input.py` (CBZ/CBR/CB7/CBC), `pdf_input.py`, `djvu_input.py`, `chm_input.py`.
- `recipe_input.py` is for calibre’s news/recipe workflow, not a normal local book-reader format.

Output plugins include EPUB, FB2, HTML/HTMLZ, DOCX, MOBI, LRF, PDF, PDB, PML, RB, RTF, SNB, TCR and OEB. The set describes calibre conversion capabilities; it does **not** mean every format is a good direct Yuzread target. Reflowable formats can target one HTML reader; comic archives and fixed-page formats fit an image/page pipeline. DRM-protected files and specialty formats can carry additional restrictions or external-tool dependencies.

The comic input plugin also demonstrates practical archive-book ideas: natural page ordering, metadata, collection splitting, per-page navigation and wrapper HTML. Yuzread already owns a robust CBZ archive/page path, so its useful ideas are metadata, navigation and Library integration rather than replacing that path.

### Format-appropriate route for Yuzread

- **EPUB / KEPUB:** a browser-based reflow surface is the natural target. Parse publication metadata, manifest/spine/navigation and resource links; preserve the HTML/CSS and feed the content to a tightly controlled local browser origin. This is what enables live font changes and text selection.
- **FB2, plain text, HTML and possibly RTF:** could be normalized into a common publication representation. Start with simple markup formats; RTF has richer edge cases. Use the EPUB/OEB model as a conceptual map, not a mandatory full clone of calibre’s model.
- **PDF / DJVU:** fixed-layout documents are closer to pages than reflowable books. They need a dedicated page renderer or a selected external conversion tool; do not promise EPUB-style live font controls for them.
- **MOBI/AZW3 and other legacy formats:** conversion support exists in calibre’s plugin tree, but decoding complexity, DRM limits and deployment dependencies make these later candidates. Don’t treat extensions as proof that a file is readable.
- **CBR / CB7 / CBC:** calibre’s comic input names these formats, but its path uses its own archive/page-processing stack. Yuzread currently uses `yauzl` for ZIP-based CBZ. Adding these extensions requires actual RAR/7z/collection support, not an extension whitelist.

### Manga-specific processing ideas

`ebooks/conversion/plugins/comic_input.py` and `ebooks/comic/input.py` expose several manga/comic processing options: right-to-left splitting of landscape spreads, optional contrast normalization, sharpening, border trimming, despeckling and grayscale conversion, plus natural or archive-order page selection. Yuzread could consider **view-only options** for two-page spread splitting / RTL order and optional image fit/rotation. Those should be opt-in, leave archives untouched, and be verified on real pages because automatic trimming or image enhancement can remove or distort artwork. The existing Yuzread decode/tiling path should remain the source of rendered pixels unless a measured need justifies another image pipeline.

## Metadata, discovery and supporting features

`ebooks/metadata/` has readers for EPUB/OPF, FB2, MOBI, DOCX, ODT, PDF, RTF, HTML and many legacy formats. The broad `metadata/meta.py` layer selects a format reader; `metadata/epub.py` handles EPUB package metadata and cover extraction. Metadata fields and remote lookup sources are separate concerns. For Yuzread, **local extraction of title, author, language, description and cover** is a strong first extension to Library’s current folder/title catalog. Remote metadata lookup should remain opt-in and separate.

Other small transferable patterns found in the tree:

- `utils/wordcount.py`: language-aware counts include Asian characters, not just whitespace-delimited words; useful for progress/reading-time estimates after text extraction.
- `utils/filenames.py`: normalize/sanitize names and perform atomic publication of files; useful as a pattern for generated cache/exports, not code to copy.
- `gui2/viewer/config.py`: viewer profiles and bounded per-book reading-rate records are kept separate from global preferences. Yuzread can adopt bounded retention and atomic persistence patterns using its own validated storage.
- `gui2/viewer/convert_book.py`: prepared output is cached by source identity and invalidated as book input changes. Yuzread’s CBZ reader already has stronger source-fingerprint/cache-integrity machinery; reuse that ownership pattern rather than copying this implementation.

## Library and acquisition features

The calibre desktop library is much broader than Yuzread’s current folder-backed manga catalog. Useful concepts, with Yuzread relevance kept separate from calibre’s full implementation:

| Capability | calibre source / behavior | Possible Yuzread value | Fit |
|---|---|---|---|
| Local metadata and cover extraction | `ebooks/metadata/meta.py`, format readers such as `metadata/epub.py`, plus GUI add actions. Reads metadata from many formats and can find embedded covers. | Populate Library title/author/language/description/cover from EPUBs and other books instead of relying only on folder names and comic covers. | **High-value candidate**; local parsing first, and keep the current source files in place. |
| Import and format grouping | `gui2/actions/add.py` and `db/cache.py`: scan folders or archives, add files to existing records, and treat multiple formats as one book record. | An ebook-aware Library could group an EPUB and companion formats under one title instead of treating every file as a separate title. | **Medium–large**; product decision needed about folder ownership, duplicate identity and whether files are copied or only indexed. |
| Rich metadata editing and merge | `gui2/actions/edit_metadata.py`: individual/bulk edits, fetch metadata/covers, copy/paste metadata, merge records and manage extra files. | Author/tags/series/description and safe duplicate merging can improve Library once imported metadata exists. | **Medium** for local fields; online lookup and bulk merge add material scope. |
| Advanced catalog search | `db/search.py`, `gui2/actions/saved_searches.py`, and `gui2/fts/`: query metadata, save common filters, and optionally search indexed book text. | Saved filters such as unread, author, language or format could extend Yuzread’s current groups/filter. | Metadata search: **medium**. Full-text across EPUB: **large** and dependent on the reflow/text index. |
| Duplicate detection and multi-library organization | GUI actions include matching/similar books, merge records, multiple libraries, database backup/repair and export/import. | Duplicate-aware import and a backup/restore path protect a growing collection; separate libraries may help only if users ask for distinct roots/catalogs. | Duplicate matching: **medium**. Multi-library and maintenance: **large**, likely beyond current Library scope. |
| Metadata and cover lookup | `ebooks/metadata/sources/` provides providers, with `sources/identify.py` coordinating concurrent queries and merging results. | Optional “find metadata/cover” action when local book files lack data. | **Medium–large**; network access, provider reliability, rate limits, match review and privacy need explicit UX. |
| RSS/news acquisition | `web/feeds/recipes/`, `gui2/actions/fetch_news.py` and `recipes/` provide RSS and site-specific recipes that download and package articles as ebooks; the local recipe folder contains over a thousand files. | A future Downloader could begin with user-supplied RSS feeds and save issues into a chosen folder for Library scanning. | RSS-only: **medium**. Arbitrary recipe/plugin engine: **large**, security and site-maintenance burden. |
| OPDS / local content server | `srv/opds.py`, `srv/content.py` and `srv/fts.py` expose a library catalog, format downloads and optional text search over HTTP. | Could later let Yuzread serve or browse a local collection from other devices. | **Large**; authentication, LAN exposure, network/file security, sync semantics and a new service lifecycle. |
| Book editing / repair | `gui2/tweak_book/` and `ebooks/oeb/polish/` edit EPUB contents, TOC, metadata, accessibility data, links, CSS and resources; checks can identify/fix structural issues. | A lightweight “inspect EPUB” diagnostic could explain broken manifest/TOC/resources, but a full editor is a separate product. | Diagnostic: **medium**. Full editor/polish workflow: **large**. |

Calibre’s library intentionally copies imported books into managed storage and maintains a database. Yuzread’s current Library instead scans user-chosen folders and opens the listed CBZ in place. The import/copy behavior is therefore not a drop-in feature; any change must preserve the current source-file ownership unless the operator explicitly changes that product rule.

## Runtime, dependency and licensing boundaries

- The clone is the **calibre source tree**, not an installed calibre runtime. The earlier environment check found no `ebook-convert`, `calibre-debug` or `ebook-viewer` command on PATH and no standard `Program Files\Calibre2` install.
- The clone is GPL v3. Its desktop viewer uses Qt / Qt WebEngine, its browser code is compiled from `pyj/read_book/`, and the desktop/browser boundary is a custom `ViewerBridge` in `gui2/viewer/web_view.py`. `srv/render_book.py` extracts and prepares publication resources and exposes a constrained URL scheme; it performs path containment and blocks unsupported requests rather than handing the renderer arbitrary filesystem paths.
- The developer guide’s `CALIBRE_DEVELOP_FROM` and `calibre-debug` workflows assume an installed/bundled calibre Python runtime and its initialized environment. They are developer integration mechanisms, not a small stable library API for a Node/Electron portable.
- `pyproject.toml` specifies Python `>=3.14` for this checkout and pins Qt 6 / Qt WebEngine along with many project dependencies. Shipping or invoking that stack would add a substantial runtime and deployment boundary to Yuzread.
- An optional **external CLI bridge** could invoke an installed `ebook-convert` to convert a selected source to EPUB, but it would not implement the ebook viewer itself and would fail when calibre is absent or its CLI changes. The required executable is absent on this machine, so this bridge cannot be tested here and would not satisfy the existing self-contained portable goal.
- Bundling calibre or running `calibre-debug` from a bundled full runtime is technically possible only as a separate runtime/distribution project: it brings Python, Qt/WebEngine, calibre resources, platform binaries, startup/lifetime and error handling. It also makes the GPL terms directly relevant to the distributed bundle. This is not a small bridge.
- Translating/porting calibre implementation code, including its `.pyj` browser code, is not the same as independently implementing the same user-facing behavior. Treat any code-derived port as requiring explicit GPL compatibility review before distribution. No source was copied or translated into Yuzread by this survey.
- Treat this clone as a **behavior and architecture reference**. Do not copy, translate, or port calibre implementation code into Yuzread as part of this inventory. If a future direction requires using or adapting code, first review the applicable GPL obligations and decide deliberately whether that distribution model is acceptable.
- Yuzread’s package currently has Electron/Chromium, React, Pixi, `yauzl` and `sharp`; this survey added no package or runtime dependency.

## Deferred decisions

The operator asked to discuss the ebook-reader surface later. Therefore this document does not choose overlay versus sibling screen, DOM scrolling versus adapting the Pixi movement model, shared versus format-specific chrome, or a supported-format launch set. The feature ideas above are candidates only. Any implementation should first settle the Reader surface and location contract, then scope file parsing, security, persistence and verification around that decision.
