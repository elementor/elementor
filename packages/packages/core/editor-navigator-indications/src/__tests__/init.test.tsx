import { dispatchV1ReadyEvent } from 'test-utils';
import { __privateSetReady } from '@elementor/editor-v1-adapters';

import { init } from '../init';
import { type LegacyLayout, type LegacyWindow } from '../legacy/types';
import { mountNavigatorIndications } from '../mount';

jest.mock( '../mount', () => ( { mountNavigatorIndications: jest.fn() } ) );

type ShowListener = ( layout: LegacyLayout ) => void;

const createLayout = ( { withRows = true } = {} ) => {
	const listeners: Record< string, () => void > = {};
	const layout = {
		el: document.createElement( 'div' ),
		elements: {
			currentView: withRows ? { el: document.createElement( 'div' ), model: { get: jest.fn() } } : undefined,
		},
		once: ( event: string, callback: () => void ) => {
			listeners[ event ] = callback;
		},
	} as unknown as LegacyLayout;

	return { layout, destroy: () => listeners.destroy?.() };
};

const setupNavigator = ( currentLayout?: LegacyLayout ) => {
	let onShow: ShowListener = () => {};

	( window as LegacyWindow ).elementor = {
		navigator: {
			getLayout: () => currentLayout ?? null,
			on: ( _event: string, callback: ShowListener ) => {
				onShow = callback;
			},
		},
	};

	return { show: ( layout: LegacyLayout ) => onShow( layout ) };
};

describe( 'init', () => {
	beforeEach( () => {
		jest.mocked( mountNavigatorIndications ).mockImplementation( () => jest.fn() );
	} );

	afterEach( () => {
		delete ( window as LegacyWindow ).elementor;
		document.getElementById( 'elementor-structure-indications-styles' )?.remove();
		__privateSetReady( false );
		jest.clearAllMocks();
	} );

	it( 'adds its styles once v1 is ready', () => {
		// Arrange.
		setupNavigator();
		init();

		// Act.
		dispatchV1ReadyEvent();

		// Assert.
		expect( document.getElementById( 'elementor-structure-indications-styles' ) ).not.toBeNull();
	} );

	it( 'mounts when a layout is shown and cleans up when it is destroyed', () => {
		// Arrange.
		const cleanup = jest.fn();
		jest.mocked( mountNavigatorIndications ).mockReturnValue( cleanup );
		const { show } = setupNavigator();
		const { layout, destroy } = createLayout();
		init();
		dispatchV1ReadyEvent();

		// Act.
		show( layout );
		show( layout );
		destroy();

		// Assert.
		expect( mountNavigatorIndications ).toHaveBeenCalledTimes( 1 );
		expect( cleanup ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'mounts once per layout when documents switch', () => {
		// Arrange.
		const { show } = setupNavigator();
		const first = createLayout();
		const second = createLayout();
		init();
		dispatchV1ReadyEvent();

		// Act.
		show( first.layout );
		first.destroy();
		show( second.layout );

		// Assert.
		expect( mountNavigatorIndications ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'mounts into a Structure panel that was already showing', () => {
		// Arrange.
		const { layout } = createLayout();
		setupNavigator( layout );
		init();

		// Act.
		dispatchV1ReadyEvent();

		// Assert.
		expect( mountNavigatorIndications ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'waits for the rows before mounting', () => {
		// Arrange.
		const { layout } = createLayout( { withRows: false } );
		const { show } = setupNavigator();
		init();
		dispatchV1ReadyEvent();

		// Act.
		show( layout );

		// Assert.
		expect( mountNavigatorIndications ).not.toHaveBeenCalled();
	} );
} );
