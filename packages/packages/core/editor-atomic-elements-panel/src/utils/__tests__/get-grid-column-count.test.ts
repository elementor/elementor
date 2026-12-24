import { getGridColumnCount } from '../get-grid-column-count';

const createTileInGrid = ( columns: string ) => {
	const grid = document.createElement( 'div' );
	const tile = document.createElement( 'button' );

	grid.setAttribute( 'data-tile-grid', '' );
	grid.style.gridTemplateColumns = columns;
	grid.appendChild( tile );
	document.body.appendChild( grid );

	return tile;
};

describe( 'getGridColumnCount', () => {
	afterEach( () => {
		document.body.innerHTML = '';
	} );

	it( 'should count the columns the grid rendered', () => {
		// Arrange.
		const tile = createTileInGrid( '80px 80px 80px 80px' );

		// Act & Assert.
		expect( getGridColumnCount( tile ) ).toBe( 4 );
	} );

	it( 'should fall back to one column outside a tile grid', () => {
		// Arrange.
		const tile = document.createElement( 'button' );

		document.body.appendChild( tile );

		// Act & Assert.
		expect( getGridColumnCount( tile ) ).toBe( 1 );
	} );
} );
