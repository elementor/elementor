import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FULL_RUN_PATTERNS = [
	/^\.github\/scripts\/resolve-phpunit-targets\.mjs$/,
	/^\.github\/workflows\/phpunit/,
	/^composer\.json$/,
	/^composer\.lock$/,
	/^elementor\.php$/,
	/^includes\/autoloader\.php$/,
	/^includes\/plugin\.php$/,
	/^phpunit\.xml$/,
	/^tests\/bootstrap\.php$/,
	/^tests\/phpunit\/base\//,
	/^tests\/phpunit\/mock\//,
	/^tests\/phpunit\/resources\//,
	/^tests\/phpunit\/stubs\//,
];

const SOURCE_AREAS = [
	'app',
	'base',
	'core',
	'data',
	'includes',
	'modules',
	'template-library',
];

const PHPUNIT_ELEMENTOR_ROOT = 'tests/phpunit/elementor';

function normalizePath( filePath ) {
	return filePath.replace( /\\/g, '/' );
}

function matchesFullRunTrigger( filePath ) {
	const normalized = normalizePath( filePath );
	return FULL_RUN_PATTERNS.some( ( pattern ) => pattern.test( normalized ) );
}

function isTestFile( filePath ) {
	return /^tests\/phpunit\/.*\/test-[^/]+\.php$/.test( normalizePath( filePath ) );
}

function walkToNearestExistingDirectory( startDir, existsSync ) {
	let current = startDir;
	while ( current.length > 0 ) {
		if ( existsSync( current ) ) {
			return current;
		}
		const parent = path.posix.dirname( current );
		if ( parent === current ) {
			break;
		}
		current = parent;
	}
	return null;
}

function resolveDeletedTestTarget( testFile, existsSync ) {
	const normalized = normalizePath( testFile );
	const directory = path.posix.dirname( normalized );
	const nearest = walkToNearestExistingDirectory( directory, existsSync );
	return nearest ? [ nearest ] : null;
}

function resolveExistingTestTarget( testFile ) {
	return [ normalizePath( testFile ) ];
}

function isUnderElementorPhpunit( filePath ) {
	return normalizePath( filePath ).startsWith( `${ PHPUNIT_ELEMENTOR_ROOT }/` );
}

function resolveElementorPhpunitSupportFile( filePath, existsSync ) {
	if (
		! filePath.endsWith( '.php' ) ||
		isTestFile( filePath ) ||
		! isUnderElementorPhpunit( filePath )
	) {
		return undefined;
	}

	const directory = path.posix.dirname( normalizePath( filePath ) );
	const nearest = walkToNearestExistingDirectory( directory, existsSync );
	if ( nearest === null ) {
		return { fullRun: true, paths: [] };
	}

	return { fullRun: false, paths: [ nearest ] };
}

function resolveSourceFileTarget( sourceFile, repoRoot, existsSync ) {
	const normalized = normalizePath( sourceFile );
	const area = SOURCE_AREAS.find( ( candidate ) =>
		normalized.startsWith( `${ candidate }/` ),
	);
	if ( ! area ) {
		return null;
	}

	const relativeWithinArea = normalized.slice( area.length + 1 );
	const basename = path.posix.basename( relativeWithinArea ).replace( /\.(php|twig)$/, '' );
	if ( ! basename ) {
		return { fullRun: true, paths: [] };
	}

	const relativeDir = path.posix.dirname( relativeWithinArea );
	let currentDir =
		relativeDir === '.'
			? `${ PHPUNIT_ELEMENTOR_ROOT }/${ area }`
			: `${ PHPUNIT_ELEMENTOR_ROOT }/${ area }/${ relativeDir }`;

	while ( true ) {
		const candidate = `${ currentDir }/test-${ basename }.php`;
		if ( existsSync( candidate ) ) {
			return { fullRun: false, paths: [ candidate ] };
		}

		if ( currentDir === `${ PHPUNIT_ELEMENTOR_ROOT }/${ area }` ) {
			break;
		}

		const parent = path.posix.dirname( currentDir );
		if ( parent === currentDir ) {
			break;
		}
		currentDir = parent;
	}

	return { fullRun: true, paths: [] };
}

function collapseNestedPaths( paths ) {
	const sorted = [ ...paths ].sort( ( left, right ) => left.length - right.length );
	const collapsed = [];

	for ( const candidate of sorted ) {
		const isNested = collapsed.some(
			( kept ) => candidate === kept || candidate.startsWith( `${ kept }/` ),
		);
		if ( ! isNested ) {
			collapsed.push( candidate );
		}
	}

	return collapsed;
}

export function resolvePhpunitTargets(
	changedFiles,
	{ existsSync = fs.existsSync.bind( fs ), repoRoot = process.cwd() } = {},
) {
	const resolvedPaths = new Set();

	for ( const filePath of changedFiles.map( normalizePath ) ) {
		if ( matchesFullRunTrigger( filePath ) ) {
			return { fullRun: true, paths: [] };
		}

		if ( isTestFile( filePath ) ) {
			const absolute = path.join( repoRoot, filePath );
			if ( existsSync( absolute ) ) {
				resolveExistingTestTarget( filePath ).forEach( ( target ) =>
					resolvedPaths.add( target ),
				);
				continue;
			}

			const deletedTarget = resolveDeletedTestTarget( filePath, ( target ) =>
				existsSync( path.join( repoRoot, target ) ),
			);
			if ( deletedTarget === null ) {
				return { fullRun: true, paths: [] };
			}
			deletedTarget.forEach( ( target ) => resolvedPaths.add( target ) );
			continue;
		}

		const supportTarget = resolveElementorPhpunitSupportFile( filePath, ( target ) =>
			existsSync( path.join( repoRoot, target ) ),
		);
		if ( supportTarget !== undefined ) {
			if ( supportTarget.fullRun ) {
				return supportTarget;
			}
			supportTarget.paths.forEach( ( target ) => resolvedPaths.add( target ) );
			continue;
		}

		if ( ! /\.(php|twig)$/.test( filePath ) ) {
			continue;
		}

		const sourceTarget = resolveSourceFileTarget( filePath, repoRoot, ( target ) =>
			existsSync( path.join( repoRoot, target ) ),
		);
		if ( sourceTarget === null ) {
			return { fullRun: true, paths: [] };
		}
		if ( sourceTarget.fullRun ) {
			return sourceTarget;
		}
		sourceTarget.paths.forEach( ( target ) => resolvedPaths.add( target ) );
	}

	if ( resolvedPaths.size === 0 ) {
		return { fullRun: false, paths: [] };
	}

	return {
		fullRun: false,
		paths: collapseNestedPaths( [ ...resolvedPaths ] ),
	};
}

function parseChangedFilesFromEnv() {
	const raw = process.env.CHANGED_FILES;
	if ( ! raw || raw === '[]' ) {
		return [];
	}
	return JSON.parse( raw );
}

function writeGithubOutput( key, value ) {
	const outputPath = process.env.GITHUB_OUTPUT;
	if ( ! outputPath ) {
		throw new Error( 'GITHUB_OUTPUT is not set' );
	}
	fs.appendFileSync( outputPath, `${ key }=${ value }\n` );
}

function runCli() {
	const result = resolvePhpunitTargets( parseChangedFilesFromEnv() );
	writeGithubOutput(
		'phpunit_paths',
		result.fullRun ? '' : result.paths.join( ' ' ),
	);
	writeGithubOutput( 'phpunit_full_run', String( result.fullRun ) );
}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {
	runCli();
}