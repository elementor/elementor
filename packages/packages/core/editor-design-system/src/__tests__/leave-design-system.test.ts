import { getV1CurrentDocument, getV1DocumentsManager, reloadCurrentDocument } from '@elementor/editor-documents';
import { consumeElementsPanelRestoreTab } from '@elementor/editor-elements-panel';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import {
	__privateIsRouteActive as isRouteActive,
	__privateRunCommand as runCommand,
	changeEditMode,
	getCurrentEditMode,
} from '@elementor/editor-v1-adapters';

import { endSession, skipElementsPanelRestore, startSession } from '../design-system-session';
import { leaveDesignSystem, leaveDesignSystemForNavigation } from '../leave-design-system';

jest.mock( '@elementor/editor-documents', () => ( {
	reloadCurrentDocument: jest.fn( () => Promise.resolve() ),
	getV1CurrentDocument: jest.fn(),
	getV1DocumentsManager: jest.fn(),
} ) );
jest.mock( '@elementor/editor-canvas', () => ( {
	GLOBAL_STYLES_IMPORTED_EVENT: 'elementor/global-styles/imported',
} ) );
jest.mock( '@elementor/editor-panels', () => ( { __isPanelOpen: jest.fn( () => false ) } ) );
jest.mock( '@elementor/editor-elements-panel', () => {
	const actual = jest.requireActual( '@elementor/editor-elements-panel' );

	return {
		clearElementsPanelRestoreTab: actual.clearElementsPanelRestoreTab,
		consumeElementsPanelRestoreTab: actual.consumeElementsPanelRestoreTab,
		setElementsPanelRestoreTab: actual.setElementsPanelRestoreTab,
		getPublishedElementsPanelTab: jest.fn( () => 'my-widgets' ),
	};
} );
jest.mock( '@elementor/editor-sidebar', () => ( { isEditorExperienceEnabled: jest.fn() } ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( {
	changeEditMode: jest.fn(),
	getCurrentEditMode: jest.fn(),
	__privateIsRouteActive: jest.fn(),
	__privateRunCommand: jest.fn( () => Promise.resolve() ),
} ) );

const PAGE_ID = 1;
const KIT_ID = 6;

function mockInitialDocument( id: number ) {
	jest.mocked( getV1DocumentsManager ).mockReturnValue( { getInitialId: () => id } as ReturnType<
		typeof getV1DocumentsManager
	> );
}

function mockCurrentDocument( id: number | null ) {
	const config = { type: id === KIT_ID ? 'kit' : 'wp-page' };

	jest.mocked( getV1CurrentDocument ).mockReturnValue(
		( id === null ? null : { id, config } ) as ReturnType< typeof getV1CurrentDocument >
	);
}

function startFromElementSettings() {
	( window as unknown as { elementor: unknown } ).elementor = {
		selection: { getElements: () => [ { model: { get: () => 'abc' } } ] },
		getContainer: ( id: string ) => ( { id } ),
	};
	jest.mocked( isRouteActive ).mockImplementation( ( route ) => route === 'panel/editor' );
	startSession();
}

const changeGlobals = () => window.dispatchEvent( new CustomEvent( 'classes:updated' ) );

const flushPromises = () => new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

describe( 'leaveDesignSystem', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		endSession();
		consumeElementsPanelRestoreTab();
		delete ( window as unknown as { elementor?: unknown } ).elementor;
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
		jest.mocked( getCurrentEditMode ).mockReturnValue( 'design-system' );
		jest.mocked( isRouteActive ).mockReturnValue( false );
		mockCurrentDocument( PAGE_ID );
		mockInitialDocument( PAGE_ID );
	} );

	it( 'should leave once per session', async () => {
		// Act.
		await leaveDesignSystem( { restoreContext: true } );
		startSession();
		await leaveDesignSystem( { restoreContext: true } );
		await leaveDesignSystem( { restoreContext: false } );

		// Assert.
		expect( changeEditMode ).toHaveBeenCalledTimes( 1 );
		expect( changeEditMode ).toHaveBeenCalledWith( 'edit' );
	} );

	it.each( [
		{
			name: 'clean sidebar exit',
			sidebar: true,
			globals: false,
			own: true,
			sessionDoc: 1,
			exitDoc: 1,
			reload: false,
		},
		{
			name: 'own close after globals changed',
			sidebar: true,
			globals: true,
			own: true,
			sessionDoc: 1,
			exitDoc: 2,
			reload: true,
		},
		{
			name: 'external exit on the same document',
			sidebar: true,
			globals: true,
			own: false,
			sessionDoc: 1,
			exitDoc: 1,
			reload: true,
		},
		{
			name: 'external exit after a document switch',
			sidebar: true,
			globals: true,
			own: false,
			sessionDoc: 1,
			exitDoc: 2,
			reload: false,
		},
		{
			name: 'external exit while a switch is in flight',
			sidebar: true,
			globals: true,
			own: false,
			sessionDoc: 1,
			exitDoc: null,
			reload: false,
		},
		{
			name: 'external exit from a session without a document',
			sidebar: true,
			globals: true,
			own: false,
			sessionDoc: null,
			exitDoc: 2,
			reload: true,
		},
		{
			name: 'legacy layout, always',
			sidebar: false,
			globals: false,
			own: false,
			sessionDoc: 1,
			exitDoc: 2,
			reload: true,
		},
	] )( 'reload: $name → $reload', async ( { sidebar, globals, own, sessionDoc, exitDoc, reload } ) => {
		// Arrange.
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( sidebar );
		mockCurrentDocument( sessionDoc );
		startSession();

		if ( globals ) {
			changeGlobals();
		}

		mockCurrentDocument( exitDoc );

		// Act.
		await leaveDesignSystem( { restoreContext: own } );

		// Assert.
		expect( reloadCurrentDocument ).toHaveBeenCalledTimes( reload ? 1 : 0 );
		expect( changeEditMode ).toHaveBeenCalledWith( 'edit' );
	} );

	it.each( [ 'preview', 'picker' ] )(
		'should not cancel a mode that already replaced Design System (%s)',
		async ( mode ) => {
			// Arrange.
			startSession();
			jest.mocked( getCurrentEditMode ).mockReturnValue( mode );

			// Act.
			await leaveDesignSystem( { restoreContext: false } );

			// Assert.
			expect( changeEditMode ).not.toHaveBeenCalled();
		}
	);

	it( 'should re-select the element after the reload on an own close from element settings', async () => {
		// Arrange.
		startFromElementSettings();
		changeGlobals();

		// Act.
		await leaveDesignSystem( { restoreContext: true } );

		// Assert.
		expect( runCommand ).toHaveBeenCalledWith( 'document/elements/select', { container: { id: 'abc' } } );
		expect( jest.mocked( reloadCurrentDocument ).mock.invocationCallOrder[ 0 ] ).toBeLessThan(
			jest.mocked( runCommand ).mock.invocationCallOrder[ 0 ]
		);
	} );

	it.each( [
		{ name: 'element settings', start: startFromElementSettings },
		{ name: 'the Widgets panel', start: () => startSession() },
	] )( 'should restore nothing when the destination wins, from $name', async ( { start } ) => {
		// Arrange.
		start();

		// Act.
		await leaveDesignSystem( { restoreContext: false } );

		// Assert.
		expect( runCommand ).not.toHaveBeenCalled();
		expect( consumeElementsPanelRestoreTab() ).toBeNull();
	} );

	describe( 'elements panel restore tab', () => {
		it( 'should be set before the edit mode changes, so the atomic panel mounts on it', async () => {
			// Arrange.
			let tabAtModeChange: string | null = null;
			jest.mocked( changeEditMode ).mockImplementationOnce( () => {
				tabAtModeChange = consumeElementsPanelRestoreTab();
			} );
			startSession();

			// Act.
			await leaveDesignSystem( { restoreContext: true } );

			// Assert.
			expect( tabAtModeChange ).toBe( 'my-widgets' );
		} );

		it.each( [
			{ name: 'leaving for the Legacy elements panel', arrange: () => skipElementsPanelRestore(), sidebar: true },
			{ name: 'the legacy layout', arrange: () => {}, sidebar: false },
		] )( 'should not be set for $name', async ( { arrange, sidebar } ) => {
			// Arrange.
			jest.mocked( isEditorExperienceEnabled ).mockReturnValue( sidebar );
			startSession();
			arrange();

			// Act.
			await leaveDesignSystem( { restoreContext: true } );

			// Assert.
			expect( consumeElementsPanelRestoreTab() ).toBeNull();
		} );

		it( 'should not leak into a later session when the atomic panel never consumed it', async () => {
			// Arrange.
			startSession();
			await leaveDesignSystem( { restoreContext: true } );

			// Act.
			startSession();

			// Assert.
			expect( consumeElementsPanelRestoreTab() ).toBeNull();
		} );
	} );

	describe( 'leaving for a rail destination', () => {
		it( 'should proceed only after the reload resolved when globals changed', async () => {
			// Arrange.
			let resolveReload: () => void = () => {};
			jest.mocked( reloadCurrentDocument ).mockReturnValueOnce(
				new Promise< void >( ( resolve ) => {
					resolveReload = resolve;
				} )
			);
			const proceed = jest.fn();
			startSession();
			changeGlobals();

			// Act.
			leaveDesignSystemForNavigation( proceed );
			await Promise.resolve();

			// Assert.
			expect( proceed ).not.toHaveBeenCalled();

			// Act.
			resolveReload();
			await flushPromises();

			// Assert.
			expect( proceed ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should proceed at once without a session, and without a reload from a clean session', async () => {
			// Arrange.
			const proceed = jest.fn();

			// Act.
			leaveDesignSystemForNavigation( proceed );

			// Assert.
			expect( proceed ).toHaveBeenCalledTimes( 1 );

			// Act.
			startSession();
			leaveDesignSystemForNavigation( proceed );
			await flushPromises();

			// Assert.
			expect( proceed ).toHaveBeenCalledTimes( 2 );
			expect( reloadCurrentDocument ).not.toHaveBeenCalled();
		} );

		it( 'should still proceed when the reload rejects', async () => {
			// Arrange.
			jest.mocked( reloadCurrentDocument ).mockRejectedValueOnce( new Error( 'reload failed' ) );
			const proceed = jest.fn();
			startSession();
			changeGlobals();

			// Act.
			leaveDesignSystemForNavigation( proceed );
			await flushPromises();

			// Assert.
			expect( proceed ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should not reload again when the exit detector leaves afterwards', async () => {
			// Arrange.
			startSession();
			changeGlobals();

			// Act: the destination opens, the panel leaves the store and the detector runs.
			leaveDesignSystemForNavigation( jest.fn() );
			await flushPromises();
			await leaveDesignSystem( { restoreContext: false } );

			// Assert.
			expect( reloadCurrentDocument ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should return to the page before proceeding when opened from Site Settings', async () => {
			// Arrange.
			mockCurrentDocument( KIT_ID );
			startSession();
			changeGlobals();
			jest.mocked( runCommand ).mockImplementationOnce( async () => mockCurrentDocument( PAGE_ID ) );
			const proceed = jest.fn();

			// Act.
			leaveDesignSystemForNavigation( proceed );

			// Assert.
			expect( runCommand ).toHaveBeenCalledWith( 'panel/global/close' );
			expect( proceed ).not.toHaveBeenCalled();

			// Act.
			await flushPromises();

			// Assert.
			expect( proceed ).toHaveBeenCalledTimes( 1 );
			expect( changeEditMode ).toHaveBeenCalledWith( 'edit' );
			expect( reloadCurrentDocument ).not.toHaveBeenCalled();
		} );

		it( 'should stay in Design System when closing Site Settings was canceled', async () => {
			// Arrange.
			mockCurrentDocument( KIT_ID );
			startSession();
			const proceed = jest.fn();

			// Act.
			leaveDesignSystemForNavigation( proceed );
			await flushPromises();

			// Assert.
			expect( proceed ).not.toHaveBeenCalled();
			expect( changeEditMode ).not.toHaveBeenCalled();
		} );

		it( 'should not close Site Settings when the kit is the initial document', async () => {
			// Arrange.
			mockCurrentDocument( KIT_ID );
			mockInitialDocument( KIT_ID );
			startSession();
			const proceed = jest.fn();

			// Act.
			leaveDesignSystemForNavigation( proceed );
			await flushPromises();

			// Assert.
			expect( runCommand ).not.toHaveBeenCalled();
			expect( proceed ).toHaveBeenCalledTimes( 1 );
		} );
	} );
} );
