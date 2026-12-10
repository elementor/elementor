import { __privateListenTo as listenTo } from '@elementor/editor-v1-adapters';

import { type StructureChange, subscribeToStructureChanges } from '../changes';
import { isNavigatorOpen, refreshNavigatorIndicators } from '../legacy/navigator';
import { syncIndicators } from '../sync-indicators';

jest.mock( '../changes', () => ( { subscribeToStructureChanges: jest.fn() } ) );
jest.mock( '../legacy/navigator', () => ( { isNavigatorOpen: jest.fn(), refreshNavigatorIndicators: jest.fn() } ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( {
	__privateListenTo: jest.fn( () => jest.fn() ),
	routeOpenEvent: jest.fn( ( route: string ) => ( { route } ) ),
} ) );

describe( 'syncIndicators', () => {
	let emit: ( change: StructureChange ) => void;
	let stop: () => void;

	beforeEach( () => {
		jest.useFakeTimers();
		jest.mocked( isNavigatorOpen ).mockReturnValue( true );
		jest.mocked( subscribeToStructureChanges ).mockImplementation( ( listener ) => {
			emit = listener;

			return jest.fn();
		} );
		stop = syncIndicators();
	} );

	afterEach( () => {
		stop();
		jest.useRealTimers();
		jest.clearAllMocks();
	} );

	const nextFrame = () => jest.advanceTimersByTime( 20 );

	it( 'refreshes only the changed rows, once per frame', () => {
		// Act.
		emit( [ 'a' ] );
		emit( [ 'b', 'a' ] );
		nextFrame();

		// Assert.
		expect( refreshNavigatorIndicators ).toHaveBeenCalledTimes( 1 );
		expect( refreshNavigatorIndicators ).toHaveBeenCalledWith( [ 'a', 'b' ] );
	} );

	it( 'refreshes every row when a change affects all of them', () => {
		// Act.
		emit( [ 'a' ] );
		emit( 'all' );
		nextFrame();

		// Assert.
		expect( refreshNavigatorIndicators ).toHaveBeenCalledWith( null );
	} );

	it( 'does nothing while the Structure panel is closed, and catches up when it opens', () => {
		// Arrange.
		jest.mocked( isNavigatorOpen ).mockReturnValue( false );
		const onNavigatorOpen = jest.mocked( listenTo ).mock.calls[ 0 ][ 1 ] as () => void;

		// Act.
		emit( [ 'a' ] );
		nextFrame();
		const callsWhileClosed = jest.mocked( refreshNavigatorIndicators ).mock.calls.length;
		jest.mocked( isNavigatorOpen ).mockReturnValue( true );
		onNavigatorOpen();
		nextFrame();

		// Assert.
		expect( callsWhileClosed ).toBe( 0 );
		expect( refreshNavigatorIndicators ).toHaveBeenCalledWith( null );
	} );
} );
