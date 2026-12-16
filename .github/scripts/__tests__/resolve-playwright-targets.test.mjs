import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';

import { resolvePlaywrightTargets } from '../resolve-playwright-targets.mjs';

function makeRepo() {
	const root = mkdtempSync( join( tmpdir(), 'playwright-targets-' ) );
	mkdirSync( join( root, 'tests/playwright/sanity/modules/notes' ), { recursive: true } );
	mkdirSync( join( root, 'tests/playwright/sanity/modules/v4-tests/global-classes' ), { recursive: true } );
	mkdirSync( join( root, '.github' ), { recursive: true } );
	writeFileSync(
		join( root, '.github/playwright-impact-map.json' ),
		JSON.stringify( {
			'packages/packages/core/editor-global-classes': 'tests/playwright/sanity/modules/v4-tests/global-classes',
		} ),
	);
	writeFileSync( join( root, 'tests/playwright/sanity/modules/notes/notes.test.ts' ), 'export {}' );
	return root;
}

test( 'FULL_RUN forces full mode', () => {
	const root = makeRepo();
	const packageMap = JSON.parse( readFileSync( join( root, '.github/playwright-impact-map.json' ), 'utf8' ) );
	assert.deepEqual(
		resolvePlaywrightTargets( [ 'modules/notes/foo.php' ], true, root, packageMap ),
		{ mode: 'full', test_paths: '' },
	);
	rmSync( root, { recursive: true, force: true } );
} );

test( 'high-impact paths force full mode', () => {
	const root = makeRepo();
	const packageMap = JSON.parse( readFileSync( join( root, '.github/playwright-impact-map.json' ), 'utf8' ) );
	assert.deepEqual(
		resolvePlaywrightTargets( [ 'includes/plugin.php' ], false, root, packageMap ),
		{ mode: 'full', test_paths: '' },
	);
	rmSync( root, { recursive: true, force: true } );
} );

test( 'maps module directory mirror', () => {
	const root = makeRepo();
	const packageMap = JSON.parse( readFileSync( join( root, '.github/playwright-impact-map.json' ), 'utf8' ) );
	const result = resolvePlaywrightTargets( [ 'modules/notes/widget.php' ], false, root, packageMap );
	assert.equal( result.mode, 'scoped' );
	assert.equal( result.test_paths, 'tests/playwright/sanity/modules/notes' );
	rmSync( root, { recursive: true, force: true } );
} );

test( 'maps package changes via impact map', () => {
	const root = makeRepo();
	const packageMap = JSON.parse( readFileSync( join( root, '.github/playwright-impact-map.json' ), 'utf8' ) );
	const result = resolvePlaywrightTargets(
		[ 'packages/packages/core/editor-global-classes/src/foo.ts' ],
		false,
		root,
		packageMap,
	);
	assert.equal( result.mode, 'scoped' );
	assert.equal( result.test_paths, 'tests/playwright/sanity/modules/v4-tests/global-classes' );
	rmSync( root, { recursive: true, force: true } );
} );

test( 'includes direct playwright test file changes', () => {
	const root = makeRepo();
	const packageMap = JSON.parse( readFileSync( join( root, '.github/playwright-impact-map.json' ), 'utf8' ) );
	const file = 'tests/playwright/sanity/modules/notes/notes.test.ts';
	const result = resolvePlaywrightTargets( [ file ], false, root, packageMap );
	assert.equal( result.mode, 'scoped' );
	assert.equal( result.test_paths, file );
	rmSync( root, { recursive: true, force: true } );
} );