import {
	fetchAllAbilities,
	groupAbilitiesByCategory,
	indexCategoriesBySlug,
	resolveCategorySlug,
} from 'elementor/modules/agents/assets/js/admin/wp-abilities/abilities-catalog';
import { UNCATEGORIZED_ABILITY_CATEGORY } from 'elementor/modules/agents/assets/js/admin/wp-abilities/types';
import { listAbilities } from 'elementor/modules/agents/assets/js/admin/wp-abilities/wp-abilities-client';

jest.mock( 'elementor/modules/agents/assets/js/admin/wp-abilities/wp-abilities-client', () => ( {
	listAbilities: jest.fn(),
	listAbilityCategories: jest.fn(),
} ) );

function makeAbility( overrides ) {
	return {
		label: overrides.name,
		description: '',
		category: '',
		mcpType: 'tool',
		annotations: {},
		...overrides,
	};
}

describe( 'resolveCategorySlug', () => {
	it( 'returns the ability category when set', () => {
		expect( resolveCategorySlug( makeAbility( { name: 'a/b', category: 'data-retrieval' } ) ) ).toBe( 'data-retrieval' );
	} );

	it( 'maps blank category to uncategorized', () => {
		expect( resolveCategorySlug( makeAbility( { name: 'a/b', category: '' } ) ) ).toBe( UNCATEGORIZED_ABILITY_CATEGORY );
		expect( resolveCategorySlug( makeAbility( { name: 'a/b', category: '   ' } ) ) ).toBe( UNCATEGORIZED_ABILITY_CATEGORY );
	} );
} );

describe( 'groupAbilitiesByCategory', () => {
	it( 'groups abilities by resolved category slug including angie and elementor', () => {
		const abilities = [
			makeAbility( { name: 'core/a', category: 'data-retrieval' } ),
			makeAbility( { name: 'elementor/get-doc', category: 'elementor' } ),
			makeAbility( { name: 'angie/list-snippets', category: 'angie-mcp' } ),
			makeAbility( { name: 'core/d', category: '' } ),
		];

		const grouped = groupAbilitiesByCategory( abilities );

		expect( grouped.size ).toBe( 4 );
		expect( grouped.get( 'data-retrieval' )?.map( ( a ) => a.name ) ).toEqual( [ 'core/a' ] );
		expect( grouped.get( 'elementor' )?.map( ( a ) => a.name ) ).toEqual( [ 'elementor/get-doc' ] );
		expect( grouped.get( 'angie-mcp' )?.map( ( a ) => a.name ) ).toEqual( [ 'angie/list-snippets' ] );
		expect( grouped.get( UNCATEGORIZED_ABILITY_CATEGORY )?.map( ( a ) => a.name ) ).toEqual( [ 'core/d' ] );
	} );

	it( 'returns an empty map for an empty catalog', () => {
		expect( groupAbilitiesByCategory( [] ).size ).toBe( 0 );
	} );
} );

describe( 'indexCategoriesBySlug', () => {
	it( 'indexes categories by slug', () => {
		const index = indexCategoriesBySlug( [
			{ slug: 'elementor', label: 'Elementor', description: '' },
			{ slug: 'angie-demo', label: 'Angie Demo', description: '' },
		] );

		expect( index.get( 'elementor' )?.label ).toBe( 'Elementor' );
		expect( index.get( 'angie-demo' )?.label ).toBe( 'Angie Demo' );
		expect( index.get( 'missing' ) ).toBeUndefined();
	} );
} );

describe( 'fetchAllAbilities pagination', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'keeps paging while pages are full when totalPages header is missing', async () => {
		listAbilities
			.mockResolvedValueOnce( {
				supported: true,
				abilities: Array.from( { length: 2 }, ( _, i ) => makeAbility( { name: `a/item-${ i }`, category: 'data' } ) ),
				skipped: [],
			} )
			.mockResolvedValueOnce( {
				supported: true,
				abilities: [ makeAbility( { name: 'a/item-2', category: 'data' } ) ],
				skipped: [],
			} );

		const result = await fetchAllAbilities( { per_page: 2 } );

		expect( listAbilities ).toHaveBeenCalledTimes( 2 );
		expect( result.abilities ).toHaveLength( 3 );
		expect( result.abilities.map( ( ability ) => ability.name ) ).toEqual( [
			'a/item-0',
			'a/item-1',
			'a/item-2',
		] );
	} );

	it( 'derives page count from totalItems when totalPages is missing', async () => {
		listAbilities
			.mockResolvedValueOnce( {
				supported: true,
				abilities: [ makeAbility( { name: 'a/one', category: 'data' } ) ],
				skipped: [],
				totalItems: 2,
			} )
			.mockResolvedValueOnce( {
				supported: true,
				abilities: [ makeAbility( { name: 'a/two', category: 'data' } ) ],
				skipped: [],
				totalItems: 2,
			} );

		const result = await fetchAllAbilities( { per_page: 1 } );

		expect( listAbilities ).toHaveBeenCalledTimes( 2 );
		expect( result.abilities.map( ( ability ) => ability.name ) ).toEqual( [ 'a/one', 'a/two' ] );
	} );
} );
