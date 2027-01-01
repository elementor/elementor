import { createLibraryWidget } from '../../__tests__/create-library-widget';
import { filterWidgets } from '../filter-widgets';

const pricing = createLibraryWidget();
const team = createLibraryWidget( {
	id: 'team',
	title: 'Team grid',
	description: 'Meet the people',
	keywords: [ 'staff' ],
} );

describe( 'filterWidgets', () => {
	it.each( [
		{ field: 'title', query: 'PRICING' },
		{ field: 'description', query: 'with a price' },
		{ field: 'keywords', query: ' cost ' },
	] )( 'should match by $field', ( { query } ) => {
		// Act.
		const result = filterWidgets( [ pricing, team ], query );

		// Assert.
		expect( result ).toEqual( [ pricing ] );
	} );

	it( 'should return every widget for a blank query', () => {
		// Act.
		const result = filterWidgets( [ pricing, team ], '  ' );

		// Assert.
		expect( result ).toEqual( [ pricing, team ] );
	} );
} );
