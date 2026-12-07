import { reloadCurrentDocument } from '@elementor/editor-documents';
import { setElementsPanelRestoreTab } from '@elementor/editor-elements-panel';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { changeEditMode, getCurrentEditMode } from '@elementor/editor-v1-adapters';

import { endSession, selectElement } from '../design-system-session';
import { leaveDesignSystem } from '../leave-design-system';

jest.mock( '@elementor/editor-documents', () => ( { reloadCurrentDocument: jest.fn( () => Promise.resolve() ) } ) );
jest.mock( '@elementor/editor-elements-panel', () => ( { setElementsPanelRestoreTab: jest.fn() } ) );
jest.mock( '@elementor/editor-sidebar', () => ( { isEditorExperienceEnabled: jest.fn() } ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( { changeEditMode: jest.fn(), getCurrentEditMode: jest.fn() } ) );
jest.mock( '../design-system-session', () => ( { endSession: jest.fn(), selectElement: jest.fn() } ) );

const editorContext = { kind: 'editor', elementId: 'abc' } as const;
const otherContext = { kind: 'other', elementsTab: 'my-widgets' } as const;

describe( 'leaveDesignSystem', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
		jest.mocked( getCurrentEditMode ).mockReturnValue( 'design-system' );
	} );

	it( 'should do nothing when no session is active', async () => {
		// Arrange.
		jest.mocked( endSession ).mockReturnValue( null );

		// Act.
		await leaveDesignSystem( { restoreContext: true } );

		// Assert.
		expect( changeEditMode ).not.toHaveBeenCalled();
		expect( reloadCurrentDocument ).not.toHaveBeenCalled();
	} );

	it( 'should restore edit mode and skip the reload on a clean sidebar exit', async () => {
		// Arrange.
		jest.mocked( endSession ).mockReturnValue( { context: otherContext, globalsChanged: false } );

		// Act.
		await leaveDesignSystem( { restoreContext: true } );

		// Assert.
		expect( changeEditMode ).toHaveBeenCalledWith( 'edit' );
		expect( reloadCurrentDocument ).not.toHaveBeenCalled();
	} );

	it.each( [ 'preview', 'picker' ] )(
		'should not change the edit mode when it already left Design System (%s)',
		async ( mode ) => {
			// Arrange.
			jest.mocked( getCurrentEditMode ).mockReturnValue( mode );
			jest.mocked( endSession ).mockReturnValue( { context: otherContext, globalsChanged: true } );

			// Act.
			await leaveDesignSystem( { restoreContext: false } );

			// Assert.
			expect( changeEditMode ).not.toHaveBeenCalled();
			expect( reloadCurrentDocument ).toHaveBeenCalledTimes( 1 );
		}
	);

	it( 'should still restore the edit mode in the legacy layout where the mode is always design-system', async () => {
		// Arrange.
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( false );
		jest.mocked( endSession ).mockReturnValue( { context: editorContext, globalsChanged: false } );

		// Act.
		await leaveDesignSystem( { restoreContext: true } );

		// Assert.
		expect( changeEditMode ).toHaveBeenCalledWith( 'edit' );
		expect( reloadCurrentDocument ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should reload when globals changed in the sidebar layout', async () => {
		// Arrange.
		jest.mocked( endSession ).mockReturnValue( { context: otherContext, globalsChanged: true } );

		// Act.
		await leaveDesignSystem( { restoreContext: false } );

		// Assert.
		expect( reloadCurrentDocument ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should always reload in the legacy layout', async () => {
		// Arrange.
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( false );
		jest.mocked( endSession ).mockReturnValue( { context: editorContext, globalsChanged: false } );

		// Act.
		await leaveDesignSystem( { restoreContext: true } );

		// Assert.
		expect( reloadCurrentDocument ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should re-select the element after the reload when restoring an editor context', async () => {
		// Arrange.
		jest.mocked( endSession ).mockReturnValue( { context: editorContext, globalsChanged: true } );

		// Act.
		await leaveDesignSystem( { restoreContext: true } );

		// Assert.
		expect( selectElement ).toHaveBeenCalledWith( 'abc' );
		expect( jest.mocked( reloadCurrentDocument ).mock.invocationCallOrder[ 0 ] ).toBeLessThan(
			jest.mocked( selectElement ).mock.invocationCallOrder[ 0 ]
		);
	} );

	it( 'should set the restore tab before touching the edit mode so the panel mounts on it', async () => {
		// Arrange.
		jest.mocked( endSession ).mockReturnValue( { context: otherContext, globalsChanged: false } );

		// Act.
		await leaveDesignSystem( { restoreContext: true } );

		// Assert.
		expect( setElementsPanelRestoreTab ).toHaveBeenCalledWith( 'my-widgets' );
		expect( jest.mocked( setElementsPanelRestoreTab ).mock.invocationCallOrder[ 0 ] ).toBeLessThan(
			jest.mocked( changeEditMode ).mock.invocationCallOrder[ 0 ]
		);
	} );

	it( 'should restore nothing when the destination wins', async () => {
		// Arrange.
		jest.mocked( endSession ).mockReturnValue( { context: editorContext, globalsChanged: false } );

		// Act.
		await leaveDesignSystem( { restoreContext: false } );

		// Assert.
		expect( selectElement ).not.toHaveBeenCalled();
		expect( setElementsPanelRestoreTab ).not.toHaveBeenCalled();
	} );

	it( 'should not set a restore tab in the legacy layout', async () => {
		// Arrange.
		jest.mocked( isEditorExperienceEnabled ).mockReturnValue( false );
		jest.mocked( endSession ).mockReturnValue( { context: otherContext, globalsChanged: false } );

		// Act.
		await leaveDesignSystem( { restoreContext: true } );

		// Assert.
		expect( setElementsPanelRestoreTab ).not.toHaveBeenCalled();
	} );
} );
