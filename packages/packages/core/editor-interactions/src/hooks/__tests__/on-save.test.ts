import { getV1CurrentDocument } from '@elementor/editor-documents';
import { notify } from '@elementor/editor-notifications';
import { registerDataHook } from '@elementor/editor-v1-adapters';

import { initWarnOnCodeEffectsStripped } from '../on-save';

jest.mock( '@elementor/editor-documents' );
jest.mock( '@elementor/editor-notifications' );
jest.mock( '@elementor/editor-v1-adapters' );

const CURRENT_DOCUMENT_ID = 1;
const OTHER_DOCUMENT_ID = 2;

describe( 'initWarnOnCodeEffectsStripped', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		jest.mocked( getV1CurrentDocument ).mockReturnValue( {
			id: CURRENT_DOCUMENT_ID,
		} as ReturnType< typeof getV1CurrentDocument > );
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

	it( 'should notify once across repeated autosaves and again on an explicit save', () => {
		// Arrange.
		const hook = getHook();
		const result = { data: { code_effects_stripped: 1 } };

		// Act.
		hook( { status: 'autosave' }, result );
		hook( { status: 'autosave' }, result );
		hook( { status: 'publish' }, result );

		// Assert.
		expect( notify ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'should notify on autosave when the stripped count changes', () => {
		// Arrange.
		const hook = getHook();

		// Act.
		hook( { status: 'autosave' }, { data: { code_effects_stripped: 1 } } );
		hook( { status: 'autosave' }, { data: { code_effects_stripped: 2 } } );

		// Assert.
		expect( notify ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'should not notify when the saved document is no longer the current one', () => {
		// Arrange.
		const hook = getHook();

		// Act.
		hook( { document: { id: OTHER_DOCUMENT_ID } }, { data: { code_effects_stripped: 1 } } );

		// Assert.
		expect( notify ).not.toHaveBeenCalled();
	} );
} );
