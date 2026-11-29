import { loadWpAbilitiesMcpServers } from 'elementor/modules/agents/assets/js/admin/wp-abilities/wp-abilities-bootstrap';

jest.mock( 'elementor/modules/agents/assets/js/admin/wp-abilities/abilities-catalog', () => ( {
	fetchAllAbilities: jest.fn(),
	fetchAllAbilityCategories: jest.fn(),
	groupAbilitiesByCategory: jest.fn(),
	indexCategoriesBySlug: jest.fn( () => new Map() ),
} ) );

jest.mock( 'elementor/modules/agents/assets/js/admin/wp-abilities/category-server-factory', () => ( {
	createCategoryMcpServer: jest.fn( () => ( {} ) ),
} ) );

const {
	fetchAllAbilities,
	fetchAllAbilityCategories,
	groupAbilitiesByCategory,
} = jest.requireMock( 'elementor/modules/agents/assets/js/admin/wp-abilities/abilities-catalog' );

function makeAbility( name, category ) {
	return {
		name,
		label: name,
		description: '',
		category,
		mcpType: 'tool',
		annotations: {},
	};
}

function createMockSdk() {
	return {
		registerServer: jest.fn(),
	};
}

beforeEach( () => {
	jest.clearAllMocks();
} );

describe( 'loadWpAbilitiesMcpServers', () => {
	it( 'registers no servers when the abilities API is unsupported', async () => {
		fetchAllAbilities.mockResolvedValue( {
			supported: false,
			abilities: [],
			skippedCount: 0,
		} );

		const sdk = createMockSdk();
		await loadWpAbilitiesMcpServers( sdk );

		expect( sdk.registerServer ).not.toHaveBeenCalled();
	} );

	it( 'registers no servers when the catalog is empty', async () => {
		fetchAllAbilities.mockResolvedValue( {
			supported: true,
			abilities: [],
			skippedCount: 0,
		} );

		const sdk = createMockSdk();
		await loadWpAbilitiesMcpServers( sdk );

		expect( sdk.registerServer ).not.toHaveBeenCalled();
	} );

	it( 'registers one server per category including elementor and angie abilities', async () => {
		const elementorAbility = makeAbility( 'elementor/get-document', 'elementor' );
		const angieAbility = makeAbility( 'angie/list-snippets', 'code-snippets' );
		const coreAbility = makeAbility( 'wporg/get-site-info', 'data-retrieval' );

		fetchAllAbilities.mockResolvedValue( {
			supported: true,
			abilities: [ elementorAbility, angieAbility, coreAbility ],
			skippedCount: 0,
		} );

		fetchAllAbilityCategories.mockResolvedValue( {
			supported: true,
			categories: [],
			skippedCount: 0,
		} );

		const grouped = new Map( [
			[ 'elementor', [ elementorAbility ] ],
			[ 'code-snippets', [ angieAbility ] ],
			[ 'data-retrieval', [ coreAbility ] ],
		] );
		groupAbilitiesByCategory.mockReturnValue( grouped );

		const sdk = createMockSdk();
		await loadWpAbilitiesMcpServers( sdk );

		expect( sdk.registerServer ).toHaveBeenCalledTimes( 3 );
		expect( sdk.registerServer.mock.calls.map( ( call ) => call[ 0 ].name ).sort() ).toEqual( [
			'wp-abilities-code-snippets',
			'wp-abilities-data-retrieval',
			'wp-abilities-elementor',
		] );
	} );

	it( 'does not call registerServer when fetchAllAbilities throws', async () => {
		fetchAllAbilities.mockRejectedValue( new Error( 'network failure' ) );

		const sdk = createMockSdk();
		await loadWpAbilitiesMcpServers( sdk );

		expect( sdk.registerServer ).not.toHaveBeenCalled();
	} );
} );
