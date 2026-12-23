#!/usr/bin/env node

import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { build as viteBuild } from 'vite-plus';

import { buildMotionEntries } from '../motion/build-motion.mjs';
import { createChunkConfig, createEntryConfig, CHUNKS_OUTPUT_DIR } from './create-config.mjs';
import { resolveModes } from './shared/build-modes.mjs';
import { generateEiconsFile } from './shared/eicons.mjs';
import { BASE_ENTRIES, FRONTEND_ENTRIES, QUNIT_ENTRIES } from './shared/entries.mjs';
import { ASSETS_JS } from './shared/paths.mjs';
import {
	copyElementorOneLocales,
	verifyElementorOneLocaleAssets,
} from './shared/elementor-one-locales.mjs';
import {
	verifyEditorOneTopBarLocaleLoading,
	verifyNoUnresolvedImports,
	verifySelfPublishedGlobals,
} from './shared/verify-bundles.mjs';

/**
 * The Webpack runtime chunk has no equivalent once every entry is self-contained, but the
 * `elementor-webpack-runtime` script handle is still registered in PHP and depended on by
 * `elementor-frontend-modules`, so a no-op file keeps the enqueue graph resolvable.
 */
const RUNTIME_PLACEHOLDER_NAMES = [ 'webpack.runtime.js', 'webpack.runtime.min.js' ];
const RUNTIME_PLACEHOLDER_SOURCE = '/* Elementor bundles are self-contained; this file exists for the elementor-webpack-runtime handle. */\n';

const MOTION_TARGETS = [ 'base', 'frontend' ];

const TARGETS = {
	base: { entries: BASE_ENTRIES, emitStrings: true },
	frontend: { entries: FRONTEND_ENTRIES, emitStrings: false, isFrontend: true },
	qunit: { entries: QUNIT_ENTRIES, emitStrings: false },
};

function parseArgs( argv ) {
	const requested = argv.filter( ( arg ) => ! arg.startsWith( '--' ) );

	return {
		watch: argv.includes( '--watch' ),
		devOnly: argv.includes( '--dev' ) || argv.includes( '--watch' ),
		prodOnly: argv.includes( '--prod' ),
		clean: ! argv.includes( '--no-clean' ),
		targets: requested.length ? requested : [ 'base', 'frontend' ],
	};
}

/**
 * `assets/js` is generated output and is not in the repository, so on a clean checkout it does not
 * exist yet. Only the bundles at the top level are removed; the `packages/` subdirectory is owned by
 * the packages build.
 */
function cleanBundleOutput() {
	mkdirSync( ASSETS_JS, { recursive: true } );

	for ( const fileName of readdirSync( ASSETS_JS ) ) {
		const fullPath = join( ASSETS_JS, fileName );

		if ( statSync( fullPath ).isFile() ) {
			rmSync( fullPath, { force: true } );
		}
	}
}

function writeRuntimePlaceholders( { prodOnly = false } = {} ) {
	mkdirSync( ASSETS_JS, { recursive: true } );

	const names = prodOnly
		? RUNTIME_PLACEHOLDER_NAMES.filter( ( fileName ) => fileName.endsWith( '.min.js' ) )
		: RUNTIME_PLACEHOLDER_NAMES;

	for ( const fileName of names ) {
		writeFileSync( join( ASSETS_JS, fileName ), RUNTIME_PLACEHOLDER_SOURCE );
	}
}

/**
 * The `frontend` entry (not the target of the same name; see FRONTEND_ENTRIES) is the one that
 * uses `import()` to lazy-load per-widget handlers. Every chunk it discovers is built after the
 * entry itself and lands in `assets/js/chunks/` for `utils/chunk-loader.js` to fetch on demand.
 */
const CHUNKED_ENTRY_NAME = 'frontend';

function cleanChunksOutput() {
	mkdirSync( CHUNKS_OUTPUT_DIR, { recursive: true } );

	for ( const fileName of readdirSync( CHUNKS_OUTPUT_DIR ) ) {
		rmSync( join( CHUNKS_OUTPUT_DIR, fileName ), { force: true } );
	}
}

/**
 * In watch mode `viteBuild` resolves as soon as the watcher exists, before the first bundle has run.
 * The chunk list is only filled by the transform hook during that bundle, so the chunked entry has
 * to be awaited or the chunk pass sees an empty map and `assets/js/chunks/` is never written.
 *
 * Chunks discovered by a later rebuild (a newly added `import()`) still need a restart, because the
 * per-chunk watchers are created once, here.
 */
function waitForFirstBundle( watcher ) {
	return new Promise( ( resolve ) => {
		watcher.on( 'event', ( event ) => {
			if ( 'END' === event.code || 'ERROR' === event.code ) {
				resolve();
			}
		} );
	} );
}

async function buildFrontendChunks( { chunks, isProduction, watch } ) {
	const watchers = [];

	for ( const [ chunkName, entryPath ] of chunks ) {
		const result = await viteBuild( createChunkConfig( { chunkName, entryPath, isProduction, watch } ) );

		if ( watch ) {
			watchers.push( result );
		}
	}

	return watchers;
}

async function buildTarget( targetName, { isProduction, watch } ) {
	const target = TARGETS[ targetName ];

	if ( ! target ) {
		throw new Error( `Unknown build target "${ targetName }". Expected one of: ${ Object.keys( TARGETS ).join( ', ' ) }` );
	}

	const watchers = [];
	const entryNames = Object.keys( target.entries );
	const startedAt = Date.now();
	const chunks = new Map();

	for ( const entryName of entryNames ) {
		const isChunkedEntry = Boolean( target.isFrontend ) && entryName === CHUNKED_ENTRY_NAME;
		const result = await viteBuild( createEntryConfig( {
			entryName,
			entry: target.entries[ entryName ],
			isProduction,
			watch,
			emitStrings: target.emitStrings && isProduction,
			isFrontend: Boolean( target.isFrontend ),
			chunkEntries: isChunkedEntry ? chunks : null,
		} ) );

		if ( watch ) {
			watchers.push( result );

			if ( isChunkedEntry ) {
				await waitForFirstBundle( result );
			}
		}
	}

	const mode = isProduction ? 'production' : 'development';
	console.log( `[vite:scripts] ${ targetName } (${ mode }): ${ entryNames.length } entries in ${ Date.now() - startedAt }ms` );

	if ( chunks.size ) {
		const chunkStart = Date.now();
		const chunkWatchers = await buildFrontendChunks( { chunks, isProduction, watch } );

		watchers.push( ...chunkWatchers );
		console.log( `[vite:scripts] ${ targetName } (${ mode }): ${ chunks.size } chunks in ${ Date.now() - chunkStart }ms` );
	}

	return watchers;
}

export async function buildScripts( { targets, watch, devOnly, prodOnly, clean } ) {
	if ( clean && ! watch ) {
		cleanBundleOutput();
		cleanChunksOutput();
	}

	// The frontend entries import the generated icon module, so it has to exist before bundling.
	generateEiconsFile();
	copyElementorOneLocales();

	if ( targets.some( ( targetName ) => MOTION_TARGETS.includes( targetName ) ) ) {
		await buildMotionEntries( { devOnly, prodOnly } );
	}

	const watchers = [];
	const modes = resolveModes( { devOnly, prodOnly } );

	for ( const targetName of targets ) {
		for ( const isProduction of modes ) {
			watchers.push( ...await buildTarget( targetName, { isProduction, watch } ) );
		}
	}

	writeRuntimePlaceholders( { prodOnly } );

	if ( ! watch ) {
		verifyElementorOneLocaleAssets();
		verifyNoUnresolvedImports();
		verifyEditorOneTopBarLocaleLoading();
		verifySelfPublishedGlobals();
		return;
	}

	console.log( `[vite:scripts] Watching ${ watchers.length } bundles. Press Ctrl+C to stop.` );

	const stop = () => {
		for ( const watcher of watchers ) {
			watcher?.close?.();
		}
		process.exit( 0 );
	};

	process.on( 'SIGINT', stop );
	process.on( 'SIGTERM', stop );
}

if ( import.meta.url === pathToFileURL( process.argv[ 1 ] ).href ) {
	buildScripts( parseArgs( process.argv.slice( 2 ) ) ).catch( ( error ) => {
		console.error( error );
		process.exit( 1 );
	} );
}
