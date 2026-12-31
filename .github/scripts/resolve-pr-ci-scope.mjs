import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const JS_EXTENSION_PATTERN = /\.(js|jsx|ts|tsx)$/i;
const MAX_SCOPED_PR_CHANGED_FILES = 200;

const JS_QUNIT_SKIP_PREFIXES = [
	'packages/',
	'scripts/vite/',
	'tests/elements-regression/',
	'tests/playwright/',
];

function splitJsSourcesByRoot( jsSourcesFiles ) {
	const jestRootFiles = [];
	const jestPackagesFiles = [];

	for ( const file of jsSourcesFiles ) {
		if ( file.startsWith( 'packages/' ) ) {
			jestPackagesFiles.push( file );
		} else {
			jestRootFiles.push( file );
		}
	}

	return { jestPackagesFiles, jestRootFiles };
}

export function resolvePrCiScope( {
	allCount,
	eventName,
	existsSync = fs.existsSync.bind( fs ),
	fullRunTriggers,
	jsSourcesFiles,
	nodeTestsChanged,
	phpOnlyFiles,
	twigChanged,
} ) {
	const fullRun =
		eventName !== 'pull_request' ||
		fullRunTriggers === true ||
		allCount > MAX_SCOPED_PR_CHANGED_FILES;

	const { jestPackagesFiles, jestRootFiles } = splitJsSourcesByRoot( jsSourcesFiles );

	const existingJsFiles = jsSourcesFiles.filter( ( file ) => existsSync( file ) );
	const jsRootFiles = existingJsFiles.filter( ( file ) => ! file.startsWith( 'packages/' ) );
	const jsPackagesFiles = existingJsFiles.filter( ( file ) => file.startsWith( 'packages/' ) );

	const jsQunit = jestRootFiles.some( ( file ) => {
		if ( ! JS_EXTENSION_PATTERN.test( file ) ) {
			return false;
		}
		return ! JS_QUNIT_SKIP_PREFIXES.some( ( prefix ) => file.startsWith( prefix ) );
	} );

	const phpFiles = phpOnlyFiles.filter(
		( file ) => file.endsWith( '.php' ) && existsSync( file ),
	);

	return {
		fullRun,
		hasJsPackages: jestPackagesFiles.length > 0,
		hasJsRoot: jestRootFiles.length > 0,
		hasNodeTests: nodeTestsChanged === true,
		jestPackagesFiles: fullRun ? [] : jestPackagesFiles,
		jestRootFiles: fullRun ? [] : jestRootFiles,
		jsPackagesFiles: fullRun ? [] : jsPackagesFiles,
		jsQunit,
		jsRootFiles: fullRun ? [] : jsRootFiles,
		phpFiles: fullRun ? [] : phpFiles,
		twigChanged: twigChanged === true,
	};
}

function parseJsonArray( value ) {
	if ( ! value || value === '[]' ) {
		return [];
	}
	return JSON.parse( value );
}

function writeGithubOutput( key, value ) {
	const outputPath = process.env.GITHUB_OUTPUT;
	if ( ! outputPath ) {
		throw new Error( 'GITHUB_OUTPUT is not set' );
	}
	const delimiter = value.includes( '\n' ) ? `\n${ key }<<EOF\n` : '';
	if ( delimiter ) {
		fs.appendFileSync( outputPath, `${ key }<<EOF\n${ value }\nEOF\n` );
		return;
	}
	fs.appendFileSync( outputPath, `${ key }=${ value }\n` );
}

function runCli() {
	const scope = resolvePrCiScope( {
		allCount: Number.parseInt( process.env.ALL_COUNT ?? '0', 10 ),
		eventName: process.env.GITHUB_EVENT_NAME ?? '',
		fullRunTriggers: process.env.FULL_RUN_TRIGGERS === 'true',
		jsSourcesFiles: parseJsonArray( process.env.JS_SOURCES_FILES ),
		nodeTestsChanged: process.env.NODE_TESTS_CHANGED === 'true',
		phpOnlyFiles: parseJsonArray( process.env.PHP_ONLY_FILES ),
		twigChanged: process.env.TWIG_CHANGED === 'true',
	} );

	writeGithubOutput( 'base_sha', process.env.BASE_SHA ?? '' );
	writeGithubOutput( 'full_run', String( scope.fullRun ) );
	writeGithubOutput( 'jest_packages_files', JSON.stringify( scope.jestPackagesFiles ) );
	writeGithubOutput( 'jest_root_files', JSON.stringify( scope.jestRootFiles ) );
	writeGithubOutput( 'js_packages_files', JSON.stringify( scope.jsPackagesFiles ) );
	writeGithubOutput( 'js_root_files', JSON.stringify( scope.jsRootFiles ) );
	writeGithubOutput( 'has_js_root', String( scope.hasJsRoot ) );
	writeGithubOutput( 'has_js_packages', String( scope.hasJsPackages ) );
	writeGithubOutput( 'js_qunit', String( scope.jsQunit ) );
	writeGithubOutput( 'has_node_tests', String( scope.hasNodeTests ) );
	writeGithubOutput( 'php_files', JSON.stringify( scope.phpFiles ) );
	writeGithubOutput( 'twig_changed', String( scope.twigChanged ) );
}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {
	runCli();
}