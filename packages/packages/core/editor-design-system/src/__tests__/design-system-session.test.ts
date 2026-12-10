import { getV1CurrentDocument } from '@elementor/editor-documents';
import { clearElementsPanelRestoreTab, getPublishedElementsPanelTab } from '@elementor/editor-elements-panel';
import { __isPanelOpen as isPanelOpen } from '@elementor/editor-panels';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { __privateIsRouteActive as isRouteActive } from '@elementor/editor-v1-adapters';

import { captureOpenContext, endSession, startSession } from '../design-system-session';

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
jest.mock( '@elementor/editor-v1-adapters', () => ( { __privateIsRouteActive: jest.fn() } ) );

type TestWindow = { elementor?: unknown };

function mockSelection( elementId: string | null ) {
	( window as unknown as TestWindow ).elementor = {
		selection: { getElements: () => ( elementId ? [ { model: { get: () => elementId } } ] : [] ) },
	};
}

function mockLiveState( { selected, routes = [], openPanel = null }: LiveState ) {
	mockSelection( selected );
	jest.mocked( isRouteActive ).mockImplementation( ( route ) => routes.includes( route ) );
	jest.mocked( isPanelOpen ).mockImplementation( ( id ) => id === openPanel );
}

type LiveState = { selected: string | null; routes?: string[]; openPanel?: string | null };

const fromElementSettings: LiveState = { selected: 'abc', routes: [ 'panel/editor' ] };
const fromWidgets: LiveState = { selected: null };

describe( 'design system session', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		endSession();
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
		jest.mocked( getPublishedElementsPanelTab ).mockReturnValue( 'my-widgets' );
		jest.mocked( getV1CurrentDocument ).mockReturnValue( { id: 7 } as ReturnType< typeof getV1CurrentDocument > );
		mockLiveState( fromWidgets );
	} );

	it.each( [
		{ name: 'a loaded document', document: { id: 7 }, expected: 7 },
		{ name: 'no document yet', document: undefined, expected: null },
	] )( 'should remember the document id with $name', ( { document, expected } ) => {
		// Arrange.
		jest.mocked( getV1CurrentDocument ).mockReturnValue( document as ReturnType< typeof getV1CurrentDocument > );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.documentId ).toBe( expected );
	} );

	it.each( [
		{ name: 'V1 element settings', sidebar: true, live: fromElementSettings, kind: 'editor' },
		{
			name: 'the V2 editing panel of an atomic element',
			sidebar: true,
			live: { selected: 'abc', routes: [ 'panel/v2' ], openPanel: 'editing-panel' },
			kind: 'editor',
		},
		{ name: 'a selected element but no settings panel', sidebar: true, live: { selected: 'abc' }, kind: 'other' },
		{
			name: 'another V2 panel',
			sidebar: true,
			live: { selected: 'abc', routes: [ 'panel/v2' ], openPanel: 'components' },
			kind: 'other',
		},
		{ name: 'no selection', sidebar: true, live: { selected: null, openPanel: 'editing-panel' }, kind: 'other' },
		{ name: 'any selection in the legacy layout', sidebar: false, live: { selected: 'abc' }, kind: 'editor' },
	] )( 'should capture the $kind context from $name', ( { sidebar, live, kind } ) => {
		// Arrange.
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( sidebar );
		mockLiveState( live );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual(
			kind === 'editor' ? { kind, elementId: 'abc' } : { kind, elementsTab: 'my-widgets' }
		);
	} );

	it( 'should use a capture made before the start even if the live state changed since', () => {
		// Arrange: the entry redirect replaces the settings panel between the capture and the start.
		mockLiveState( fromElementSettings );
		captureOpenContext();
		mockLiveState( fromWidgets );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'editor', elementId: 'abc' } );
	} );

	it( 'should not leak a capture made during a session into the next session', () => {
		// Arrange.
		startSession();
		mockLiveState( fromElementSettings );
		captureOpenContext();
		endSession();
		mockLiveState( fromWidgets );

		// Act.
		startSession();

		// Assert.
		expect( endSession()?.context ).toEqual( { kind: 'other', elementsTab: 'my-widgets' } );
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

	it( 'should replace a still-active session on a new capture, keeping its globals flag and listeners single', () => {
		// Arrange.
		const addSpy = jest.spyOn( window, 'addEventListener' );
		const removeSpy = jest.spyOn( window, 'removeEventListener' );
		mockLiveState( fromElementSettings );
		startSession();
		window.dispatchEvent( new CustomEvent( 'classes:updated' ) );
		mockLiveState( fromWidgets );
		captureOpenContext();
		addSpy.mockClear();
		removeSpy.mockClear();

		// Act.
		startSession();

		// Assert.
		expect( removeSpy ).toHaveBeenCalledTimes( 4 );
		expect( addSpy ).toHaveBeenCalledTimes( 4 );
		expect( endSession() ).toMatchObject( {
			context: { kind: 'other', elementsTab: 'my-widgets' },
			globalsChanged: true,
		} );

		addSpy.mockRestore();
		removeSpy.mockRestore();
	} );

	it( 'should keep the active session and its restore tab when started again without a new capture', () => {
		// Arrange.
		mockLiveState( fromElementSettings );
		startSession();
		mockLiveState( fromWidgets );
		jest.mocked( clearElementsPanelRestoreTab ).mockClear();

		// Act.
		startSession();

		// Assert.
		expect( clearElementsPanelRestoreTab ).not.toHaveBeenCalled();
		expect( endSession()?.context ).toEqual( { kind: 'editor', elementId: 'abc' } );
	} );
} );
