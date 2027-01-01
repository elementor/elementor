import { createLibraryWidget } from '../../__tests__/create-library-widget';
import { getRelatedWidgets } from '../get-related-widgets';

const createInCategory = ( id: string, category: string ) => createLibraryWidget( { id, categories: [ category ] } );

const current = createInCategory( 'current', 'Cards' );
const otherA = createInCategory( 'other-a', 'Content' );
const otherB = createInCategory( 'other-b', 'Media' );
const sameA = createInCategory( 'same-a', 'Cards' );
const sameB = createInCategory( 'same-b', 'Cards' );
const sameC = createInCategory( 'same-c', 'Cards' );

describe( 'getRelatedWidgets', () => {
	it( 'should list up to 4 other widgets, the ones that share a category first', () => {
		// Act.
		const result = getRelatedWidgets( [ otherA, current, sameA, otherB, sameB, sameC ], current );

		// Assert.
		expect( result ).toEqual( [ sameA, sameB, sameC, otherA ] );
	} );

	it( 'should be empty when there is no other widget', () => {
		// Act & Assert.
		expect( getRelatedWidgets( [ current ], current ) ).toEqual( [] );
	} );
} );
