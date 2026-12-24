import { registerMyWidgetsSection } from '@elementor/editor-elements-panel';

import { init } from '../init';
import { CompositeWidgetsSection } from '../panel/composite-widgets-section';
import { initElementTiles } from '../panel/init-element-tiles';

jest.mock( '@elementor/editor-elements-panel', () => ( { registerMyWidgetsSection: jest.fn() } ) );
jest.mock( '../closed-structure/structure-guards', () => ( { initStructureGuards: jest.fn() } ) );
jest.mock( '../closed-structure/part-selection-guard', () => ( { initPartSelectionGuard: jest.fn() } ) );
jest.mock( '../general/init-widget-general', () => ( { initWidgetGeneral: jest.fn() } ) );
jest.mock( '../handle/init-handle', () => ( { initHandle: jest.fn() } ) );
jest.mock( '../header/init-widget-header', () => ( { initWidgetHeader: jest.fn() } ) );
jest.mock( '../navigator/init-navigator-icon', () => ( { initNavigatorIcon: jest.fn() } ) );
jest.mock( '../navigator/init-navigator-title', () => ( { initNavigatorTitle: jest.fn() } ) );
jest.mock( '../style/init-widget-style', () => ( { initWidgetStyle: jest.fn() } ) );
jest.mock( '../structure-lock/init-widget-structure-lock', () => ( { initWidgetStructureLock: jest.fn() } ) );
jest.mock( '../sync/expand-widget-on-drop', () => ( { initExpandWidgetOnDrop: jest.fn() } ) );
jest.mock( '../panel/init-element-tiles', () => ( { initElementTiles: jest.fn() } ) );

describe( 'init', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should list the built-in widgets as element tiles', () => {
		// Act.
		init();

		// Assert.
		expect( initElementTiles ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should register the My Elements section in the My Widgets tab', () => {
		// Act.
		init();

		// Assert.
		expect( registerMyWidgetsSection ).toHaveBeenCalledWith( {
			id: 'my-elements',
			title: 'My Elements',
			component: CompositeWidgetsSection,
		} );
	} );
} );
