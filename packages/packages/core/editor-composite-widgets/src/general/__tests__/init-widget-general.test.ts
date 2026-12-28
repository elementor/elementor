import { injectIntoSettingsTab, registerElementPanelDefaults } from '@elementor/editor-editing-panel';

import { isSelectedWidgetRoot } from '../../closed-structure/is-selected-widget-root';
import { initWidgetGeneral } from '../init-widget-general';

jest.mock( '@elementor/editor-editing-panel', () => ( {
	injectIntoSettingsTab: jest.fn(),
	registerElementPanelDefaults: jest.fn(),
} ) );
jest.mock( '../../closed-structure/is-selected-widget-root' );
jest.mock( '../widget-general-tab', () => ( { WidgetGeneralTab: () => null } ) );

const getRegisteredDefaults = () => {
	initWidgetGeneral();

	const [ condition, defaults ] = jest.mocked( registerElementPanelDefaults ).mock.calls[ 0 ];

	return { condition, defaults };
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

	it( 'opens widget roots on the General tab', () => {
		// Act.
		const { condition, defaults } = getRegisteredDefaults();

		// Assert.
		expect( condition ).toBe( isSelectedWidgetRoot );
		expect( defaults.defaultTab ).toBe( 'settings' );
	} );
} );
