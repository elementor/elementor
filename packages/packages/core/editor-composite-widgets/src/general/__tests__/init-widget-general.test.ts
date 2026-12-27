import { injectIntoSettingsTab, registerElementPanelDefaultsResolver } from '@elementor/editor-editing-panel';
import { type Element } from '@elementor/editor-elements';

import { isSelectedWidgetRoot } from '../../closed-structure/is-selected-widget-root';
import { initWidgetGeneral } from '../init-widget-general';

jest.mock( '@elementor/editor-editing-panel', () => ( {
	injectIntoSettingsTab: jest.fn(),
	registerElementPanelDefaultsResolver: jest.fn(),
} ) );
jest.mock( '../../closed-structure/is-selected-widget-root' );
jest.mock( '../widget-general-tab', () => ( { WidgetGeneralTab: () => null } ) );

const ELEMENT = { id: 'element-1', type: 'e-flexbox' } as Element;

const getResolver = () => {
	initWidgetGeneral();

	return jest.mocked( registerElementPanelDefaultsResolver ).mock.calls[ 0 ][ 0 ];
};

describe( 'initWidgetGeneral', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'injects the widget general tab', () => {
		// Act.
		initWidgetGeneral();

		// Assert.
		expect( injectIntoSettingsTab ).toHaveBeenCalledWith(
			expect.objectContaining( { id: 'composite-widget-general' } )
		);
	} );

	it( 'opens a widget root on the General tab', () => {
		// Arrange.
		jest.mocked( isSelectedWidgetRoot ).mockReturnValue( true );

		// Act.
		const defaults = getResolver()( ELEMENT );

		// Assert.
		expect( defaults?.defaultTab ).toBe( 'settings' );
	} );

	it( 'leaves elements that are not a widget root to their own defaults', () => {
		// Arrange.
		jest.mocked( isSelectedWidgetRoot ).mockReturnValue( false );

		// Act.
		const defaults = getResolver()( ELEMENT );

		// Assert.
		expect( defaults ).toBeNull();
	} );
} );
