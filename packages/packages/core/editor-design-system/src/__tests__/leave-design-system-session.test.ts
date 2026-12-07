import { getV1CurrentDocument, reloadCurrentDocument } from '@elementor/editor-documents';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import {
	__privateIsRouteActive as isRouteActive,
	__privateRunCommand as runCommand,
	changeEditMode,
} from '@elementor/editor-v1-adapters';

import { endSession, startSession } from '../design-system-session';
import { leaveDesignSystem } from '../leave-design-system';

jest.mock( '@elementor/editor-documents', () => ( {
	reloadCurrentDocument: jest.fn( () => Promise.resolve() ),
	getV1CurrentDocument: jest.fn(),
} ) );
jest.mock( '@elementor/editor-canvas', () => ( {
	GLOBAL_STYLES_IMPORTED_EVENT: 'elementor/global-styles/imported',
} ) );
jest.mock( '@elementor/editor-panels', () => ( { __isPanelOpen: jest.fn( () => false ) } ) );
jest.mock( '@elementor/editor-elements-panel', () => ( {
	getPublishedElementsPanelTab: jest.fn( () => 'elements' ),
	setElementsPanelRestoreTab: jest.fn(),
} ) );
jest.mock( '@elementor/editor-sidebar', () => ( { isEditorExperienceEnabled: jest.fn() } ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( {
	changeEditMode: jest.fn(),
	getCurrentEditMode: jest.fn( () => 'design-system' ),
	__privateIsRouteActive: jest.fn( () => false ),
	__privateRunCommand: jest.fn( () => Promise.resolve() ),
} ) );

function mockCurrentDocument( id: number | null ) {
	jest.mocked( getV1CurrentDocument ).mockReturnValue(
		( id === null ? null : { id } ) as ReturnType< typeof getV1CurrentDocument >
	);
}

describe( 'leaveDesignSystem with the real session', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		endSession();
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
		jest.mocked( isRouteActive ).mockReturnValue( false );
		mockCurrentDocument( 1 );
	} );

	it( 'should be idempotent across a double leave', async () => {
		// Arrange.
		startSession();

		// Act.
		await leaveDesignSystem( { restoreContext: true } );
		await leaveDesignSystem( { restoreContext: true } );

		// Assert.
		expect( changeEditMode ).toHaveBeenCalledTimes( 1 );
		expect( reloadCurrentDocument ).not.toHaveBeenCalled();
	} );

	it( 'should select the element and restore the edit mode once across a restoring leave and a destination-wins leave', async () => {
		// Arrange.
		( window as unknown as { elementor: unknown } ).elementor = {
			selection: { getElements: () => [ { model: { get: () => 'abc' } } ] },
			getContainer: ( id: string ) => ( { id } ),
		};
		jest.mocked( isRouteActive ).mockImplementation( ( route ) => route === 'panel/editor' );
		startSession();

		// Act.
		await leaveDesignSystem( { restoreContext: true } );
		await leaveDesignSystem( { restoreContext: false } );

		// Assert.
		expect( runCommand ).toHaveBeenCalledTimes( 1 );
		expect( runCommand ).toHaveBeenCalledWith( 'document/elements/select', { container: { id: 'abc' } } );
		expect( changeEditMode ).toHaveBeenCalledTimes( 1 );
	} );

	describe( 'reload after globals changed', () => {
		it( 'should skip the reload when an external exit happens after the document switched', async () => {
			// Arrange.
			startSession();
			window.dispatchEvent( new CustomEvent( 'classes:updated' ) );
			mockCurrentDocument( 2 );

			// Act.
			await leaveDesignSystem( { restoreContext: false } );

			// Assert.
			expect( reloadCurrentDocument ).not.toHaveBeenCalled();
		} );

		it( 'should reload when an external exit happens on the same document', async () => {
			// Arrange.
			startSession();
			window.dispatchEvent( new CustomEvent( 'classes:updated' ) );

			// Act.
			await leaveDesignSystem( { restoreContext: false } );

			// Assert.
			expect( reloadCurrentDocument ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'should reload on an own close', async () => {
			// Arrange.
			startSession();
			window.dispatchEvent( new CustomEvent( 'classes:updated' ) );
			mockCurrentDocument( 2 );

			// Act.
			await leaveDesignSystem( { restoreContext: true } );

			// Assert.
			expect( reloadCurrentDocument ).toHaveBeenCalledTimes( 1 );
		} );
	} );
} );
