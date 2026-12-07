import { getV1CurrentDocument } from '@elementor/editor-documents';
import { clearElementsPanelRestoreTab, getPublishedElementsPanelTab } from '@elementor/editor-elements-panel';
import { __isPanelOpen as isPanelOpen } from '@elementor/editor-panels';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import {
	__privateIsRouteActive as isRouteActive,
	__privateRunCommand as runCommand,
} from '@elementor/editor-v1-adapters';

import {
	captureOpenContext,
	endSession,
	hasActiveSession,
	readCurrentDocumentId,
	selectElement,
	skipElementsPanelRestore,
	startSession,
} from '../design-system-session';

jest.mock( '@elementor/editor-documents', () => ( { getV1CurrentDocument: jest.fn() } ) );
jest.mock( '@elementor/editor-elements-panel', () => ( {
	getPublishedElementsPanelTab: jest.fn( () => 'elements' ),
	clearElementsPanelRestoreTab: jest.fn(),
} ) );
jest.mock( '@elementor/editor-canvas', () => ( {
	GLOBAL_STYLES_IMPORTED_EVENT: 'elementor/global-styles/imported',
} ) );
jest.mock( '@elementor/editor-panels', () => ( { __isPanelOpen: jest.fn() } ) );
jest.mock( '@elementor/editor-sidebar', () => ( { isEditorExperienceEnabled: jest.fn() } ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( {
	__privateIsRouteActive: jest.fn(),
	__privateRunCommand: jest.fn( () => Promise.resolve() ),
} ) );

type TestWindow = { elementor?: unknown };

function mockSelection( elementId: string | null ) {
	( window as unknown as TestWindow ).elementor = {
		selection: { getElements: () => ( elementId ? [ { model: { get: () => elementId } } ] : [] ) },
		getContainer: ( id: string ) => ( { id } ),
	};
}

describe( 'design system session', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		endSession();
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
		jest.mocked( isRouteActive ).mockReturnValue( false );
		jest.mocked( isPanelOpen ).mockReturnValue( false );
		jest.mocked( getPublishedElementsPanelTab ).mockReturnValue( 'elements' );
		jest.mocked( getV1CurrentDocument ).mockReturnValue( { id: 7 } as ReturnType< typeof getV1CurrentDocument > );
		mockSelection( null );
	} );

	it( 'should end with null when no session is active', () => {
		expect( endSession() ).toBeNull();
	} );

	it( 'should report whether a session is active', () => {
		// Assert.
		expect( hasActiveSession() ).toBe( false );

		// Act.
		startSession();

		// Assert.
		expect( hasActiveSession() ).toBe( true );

		// Act.
		endSession();

		// Assert.
		expect( hasActiveSession() ).toBe( false );
	} );

	it( 'should remember the current document id when the session starts', () => {
		// Act.
		startSession();

		// Assert.
		expect( endSession()?.documentId ).toBe( 7 );
	} );

	it( 'should store a null document id when no document is loaded yet', () => {
		// Arrange.
		jest.mocked( getV1CurrentDocument ).mockReturnValue(
			undefined as unknown as ReturnType< typeof getV1CurrentDocument >
		);

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.documentId ).toBeNull();
		expect( readCurrentDocumentId() ).toBeNull();
	} );

	it( 'should drop a stale elements panel restore tab when a new session starts', () => {
		// Act.
		startSession();

		// Assert.
		expect( clearElementsPanelRestoreTab ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should keep the restore tab when startSession is a no-op for the active session', () => {
		// Arrange.
		startSession();
		jest.mocked( clearElementsPanelRestoreTab ).mockClear();

		// Act.
		startSession();

		// Assert.
		expect( clearElementsPanelRestoreTab ).not.toHaveBeenCalled();
	} );

	it( 'should flag the active session to skip the elements panel restore', () => {
		// Arrange.
		startSession();

		// Act.
		skipElementsPanelRestore();

		// Assert.
		expect( endSession()?.skipElementsPanelRestore ).toBe( true );
	} );

	it( 'should not flag anything when no session is active', () => {
		// Act.
		skipElementsPanelRestore();
		startSession();

		// Assert.
		expect( endSession()?.skipElementsPanelRestore ).toBeFalsy();
	} );

	it( 'should capture an editor context in the sidebar only when the editor route is active', () => {
		// Arrange.
		mockSelection( 'abc' );
		jest.mocked( isRouteActive ).mockImplementation( ( route ) => route === 'panel/editor' );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'editor', elementId: 'abc' } );
	} );

	it( 'should capture the other context with the published tab when the element is selected but the editor route is not active', () => {
		// Arrange.
		mockSelection( 'abc' );
		jest.mocked( getPublishedElementsPanelTab ).mockReturnValue( 'my-widgets' );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'other', elementsTab: 'my-widgets' } );
	} );

	it( 'should capture an editor context when the V2 editing panel is open for an atomic element', () => {
		// Arrange.
		mockSelection( 'abc' );
		jest.mocked( isRouteActive ).mockImplementation( ( route ) => route === 'panel/v2' );
		jest.mocked( isPanelOpen ).mockImplementation( ( id ) => id === 'editing-panel' );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'editor', elementId: 'abc' } );
	} );

	it( 'should capture the other context when the V2 route is active but another panel is open', () => {
		// Arrange.
		mockSelection( 'abc' );
		jest.mocked( isRouteActive ).mockImplementation( ( route ) => route === 'panel/v2' );
		jest.mocked( isPanelOpen ).mockImplementation( ( id ) => id !== 'editing-panel' );
		jest.mocked( getPublishedElementsPanelTab ).mockReturnValue( 'my-widgets' );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'other', elementsTab: 'my-widgets' } );
	} );

	it( 'should capture the other context when nothing is selected even if the editing panel is open', () => {
		// Arrange.
		jest.mocked( isPanelOpen ).mockReturnValue( true );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'other', elementsTab: 'elements' } );
	} );

	it( 'should keep the legacy layout behaviour: editor context whenever an element is selected', () => {
		// Arrange.
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( false );
		mockSelection( 'abc' );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'editor', elementId: 'abc' } );
	} );

	it( 'should use the context captured before the entry redirect', () => {
		// Arrange.
		mockSelection( 'abc' );
		jest.mocked( isRouteActive ).mockImplementation( ( route ) => route === 'panel/editor' );
		captureOpenContext();
		jest.mocked( isRouteActive ).mockReturnValue( false );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'editor', elementId: 'abc' } );
	} );

	it( 'should not leak a capture made during a session into the next session', () => {
		// Arrange.
		startSession();
		mockSelection( 'abc' );
		jest.mocked( isRouteActive ).mockImplementation( ( route ) => route === 'panel/editor' );
		captureOpenContext();
		endSession();

		// Act.
		mockSelection( null );
		jest.mocked( isRouteActive ).mockReturnValue( false );
		jest.mocked( getPublishedElementsPanelTab ).mockReturnValue( 'my-widgets' );
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'other', elementsTab: 'my-widgets' } );
	} );

	it( 'should consume a capture made before the start even if the live state changed since', () => {
		// Arrange.
		mockSelection( 'abc' );
		jest.mocked( isRouteActive ).mockImplementation( ( route ) => route === 'panel/editor' );
		captureOpenContext();
		mockSelection( null );
		jest.mocked( isRouteActive ).mockReturnValue( false );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'editor', elementId: 'abc' } );
	} );

	it.each( [ 'classes:updated', 'variables:updated', 'default-styles:updated', 'elementor/global-styles/imported' ] )(
		'should mark globals changed on %s',
		( eventName ) => {
			// Arrange.
			startSession();

			// Act.
			window.dispatchEvent( new CustomEvent( eventName ) );

			// Assert.
			expect( endSession()?.globalsChanged ).toBe( true );
		}
	);

	it( 'should report no change by default and stop listening after the session ends', () => {
		// Arrange.
		startSession();
		const ended = endSession();
		window.dispatchEvent( new CustomEvent( 'classes:updated' ) );
		startSession();

		// Assert.
		expect( ended?.globalsChanged ).toBe( false );
		expect( endSession()?.globalsChanged ).toBe( false );
	} );

	it( 'should replace a still-active session when a new context was captured', () => {
		// Arrange.
		mockSelection( 'abc' );
		jest.mocked( isRouteActive ).mockImplementation( ( route ) => route === 'panel/editor' );
		startSession();
		mockSelection( null );
		jest.mocked( isRouteActive ).mockReturnValue( false );
		jest.mocked( getPublishedElementsPanelTab ).mockReturnValue( 'my-widgets' );
		captureOpenContext();

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'other', elementsTab: 'my-widgets' } );
	} );

	it( 'should keep the active session when started again without a new capture', () => {
		// Arrange.
		mockSelection( 'abc' );
		jest.mocked( isRouteActive ).mockImplementation( ( route ) => route === 'panel/editor' );
		startSession();
		mockSelection( null );
		jest.mocked( isRouteActive ).mockReturnValue( false );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'editor', elementId: 'abc' } );
	} );

	it( 'should not register duplicate listeners or lose the globals-changed flag when replacing a session', () => {
		// Arrange.
		const addSpy = jest.spyOn( window, 'addEventListener' );
		const removeSpy = jest.spyOn( window, 'removeEventListener' );
		startSession();
		window.dispatchEvent( new CustomEvent( 'classes:updated' ) );
		captureOpenContext();
		addSpy.mockClear();
		removeSpy.mockClear();

		// Act.
		startSession();

		// Assert.
		expect( removeSpy ).toHaveBeenCalledTimes( 4 );
		expect( addSpy ).toHaveBeenCalledTimes( 4 );
		expect( endSession()?.globalsChanged ).toBe( true );

		addSpy.mockRestore();
		removeSpy.mockRestore();
	} );

	it( 'should select an element through the V1 command', () => {
		// Arrange.
		mockSelection( 'abc' );

		// Act.
		selectElement( 'abc' );

		// Assert.
		expect( runCommand ).toHaveBeenCalledWith( 'document/elements/select', { container: { id: 'abc' } } );
	} );
} );
