import { createLibraryWidget } from '../../__tests__/create-library-widget';
import { getCategories } from '../get-categories';

describe( 'getCategories', () => {
	it( 'should count the widgets of each category, sorted by name', () => {
		// Arrange.
		const widgets = [
			createLibraryWidget( { categories: [ 'Media', 'Cards' ] } ),
			createLibraryWidget( { categories: [ 'Cards' ] } ),
		];

		// Act & Assert.
		expect( getCategories( widgets ) ).toEqual( [
			{ name: 'Cards', count: 2 },
			{ name: 'Media', count: 1 },
		] );
	} );
} );
