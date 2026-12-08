import { dispatchV1ReadyEvent } from 'test-utils';
import { __privateSetReady } from '@elementor/editor-v1-adapters';

import { registerIndicators } from '../indicators';
import { init } from '../init';
import { refreshNavigatorIndicators } from '../legacy/navigator';
import { syncIndicators } from '../sync-indicators';

jest.mock( '../indicators' );
jest.mock( '../legacy/navigator' );
jest.mock( '../sync-indicators' );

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
} );
