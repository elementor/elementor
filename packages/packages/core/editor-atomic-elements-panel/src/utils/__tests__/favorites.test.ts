import { buildFavoritesGroup, getFavoriteTypes, toggleFavorite } from '../favorites';
import { type WidgetsCache } from '../get-atomic-widgets';
import { type ElementGroup, type ElementTile } from '../group-widgets';

const tile = ( widgetType: string, promotionType?: string ): ElementTile => ( {
	elType: 'widget',
	widgetType,
	title: widgetType,
	promotionType,
} );

describe( 'favorites', () => {
	const data = { create: jest.fn(), delete: jest.fn() };

	beforeEach( () => {
		jest.clearAllMocks();
		( window as unknown as { $e: unknown } ).$e = { data };
	} );

	it( 'should collect favorite widget types', () => {
		// Arrange.
		const widgets = {
			'e-heading': { title: 'Heading', categories: [ 'favorites' ] },
			'e-button': { title: 'Button', categories: [] },
		} as unknown as WidgetsCache;

		// Act.
		const result = getFavoriteTypes( widgets );

		// Assert.
		expect( [ ...result ] ).toEqual( [ 'e-heading' ] );
	} );

	it( 'should build a group of unlocked favorite tiles only', () => {
		// Arrange.
		const groups: ElementGroup[] = [
			{
				id: 'basic',
				title: 'Basic',
				tiles: [ tile( 'e-heading' ), tile( 'e-button' ), tile( 'e-form', 'pro' ) ],
			},
		];

		// Act.
		const result = buildFavoritesGroup( groups, new Set( [ 'e-heading', 'e-form' ] ), 'Favorites' );

		// Assert.
		expect( result ).toEqual( [ { id: 'favorites', title: 'Favorites', tiles: [ tile( 'e-heading' ) ] } ] );
	} );

	it( 'should add and remove a favorite', () => {
		// Arrange.
		const widgets = { 'e-heading': { title: 'Heading', categories: [] } } as unknown as WidgetsCache;

		// Act.
		toggleFavorite( tile( 'e-heading' ), widgets, false );

		// Assert.
		expect( widgets[ 'e-heading' ].categories ).toEqual( [ 'favorites' ] );
		expect( data.create ).toHaveBeenCalledWith( 'favorites/index', {}, { type: 'widgets', favorite: 'e-heading' } );

		// Act.
		toggleFavorite( tile( 'e-heading' ), widgets, true );

		// Assert.
		expect( widgets[ 'e-heading' ].categories ).toEqual( [] );
		expect( data.delete ).toHaveBeenCalledWith( 'favorites/index', { type: 'widgets', favorite: 'e-heading' } );
	} );
} );
