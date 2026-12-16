import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';

import { resolvePhpunitTargets } from '../resolve-phpunit-targets.mjs';

function makeRepo() {
	const root = mkdtempSync( join( tmpdir(), 'phpunit-targets-' ) );
	mkdirSync( join( root, 'tests/phpunit/elementor/modules/atomic-widgets' ), { recursive: true } );
	mkdirSync( join( root, 'tests/phpunit/elementor/core/files' ), { recursive: true } );
	writeFileSync( join( root, 'tests/phpunit/elementor/modules/atomic-widgets/test-widget.php' ), '<?php' );
	return root;
}

test( 'FULL_RUN forces full mode', () => {
	const root = makeRepo();
	assert.deepEqual(
		resolvePhpunitTargets( [ 'modules/atomic-widgets/foo.php' ], true, root ),
		{ mode: 'full', test_paths: '' },
	);
	rmSync( root, { recursive: true, force: true } );
} );

test( 'high-impact paths force full mode', () => {
	const root = makeRepo();
	assert.deepEqual(
		resolvePhpunitTargets( [ 'includes/plugin.php' ], false, root ),
		{ mode: 'full', test_paths: '' },
	);
	rmSync( root, { recursive: true, force: true } );
} );

test( 'maps module changes to mirrored PHPUnit directory', () => {
	const root = makeRepo();
	const result = resolvePhpunitTargets( [ 'modules/atomic-widgets/widget.php' ], false, root );
	assert.equal( result.mode, 'scoped' );
	assert.equal( result.test_paths, 'tests/phpunit/elementor/modules/atomic-widgets' );
	rmSync( root, { recursive: true, force: true } );
} );

test( 'includes changed test files directly', () => {
	const root = makeRepo();
	const testFile = 'tests/phpunit/elementor/modules/atomic-widgets/test-widget.php';
	const result = resolvePhpunitTargets( [ testFile ], false, root );
	assert.equal( result.mode, 'scoped' );
	assert.equal( result.test_paths, testFile );
	rmSync( root, { recursive: true, force: true } );
} );

test( 'unmatched php file falls back to full', () => {
	const root = makeRepo();
	const result = resolvePhpunitTargets( [ 'random/unmapped.php' ], false, root );
	assert.deepEqual( result, { mode: 'full', test_paths: '' } );
	rmSync( root, { recursive: true, force: true } );
} );