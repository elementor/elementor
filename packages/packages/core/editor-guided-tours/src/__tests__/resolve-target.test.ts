import { parseHandle, resolveTarget } from '../resolve-target';
import { type ScreenLabelEntry, type ScreenRegionId } from '../screen-labels';

const entry = ( region: ScreenRegionId, label: string, index = 0 ): ScreenLabelEntry => ( {
	handle: `${ region }:${ label }#${ index }`,
	region,
	label,
	kind: 'button',
	element: Object.assign( document.createElement( 'button' ), { textContent: `${ region }/${ label }/${ index }` } ),
} );

const ENTRIES: ScreenLabelEntry[] = [
	entry( 'app-bar', 'Publish' ),
	entry( 'app-bar', 'Structure' ),
	entry( 'sidebar', 'Add Element' ),
	entry( 'panel', 'Size', 0 ),
	entry( 'panel', 'Size', 1 ),
	entry( 'panel', 'Items per page' ),
	entry( 'panel', 'Loop' ),
	entry( 'structure', 'Loop' ),
];

const resolvedText = ( target: string ) => resolveTarget( target, ENTRIES )?.element.textContent;

describe( 'parseHandle', () => {
	it( 'parses region, label and index', () => {
		expect( parseHandle( 'panel:Items per page#0' ) ).toEqual( {
			region: 'panel',
			label: 'Items per page',
			index: 0,
		} );
		expect( parseHandle( 'panel:Size' ) ).toEqual( { region: 'panel', label: 'Size', index: null } );
	} );

	it( 'treats unknown prefixes as plain labels', () => {
		expect( parseHandle( 'Order by' ) ).toBeNull();
		expect( parseHandle( 'note: something' ) ).toBeNull();
	} );
} );

describe( 'resolveTarget', () => {
	it( 'resolves a handle to the entry at its index in its region', () => {
		expect( resolvedText( 'panel:Size#1' ) ).toBe( 'panel/Size/1' );
		expect( resolveTarget( 'panel:Size#1', ENTRIES )?.match ).toBe( 'handle' );
	} );

	it( 'falls back to the first entry of a handle whose index is gone', () => {
		expect( resolvedText( 'panel:Size#7' ) ).toBe( 'panel/Size/0' );
	} );

	it( 'prefers the handle region when the label exists elsewhere too', () => {
		expect( resolvedText( 'structure:Loop' ) ).toBe( 'structure/Loop/0' );
		expect( resolvedText( 'panel:Loop' ) ).toBe( 'panel/Loop/0' );
	} );

	it( 'keeps the handle region as a preference when its label match fails', () => {
		expect( resolvedText( 'structure:loop' ) ).toBe( 'structure/Loop/0' );
	} );

	it( 'matches a plain label exactly, then case-insensitively, then by substring', () => {
		expect( resolveTarget( 'Publish', ENTRIES ) ).toMatchObject( { match: 'exact' } );
		expect( resolveTarget( 'publish', ENTRIES ) ).toMatchObject( { match: 'case-insensitive' } );
		expect( resolveTarget( 'per page', ENTRIES ) ).toMatchObject( { match: 'contains' } );
		expect( resolvedText( 'per page' ) ).toBe( 'panel/Items per page/0' );
	} );

	it( 'returns the first visible match in reading order when several share a label', () => {
		expect( resolvedText( 'Loop' ) ).toBe( 'panel/Loop/0' );
		expect( resolvedText( 'Size' ) ).toBe( 'panel/Size/0' );
	} );

	it( 'returns null for empty or unknown targets', () => {
		expect( resolveTarget( '', ENTRIES ) ).toBeNull();
		expect( resolveTarget( '   ', ENTRIES ) ).toBeNull();
		expect( resolveTarget( 'Nothing like this', ENTRIES ) ).toBeNull();
	} );
} );
