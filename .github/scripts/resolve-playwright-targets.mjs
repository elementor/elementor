import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HIGH_IMPACT_PREFIXES = [
	'core/base/',
	'includes/plugin.php',
	'assets/dev/js/editor/',
	'tests/playwright/pages/',
	'tests/playwright/playwright.config.ts',
	'package-lock.json',
];

function loadPackageMap( repoRoot ) {
	const mapPath = join( repoRoot, '.github/playwright-impact-map.json' );
	return JSON.parse( readFileSync( mapPath, 'utf8' ) );
}

function isHighImpactPath( file ) {
	return HIGH_IMPACT_PREFIXES.some( ( prefix ) =>
		file === prefix || file.startsWith( prefix ),
	);
}

function pathExists( target ) {
	try {
		return existsSync( target );
	} catch {
		return false;
	}
}

function addIfExists( resolved, target, repoRoot ) {
	const absolute = join( repoRoot, target );
	if ( pathExists( absolute ) ) {
		resolved.add( target );
	}
}

function resolveDirectPlaywrightChange( file, resolved, repoRoot ) {
	if ( /^tests\/playwright\/.*\.test\.ts$/.test( file ) ) {
		addIfExists( resolved, file, repoRoot );
		return;
	}

	const sanityModule = file.match( /^tests\/playwright\/sanity\/modules\/([^/]+)\// );
	if ( sanityModule && file.startsWith( `tests/playwright/sanity/modules/${ sanityModule[ 1 ] }/` ) ) {
		const dir = `tests/playwright/sanity/modules/${ sanityModule[ 1 ] }`;
		addIfExists( resolved, dir, repoRoot );
	}
}

function resolveModuleMirror( file, resolved, repoRoot ) {
	const moduleMatch = file.match( /^modules\/([^/]+)\// );
	if ( ! moduleMatch ) {
		return;
	}
	addIfExists( resolved, `tests/playwright/sanity/modules/${ moduleMatch[ 1 ] }`, repoRoot );
}

function resolvePackageMap( file, packageMap, resolved, repoRoot ) {
	const prefixes = Object.keys( packageMap ).sort( ( a, b ) => b.length - a.length );
	for ( const prefix of prefixes ) {
		if ( file === prefix || file.startsWith( `${ prefix }/` ) ) {
			addIfExists( resolved, packageMap[ prefix ], repoRoot );
			break;
		}
	}
}

export function resolvePlaywrightTargets( changedFiles, fullRun, repoRoot = process.cwd(), packageMap = loadPackageMap( repoRoot ) ) {
	if ( fullRun === true || fullRun === 'true' ) {
		return { mode: 'full', test_paths: '' };
	}

	const files = Array.isArray( changedFiles ) ? changedFiles : [];
	if ( files.some( isHighImpactPath ) ) {
		return { mode: 'full', test_paths: '' };
	}

	const resolved = new Set();

	for ( const file of files ) {
		resolveDirectPlaywrightChange( file, resolved, repoRoot );
		resolveModuleMirror( file, resolved, repoRoot );
		resolvePackageMap( file, packageMap, resolved, repoRoot );
	}

	if ( resolved.size === 0 ) {
		return { mode: 'full', test_paths: '' };
	}

	const testPaths = [ ...resolved ].sort().join( ' ' );
	return { mode: 'scoped', test_paths: testPaths };
}

export function writeGithubOutput( result ) {
	if ( process.env.GITHUB_OUTPUT ) {
		appendFileSync( process.env.GITHUB_OUTPUT, `mode=${ result.mode }\n` );
		appendFileSync( process.env.GITHUB_OUTPUT, `test_paths=${ result.test_paths }\n` );
	}

	console.log( JSON.stringify( result ) );
}

const isMain = process.argv[ 1 ] && fileURLToPath( import.meta.url ) === process.argv[ 1 ];

if ( isMain ) {
	const changedRaw = process.env.CHANGED_FILES || '[]';
	const changedFiles = JSON.parse( changedRaw );
	const fullRun = process.env.FULL_RUN === 'true';
	const result = resolvePlaywrightTargets( changedFiles, fullRun );
	writeGithubOutput( result );
}