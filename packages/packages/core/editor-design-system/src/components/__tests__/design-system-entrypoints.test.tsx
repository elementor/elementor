import * as React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { usePanelActions, usePanelStatus } from '../../design-system-panel';
import { captureOpenContext, skipElementsPanelRestore } from '../../design-system-session';
import { getActiveDesignSystemView, setPendingDesignSystemHome, setPendingDesignSystemTab } from '../../initial-tab';
import { leaveDesignSystem } from '../../leave-design-system';
import { requestLeave } from '../../leave-requester';
import { DesignSystemEntrypoints } from '../design-system-entrypoints';

const EVENT_OPEN_DEFAULTS = 'elementor/open-default-styles';
const EVENT_OPEN_VARIABLES = 'elementor/open-variables-manager';
const EVENT_OPEN_CLASSES = 'elementor/open-global-classes-manager';
const EVENT_TOGGLE = 'elementor/toggle-design-system';
const EVENT_SET_TAB = 'elementor/design-system/set-tab';
const V1_ELEMENTS_PANEL_ROUTE = 'panel/elements/categories';

const mockSaveDocument = jest.fn().mockResolvedValue( undefined );
const mockUseActiveDocument = jest.fn().mockReturnValue( null );

jest.mock( '@elementor/editor-documents', () => ( {
	__useActiveDocument: ( ...args: unknown[] ) => mockUseActiveDocument( ...args ),
	__useActiveDocumentActions: () => ( { save: mockSaveDocument } ),
} ) );

jest.mock( '@elementor/editor-ui', () => ( {
	...jest.requireActual( '@elementor/editor-ui' ),
	ThemeProvider: ( { children }: { children: React.ReactNode } ) => <>{ children }</>,
	useDialog: jest.fn(),
} ) );

import { useDialog } from '@elementor/editor-ui';

jest.mock( '../../design-system-panel', () => ( {
	usePanelActions: jest.fn(),
	usePanelStatus: jest.fn(),
} ) );

jest.mock( '../../design-system-session', () => ( {
	captureOpenContext: jest.fn(),
	skipElementsPanelRestore: jest.fn(),
} ) );
jest.mock( '../../leave-design-system', () => ( { leaveDesignSystem: jest.fn( () => Promise.resolve() ) } ) );
jest.mock( '../../leave-requester', () => ( {
	requestLeave: jest.fn( ( after: () => void ) => after() ),
} ) );

jest.mock( '../../initial-tab', () => ( {
	getActiveDesignSystemView: jest.fn( () => null ),
	setPendingDesignSystemTab: jest.fn(),
	setPendingDesignSystemHome: jest.fn(),
	getInitialDesignSystemTab: jest.fn( () => 'defaults' ),
	getInitialDesignSystemView: jest.fn( () => null ),
	persistDesignSystemTab: jest.fn(),
	notifyDesignSystemViewChange: jest.fn(),
	notifyDesignSystemTabChange: jest.fn(),
} ) );

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	__privateListenTo: jest.fn( () => jest.fn() ),
	__privateOpenRoute: jest.fn(),
	routeOpenEvent: jest.fn( ( route: string ) => `route:open:${ route }` ),
} ) );

jest.mock( '@elementor/editor-panels', () => ( {
	__useOpenPanelId: jest.fn( () => null ),
} ) );

jest.mock( '@elementor/editor-sidebar', () => ( {
	isEditorExperienceEnabled: jest.fn( () => false ),
} ) );

let mockSwitchToLegacyCallback: ( () => void ) | null = null;

jest.mock( '@elementor/editor-elements-panel', () => ( {
	useOnSwitchToLegacyElementsPanel: ( cb: () => void ) => {
		mockSwitchToLegacyCallback = cb;
	},
} ) );

jest.mock( '@wordpress/i18n', () => ( {
	__: ( str: string ) => str,
} ) );

import { __useOpenPanelId as useOpenPanelId } from '@elementor/editor-panels';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { __privateListenTo as listenTo, __privateOpenRoute as openRoute } from '@elementor/editor-v1-adapters';

function dispatchWindowEvent( type: string, detail?: Record< string, unknown > ) {
	window.dispatchEvent( new CustomEvent( type, detail ? { detail } : undefined ) );
}

function capturedListenToHandlers( eventKey: string ): Array< () => void > {
	return jest
		.mocked( listenTo )
		.mock.calls.filter( ( [ event ] ) => ( event as unknown as string ) === eventKey )
		.map( ( [ , handler ] ) => handler as () => void );
}

async function fireRoutePanelOpen() {
	const key = `route:open:${ V1_ELEMENTS_PANEL_ROUTE }`;
	const handlers = capturedListenToHandlers( key );
	await act( async () => {
		handlers.forEach( ( h ) => h() );
	} );
}

describe( 'DesignSystemEntrypoints', () => {
	const mockOpen = jest.fn();
	const mockClose = jest.fn();
	const mockOpenSaveDialog = jest.fn();
	const mockCloseSaveDialog = jest.fn();

	beforeEach( () => {
		jest.clearAllMocks();
		mockSwitchToLegacyCallback = null;
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( false );

		jest.mocked( usePanelActions ).mockReturnValue( {
			open: mockOpen,
			close: mockClose,
		} );

		jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: false, isBlocked: false } );
		jest.mocked( useOpenPanelId ).mockReturnValue( null );
		jest.mocked( getActiveDesignSystemView ).mockReturnValue( null );
		mockUseActiveDocument.mockReturnValue( null );

		jest.mocked( useDialog ).mockReturnValue( {
			open: mockOpenSaveDialog,
			close: mockCloseSaveDialog,
			isOpen: false,
		} );

		window.history.pushState( {}, '', '/' );
	} );

	describe( 'toggle event — panel is closed', () => {
		it( 'should dispatch open-defaults event when toggled with defaults tab', () => {
			const dispatchSpy = jest.spyOn( window, 'dispatchEvent' );
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'defaults' } );
			} );

			const dispatched = dispatchSpy.mock.calls.map( ( [ e ]: [ Event ] ) => ( e as Event ).type );
			expect( dispatched ).toContain( EVENT_OPEN_DEFAULTS );

			dispatchSpy.mockRestore();
		} );

		it( 'should dispatch open-variables event when toggled with variables tab', () => {
			const dispatchSpy = jest.spyOn( window, 'dispatchEvent' );
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'variables' } );
			} );

			const dispatched = dispatchSpy.mock.calls.map( ( [ e ]: [ Event ] ) => ( e as Event ).type );
			expect( dispatched ).toContain( EVENT_OPEN_VARIABLES );

			dispatchSpy.mockRestore();
		} );

		it( 'should dispatch open-classes event when toggled with classes tab', () => {
			const dispatchSpy = jest.spyOn( window, 'dispatchEvent' );
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'classes' } );
			} );

			const dispatched = dispatchSpy.mock.calls.map( ( [ e ]: [ Event ] ) => ( e as Event ).type );
			expect( dispatched ).toContain( EVENT_OPEN_CLASSES );

			dispatchSpy.mockRestore();
		} );

		it( 'should ignore toggle events with an invalid tab value', () => {
			const dispatchSpy = jest.spyOn( window, 'dispatchEvent' );
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'invalid' } );
			} );

			const relevant = dispatchSpy.mock.calls
				.map( ( [ e ]: [ Event ] ) => ( e as Event ).type )
				.filter( ( t: string ) =>
					[ EVENT_OPEN_DEFAULTS, EVENT_OPEN_VARIABLES, EVENT_OPEN_CLASSES, EVENT_SET_TAB ].includes( t )
				);
			expect( relevant ).toHaveLength( 0 );

			dispatchSpy.mockRestore();
		} );
	} );

	describe( 'toggle event — panel is open', () => {
		beforeEach( () => {
			jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
		} );

		it( 'should close the panel when toggled with home while the hub is active', () => {
			jest.mocked( getActiveDesignSystemView ).mockReturnValue( null );

			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { home: true } );
			} );

			expect( mockClose ).toHaveBeenCalled();
		} );

		it( 'should close variables panel when toggled with variables while variables is active', () => {
			jest.mocked( getActiveDesignSystemView ).mockReturnValue( 'variables' );

			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'variables' } );
			} );

			expect( mockClose ).toHaveBeenCalled();
		} );

		it( 'should close classes panel when toggled with classes while classes is active', () => {
			jest.mocked( getActiveDesignSystemView ).mockReturnValue( 'classes' );

			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'classes' } );
			} );

			expect( mockClose ).toHaveBeenCalled();
		} );
	} );

	describe( 'open-* events — panel is already open', () => {
		beforeEach( () => {
			jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
		} );

		it.each( [
			[ EVENT_OPEN_DEFAULTS, 'defaults' ],
			[ EVENT_OPEN_VARIABLES, 'variables' ],
			[ EVENT_OPEN_CLASSES, 'classes' ],
		] )( 'should switch the section and keep the captured context when %s fires', ( eventName, expectedTab ) => {
			// Arrange.
			const dispatchSpy = jest.spyOn( window, 'dispatchEvent' );
			render( <DesignSystemEntrypoints /> );

			// Act.
			act( () => {
				dispatchWindowEvent( eventName );
			} );

			// Assert.
			const setTabEvents = dispatchSpy.mock.calls
				.map( ( [ e ]: [ Event ] ) => e as CustomEvent )
				.filter( ( e: CustomEvent ) => e.type === EVENT_SET_TAB );

			expect( setTabEvents ).toHaveLength( 1 );
			expect( setTabEvents[ 0 ].detail ).toEqual( { tab: expectedTab } );
			expect( captureOpenContext ).not.toHaveBeenCalled();
			expect( openRoute ).not.toHaveBeenCalled();

			dispatchSpy.mockRestore();
		} );
	} );

	describe( 'open from defaults/variables/classes events (via route handoff)', () => {
		it( 'should capture the open context before leaving through the route when the panel is closed', () => {
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_OPEN_CLASSES );
			} );

			expect( captureOpenContext ).toHaveBeenCalledTimes( 1 );
			expect( jest.mocked( captureOpenContext ).mock.invocationCallOrder[ 0 ] ).toBeLessThan(
				jest.mocked( openRoute ).mock.invocationCallOrder[ 0 ]
			);
		} );

		it( 'should call openRoute when open-defaults event fires', () => {
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_OPEN_DEFAULTS );
			} );

			expect( jest.mocked( openRoute ) ).toHaveBeenCalledWith( V1_ELEMENTS_PANEL_ROUTE );
		} );

		it( 'should call openRoute when open-variables event fires', () => {
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_OPEN_VARIABLES );
			} );

			expect( jest.mocked( openRoute ) ).toHaveBeenCalledWith( V1_ELEMENTS_PANEL_ROUTE );
		} );

		it( 'should call openRoute when open-classes event fires', () => {
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_OPEN_CLASSES );
			} );

			expect( jest.mocked( openRoute ) ).toHaveBeenCalledWith( V1_ELEMENTS_PANEL_ROUTE );
		} );

		it( 'should call setPendingDesignSystemTab("defaults") and open() after route resolves for defaults', async () => {
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_OPEN_DEFAULTS );
			} );

			await fireRoutePanelOpen();

			expect( jest.mocked( setPendingDesignSystemTab ) ).toHaveBeenCalledWith( 'defaults' );
			expect( mockOpen ).toHaveBeenCalled();
		} );

		it( 'should call setPendingDesignSystemTab("variables") and open() after route resolves for variables', async () => {
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_OPEN_VARIABLES );
			} );

			await fireRoutePanelOpen();

			expect( jest.mocked( setPendingDesignSystemTab ) ).toHaveBeenCalledWith( 'variables' );
			expect( mockOpen ).toHaveBeenCalled();
		} );

		it( 'should call setPendingDesignSystemTab("classes") and open() after route resolves for classes', async () => {
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_OPEN_CLASSES );
			} );

			await fireRoutePanelOpen();

			expect( jest.mocked( setPendingDesignSystemTab ) ).toHaveBeenCalledWith( 'classes' );
			expect( mockOpen ).toHaveBeenCalled();
		} );

		it( 'should not call open() if route fires without a pending tab', async () => {
			render( <DesignSystemEntrypoints /> );

			await fireRoutePanelOpen();

			expect( mockOpen ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'open context capture', () => {
		afterEach( () => {
			jest.useRealTimers();
		} );

		it( 'should capture the context before the redirect when opening to home', () => {
			// Arrange.
			render( <DesignSystemEntrypoints /> );

			// Act.
			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { home: true } );
			} );

			// Assert.
			expect( captureOpenContext ).toHaveBeenCalledTimes( 1 );
			expect( jest.mocked( captureOpenContext ).mock.invocationCallOrder[ 0 ] ).toBeLessThan(
				jest.mocked( openRoute ).mock.invocationCallOrder[ 0 ]
			);
		} );

		it.each( [ EVENT_OPEN_DEFAULTS, EVENT_OPEN_VARIABLES, EVENT_OPEN_CLASSES ] )(
			'should capture the context before the redirect on %s',
			( eventName ) => {
				// Arrange.
				render( <DesignSystemEntrypoints /> );

				// Act.
				act( () => {
					dispatchWindowEvent( eventName );
				} );

				// Assert.
				expect( captureOpenContext ).toHaveBeenCalledTimes( 1 );
				expect( jest.mocked( captureOpenContext ).mock.invocationCallOrder[ 0 ] ).toBeLessThan(
					jest.mocked( openRoute ).mock.invocationCallOrder[ 0 ]
				);
			}
		);

		it( 'should capture the context before opening from the URL', async () => {
			// Arrange.
			jest.useFakeTimers();
			window.history.pushState( {}, '', '/?active-panel=design-system' );
			render( <DesignSystemEntrypoints /> );

			// Act.
			await fireRoutePanelOpen();
			act( () => {
				jest.runAllTimers();
			} );

			// Assert.
			expect( captureOpenContext ).toHaveBeenCalledTimes( 1 );
			expect( jest.mocked( captureOpenContext ).mock.invocationCallOrder[ 0 ] ).toBeLessThan(
				mockOpen.mock.invocationCallOrder[ 0 ]
			);
		} );
	} );

	describe( 'toggle event with close', () => {
		it( 'should close through the leave requester when open', () => {
			// Arrange.
			jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
			render( <DesignSystemEntrypoints /> );

			// Act.
			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { close: true } );
			} );

			// Assert.
			expect( requestLeave ).toHaveBeenCalledTimes( 1 );
			expect( mockClose ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should not close until the leave requester proceeds', () => {
			// Arrange.
			jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
			jest.mocked( requestLeave ).mockImplementationOnce( () => {} );
			render( <DesignSystemEntrypoints /> );

			// Act.
			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { close: true } );
			} );

			// Assert.
			expect( requestLeave ).toHaveBeenCalledTimes( 1 );
			expect( mockClose ).not.toHaveBeenCalled();
		} );

		it( 'should do nothing when closed', () => {
			// Arrange.
			render( <DesignSystemEntrypoints /> );

			// Act.
			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { close: true } );
			} );

			// Assert.
			expect( requestLeave ).not.toHaveBeenCalled();
			expect( mockClose ).not.toHaveBeenCalled();
		} );

		it( 'should route a same-tab toggle close through the leave requester too', () => {
			// Arrange.
			jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
			jest.mocked( getActiveDesignSystemView ).mockReturnValue( 'variables' );
			render( <DesignSystemEntrypoints /> );

			// Act.
			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'variables' } );
			} );

			// Assert.
			expect( requestLeave ).toHaveBeenCalledTimes( 1 );
			expect( mockClose ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should route a home toggle close through the leave requester too', () => {
			// Arrange.
			jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
			render( <DesignSystemEntrypoints /> );

			// Act.
			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { home: true } );
			} );

			// Assert.
			expect( requestLeave ).toHaveBeenCalledTimes( 1 );
			expect( mockClose ).toHaveBeenCalledTimes( 1 );
		} );
	} );

	describe( 'external exit', () => {
		describe( 'sidebar on', () => {
			beforeEach( () => {
				jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
			} );

			it( 'should leave without restoring context when the panel leaves the store without its own close', () => {
				// Arrange.
				jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
				jest.mocked( useOpenPanelId ).mockReturnValue( 'design-system' );
				const { rerender } = render( <DesignSystemEntrypoints /> );

				// Act.
				jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: false, isBlocked: false } );
				jest.mocked( useOpenPanelId ).mockReturnValue( null );
				rerender( <DesignSystemEntrypoints /> );

				// Assert.
				expect( leaveDesignSystem ).toHaveBeenCalledTimes( 1 );
				expect( leaveDesignSystem ).toHaveBeenCalledWith( { restoreContext: false } );
			} );

			it( 'should leave when another panel replaces Design System in the store', () => {
				// Arrange.
				jest.mocked( useOpenPanelId ).mockReturnValue( 'design-system' );
				const { rerender } = render( <DesignSystemEntrypoints /> );

				// Act.
				jest.mocked( useOpenPanelId ).mockReturnValue( 'editing-panel' );
				rerender( <DesignSystemEntrypoints /> );

				// Assert.
				expect( leaveDesignSystem ).toHaveBeenCalledTimes( 1 );
			} );

			it( 'should not leave when isOpen turns false but Design System is still the open panel (e.g. preview mode)', () => {
				// Arrange.
				jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
				jest.mocked( useOpenPanelId ).mockReturnValue( 'design-system' );
				const { rerender } = render( <DesignSystemEntrypoints /> );

				// Act.
				jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: false, isBlocked: true } );
				rerender( <DesignSystemEntrypoints /> );

				// Assert.
				expect( leaveDesignSystem ).not.toHaveBeenCalled();
			} );

			it( 'should not leave while the panel stays closed or open', () => {
				// Arrange.
				const { rerender } = render( <DesignSystemEntrypoints /> );

				// Act.
				rerender( <DesignSystemEntrypoints /> );
				jest.mocked( useOpenPanelId ).mockReturnValue( 'design-system' );
				rerender( <DesignSystemEntrypoints /> );
				rerender( <DesignSystemEntrypoints /> );

				// Assert.
				expect( leaveDesignSystem ).not.toHaveBeenCalled();
			} );

			it( 'should not surface a rejected leave as an unhandled rejection', async () => {
				// Arrange.
				jest.mocked( leaveDesignSystem ).mockRejectedValueOnce( new Error( 'reload failed' ) );
				const onUnhandled = jest.fn();
				process.on( 'unhandledRejection', onUnhandled );
				jest.mocked( useOpenPanelId ).mockReturnValue( 'design-system' );
				const { rerender } = render( <DesignSystemEntrypoints /> );

				// Act.
				jest.mocked( useOpenPanelId ).mockReturnValue( null );
				rerender( <DesignSystemEntrypoints /> );
				await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

				// Assert.
				expect( leaveDesignSystem ).toHaveBeenCalledTimes( 1 );
				expect( onUnhandled ).not.toHaveBeenCalled();

				process.off( 'unhandledRejection', onUnhandled );
			} );
		} );

		it( 'should not leave when the sidebar is off and the panel closes without its own close', () => {
			// Arrange.
			jest.mocked( isEditorExperienceEnabled ).mockReturnValue( false );
			jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
			jest.mocked( useOpenPanelId ).mockReturnValue( 'design-system' );
			const { rerender } = render( <DesignSystemEntrypoints /> );

			// Act.
			jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: false, isBlocked: false } );
			jest.mocked( useOpenPanelId ).mockReturnValue( null );
			rerender( <DesignSystemEntrypoints /> );

			// Assert.
			expect( leaveDesignSystem ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'tab persistence across close and reopen', () => {
		it( 'should reopen with the classes tab after user switched to classes then closed', async () => {
			jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
			jest.mocked( getActiveDesignSystemView ).mockReturnValue( null );

			const { unmount } = render( <DesignSystemEntrypoints /> );

			const dispatchSpy = jest.spyOn( window, 'dispatchEvent' );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'classes' } );
			} );

			const setTabCall = dispatchSpy.mock.calls.find(
				( [ e ]: [ Event ] ) => ( e as Event ).type === EVENT_SET_TAB
			);
			expect( setTabCall ).toBeDefined();

			dispatchSpy.mockRestore();
			unmount();

			jest.clearAllMocks();
			jest.mocked( usePanelActions ).mockReturnValue( {
				open: mockOpen,
				close: mockClose,
			} );
			jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: false, isBlocked: false } );
			jest.mocked( getActiveDesignSystemView ).mockReturnValue( 'classes' );

			const dispatchSpy2 = jest.spyOn( window, 'dispatchEvent' );

			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'classes' } );
			} );

			const dispatched = dispatchSpy2.mock.calls.map( ( [ e ]: [ Event ] ) => ( e as Event ).type );
			expect( dispatched ).toContain( EVENT_OPEN_CLASSES );

			dispatchSpy2.mockRestore();
		} );
	} );

	describe( 'URL parameter handling', () => {
		beforeEach( () => {
			jest.useFakeTimers();
		} );

		afterEach( () => {
			jest.runOnlyPendingTimers();
			jest.useRealTimers();
		} );

		async function fireRoutePanelOpenWithTimers() {
			await fireRoutePanelOpen();
			act( () => {
				jest.runAllTimers();
			} );
		}

		it( 'should open with variables tab from active-panel=design-system&design-system-tab=variables', async () => {
			window.history.pushState( {}, '', '/?active-panel=design-system&design-system-tab=variables' );

			render( <DesignSystemEntrypoints /> );
			await fireRoutePanelOpenWithTimers();

			expect( jest.mocked( setPendingDesignSystemTab ) ).toHaveBeenCalledWith( 'variables' );
			expect( mockOpen ).toHaveBeenCalled();
		} );

		it( 'should open with classes tab from active-panel=design-system&design-system-tab=classes', async () => {
			window.history.pushState( {}, '', '/?active-panel=design-system&design-system-tab=classes' );

			render( <DesignSystemEntrypoints /> );
			await fireRoutePanelOpenWithTimers();

			expect( jest.mocked( setPendingDesignSystemTab ) ).toHaveBeenCalledWith( 'classes' );
			expect( mockOpen ).toHaveBeenCalled();
		} );

		it( 'should open home when active-panel=design-system has no tab param', async () => {
			window.history.pushState( {}, '', '/?active-panel=design-system' );

			render( <DesignSystemEntrypoints /> );
			await fireRoutePanelOpenWithTimers();

			expect( jest.mocked( setPendingDesignSystemHome ) ).toHaveBeenCalled();
			expect( mockOpen ).toHaveBeenCalled();
		} );

		it( 'should open with defaults tab from legacy active-panel=default-styles', async () => {
			window.history.pushState( {}, '', '/?active-panel=default-styles' );

			render( <DesignSystemEntrypoints /> );
			await fireRoutePanelOpenWithTimers();

			expect( jest.mocked( setPendingDesignSystemTab ) ).toHaveBeenCalledWith( 'defaults' );
			expect( mockOpen ).toHaveBeenCalled();
		} );

		it( 'should open with classes tab from legacy active-panel=global-classes-manager', async () => {
			window.history.pushState( {}, '', '/?active-panel=global-classes-manager' );

			render( <DesignSystemEntrypoints /> );
			await fireRoutePanelOpenWithTimers();

			expect( jest.mocked( setPendingDesignSystemTab ) ).toHaveBeenCalledWith( 'classes' );
			expect( mockOpen ).toHaveBeenCalled();
		} );

		it( 'should open with variables tab from legacy active-panel=variables-manager', async () => {
			window.history.pushState( {}, '', '/?active-panel=variables-manager' );

			render( <DesignSystemEntrypoints /> );
			await fireRoutePanelOpenWithTimers();

			expect( jest.mocked( setPendingDesignSystemTab ) ).toHaveBeenCalledWith( 'variables' );
			expect( mockOpen ).toHaveBeenCalled();
		} );

		it( 'should not open when active-panel param is an unrecognised value', async () => {
			window.history.pushState( {}, '', '/?active-panel=something-else' );

			render( <DesignSystemEntrypoints /> );
			await fireRoutePanelOpenWithTimers();

			expect( jest.mocked( setPendingDesignSystemTab ) ).not.toHaveBeenCalled();
			expect( mockOpen ).not.toHaveBeenCalled();
		} );

		it( 'should only open once even if routeOpenEvent fires multiple times', async () => {
			window.history.pushState( {}, '', '/?active-panel=design-system&design-system-tab=variables' );

			render( <DesignSystemEntrypoints /> );

			await fireRoutePanelOpenWithTimers();
			await fireRoutePanelOpenWithTimers();

			expect( mockOpen ).toHaveBeenCalledTimes( 1 );
		} );
	} );

	it( 'should render nothing (null) into the DOM when no dialog is open', () => {
		const { container } = render( <DesignSystemEntrypoints /> );
		expect( container ).toBeEmptyDOMElement();
	} );

	describe( 'document-dirty gating on open', () => {
		it( 'should open the save dialog when document is dirty and toggle fires', () => {
			mockUseActiveDocument.mockReturnValue( { isDirty: true } );

			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'variables' } );
			} );

			expect( mockOpenSaveDialog ).toHaveBeenCalled();
		} );

		it( 'should NOT dispatch open events when document is dirty', () => {
			mockUseActiveDocument.mockReturnValue( { isDirty: true } );

			const dispatchSpy = jest.spyOn( window, 'dispatchEvent' );
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'classes' } );
			} );

			const dispatched = dispatchSpy.mock.calls.map( ( [ e ]: [ Event ] ) => ( e as Event ).type );
			expect( dispatched ).not.toContain( EVENT_OPEN_CLASSES );
			expect( dispatched ).not.toContain( EVENT_OPEN_VARIABLES );
			expect( dispatched ).not.toContain( EVENT_OPEN_DEFAULTS );

			dispatchSpy.mockRestore();
		} );

		it( 'should proceed normally when document is not dirty', () => {
			mockUseActiveDocument.mockReturnValue( { isDirty: false } );

			const dispatchSpy = jest.spyOn( window, 'dispatchEvent' );
			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'variables' } );
			} );

			const dispatched = dispatchSpy.mock.calls.map( ( [ e ]: [ Event ] ) => ( e as Event ).type );
			expect( dispatched ).toContain( EVENT_OPEN_VARIABLES );
			expect( mockOpenSaveDialog ).not.toHaveBeenCalled();

			dispatchSpy.mockRestore();
		} );

		it( 'should close the save dialog when "Stay here" is clicked', () => {
			jest.mocked( useDialog ).mockReturnValue( {
				open: mockOpenSaveDialog,
				close: mockCloseSaveDialog,
				isOpen: true,
			} );

			render( <DesignSystemEntrypoints /> );

			fireEvent.click( screen.getByRole( 'button', { name: 'Stay here' } ) );

			expect( mockCloseSaveDialog ).toHaveBeenCalled();
		} );

		it( 'should save document and proceed when "Save & Continue" is clicked', async () => {
			mockUseActiveDocument.mockReturnValue( { isDirty: true } );

			jest.mocked( useDialog ).mockReturnValue( {
				open: mockOpenSaveDialog,
				close: mockCloseSaveDialog,
				isOpen: true,
			} );

			render( <DesignSystemEntrypoints /> );

			fireEvent.click( screen.getByRole( 'button', { name: 'Save & Continue' } ) );

			await waitFor( () => {
				expect( mockSaveDocument ).toHaveBeenCalled();
				expect( mockCloseSaveDialog ).toHaveBeenCalled();
			} );
		} );

		it( 'should still allow closing the panel when document is dirty', () => {
			mockUseActiveDocument.mockReturnValue( { isDirty: true } );
			jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
			jest.mocked( getActiveDesignSystemView ).mockReturnValue( 'variables' );

			render( <DesignSystemEntrypoints /> );

			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'variables' } );
			} );

			expect( mockClose ).toHaveBeenCalled();
			expect( mockOpenSaveDialog ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'Legacy elements mode', () => {
		// Legacy intentionally does not gate non-rail entry points (product decision, ED-26553):
		// a Legacy-tab user may still edit a v4 element. The component reads no Legacy selection
		// helper for opening, so this guards against reintroducing such a gate.
		it( 'should still open from the toggle event when the Legacy elements panel is selected', async () => {
			// Arrange.
			jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
			render( <DesignSystemEntrypoints /> );

			// Act.
			act( () => {
				dispatchWindowEvent( EVENT_TOGGLE, { tab: 'classes' } );
			} );
			await fireRoutePanelOpen();

			// Assert.
			expect( openRoute ).toHaveBeenCalledWith( V1_ELEMENTS_PANEL_ROUTE );
			expect( setPendingDesignSystemTab ).toHaveBeenCalledWith( 'classes' );
			expect( mockOpen ).toHaveBeenCalled();
		} );

		describe( 'switch to Legacy while open', () => {
			it( 'should close when open and sidebar on', () => {
				jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
				jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
				render( <DesignSystemEntrypoints /> );

				act( () => {
					mockSwitchToLegacyCallback?.();
				} );

				expect( mockClose ).toHaveBeenCalled();
			} );

			it( 'should wait for the leave requester before closing so dirty sections can prompt', () => {
				jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
				jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
				jest.mocked( requestLeave ).mockImplementationOnce( () => {} );
				render( <DesignSystemEntrypoints /> );

				act( () => {
					mockSwitchToLegacyCallback?.();
				} );

				expect( requestLeave ).toHaveBeenCalledTimes( 1 );
				expect( mockClose ).not.toHaveBeenCalled();

				act( () => {
					jest.mocked( requestLeave ).mock.calls[ 0 ][ 0 ]();
				} );

				expect( mockClose ).toHaveBeenCalledTimes( 1 );
			} );

			it( 'should skip the elements panel restore tab since the Legacy panel follows', () => {
				jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
				jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
				render( <DesignSystemEntrypoints /> );

				act( () => {
					mockSwitchToLegacyCallback?.();
				} );

				expect( skipElementsPanelRestore ).toHaveBeenCalledTimes( 1 );
				expect( jest.mocked( skipElementsPanelRestore ).mock.invocationCallOrder[ 0 ] ).toBeLessThan(
					mockClose.mock.invocationCallOrder[ 0 ]
				);
			} );

			it( 'should not skip the restore tab while the leave requester is still waiting for the user', () => {
				jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
				jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
				jest.mocked( requestLeave ).mockImplementationOnce( () => {} );
				render( <DesignSystemEntrypoints /> );

				act( () => {
					mockSwitchToLegacyCallback?.();
				} );

				expect( skipElementsPanelRestore ).not.toHaveBeenCalled();
			} );

			it( 'should not close when closed', () => {
				jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
				render( <DesignSystemEntrypoints /> );

				act( () => {
					mockSwitchToLegacyCallback?.();
				} );

				expect( mockClose ).not.toHaveBeenCalled();
			} );

			it( 'should not close when sidebar is off', () => {
				jest.mocked( usePanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );
				render( <DesignSystemEntrypoints /> );

				act( () => {
					mockSwitchToLegacyCallback?.();
				} );

				expect( mockClose ).not.toHaveBeenCalled();
			} );
		} );
	} );
} );
