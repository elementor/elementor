#!/usr/bin/env node

import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'vite-plus';

const ROOT = resolve( dirname( fileURLToPath( import.meta.url ) ), '../..' );
const ENTRIES_DIR = join( ROOT, 'scripts/motion/entries' );
const OUTPUT_DIR = join( ROOT, 'assets/lib/motion' );
const GLOBAL_NAME = 'Motion';
const BUILD_TARGET = 'es2015';

export const MOTION_BUILDS = [
	{ name: 'motion-presets', entry: 'presets.js' },
	{ name: 'motion-code-effects', entry: 'code-effects.js' },
	{ name: 'motion-code-effects-drag', entry: 'code-effects-drag.js' },
];

function buildVariant( { name, entry }, minify ) {
	const suffix = minify ? '.min' : '';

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
				fileName: () => `${ name }${ suffix }.js`,
			},
		},
	} );
}

export async function buildMotion() {
	for ( const motionBuild of MOTION_BUILDS ) {
		await buildVariant( motionBuild, false );
		await buildVariant( motionBuild, true );
	}
}

buildMotion().catch( ( error ) => {
	console.error( error );
	process.exit( 1 );
} );
