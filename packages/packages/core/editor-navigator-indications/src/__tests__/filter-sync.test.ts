import { __privateListenTo as listenTo } from '@elementor/editor-v1-adapters';

import { subscribeToStructureChanges } from '../changes';
import { isCustomCssAvailable } from '../config';
import { collectStructureFilter } from '../data/filter-tree';
import { connectStructureFilter } from '../filter-sync';
import { isNavigatorOpen } from '../legacy/navigator';
import { type LegacyModel, type LegacyWindow, type NavigatorLayout } from '../legacy/types';
import { getFilterResult } from '../store/filter-result';
import { setStructureFilters } from '../store/structure-filters';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	__privateListenTo: jest.fn( () => jest.fn() ),
	commandEndEvent: ( command: string ) => ( { type: 'command', name: command } ),
	routeOpenEvent: ( route: string ) => ( { type: 'route', name: route } ),
} ) );
jest.mock( '../changes', () => ( { subscribeToStructureChanges: jest.fn( () => jest.fn() ) } ) );
jest.mock( '../config', () => ( { isCustomCssAvailable: jest.fn() } ) );
jest.mock( '../indicators', () => ( { hasInteractions: jest.fn(), hasCustomCss: jest.fn() } ) );
jest.mock( '../data/filter-tree', () => ( { collectStructureFilter: jest.fn() } ) );
jest.mock( '../legacy/navigator', () => ( {
	isNavigatorOpen: jest.fn(),
	getCurrentDocumentId: () => ( window as LegacyWindow ).elementor?.documents?.getCurrentId?.() ?? null,
} ) );

const createLayout = () =>
	( {
		getRootModel: () => ( { get: jest.fn() } ) as LegacyModel,
		applyStructureFilter: jest.fn(),
	} ) as unknown as NavigatorLayout & { applyStructureFilter: jest.Mock };

const getRouteOpenListener = () =>
	jest.mocked( listenTo ).mock.calls.find( ( [ event ] ) => ! Array.isArray( event ) )?.[ 1 ] as () => void;

describe( 'connectStructureFilter', () => {
	let disconnect: () => void;

	beforeEach( () => {
		jest.useFakeTimers();
		sessionStorage.clear();
		( window as LegacyWindow ).elementor = { documents: { getCurrentId: () => 1 } };
		jest.mocked( isCustomCssAvailable ).mockReturnValue( true );
		jest.mocked( isNavigatorOpen ).mockReturnValue( true );
		jest.mocked( collectStructureFilter ).mockReturnValue( {
			matchIds: new Set( [ 'a', 'b' ] ),
			contextIds: new Set( [ 'parent' ] ),
		} );
		setStructureFilters( { interactions: false, css: false } );
	} );

	afterEach( () => {
		disconnect?.();
		delete ( window as LegacyWindow ).elementor;
		jest.useRealTimers();
		jest.clearAllMocks();
	} );

	it( 'does no work while no filter is on', () => {
		// Arrange.
		const layout = createLayout();

		// Act.
		disconnect = connectStructureFilter( layout );

		// Assert.
		expect( collectStructureFilter ).not.toHaveBeenCalled();
		expect( layout.applyStructureFilter ).not.toHaveBeenCalled();
		expect( getFilterResult() ).toEqual( { isActive: false, matchCount: 0 } );
	} );

	it( 'filters the layout once per frame when a filter turns on', () => {
		// Arrange.
		const layout = createLayout();
		disconnect = connectStructureFilter( layout );

		// Act.
		setStructureFilters( { interactions: true, css: false } );
		setStructureFilters( { interactions: true, css: true } );
		jest.runAllTimers();

		// Assert.
		expect( layout.applyStructureFilter ).toHaveBeenCalledTimes( 1 );
		expect( layout.applyStructureFilter ).toHaveBeenCalledWith( {
			isActive: true,
			matchIds: new Set( [ 'a', 'b' ] ),
			contextIds: new Set( [ 'parent' ] ),
		} );
		expect( getFilterResult() ).toEqual( { isActive: true, matchCount: 2 } );
	} );

	it( 'clears the layout once when the filters turn off', () => {
		// Arrange.
		const layout = createLayout();
		setStructureFilters( { interactions: true, css: false } );
		disconnect = connectStructureFilter( layout );

		// Act.
		setStructureFilters( { interactions: false, css: false } );
		jest.runAllTimers();

		// Assert.
		expect( layout.applyStructureFilter ).toHaveBeenLastCalledWith( {
			isActive: false,
			matchIds: new Set(),
			contextIds: new Set(),
		} );
		expect( getFilterResult() ).toEqual( { isActive: false, matchCount: 0 } );
	} );

	it( 'waits for the Structure panel to open before filtering again', () => {
		// Arrange.
		const layout = createLayout();
		setStructureFilters( { interactions: true, css: false } );
		disconnect = connectStructureFilter( layout );
		layout.applyStructureFilter.mockClear();
		jest.mocked( isNavigatorOpen ).mockReturnValue( false );

		// Act.
		jest.mocked( subscribeToStructureChanges ).mock.calls[ 0 ][ 0 ]( 'all' );
		jest.runAllTimers();
		const callsWhileClosed = layout.applyStructureFilter.mock.calls.length;

		jest.mocked( isNavigatorOpen ).mockReturnValue( true );
		getRouteOpenListener()();
		jest.runAllTimers();

		// Assert.
		expect( callsWhileClosed ).toBe( 0 );
		expect( layout.applyStructureFilter ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'stops listening on cleanup', () => {
		// Arrange.
		const layout = createLayout();
		disconnect = connectStructureFilter( layout );

		// Act.
		disconnect();
		setStructureFilters( { interactions: true, css: false } );
		jest.runAllTimers();

		// Assert.
		expect( layout.applyStructureFilter ).not.toHaveBeenCalled();
	} );
} );
