import { focusElementPanel } from '@elementor/editor-editing-panel';

import { isCustomCssAvailable } from '../config';
import { getCustomCssStyleId, getInteractionCount } from '../data/layer-data';
import { CUSTOM_CSS_INDICATOR, INTERACTIONS_INDICATOR, registerIndicators } from '../indicators';
import { PREFERENCE_KEYS } from '../legacy/preferences';
import { type LegacyWindow, type NavigatorIndicator } from '../legacy/types';
import { createModel } from './test-helpers';

jest.mock( '@elementor/editor-editing-panel', () => ( {
	CUSTOM_CSS_SECTION_NAME: 'Custom CSS',
	focusElementPanel: jest.fn(),
} ) );
jest.mock( '../config' );
jest.mock( '../data/layer-data' );

describe( 'Structure panel indicators', () => {
	let indicators: Record< string, NavigatorIndicator >;
	let preferences: Record< string, unknown >;

	beforeEach( () => {
		indicators = {};
		preferences = {};
		( window as LegacyWindow ).elementor = {
			navigator: { indicators },
			getPreferences: ( key: string ) => preferences[ key ],
		};
		jest.mocked( isCustomCssAvailable ).mockReturnValue( true );
		jest.mocked( getInteractionCount ).mockReturnValue( 3 );
		jest.mocked( getCustomCssStyleId ).mockReturnValue( 'style-1' );
		registerIndicators();
	} );

	afterEach( () => {
		delete ( window as LegacyWindow ).elementor;
		jest.clearAllMocks();
	} );

	const model = createModel( { id: 'element-1' } );

	it( 'registers both as inline indicators, Interactions first', () => {
		expect( Object.keys( indicators ) ).toEqual( [ INTERACTIONS_INDICATOR, CUSTOM_CSS_INDICATOR ] );
		expect( indicators[ INTERACTIONS_INDICATOR ] ).toMatchObject( { inline: true, icon: 'flash' } );
		expect( indicators[ CUSTOM_CSS_INDICATOR ] ).toMatchObject( { inline: true, icon: 'code-bold' } );
	} );

	it( 'is active when the element has them', () => {
		expect( indicators[ INTERACTIONS_INDICATOR ].isActive?.( model ) ).toBe( true );
		expect( indicators[ CUSTOM_CSS_INDICATOR ].isActive?.( model ) ).toBe( true );
	} );

	it( 'counts and labels interactions', () => {
		expect( indicators[ INTERACTIONS_INDICATOR ].getCount?.( model ) ).toBe( 3 );
		expect( indicators[ INTERACTIONS_INDICATOR ].getLabel?.( model ) ).toBe(
			'Open item interactions (3 interactions)'
		);
	} );

	it( 'is inactive when the element has none', () => {
		// Arrange.
		jest.mocked( getInteractionCount ).mockReturnValue( 0 );
		jest.mocked( getCustomCssStyleId ).mockReturnValue( null );

		// Act & Assert.
		expect( indicators[ INTERACTIONS_INDICATOR ].isActive?.( model ) ).toBe( false );
		expect( indicators[ CUSTOM_CSS_INDICATOR ].isActive?.( model ) ).toBe( false );
	} );

	it( 'hides what the user turned off in preferences', () => {
		// Arrange.
		preferences[ PREFERENCE_KEYS.interactions ] = '';

		// Act & Assert.
		expect( indicators[ INTERACTIONS_INDICATOR ].isActive?.( model ) ).toBe( false );
		expect( indicators[ CUSTOM_CSS_INDICATOR ].isActive?.( model ) ).toBe( true );
	} );

	it( 'never shows Custom CSS without Custom CSS access', () => {
		// Arrange.
		jest.mocked( isCustomCssAvailable ).mockReturnValue( false );

		// Act & Assert.
		expect( indicators[ CUSTOM_CSS_INDICATOR ].isActive?.( model ) ).toBe( false );
	} );

	it( 'opens the Interactions tab', () => {
		// Act.
		indicators[ INTERACTIONS_INDICATOR ].onClick?.( model );

		// Assert.
		expect( focusElementPanel ).toHaveBeenCalledWith( { elementId: 'element-1', tab: 'interactions' } );
	} );

	it( 'opens the Custom CSS section of the style that has it', () => {
		// Act.
		indicators[ CUSTOM_CSS_INDICATOR ].onClick?.( model );

		// Assert.
		expect( focusElementPanel ).toHaveBeenCalledWith( {
			elementId: 'element-1',
			tab: 'style',
			styleId: 'style-1',
			styleSection: 'Custom CSS',
		} );
	} );
} );
