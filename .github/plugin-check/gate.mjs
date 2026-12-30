import { appendFileSync, readFileSync } from 'node:fs';

const FILE_PREFIX = 'FILE: ';
const ERROR_TYPE = 'ERROR';

const [ resultsPath, allowlistPath ] = process.argv.slice( 2 );

const changedFiles = new Set( JSON.parse( process.env.CHANGED_FILES || '[]' ) );
const allowlist = JSON.parse( readFileSync( allowlistPath, 'utf8' ) );

const parseResults = ( content ) => {
	const findings = [];
	let currentFile = null;

	for ( const line of content.split( '\n' ) ) {
		if ( line.startsWith( FILE_PREFIX ) ) {
			currentFile = line.slice( FILE_PREFIX.length ).trim();
		} else if ( currentFile && line.trim().startsWith( '[' ) ) {
			JSON.parse( line ).forEach( ( finding ) => findings.push( { ...finding, file: currentFile } ) );
			currentFile = null;
		}
	}

	return findings;
};

const isAllowlisted = ( { file, code } ) => allowlist.some( ( entry ) => entry.file === file && entry.code === code );

const escapeCell = ( value ) => String( value ?? '' ).replace( /\\/g, '\\\\' ).replace( /\|/g, '\\|' ).replace( /\n/g, ' ' );

const findings = parseResults( readFileSync( resultsPath, 'utf8' ) );

const blocking = findings
	.filter( ( finding ) => finding.type === ERROR_TYPE )
	.filter( ( finding ) => changedFiles.has( finding.file ) )
	.filter( ( finding ) => ! isAllowlisted( finding ) );

const summary = blocking.length
	? [
		'## Plugin Check findings in changed files',
		'',
		'| File | Line | Code | Message |',
		'| --- | --- | --- | --- |',
		...blocking.map( ( f ) => `| ${ escapeCell( f.file ) } | ${ f.line } | ${ escapeCell( f.code ) } | ${ escapeCell( f.message ) } |` ),
	].join( '\n' )
	: '## Plugin Check\n\nNo blocking findings in changed files.';

if ( process.env.GITHUB_STEP_SUMMARY ) {
	appendFileSync( process.env.GITHUB_STEP_SUMMARY, `${ summary }\n` );
}

console.log( summary );
process.exit( blocking.length ? 1 : 0 );
