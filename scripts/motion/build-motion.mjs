#!/usr/bin/env node

import { existsSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { build as viteBuild } from 'vite-plus';

import { createEntryConfig } from '../vite/create-config.mjs';
import { resolveModes } from '../vite/shared/build-modes.mjs';
import { withProductionSuffix } from '../vite/shared/entries.mjs';
import { ASSETS_JS } from '../vite/shared/paths.mjs';

const ROOT = resolve( dirname( fileURLToPath( import.meta.url ) ), '../..' );
const MOTION_PACKAGE_JSON = join( ROOT, 'node_modules/motion/package.json' );
const MOTION_ENTRIES = {
	'motion-presets': 'scripts/motion/entries/presets.js',
	'motion-code-effects': 'scripts/motion/entries/code-effects.js',
	'motion-code-effects-drag': 'scripts/motion/entries/code-effects-drag.js',
};

const INPUT_FILES = [
	fileURLToPath( import.meta.url ),
	...Object.values( MOTION_ENTRIES ).map( ( entry ) => join( ROOT, entry ) ),
	MOTION_PACKAGE_JSON,
];

function outputFiles( modes ) {
	return Object.keys( MOTION_ENTRIES ).flatMap( ( entryName ) => modes.map( ( isProduction ) =>
		join( ASSETS_JS, `${ isProduction ? withProductionSuffix( entryName ) : entryName }.js` ),
	) );
}

function latestMtime( filePaths ) {
	return filePaths.reduce( ( latest, filePath ) => {
		if ( ! existsSync( filePath ) ) {
			return latest;
		}

		return Math.max( latest, statSync( filePath ).mtimeMs );
	}, 0 );
}

function motionBundlesAreCurrent( modes ) {
	const outputs = outputFiles( modes );

	if ( ! existsSync( MOTION_PACKAGE_JSON ) || outputs.some( ( filePath ) => ! existsSync( filePath ) ) ) {
		return false;
	}

	const oldestOutput = Math.min( ...outputs.map( ( filePath ) => statSync( filePath ).mtimeMs ) );

	return oldestOutput >= latestMtime( INPUT_FILES );
}

export async function buildMotionEntries( { devOnly = false, prodOnly = false, ifNeeded = true } = {} ) {
	const modes = resolveModes( { devOnly, prodOnly } );

	if ( ifNeeded && motionBundlesAreCurrent( modes ) ) {
		return;
	}

	const startedAt = Date.now();

	for ( const [ entryName, entry ] of Object.entries( MOTION_ENTRIES ) ) {
		for ( const isProduction of modes ) {
			await viteBuild( createEntryConfig( { entryName, entry, isProduction } ) );
		}
	}

	console.log( `[vite:motion] ${ Object.keys( MOTION_ENTRIES ).length } bundles in ${ Date.now() - startedAt }ms` );
}

function isExecutedDirectly() {
	return process.argv[ 1 ] && import.meta.url === pathToFileURL( process.argv[ 1 ] ).href;
}

if ( isExecutedDirectly() ) {
	buildMotionEntries( {
		devOnly: process.argv.includes( '--dev' ),
		prodOnly: process.argv.includes( '--prod' ),
		ifNeeded: process.argv.includes( '--if-needed' ),
	} ).catch( ( error ) => {
		console.error( error );
		process.exit( 1 );
	} );
}
