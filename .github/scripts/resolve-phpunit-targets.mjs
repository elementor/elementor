import { appendFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HIGH_IMPACT_PREFIXES = [
	'includes/plugin.php',
	'includes/autoloader.php',
	'core/base/',
	'core/common/',
	'composer.json',
	'composer.lock',
	'phpunit.xml',
	'tests/phpunit/bootstrap.php',
	'tests/phpunit/elementor-test-base.php',
];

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

function isDirectory( target ) {
	try {
		return statSync( target ).isDirectory();
	} catch {
		return false;
	}
}

function mirrorTargetsForFile( file, repoRoot ) {
	const targets = [];

	if ( /^tests\/phpunit\/.*\/test-.*\.php$/.test( file ) ) {
		targets.push( file );
		return targets;
	}

	const moduleMatch = file.match( /^modules\/([^/]+)\// );
	if ( moduleMatch ) {
		targets.push( `tests/phpunit/elementor/modules/${ moduleMatch[ 1 ] }` );
	}

	const coreMatch = file.match( /^core\/([^/]+)\// );
	if ( coreMatch ) {
		targets.push( `tests/phpunit/elementor/core/${ coreMatch[ 1 ] }` );
	}

	const includesMatch = file.match( /^includes\/([^/]+)\// );
	if ( includesMatch ) {
		targets.push( `tests/phpunit/elementor/includes/${ includesMatch[ 1 ] }` );
	}

	const appMatch = file.match( /^app\/([^/]+)\// );
	if ( appMatch ) {
		targets.push( `tests/phpunit/elementor/app/${ appMatch[ 1 ] }` );
	}

	const dataMatch = file.match( /^data\/([^/]+)\// );
	if ( dataMatch ) {
		targets.push( `tests/phpunit/elementor/data/${ dataMatch[ 1 ] }` );
	}

	return targets
		.map( ( target ) => join( repoRoot, target ) )
		.filter( ( absolute ) => pathExists( absolute ) )
		.map( ( absolute ) => absolute.slice( repoRoot.length + 1 ) );
}

export function resolvePhpunitTargets( changedFiles, fullRun, repoRoot = process.cwd() ) {
	if ( fullRun === true || fullRun === 'true' ) {
		return { mode: 'full', test_paths: '' };
	}

	const files = Array.isArray( changedFiles ) ? changedFiles : [];
	if ( files.some( isHighImpactPath ) ) {
		return { mode: 'full', test_paths: '' };
	}

	const resolved = new Set();
	let unmatchedPhp = false;

	for ( const file of files ) {
		if ( ! file.endsWith( '.php' ) ) {
			continue;
		}

		const mirrors = mirrorTargetsForFile( file, repoRoot );
		if ( mirrors.length === 0 ) {
			unmatchedPhp = true;
			continue;
		}

		for ( const target of mirrors ) {
			resolved.add( target );
		}
	}

	if ( unmatchedPhp || resolved.size === 0 ) {
		return { mode: 'full', test_paths: '' };
	}

	const testPaths = [ ...resolved ]
		.filter( ( target ) => {
			const absolute = join( repoRoot, target );
			return isDirectory( absolute ) || pathExists( absolute );
		} )
		.sort()
		.join( ' ' );

	if ( ! testPaths ) {
		return { mode: 'full', test_paths: '' };
	}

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
	const result = resolvePhpunitTargets( changedFiles, fullRun );
	writeGithubOutput( result );
}