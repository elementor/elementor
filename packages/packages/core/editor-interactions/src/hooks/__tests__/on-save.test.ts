import { notify } from '@elementor/editor-notifications';
import { registerDataHook } from '@elementor/editor-v1-adapters';

import { initWarnOnCodeEffectsStripped } from '../on-save';

jest.mock( '@elementor/editor-notifications' );
jest.mock( '@elementor/editor-v1-adapters' );

describe( 'initWarnOnCodeEffectsStripped', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	const getHook = () => {
		initWarnOnCodeEffectsStripped();

		return jest.mocked( registerDataHook ).mock.calls[ 0 ][ 2 ] as unknown as (
			args: unknown,
			result: unknown
		) => void;
	};

	it( 'should register an after hook on document/save/save', () => {
		// Act.
		initWarnOnCodeEffectsStripped();

		// Assert.
		expect( registerDataHook ).toHaveBeenCalledWith( 'after', 'document/save/save', expect.any( Function ) );
	} );

	it( 'should show a singular warning notification when 1 code interaction was stripped', () => {
		// Arrange.
		const hook = getHook();

		// Act.
		hook( {}, { data: { code_effects_stripped: 1 } } );

		// Assert.
		expect( notify ).toHaveBeenCalledWith( {
			type: 'warning',
			id: 'code-effects-stripped-on-save',
			message: '1 code interaction was removed because you do not have permission to save custom code.',
		} );
	} );

	it( 'should show a plural warning notification when multiple code interactions were stripped', () => {
		// Arrange.
		const hook = getHook();

		// Act.
		hook( {}, { data: { code_effects_stripped: 3 } } );

		// Assert.
		expect( notify ).toHaveBeenCalledWith( {
			type: 'warning',
			id: 'code-effects-stripped-on-save',
			message: '3 code interactions were removed because you do not have permission to save custom code.',
		} );
	} );

	it( 'should not notify when code_effects_stripped is 0 or absent', () => {
		// Arrange.
		const hook = getHook();

		// Act.
		hook( {}, { data: { code_effects_stripped: 0 } } );
		hook( {}, { data: {} } );
		hook( {}, undefined );

		// Assert.
		expect( notify ).not.toHaveBeenCalled();
	} );
} );
