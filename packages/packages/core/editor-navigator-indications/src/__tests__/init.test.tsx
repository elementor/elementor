import { dispatchV1ReadyEvent } from 'test-utils';
import { __privateSetReady } from '@elementor/editor-v1-adapters';

import { init } from '../init';
import { type LegacyWindow, type NavigatorLayout } from '../legacy/types';
import { mountNavigatorIndications } from '../mount';

jest.mock( '../mount', () => ( { mountNavigatorIndications: jest.fn() } ) );

type Action = ( layout: NavigatorLayout ) => void;

const setupHooks = ( currentLayout?: NavigatorLayout & { isRendered?: boolean } ) => {
	const actions: Record< string, Action > = {};
	const addFilter = jest.fn();

	( window as LegacyWindow ).elementor = {
		hooks: {
			addFilter,
			addAction: ( name: string, callback: Action ) => {
				actions[ name ] = callback;
			},
		},
		navigator: { getLayout: () => currentLayout ?? null },
	};

	return { actions, addFilter };
};

const createLayout = () => ( {} ) as NavigatorLayout;

describe( 'init', () => {
	beforeEach( () => {
		jest.mocked( mountNavigatorIndications ).mockImplementation( () => jest.fn() );
	} );

	afterEach( () => {
		delete ( window as LegacyWindow ).elementor;
		__privateSetReady( false );
		jest.clearAllMocks();
	} );

	it( 'registers the badges filter once v1 is ready', () => {
		// Arrange.
		const { addFilter } = setupHooks();
		init();

		// Act.
		dispatchV1ReadyEvent();

		// Assert.
		expect( addFilter ).toHaveBeenCalledWith( 'navigator/element/badges', expect.any( Function ) );
	} );

	it( 'mounts on layout show and cleans up on layout destroy', () => {
		// Arrange.
		const { actions } = setupHooks();
		const cleanup = jest.fn();
		const layout = createLayout();
		jest.mocked( mountNavigatorIndications ).mockReturnValue( cleanup );
		init();
		dispatchV1ReadyEvent();

		// Act.
		actions[ 'navigator/layout/show' ]( layout );
		actions[ 'navigator/layout/show' ]( layout );
		actions[ 'navigator/layout/destroy' ]( layout );

		// Assert.
		expect( mountNavigatorIndications ).toHaveBeenCalledTimes( 1 );
		expect( cleanup ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'mounts once per layout when documents switch', () => {
		// Arrange.
		const { actions } = setupHooks();
		const cleanups = [ jest.fn(), jest.fn() ];
		const [ first, second ] = [ createLayout(), createLayout() ];
		jest.mocked( mountNavigatorIndications )
			.mockReturnValueOnce( cleanups[ 0 ] )
			.mockReturnValueOnce( cleanups[ 1 ] );
		init();
		dispatchV1ReadyEvent();

		// Act.
		actions[ 'navigator/layout/show' ]( first );
		actions[ 'navigator/layout/destroy' ]( first );
		actions[ 'navigator/layout/show' ]( second );

		// Assert.
		expect( cleanups[ 0 ] ).toHaveBeenCalledTimes( 1 );
		expect( cleanups[ 1 ] ).not.toHaveBeenCalled();
		expect( mountNavigatorIndications ).toHaveBeenLastCalledWith( second );
	} );

	it( 'mounts into a Structure panel that was already showing', () => {
		// Arrange.
		const layout = { ...createLayout(), isRendered: true };
		setupHooks( layout );
		init();

		// Act.
		dispatchV1ReadyEvent();

		// Assert.
		expect( mountNavigatorIndications ).toHaveBeenCalledWith( layout );
	} );
} );
