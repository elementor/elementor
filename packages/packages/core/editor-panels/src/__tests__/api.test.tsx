import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { type V1Element } from '@elementor/editor-elements';
import {
	__privateIsRouteActive as isRouteActive,
	__privateRunCommand as runCommand,
	__privateUseRouteStatus as useRouteStatus,
} from '@elementor/editor-v1-adapters';
import {
	__createStore,
	__deleteStore,
	__dispatch,
	__registerSlice,
	__StoreProvider as StoreProvider,
} from '@elementor/store';
import { act, fireEvent, renderHook, screen } from '@testing-library/react';

import { createPanel, isPanelOpen, type PanelDeclaration, registerPanel, useOpenPanelId } from '../api';
import { Panel, PanelBody, PanelHeader, PanelHeaderTitle } from '../components/external';
import Panels from '../components/internal/panels';
import { slice } from '../store';

jest.mock( '@elementor/editor-v1-adapters' );

const MOCK_ELEMENT_ID = 'element-123';
const MOCK_CONTAINER = { id: MOCK_ELEMENT_ID };

const mockedUseRouteStatus = jest.mocked( useRouteStatus );
const getElementsFnGetter =
	( id = MOCK_ELEMENT_ID ) =>
	() => {
		return [ { model: { get: () => id } } ] as unknown as V1Element[];
	};
const mockedGetSelectedElements = jest.fn();
const mockedGetContainer = jest.fn();
global.window.elementor = {
	selection: {
		getElements: mockedGetSelectedElements,
	},
	getContainer: mockedGetContainer,
};
const mockedRunCommand = jest.mocked( runCommand );

describe( 'panels api', () => {
	beforeEach( () => {
		// Setup for the environment.
		document.body.innerHTML = `
			<div id="elementor-editor-wrapper">
				<div id="elementor-panel-inner"></div>
			</div>
		`;

		mockedUseRouteStatus.mockReturnValue( {
			isActive: false,
			isBlocked: false,
		} );
	} );

	afterEach( () => {
		// Cleanup for the environment.
		document.body.innerHTML = '';
	} );

	it( 'should open the panel when triggering `open` action', () => {
		// Arrange.
		const mockPanel = createMockPanel();

		registerPanel( mockPanel.panel );

		// Act.
		renderPanel( mockPanel );

		// Assert.
		expect( screen.queryByText( 'Test Panel Header' ) ).not.toBeInTheDocument();
		expect( screen.queryByText( 'Test Panel Body' ) ).not.toBeInTheDocument();

		// Act.
		fireEvent.click( screen.getByText( 'Open Panel' ) );

		// Assert.
		expect( screen.getByText( 'Test Panel Header' ) ).toBeInTheDocument();
		expect( screen.getByText( 'Test Panel Body' ) ).toBeInTheDocument();
	} );

	it( 'should close the panel when triggering `close` action', () => {
		// Arrange.
		const mockPanel = createMockPanel();

		registerPanel( mockPanel.panel );

		jest.mocked( useRouteStatus ).mockReturnValue( {
			isActive: true,
			isBlocked: false,
		} );

		// Act.
		renderPanel( mockPanel );

		fireEvent.click( screen.getByText( 'Open Panel' ) );

		// Assert.
		expect( screen.getByText( 'Test Panel Header' ) ).toBeInTheDocument();
		expect( screen.getByText( 'Test Panel Body' ) ).toBeInTheDocument();

		// Act.
		fireEvent.click( screen.getByText( 'Close Panel' ) );

		// Assert.
		expect( screen.queryByText( 'Test Panel Header' ) ).not.toBeInTheDocument();
		expect( screen.queryByText( 'Test Panel Body' ) ).not.toBeInTheDocument();
	} );

	it( 'should keep the panel mounted when keepMounted is true', () => {
		// Arrange.
		const mockPanel = createMockPanel( { keepMounted: true } );

		registerPanel( mockPanel.panel );

		jest.mocked( useRouteStatus ).mockReturnValue( {
			isActive: true,
			isBlocked: false,
		} );

		// Act.
		renderPanel( mockPanel );

		// Assert.
		const mountedPanelBody = screen.getByText( 'Test Panel Body' );
		expect( mountedPanelBody ).toBeInTheDocument();
		expect( mountedPanelBody ).not.toBeVisible();

		// Act.
		fireEvent.click( screen.getByText( 'Open Panel' ) );

		// Assert.
		expect( screen.getByText( 'Test Panel Body' ) ).toBeVisible();

		// Act.
		fireEvent.click( screen.getByText( 'Close Panel' ) );

		// Assert.
		expect( mountedPanelBody ).toBeInTheDocument();
		expect( mountedPanelBody ).not.toBeVisible();
	} );

	it( 'should not open the panel if the panel was not registered', () => {
		// Arrange.
		const mockPanel = createMockPanel();

		// Act.
		renderPanel( mockPanel );

		fireEvent.click( screen.getByText( 'Open Panel' ) );

		// Assert.
		expect( screen.queryByText( 'Test Panel Header' ) ).not.toBeInTheDocument();
		expect( screen.queryByText( 'Test Panel Body' ) ).not.toBeInTheDocument();
	} );

	it( 'should block open panel when isBlocked state equals `true`', () => {
		// Arrange.
		const mockPanel = createMockPanel();

		registerPanel( mockPanel.panel );

		mockedUseRouteStatus.mockReturnValue( {
			isActive: false,
			isBlocked: true,
		} );

		// Act.
		renderPanel( mockPanel );

		// Assert.
		expect( screen.getByText( 'Open Panel' ) ).toBeDisabled();
	} );

	it( 'should run callbacks on open and close', () => {
		// Arrange.
		let opened = false;
		let closed = false;

		mockedUseRouteStatus.mockReturnValue( {
			isActive: true,
			isBlocked: false,
		} );

		const mockPanel = createMockPanel( {
			onOpen: () => {
				opened = true;
			},
			onClose: async () => {
				closed = true;
			},
		} );

		renderPanel( mockPanel );

		// Act.
		fireEvent.click( screen.getByText( 'Open Panel' ) );

		// Assert.
		expect( opened ).toBe( true );

		// Act.
		fireEvent.click( screen.getByText( 'Close Panel' ) );

		// Assert.
		expect( closed ).toBe( true );
	} );

	it( 'should share state snapshot between open and close actions', async () => {
		// Arrange.
		const onClose = jest.fn();
		const state = { foo: 'bar' };

		const mockPanel = createMockPanel( {
			onOpen: () => state,
			onClose,
		} );

		__registerSlice( slice );
		registerPanel( mockPanel.panel );

		// Act.
		const { open, close } = renderHook( () => mockPanel.usePanelActions(), {
			wrapper: ( { children } ) => <StoreProvider store={ __createStore() }>{ children }</StoreProvider>,
		} ).result.current;

		await act( async () => {
			await open();
			await close();
		} );

		// Assert.
		expect( onClose ).toHaveBeenCalledWith( state );
	} );

	describe( 'isOpenPreviousElement functionality', () => {
		beforeEach( () => {
			mockedGetSelectedElements.mockReturnValue( getElementsFnGetter()() );
			mockedGetContainer.mockReturnValue( MOCK_CONTAINER );
			mockedRunCommand.mockClear();
		} );

		afterEach( () => {
			__deleteStore();
		} );

		it( 'should store and restore previous element when isOpenPreviousElement is true', async () => {
			// Arrange.
			const mockPanel = createMockPanel( { isOpenPreviousElement: true } );

			__registerSlice( slice );
			registerPanel( mockPanel.panel );

			// Act.
			const { open, close } = renderHook( () => mockPanel.usePanelActions(), {
				wrapper: ( { children } ) => <StoreProvider store={ __createStore() }>{ children }</StoreProvider>,
			} ).result.current;

			await act( async () => {
				await open();
			} );

			// Assert.
			expect( mockedGetSelectedElements ).toHaveBeenCalled();

			// Act.
			await act( async () => {
				await close();
			} );

			// Assert.
			expect( mockedRunCommand ).toHaveBeenCalledWith( 'document/elements/select', {
				container: MOCK_CONTAINER,
			} );
		} );

		it( 'should not store or restore previous element when isOpenPreviousElement is false', async () => {
			// Arrange.
			const mockPanel = createMockPanel( { isOpenPreviousElement: false } );

			__registerSlice( slice );
			registerPanel( mockPanel.panel );

			// Act.
			const { open, close } = renderHook( () => mockPanel.usePanelActions(), {
				wrapper: ( { children } ) => <StoreProvider store={ __createStore() }>{ children }</StoreProvider>,
			} ).result.current;

			await act( async () => {
				await open();
				await close();
			} );

			// Assert.
			expect( mockedGetSelectedElements ).not.toHaveBeenCalled();
			expect( mockedRunCommand ).not.toHaveBeenCalled();
		} );

		it( 'should not store or restore previous element when isOpenPreviousElement is undefined (default)', async () => {
			// Arrange.
			const mockPanel = createMockPanel();

			__registerSlice( slice );
			registerPanel( mockPanel.panel );

			// Act.
			const { open, close } = renderHook( () => mockPanel.usePanelActions(), {
				wrapper: ( { children } ) => <StoreProvider store={ __createStore() }>{ children }</StoreProvider>,
			} ).result.current;

			await act( async () => {
				await open();
				await close();
			} );

			// Assert.
			expect( mockedGetSelectedElements ).not.toHaveBeenCalled();
			expect( mockedRunCommand ).not.toHaveBeenCalled();
		} );

		it( 'should handle case when no element is selected during open', async () => {
			// Arrange.
			mockedGetSelectedElements.mockReturnValue( [] );

			const mockPanel = createMockPanel( { isOpenPreviousElement: true } );

			__registerSlice( slice );
			registerPanel( mockPanel.panel );

			// Act.
			const { open, close } = renderHook( () => mockPanel.usePanelActions(), {
				wrapper: ( { children } ) => <StoreProvider store={ __createStore() }>{ children }</StoreProvider>,
			} ).result.current;

			await act( async () => {
				await open();
				await close();
			} );

			// Assert.
			expect( mockedGetSelectedElements ).toHaveBeenCalled();
			expect( mockedRunCommand ).not.toHaveBeenCalled();
		} );

		it( 'should not restore element when panel is blocked during close', async () => {
			// Arrange.
			const mockPanel = createMockPanel( { isOpenPreviousElement: true } );

			__registerSlice( slice );
			registerPanel( mockPanel.panel );

			mockedUseRouteStatus.mockReturnValue( {
				isActive: true,
				isBlocked: true,
			} );

			// Act.
			const { open, close } = renderHook( () => mockPanel.usePanelActions(), {
				wrapper: ( { children } ) => <StoreProvider store={ __createStore() }>{ children }</StoreProvider>,
			} ).result.current;
			await act( async () => {
				await open();
			} );
			await act( async () => {
				await close();
			} );

			// Assert.
			expect( mockedGetSelectedElements ).not.toHaveBeenCalled();
			expect( mockedRunCommand ).not.toHaveBeenCalled();
		} );

		it( 'should clear previous element reference after restoring', async () => {
			// Arrange.
			const mockPanel = createMockPanel( { isOpenPreviousElement: true } );

			__registerSlice( slice );
			registerPanel( mockPanel.panel );

			// Act.
			const { open, close } = renderHook( () => mockPanel.usePanelActions(), {
				wrapper: ( { children } ) => <StoreProvider store={ __createStore() }>{ children }</StoreProvider>,
			} ).result.current;
			await act( async () => {
				await open();
				await close();
			} );

			mockedGetSelectedElements.mockClear();
			mockedRunCommand.mockClear();

			await act( async () => {
				await open();
				await close();
			} );

			// Assert.
			expect( mockedGetSelectedElements ).toHaveBeenCalled();
			expect( mockedRunCommand ).toHaveBeenCalledWith( 'document/elements/select', {
				container: MOCK_CONTAINER,
			} );
		} );
	} );
} );

describe( 'isPanelOpen', () => {
	let store: ReturnType< typeof __createStore >;

	beforeEach( () => {
		__registerSlice( slice );
		store = __createStore();
	} );

	afterEach( () => {
		__deleteStore();
	} );

	it( 'should be true only when the panel is the open one and the V2 route is active', () => {
		// Arrange.
		jest.mocked( isRouteActive ).mockImplementation( ( route ) => route === 'panel/v2' );
		__dispatch( slice.actions.open( 'editing-panel' ) );

		// Assert.
		expect( isPanelOpen( 'editing-panel' ) ).toBe( true );
	} );

	it( 'should be false when a different panel is the open one', () => {
		// Arrange.
		jest.mocked( isRouteActive ).mockImplementation( ( route ) => route === 'panel/v2' );
		__dispatch( slice.actions.open( 'design-system' ) );

		// Assert.
		expect( isPanelOpen( 'editing-panel' ) ).toBe( false );
	} );

	it( 'should be false when the V2 route is not active', () => {
		// Arrange.
		jest.mocked( isRouteActive ).mockReturnValue( false );
		__dispatch( slice.actions.open( 'editing-panel' ) );

		// Assert.
		expect( isPanelOpen( 'editing-panel' ) ).toBe( false );
	} );

	it( 'should be false when no panel is open', () => {
		// Arrange.
		jest.mocked( isRouteActive ).mockReturnValue( true );

		// Assert.
		expect( isPanelOpen( 'editing-panel' ) ).toBe( false );
	} );

	it( 'should expose the open panel id from the store regardless of the route or edit mode', () => {
		// Arrange.
		jest.mocked( isRouteActive ).mockReturnValue( false );
		const { result } = renderHook( () => useOpenPanelId(), {
			wrapper: ( { children } ) => <StoreProvider store={ store }>{ children }</StoreProvider>,
		} );

		// Assert.
		expect( result.current ).toBeNull();

		// Act.
		act( () => {
			__dispatch( slice.actions.open( 'design-system' ) );
		} );

		// Assert.
		expect( result.current ).toBe( 'design-system' );

		// Act.
		act( () => {
			__dispatch( slice.actions.close() );
		} );

		// Assert.
		expect( result.current ).toBeNull();
	} );
} );

function createMockPanel( options: Partial< PanelDeclaration > = {} ) {
	return createPanel( {
		id: 'test-panel',
		component: () => (
			<Panel>
				<PanelHeader>
					<PanelHeaderTitle>Test Panel Header</PanelHeaderTitle>
				</PanelHeader>
				<PanelBody>
					<p>Test Panel Body</p>
				</PanelBody>
			</Panel>
		),
		...options,
	} );
}

function renderPanel( panel: ReturnType< typeof createPanel > ) {
	const Trigger = () => {
		const { isOpen, isBlocked } = panel.usePanelStatus();
		const { open, close } = panel.usePanelActions();

		return (
			<button onClick={ () => ( isOpen ? close() : open() ) } disabled={ isBlocked }>
				{ isOpen ? 'Close Panel' : 'Open Panel' }
			</button>
		);
	};

	__registerSlice( slice );

	renderWithTheme(
		<StoreProvider store={ __createStore() }>
			<Panels />
			<Trigger />
		</StoreProvider>
	);
}
