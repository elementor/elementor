import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolvePrCiScope } from '../resolve-pr-ci-scope.mjs';

const MAX_SCOPED_PR_CHANGED_FILES = 200;

describe( 'resolvePrCiScope', () => {
	it( 'sets full_run for non-PR events', () => {
		// Arrange
		const input = {
			allCount: 1,
			eventName: 'push',
			fullRunTriggers: false,
			jsSourcesFiles: [],
			nodeTestsChanged: false,
			phpOnlyFiles: [],
			twigChanged: false,
		};

		// Act
		const scope = resolvePrCiScope( input );

		// Assert
		assert.equal( scope.fullRun, true );
	} );

	it( 'sets full_run when changed file count exceeds the scoped limit', () => {
		// Arrange
		const input = {
			allCount: MAX_SCOPED_PR_CHANGED_FILES + 1,
			eventName: 'pull_request',
			fullRunTriggers: false,
			jsSourcesFiles: [],
			nodeTestsChanged: false,
			phpOnlyFiles: [],
			twigChanged: false,
		};

		// Act
		const scope = resolvePrCiScope( input );

		// Assert
		assert.equal( scope.fullRun, true );
	} );

	it( 'sets full_run when tooling trigger paths changed', () => {
		// Arrange
		const input = {
			allCount: 3,
			eventName: 'pull_request',
			fullRunTriggers: true,
			jsSourcesFiles: [],
			nodeTestsChanged: false,
			phpOnlyFiles: [],
			twigChanged: false,
		};

		// Act
		const scope = resolvePrCiScope( input );

		// Assert
		assert.equal( scope.fullRun, true );
	} );

	it( 'skips jsQunit for configured path prefixes', () => {
		// Arrange
		const input = {
			allCount: 1,
			eventName: 'pull_request',
			fullRunTriggers: false,
			jsSourcesFiles: [
				'packages/foo/bar.ts',
				'scripts/vite/foo.js',
				'tests/playwright/foo.ts',
			],
			nodeTestsChanged: false,
			phpOnlyFiles: [],
			twigChanged: false,
		};

		// Act
		const scope = resolvePrCiScope( input );

		// Assert
		assert.equal( scope.jsQunit, false );
	} );

	it( 'enables jsQunit for root JS outside skip prefixes', () => {
		// Arrange
		const input = {
			allCount: 1,
			eventName: 'pull_request',
			fullRunTriggers: false,
			jsSourcesFiles: [ 'assets/js/editor.js' ],
			nodeTestsChanged: false,
			phpOnlyFiles: [],
			twigChanged: false,
		};

		// Act
		const scope = resolvePrCiScope( {
			...input,
			existsSync: () => true,
		} );

		// Assert
		assert.equal( scope.jsQunit, true );
	} );

	it( 'keeps deleted JS in Jest lists but omits them from linter lists', () => {
		// Arrange
		const deletedRoot = 'assets/js/removed.js';
		const deletedPackage = 'packages/core/removed.ts';
		const existingRoot = 'assets/js/kept.js';
		const existsSync = ( file ) => file !== deletedRoot && file !== deletedPackage;

		// Act
		const scope = resolvePrCiScope( {
			allCount: 4,
			eventName: 'pull_request',
			existsSync,
			fullRunTriggers: false,
			jsSourcesFiles: [ deletedRoot, deletedPackage, existingRoot ],
			nodeTestsChanged: false,
			phpOnlyFiles: [],
			twigChanged: false,
		} );

		// Assert
		assert.deepEqual( scope.jsRootFiles, [ existingRoot ] );
		assert.deepEqual( scope.jsPackagesFiles, [] );
		assert.deepEqual( scope.jestRootFiles, [ deletedRoot, existingRoot ] );
		assert.deepEqual( scope.jestPackagesFiles, [ deletedPackage ] );
		assert.equal( scope.hasJsRoot, true );
	} );

	it( 'reflects PHP and Twig flags', () => {
		// Arrange
		const phpPath = 'includes/foo.php';
		const existsSync = ( file ) => file === phpPath;

		// Act
		const scope = resolvePrCiScope( {
			allCount: 2,
			eventName: 'pull_request',
			existsSync,
			fullRunTriggers: false,
			jsSourcesFiles: [],
			nodeTestsChanged: true,
			phpOnlyFiles: [ phpPath, 'removed.php', 'readme.md' ],
			twigChanged: true,
		} );

		// Assert
		assert.deepEqual( scope.phpFiles, [ phpPath ] );
		assert.equal( scope.twigChanged, true );
		assert.equal( scope.hasNodeTests, true );
	} );
} );