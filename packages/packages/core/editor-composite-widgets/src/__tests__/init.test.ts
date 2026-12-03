import { injectTab } from '@elementor/editor-elements-panel';
import { registerPanel } from '@elementor/editor-panels';
import { isEditorExperienceEnabled, sidebarTools } from '@elementor/editor-sidebar';

import { init } from '../init';
import { CompositeWidgetsTab } from '../panel/composite-widgets-tab';

jest.mock( '@elementor/editor-elements-panel', () => ( { injectTab: jest.fn() } ) );
jest.mock( '@elementor/editor-panels', () => ( {
	createPanel: jest.fn( () => ( { panel: {}, usePanelStatus: jest.fn(), usePanelActions: jest.fn() } ) ),
	registerPanel: jest.fn(),
} ) );
jest.mock( '@elementor/editor-sidebar', () => ( {
	isEditorExperienceEnabled: jest.fn(),
	sidebarTools: { registerToggleAction: jest.fn() },
} ) );
jest.mock( '../closed-structure/structure-guards', () => ( { initStructureGuards: jest.fn() } ) );
jest.mock( '../general/init-widget-general', () => ( { initWidgetGeneral: jest.fn() } ) );
jest.mock( '../navigator/init-navigator-icon', () => ( { initNavigatorIcon: jest.fn() } ) );
jest.mock( '../navigator/init-navigator-title', () => ( { initNavigatorTitle: jest.fn() } ) );
jest.mock( '../style/init-widget-style', () => ( { initWidgetStyle: jest.fn() } ) );
jest.mock( '../sync/expand-widget-on-drop', () => ( { initExpandWidgetOnDrop: jest.fn() } ) );

describe( 'init', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should add the saved widgets tab to the elements panel when the sidebar is disabled', () => {
		// Arrange.
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( false );

		// Act.
		init();

		// Assert.
		expect( injectTab ).toHaveBeenCalledWith(
			expect.objectContaining( { id: 'composite-widgets', component: CompositeWidgetsTab } )
		);
		expect( registerPanel ).not.toHaveBeenCalled();
		expect( sidebarTools.registerToggleAction ).not.toHaveBeenCalled();
	} );

	it( 'should register the sidebar panel and button without the tab when the sidebar is enabled', () => {
		// Arrange.
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );

		// Act.
		init();

		// Assert.
		expect( registerPanel ).toHaveBeenCalledTimes( 1 );
		expect( sidebarTools.registerToggleAction ).toHaveBeenCalledWith(
			expect.objectContaining( { id: 'open-composite-widgets-panel', priority: 6 } )
		);
		expect( injectTab ).not.toHaveBeenCalled();
	} );
} );
