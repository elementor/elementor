import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { resolvePhpunitTargets } from '../resolve-phpunit-targets.mjs';

const REPO_ROOT = '/repo';

function createExistsSync( existingPaths ) {
	const normalized = new Set( existingPaths.map( ( file ) => file.replace( /\\/g, '/' ) ) );
	return ( target ) => {
		const relative = target.startsWith( REPO_ROOT )
			? target.slice( REPO_ROOT.length + 1 )
			: target;
		return normalized.has( relative.replace( /\\/g, '/' ) );
	};
}

describe( 'resolvePhpunitTargets', () => {
	test( 'returns full run when phpunit.xml changes', () => {
		// Arrange
		const changedFiles = [ 'phpunit.xml' ];
		const existsSync = createExistsSync( [] );

		// Act
		const result = resolvePhpunitTargets( changedFiles, {
			existsSync,
			repoRoot: REPO_ROOT,
		} );

		// Assert
		assert.deepEqual( result, { fullRun: true, paths: [] } );
	} );

	test( 'returns full run when composer lock changes', () => {
		// Arrange
		const changedFiles = [ 'composer.lock' ];

		// Act
		const result = resolvePhpunitTargets( changedFiles, {
			existsSync: createExistsSync( [] ),
			repoRoot: REPO_ROOT,
		} );

		// Assert
		assert.deepEqual( result, { fullRun: true, paths: [] } );
	} );

	test( 'includes an existing direct test file', () => {
		// Arrange
		const testPath = 'tests/phpunit/elementor/modules/foo/test-bar.php';
		const changedFiles = [ testPath ];
		const existsSync = createExistsSync( [ testPath ] );

		// Act
		const result = resolvePhpunitTargets( changedFiles, {
			existsSync,
			repoRoot: REPO_ROOT,
		} );

		// Assert
		assert.deepEqual( result, { fullRun: false, paths: [ testPath ] } );
	} );

	test( 'maps a module source file to its matching test file', () => {
		// Arrange
		const sourceFile = 'modules/foo/bar.php';
		const testPath = 'tests/phpunit/elementor/modules/foo/test-bar.php';
		const changedFiles = [ sourceFile ];
		const existsSync = createExistsSync( [ sourceFile, testPath ] );

		// Act
		const result = resolvePhpunitTargets( changedFiles, {
			existsSync,
			repoRoot: REPO_ROOT,
		} );

		// Assert
		assert.deepEqual( result, { fullRun: false, paths: [ testPath ] } );
	} );

	test( 'walks up module directories to find the nearest test file', () => {
		// Arrange
		const sourceFile = 'modules/foo/bar/baz.php';
		const testPath = 'tests/phpunit/elementor/modules/foo/test-baz.php';
		const changedFiles = [ sourceFile ];
		const existsSync = createExistsSync( [ sourceFile, testPath ] );

		// Act
		const result = resolvePhpunitTargets( changedFiles, {
			existsSync,
			repoRoot: REPO_ROOT,
		} );

		// Assert
		assert.deepEqual( result, { fullRun: false, paths: [ testPath ] } );
	} );

	test( 'returns full run when no mapped test file exists for a source file', () => {
		// Arrange
		const sourceFile = 'modules/unknown/feature.php';
		const changedFiles = [ sourceFile ];
		const existsSync = createExistsSync( [ sourceFile ] );

		// Act
		const result = resolvePhpunitTargets( changedFiles, {
			existsSync,
			repoRoot: REPO_ROOT,
		} );

		// Assert
		assert.deepEqual( result, { fullRun: true, paths: [] } );
	} );

	test( 'uses the nearest existing directory when a test file was deleted', () => {
		// Arrange
		const deletedTest = 'tests/phpunit/elementor/modules/foo/test-bar.php';
		const parentDir = 'tests/phpunit/elementor/modules/foo';
		const changedFiles = [ deletedTest ];
		const existsSync = createExistsSync( [ parentDir ] );

		// Act
		const result = resolvePhpunitTargets( changedFiles, {
			existsSync,
			repoRoot: REPO_ROOT,
		} );

		// Assert
		assert.deepEqual( result, { fullRun: false, paths: [ parentDir ] } );
	} );

	test( 'collapses nested resolved paths', () => {
		// Arrange
		const parentDir = 'tests/phpunit/elementor/modules/foo';
		const deletedParentTest = `${ parentDir }/test-a.php`;
		const deletedNestedTest = `${ parentDir }/bar/test-b.php`;
		const changedFiles = [ deletedParentTest, deletedNestedTest ];
		const existsSync = createExistsSync( [ parentDir ] );

		// Act
		const result = resolvePhpunitTargets( changedFiles, {
			existsSync,
			repoRoot: REPO_ROOT,
		} );

		// Assert
		assert.deepEqual( result, {
			fullRun: false,
			paths: [ parentDir ],
		} );
	} );

	test( 'returns empty scoped result when no php or test files match', () => {
		// Arrange
		const changedFiles = [ 'assets/css/foo.css', 'readme.txt' ];

		// Act
		const result = resolvePhpunitTargets( changedFiles, {
			existsSync: createExistsSync( [] ),
			repoRoot: REPO_ROOT,
		} );

		// Assert
		assert.deepEqual( result, { fullRun: false, paths: [] } );
	} );

	test( 'returns full run for unmapped PHP files outside source areas', () => {
		// Arrange
		const changedFiles = [ 'license/third-party/foo.php' ];
		const existsSync = createExistsSync( changedFiles );

		// Act
		const result = resolvePhpunitTargets( changedFiles, {
			existsSync,
			repoRoot: REPO_ROOT,
		} );

		// Assert
		assert.deepEqual( result, { fullRun: true, paths: [] } );
	} );

	test( 'resolves elementor phpunit helper files to the nearest test directory', () => {
		// Arrange
		const helperFile = 'tests/phpunit/elementor/modules/foo/support-helper.php';
		const parentDir = 'tests/phpunit/elementor/modules/foo';
		const changedFiles = [ helperFile ];
		const existsSync = createExistsSync( [ parentDir ] );

		// Act
		const result = resolvePhpunitTargets( changedFiles, {
			existsSync,
			repoRoot: REPO_ROOT,
		} );

		// Assert
		assert.deepEqual( result, { fullRun: false, paths: [ parentDir ] } );
	} );

	test( 'maps core source files under tests/phpunit/elementor/core', () => {
		// Arrange
		const sourceFile = 'core/files/uploads.php';
		const testPath = 'tests/phpunit/elementor/core/files/test-uploads.php';
		const changedFiles = [ sourceFile ];
		const existsSync = createExistsSync( [ sourceFile, testPath ] );

		// Act
		const result = resolvePhpunitTargets( changedFiles, {
			existsSync,
			repoRoot: REPO_ROOT,
		} );

		// Assert
		assert.deepEqual( result, { fullRun: false, paths: [ testPath ] } );
	} );
} );