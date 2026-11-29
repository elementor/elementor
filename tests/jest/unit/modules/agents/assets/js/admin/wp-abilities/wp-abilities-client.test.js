import { callWpApi } from 'elementor/modules/agents/assets/js/admin/wp-abilities/rest-client';
import {
	buildAbilityRunInputQuery,
	executeAbility,
	WpAbilityNotFoundError,
	WpAbilityPermissionError,
} from 'elementor/modules/agents/assets/js/admin/wp-abilities/wp-abilities-client';

jest.mock( 'elementor/modules/agents/assets/js/admin/wp-abilities/rest-client', () => ( {
	callWpApi: jest.fn(),
} ) );

beforeEach( () => {
	jest.clearAllMocks();
} );

describe( 'buildAbilityRunInputQuery', () => {
	it( 'flattens plain scalar input objects as input[key]=value', () => {
		expect( buildAbilityRunInputQuery( { postId: 12, draft: true } ) ).toBe( '?input%5BpostId%5D=12&input%5Bdraft%5D=true' );
	} );

	it( 'JSON-encodes non-object and nested input as a single input param', () => {
		expect( buildAbilityRunInputQuery( [ 1, 2 ] ) ).toBe( `?input=${ encodeURIComponent( '[1,2]' ) }` );
		expect( buildAbilityRunInputQuery( { nested: { a: 1 } } ) ).toBe(
			`?input=${ encodeURIComponent( '{"nested":{"a":1}}' ) }`,
		);
	} );
} );

describe( 'executeAbility', () => {
	it( 'uses POST for mutable abilities and sends the input body', async () => {
		callWpApi.mockResolvedValue( { data: { ok: true } } );

		const result = await executeAbility( {
			name: 'wporg/update-option',
			input: { key: 'blogname', value: 'Site' },
			annotations: {},
		} );

		expect( result ).toEqual( { ok: true } );
		expect( callWpApi ).toHaveBeenCalledWith(
			'/wp-abilities/v1/abilities/wporg/update-option/run',
			'POST',
			{ input: { key: 'blogname', value: 'Site' } },
		);
	} );

	it( 'uses GET for readonly abilities with flattened query input', async () => {
		callWpApi.mockResolvedValue( { data: { title: 'Hello' } } );

		await executeAbility( {
			name: 'wporg/get-post',
			input: { id: 5 },
			annotations: { readonly: true },
		} );

		expect( callWpApi ).toHaveBeenCalledWith(
			'/wp-abilities/v1/abilities/wporg/get-post/run?input%5Bid%5D=5',
			'GET',
		);
	} );

	it( 'uses DELETE for destructive idempotent abilities', async () => {
		callWpApi.mockResolvedValue( { data: { deleted: true } } );

		await executeAbility( {
			name: 'wporg/delete-post',
			input: { id: 9 },
			annotations: { destructive: true, idempotent: true },
		} );

		expect( callWpApi ).toHaveBeenCalledWith(
			'/wp-abilities/v1/abilities/wporg/delete-post/run?input%5Bid%5D=9',
			'DELETE',
		);
	} );

	it( 'maps ability-not-found REST errors to WpAbilityNotFoundError', async () => {
		callWpApi.mockRejectedValue( new Error( 'HTTP error 404: {"code":"rest_ability_not_found"}' ) );

		await expect( executeAbility( {
			name: 'wporg/missing',
			input: undefined,
			annotations: { readonly: true },
		} ) ).rejects.toBeInstanceOf( WpAbilityNotFoundError );
	} );

	it( 'maps permission REST errors to WpAbilityPermissionError', async () => {
		callWpApi.mockRejectedValue( new Error( 'HTTP error 403: {"code":"rest_forbidden"}' ) );

		await expect( executeAbility( {
			name: 'wporg/secret',
			input: {},
			annotations: {},
		} ) ).rejects.toBeInstanceOf( WpAbilityPermissionError );
	} );
} );
