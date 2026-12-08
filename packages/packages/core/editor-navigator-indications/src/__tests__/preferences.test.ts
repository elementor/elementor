import { __privateRunCommand as runCommand } from '@elementor/editor-v1-adapters';

import { isIndicationShown, isPreferencesChange, PREFERENCE_KEYS, setIndicationShown } from '../legacy/preferences';
import { type LegacyWindow } from '../legacy/types';

jest.mock( '@elementor/editor-v1-adapters', () => ( { __privateRunCommand: jest.fn() } ) );

describe( 'indication preferences', () => {
	const container = { id: 'editorPreferences' };
	let preferences: Record< string, unknown >;

	beforeEach( () => {
		preferences = {};
		( window as LegacyWindow ).elementor = {
			getPreferences: ( key: string ) => preferences[ key ],
			settings: { editorPreferences: { getEditedView: () => ( { getContainer: () => container } ) } },
		};
	} );

	afterEach( () => {
		delete ( window as LegacyWindow ).elementor;
		jest.clearAllMocks();
	} );

	it( 'is shown unless the user turned it off', () => {
		expect( isIndicationShown( 'interactions' ) ).toBe( true );

		preferences[ PREFERENCE_KEYS.interactions ] = '';

		expect( isIndicationShown( 'interactions' ) ).toBe( false );
	} );

	it( 'saves through the settings command', () => {
		// Act.
		setIndicationShown( 'css', false );

		// Assert.
		expect( runCommand ).toHaveBeenCalledWith( 'document/elements/settings', {
			container,
			settings: { [ PREFERENCE_KEYS.css ]: '' },
			options: { external: true },
		} );
	} );

	it( 'recognizes a change of these preferences', () => {
		expect( isPreferencesChange( { [ PREFERENCE_KEYS.interactions ]: 'yes' } ) ).toBe( true );
		expect( isPreferencesChange( { ui_theme: 'dark' } ) ).toBe( false );
		expect( isPreferencesChange( undefined ) ).toBe( false );
	} );
} );
