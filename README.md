# Chessroom

Chessroom is a static browser app for standard chess. The default board shows an analysed example from the Italian Game. New board opens the initial position. The Sicilian course retains the original sicLab local storage key.

## Run

Serve the dist directory as static files on localhost or HTTPS. There is no application backend. WebAssembly in a dedicated worker is the fastest option. Browsers without it switch automatically to the bundled JavaScript build. The application caches its assets on the first visit when the browser permits service workers. The header reports Offline ready once the complete cache is confirmed.

The offline menu also assembles a separate HTML download, including fonts, the engine, course, credits and scripts. The file runs with network connections blocked by its content security policy. Storage is per browser and origin. Some browsers limit storage or local file opening on mobile.

## Build and verify

Deployment assets are checked in. From the repository root, use Node.js 24 and esbuild 0.25.11 to refresh generated files after an edit.

```sh
npm install --no-save --no-package-lock --ignore-scripts esbuild@0.25.11
node build-offline.mjs
node check.mjs
```

An optional output path passed to build-offline.mjs writes the standalone HTML outside the repository. The build produces dist/offline.json and dist/sw.js. The build also writes dist/engine-worker.js from the pinned vendor files. Downloads combine the offline template with the same two engine scripts used in the hosted app. The service worker verifies fixed asset hashes and caches only application files. It never handles game uploads. To recompute the stock example, run node seed.mjs before building. Engine output can vary with search conditions.

## Analysis

Game text, engine data and variations live in memory. The moves menu exports the current line as annotated PGN. User text is parsed as data. Imported games are limited to 512 KB, 600 plies per game, 150 games per archive. Only standard chess is supported. Variations and comments in PGN are skipped during review. FEN and EPD contain positions. A full review needs actual moves.

The engine uses one worker for both live and background analysis. The worker contains the entire WebAssembly engine so startup needs just one local script. An unresponsive worker, failed initialization or unsupported WebAssembly triggers the separate Stockfish 19 JavaScript build. If workers are unavailable, the JavaScript edition runs directly in the page with a shorter search budget. This last mode trades depth for responsiveness. The settings panel includes a manual JavaScript switch.

Live moves take priority. When changing positions, Chessroom stops the old search and discards all its output through the final bestmove message. Background reviews resume on the first position missing an evaluation. On a stalled search with usable results, the last evaluation is retained.

Scores are shown from White’s perspective. Review targets depths 9, 12 or 15 with a per-position time cap. Live targets 12, 16 or 20. Worker jobs use canonical positions and legal UCI moves. Review calculations use the score before and after a move and two candidate lines. Labels use Chessroom heuristics defined in dist/engine.js. The logistic score change estimates the effect of a move on the position.

## Credits

- Stockfish.js 19.0.2 lite single with embedded NNUE by Chris Bao. The JavaScript edition, the unmodified WebAssembly engine and its loader come from the official stockfish npm package. Stockfish and Stockfish.js are distributed under the GNU GPL v3 in dist/stockfish-license.txt. [Corresponding source and build instructions](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) and [release](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2).
- chess.js by Jeff Hlywa, under the license in dist/license.txt.
- Manrope, under the SIL Open Font License in dist/font.txt.
- Cburnett chess pieces under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
