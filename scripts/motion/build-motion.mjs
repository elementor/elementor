#!/usr/bin/env node

import { existsSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { build as viteBuild } from 'vite-plus';

import { createEntryConfig } from '../vite/create-config.mjs';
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

function outputFiles() {
	return Object.keys( MOTION_ENTRIES ).flatMap( ( entryName ) => [
		join( ASSETS_JS, `${ entryName }.js` ),
		join( ASSETS_JS, `${ withProductionSuffix( entryName ) }.js` ),
	] );
}

function latestMtime( filePaths ) {
	return filePaths.reduce( ( latest, filePath ) => {
		if ( ! existsSync( filePath ) ) {
			return latest;
		}

		return Math.max( latest, statSync( filePath ).mtimeMs );
	}, 0 );
}

function motionBundlesAreCurrent() {
	const outputs = outputFiles();

	if ( ! existsSync( MOTION_PACKAGE_JSON ) || outputs.some( ( filePath ) => ! existsSync( filePath ) ) ) {
		return false;
	}

	const oldestOutput = Math.min( ...outputs.map( ( filePath ) => statSync( filePath ).mtimeMs ) );

	return oldestOutput >= latestMtime( INPUT_FILES );
}

export async function buildMotionEntries() {
	const startedAt = Date.now();

	for ( const [ entryName, entry ] of Object.entries( MOTION_ENTRIES ) ) {
		await viteBuild( createEntryConfig( {
			entryName,
			entry,
			isProduction: false,
		} ) );
		await viteBuild( createEntryConfig( {
			entryName,
			entry,
			isProduction: true,
		} ) );
	}

	console.log( `[vite:motion] ${ Object.keys( MOTION_ENTRIES ).length } bundles in ${ Date.now() - startedAt }ms` );
}

function isExecutedDirectly() {
	return process.argv[ 1 ] && import.meta.url === pathToFileURL( process.argv[ 1 ] ).href;
}

if ( isExecutedDirectly() ) {
	const run = process.argv.includes( '--if-needed' ) && motionBundlesAreCurrent()
		? () => Promise.resolve()
		: buildMotionEntries;

	run().catch( ( error ) => {
		console.error( error );
		process.exit( 1 );
	} );
}
