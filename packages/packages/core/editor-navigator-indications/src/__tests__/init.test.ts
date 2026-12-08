import { dispatchV1ReadyEvent } from 'test-utils';
import { injectIntoTop } from '@elementor/editor';
import { __privateSetReady } from '@elementor/editor-v1-adapters';

import { StructureIndicationsUI } from '../components/structure-indications-ui';
import { registerIndicators } from '../indicators';
import { init } from '../init';
import { refreshNavigatorIndicators } from '../legacy/navigator';
import { trackNavigatorLayout } from '../store/navigator-layout';
import { syncIndicators } from '../sync-indicators';

jest.mock( '@elementor/editor', () => ( { injectIntoTop: jest.fn() } ) );
jest.mock( '../components/structure-indications-ui', () => ( { StructureIndicationsUI: jest.fn() } ) );
jest.mock( '../indicators', () => ( { registerIndicators: jest.fn() } ) );
jest.mock( '../legacy/navigator', () => ( { refreshNavigatorIndicators: jest.fn() } ) );
jest.mock( '../store/navigator-layout', () => ( { trackNavigatorLayout: jest.fn() } ) );
jest.mock( '../sync-indicators', () => ( { syncIndicators: jest.fn() } ) );

describe( 'init', () => {
	afterEach( () => {
		__privateSetReady( false );
		jest.clearAllMocks();
	} );

	it( 'registers the indicators once v1 is ready, and refreshes rows already rendered', () => {
		// Arrange.
		init();
		expect( syncIndicators ).not.toHaveBeenCalled();

		// Act.
		dispatchV1ReadyEvent();

		// Assert.
		expect( registerIndicators ).toHaveBeenCalledTimes( 1 );
		expect( refreshNavigatorIndicators ).toHaveBeenCalledTimes( 1 );
		expect( syncIndicators ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'renders the structure filter into the editor', () => {
		// Act.
		init();

		// Assert.
		expect( trackNavigatorLayout ).toHaveBeenCalledTimes( 1 );
		expect( injectIntoTop ).toHaveBeenCalledWith( {
			id: 'structure-indications',
			component: StructureIndicationsUI,
		} );
	} );
} );
