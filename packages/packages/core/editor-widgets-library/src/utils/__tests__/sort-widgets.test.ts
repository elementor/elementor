import { createLibraryWidget } from '../../__tests__/create-library-widget';
import { sortWidgets } from '../sort-widgets';

const older = createLibraryWidget( { id: 'older', title: 'Accordion', added_at: '2026-12-31' } );
const newer = createLibraryWidget( { id: 'newer', title: 'testimonial', added_at: '2027-01-10' } );
const middle = createLibraryWidget( { id: 'middle', title: 'Pricing', added_at: '2027-01-02' } );

describe( 'sortWidgets', () => {
	it( 'should sort by the newest first', () => {
		// Act.
		const result = sortWidgets( [ older, newer, middle ], 'newest' );

		// Assert.
		expect( result ).toEqual( [ newer, middle, older ] );
	} );

	it( 'should sort by name regardless of letter case, without changing the source', () => {
		// Arrange.
		const source = [ newer, middle, older ];

		// Act.
		const result = sortWidgets( source, 'name' );

		// Assert.
		expect( result ).toEqual( [ older, middle, newer ] );
		expect( source ).toEqual( [ newer, middle, older ] );
	} );
} );
