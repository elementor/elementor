import { ELEMENTS_PANEL_SELECTION, setElementsPanelSelection } from '@elementor/editor-elements-panel';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';

import {
	isAtomicElementsWidgetsPanelActive,
	isLegacyWidgetsPanelActive,
	isWidgetsPanelActive,
	LEGACY_WIDGETS_PANEL_ROUTE,
} from '../is-widgets-panel-active';

jest.mock( '@elementor/editor-sidebar', () => ( {
	isEditorExperienceEnabled: jest.fn(),
} ) );

describe( 'is-widgets-panel-active', () => {
	const getCurrentRoute = jest.fn();

	beforeEach( () => {
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.ATOMIC );
		window.$e = {
			routes: {
				getCurrent: getCurrentRoute,
			},
		} as never;
	} );

	it( 'detects the legacy widgets panel route', () => {
		getCurrentRoute.mockReturnValue( { panel: LEGACY_WIDGETS_PANEL_ROUTE } );

		expect( isLegacyWidgetsPanelActive() ).toBe( true );
		expect( isAtomicElementsWidgetsPanelActive() ).toBe( false );
		expect( isWidgetsPanelActive() ).toBe( true );
	} );

	it( 'detects the atomic elements panel when editor experience is active', () => {
		getCurrentRoute.mockReturnValue( { panel: 'panel/v2' } );

		expect( isAtomicElementsWidgetsPanelActive() ).toBe( true );
		expect( isLegacyWidgetsPanelActive() ).toBe( false );
		expect( isWidgetsPanelActive() ).toBe( true );
	} );

	it( 'does not treat globals as the widgets panel', () => {
		getCurrentRoute.mockReturnValue( { panel: 'panel/elements/global' } );

		expect( isLegacyWidgetsPanelActive() ).toBe( false );
		expect( isWidgetsPanelActive() ).toBe( false );
	} );

	it( 'does not detect atomic when the legacy selection is active', () => {
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.NON_ATOMIC );
		getCurrentRoute.mockReturnValue( { panel: 'panel/v2' } );

		expect( isAtomicElementsWidgetsPanelActive() ).toBe( false );
	} );
} );
