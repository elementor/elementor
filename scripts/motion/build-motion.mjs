#!/usr/bin/env node

import { existsSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { build } from 'vite-plus';

const ROOT = resolve( dirname( fileURLToPath( import.meta.url ) ), '../..' );
const ENTRIES_DIR = join( ROOT, 'scripts/motion/entries' );
const OUTPUT_DIR = join( ROOT, 'assets/lib/motion' );
const MOTION_PACKAGE_JSON = join( ROOT, 'node_modules/motion/package.json' );
const GLOBAL_NAME = 'Motion';
const BUILD_TARGET = 'es2015';
const OBSOLETE_BUNDLE_FILES = [ 'motion.js', 'motion.min.js' ];

export const MOTION_BUILDS = [
	{ name: 'motion-presets', entry: 'presets.js' },
	{ name: 'motion-code-effects', entry: 'code-effects.js' },
	{ name: 'motion-code-effects-drag', entry: 'code-effects-drag.js' },
];

const INPUT_FILES = [
	fileURLToPath( import.meta.url ),
	...MOTION_BUILDS.map( ( { entry } ) => join( ENTRIES_DIR, entry ) ),
	MOTION_PACKAGE_JSON,
];

function bundlePath( name, minify ) {
	const suffix = minify ? '.min' : '';

	return join( OUTPUT_DIR, `${ name }${ suffix }.js` );
}

function outputFiles() {
	return MOTION_BUILDS.flatMap( ( { name } ) => [ bundlePath( name, false ), bundlePath( name, true ) ] );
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

function removeObsoleteBundles() {
	for ( const fileName of OBSOLETE_BUNDLE_FILES ) {
		rmSync( join( OUTPUT_DIR, fileName ), { force: true } );
	}
}

function buildVariant( { name, entry }, minify ) {
	return build( {
		configFile: false,
		logLevel: 'warn',
		build: {
			emptyOutDir: false,
			outDir: OUTPUT_DIR,
			minify,
			target: BUILD_TARGET,
			lib: {
				entry: join( ENTRIES_DIR, entry ),
				name: GLOBAL_NAME,
				formats: [ 'umd' ],
				fileName: () => `${ name }${ minify ? '.min' : '' }.js`,
			},
		},
	} );
}

export async function buildMotion() {
	removeObsoleteBundles();

	const startedAt = Date.now();

	for ( const motionBuild of MOTION_BUILDS ) {
		await buildVariant( motionBuild, false );
		await buildVariant( motionBuild, true );
	}

	console.log( `[vite:motion] ${ MOTION_BUILDS.length } bundles in ${ Date.now() - startedAt }ms` );
}

export async function ensureMotionBundles() {
	removeObsoleteBundles();

	if ( motionBundlesAreCurrent() ) {
		return;
	}

	await buildMotion();
}

function isExecutedDirectly() {
	return process.argv[ 1 ] && import.meta.url === pathToFileURL( process.argv[ 1 ] ).href;
}

if ( isExecutedDirectly() ) {
	const run = process.argv.includes( '--if-needed' ) ? ensureMotionBundles : buildMotion;

	run().catch( ( error ) => {
		console.error( error );
		process.exit( 1 );
	} );
}
