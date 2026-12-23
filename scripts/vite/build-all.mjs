#!/usr/bin/env node

import { pathToFileURL } from 'node:url';

import { assemblePlugin } from './assemble-plugin.mjs';
import { buildPackages } from './build-packages.mjs';
import { buildScripts } from './build-scripts.mjs';
import { buildStyles } from './build-styles.mjs';
import { ensureFontAwesome7Catalog, verifyFontAwesome7Catalog } from './shared/font-awesome-7-catalog.mjs';
import { BUILD_DIR } from './shared/paths.mjs';

/**
 * Produces every asset, then assembles the distributable plugin tree.
 *
 * Two steps of the Grunt `build` task have no counterpart here. `usebanner` targeted the same files
 * that `scripts` and `styles` were writing in the same concurrent block, so its output was always
 * overwritten and no shipped file has ever carried the banner. `checktextdomain` duplicated the
 * `WordPress.WP.I18n` sniff that `ruleset.xml` already configures with the same text domain, and the
 * test environment setup script had been skipping it for years to avoid its warnings.
 */
export async function buildAll( { minifiedOnly = false } = {} ) {
	await buildStyles( {} );
	await buildScripts( { targets: [ 'base', 'frontend' ], watch: false, devOnly: false, prodOnly: minifiedOnly, clean: true } );
	await buildPackages( { prodOnly: minifiedOnly } );

	ensureFontAwesome7Catalog();
	assemblePlugin( { minifiedOnly } );
	verifyFontAwesome7Catalog( BUILD_DIR );
}

if ( import.meta.url === pathToFileURL( process.argv[ 1 ] ).href ) {
	const minifiedOnly = process.argv.includes( '--minified-only' ) || 'true' === process.env.ELEMENTOR_MINIFIED_ONLY;

	buildAll( { minifiedOnly } ).catch( ( error ) => {
		console.error( error );
		process.exit( 1 );
	} );
}
