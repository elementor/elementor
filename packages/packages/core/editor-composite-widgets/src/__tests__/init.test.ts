import { registerMyLibrarySection } from '@elementor/editor-elements-panel';

import { init } from '../init';
import { CompositeWidgetsSection } from '../panel/composite-widgets-section';

jest.mock( '@elementor/editor-elements-panel', () => ( { registerMyLibrarySection: jest.fn() } ) );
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

	it( 'should register the My Elements section in the My Library tab', () => {
		// Act.
		init();

		// Assert.
		expect( registerMyLibrarySection ).toHaveBeenCalledWith( {
			id: 'my-elements',
			title: 'My Elements',
			component: CompositeWidgetsSection,
		} );
	} );
} );
