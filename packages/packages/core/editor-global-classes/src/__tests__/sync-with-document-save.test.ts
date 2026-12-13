import { createMockStyleDefinition } from 'test-utils';
import { getCurrentUser, isContentOnlyUser } from '@elementor/editor-current-user';
import {
	__privateRunCommandSync as runCommandSync,
	type HookOptions,
	registerDataHook,
} from '@elementor/editor-v1-adapters';
import {
	__createStore as createStore,
	__dispatch as dispatch,
	__getState as getState,
	__registerSlice as registerSlice,
} from '@elementor/store';

import { apiClient } from '../api';
import { UPDATE_CLASS_CAPABILITY_KEY } from '../capabilities';
import { selectFrontendInitialData, selectIsDirty, selectPreviewInitialData, slice } from '../store';
import { discardGlobalClassesChanges, syncWithDocumentSave } from '../sync-with-document-save';

jest.mock( '@elementor/editor-v1-adapters' );
jest.mock( '../api' );
jest.mock( '@elementor/editor-current-user' );

function mockDocumentModified( isChanged: boolean ) {
	( window as unknown as { elementor: unknown } ).elementor = {
		documents: { getCurrent: () => ( { editor: { isChanged } } ) },
	};
}

const SET_IS_MODIFIED = 'document/save/set-is-modified';

describe( 'syncWithDocumentSave', () => {
	beforeEach( () => {
		mockDocumentModified( false );

		registerSlice( slice );

		createStore();

		jest.mocked( getCurrentUser ).mockReturnValue( {
			capabilities: [ UPDATE_CLASS_CAPABILITY_KEY ],
		} as never );

		jest.mocked( isContentOnlyUser ).mockReturnValue( false );
	} );

	it( 'should sync global classes dirty state with the document dirty state', () => {
		// Arrange.
		const unsubscribe = syncWithDocumentSave();

		// Act.
		const styleDefinition = createMockStyleDefinition();

		dispatch( slice.actions.add( styleDefinition ) );

		// Assert.
		expect( runCommandSync ).toHaveBeenCalledTimes( 1 );

		expect( runCommandSync ).toHaveBeenCalledWith(
			'document/save/set-is-modified',
			{ status: true },
			{ internal: true }
		);

		// Cleanup.
		unsubscribe();
	} );

	describe( 'discarding the classes changes', () => {
		it( 'should mark the document as unmodified again when it was clean before the classes changed', () => {
			// Arrange.
			const unsubscribe = syncWithDocumentSave();

			dispatch( slice.actions.add( createMockStyleDefinition() ) );
			mockDocumentModified( true );
			jest.mocked( runCommandSync ).mockClear();

			// Act.
			discardGlobalClassesChanges();

			// Assert.
			expect( selectIsDirty( getState() ) ).toBe( false );
			expect( runCommandSync ).toHaveBeenCalledTimes( 1 );
			expect( runCommandSync ).toHaveBeenCalledWith( SET_IS_MODIFIED, { status: false }, { internal: true } );

			// Cleanup.
			unsubscribe();
		} );

		it( 'should keep the document modified when it already had unsaved changes before the classes changed', () => {
			// Arrange.
			const unsubscribe = syncWithDocumentSave();

			mockDocumentModified( true );
			dispatch( slice.actions.add( createMockStyleDefinition() ) );
			jest.mocked( runCommandSync ).mockClear();

			// Act.
			discardGlobalClassesChanges();

			// Assert.
			expect( selectIsDirty( getState() ) ).toBe( false );
			expect( runCommandSync ).not.toHaveBeenCalled();

			// Cleanup.
			unsubscribe();
		} );

		it( 'should keep the first baseline while the classes keep changing', () => {
			// Arrange.
			const unsubscribe = syncWithDocumentSave();

			dispatch( slice.actions.add( createMockStyleDefinition( { id: 'first' } ) ) );
			mockDocumentModified( true );
			dispatch( slice.actions.add( createMockStyleDefinition( { id: 'second' } ) ) );
			jest.mocked( runCommandSync ).mockClear();

			// Act.
			discardGlobalClassesChanges();

			// Assert.
			expect( runCommandSync ).toHaveBeenCalledWith( SET_IS_MODIFIED, { status: false }, { internal: true } );

			// Cleanup.
			unsubscribe();
		} );

		it( 'should take a new baseline after the classes were saved', async () => {
			// Arrange.
			const triggerHook = mockRegisterDataHook();
			const unsubscribe = syncWithDocumentSave();

			mockDocumentModified( true );
			dispatch( slice.actions.add( createMockStyleDefinition( { id: 'saved' } ) ) );
			await triggerHook( 'dependency', 'document/save/save', { status: 'publish' } );

			mockDocumentModified( false );
			dispatch( slice.actions.add( createMockStyleDefinition( { id: 'next' } ) ) );
			mockDocumentModified( true );
			jest.mocked( runCommandSync ).mockClear();

			// Act.
			discardGlobalClassesChanges();

			// Assert.
			expect( runCommandSync ).toHaveBeenCalledWith( SET_IS_MODIFIED, { status: false }, { internal: true } );

			// Cleanup.
			unsubscribe();
		} );

		it( 'should not touch the document when the classes were not changed', () => {
			// Arrange.
			const unsubscribe = syncWithDocumentSave();

			// Act.
			discardGlobalClassesChanges();

			// Assert.
			expect( runCommandSync ).not.toHaveBeenCalled();

			// Cleanup.
			unsubscribe();
		} );
	} );

	it.each( [ 'publish', 'draft', 'unknown' ] )(
		'should save global classes when saving the document',
		async ( status ) => {
			// Arrange.
			const triggerHook = mockRegisterDataHook();

			const unsubscribe = syncWithDocumentSave();

			const styleDefinition = createMockStyleDefinition();

			dispatch( slice.actions.add( styleDefinition ) );

			// Act.
			await triggerHook( 'dependency', 'document/save/save', { status } );

			// Assert.
			const method = status === 'publish' ? apiClient.publish : apiClient.saveDraft;

			expect( method ).toHaveBeenCalledTimes( 1 );
			expect( method ).toHaveBeenCalledWith( {
				items: {
					[ styleDefinition.id ]: styleDefinition,
				},
				order: [ styleDefinition.id ],
				changes: {
					added: [ styleDefinition.id ],
					deleted: [],
					modified: [],
					order: true,
				},
			} );

			const isPublish = status === 'publish';

			const newState = {
				items: {
					[ styleDefinition.id ]: styleDefinition,
				},
				order: [ styleDefinition.id ],
			};

			expect( selectIsDirty( getState() ) ).toBe( ! isPublish );
			expect( selectPreviewInitialData( getState() ) ).toEqual( newState );
			expect( selectFrontendInitialData( getState() ) ).toEqual(
				isPublish ? newState : { items: {}, order: [] }
			);

			// Cleanup.
			unsubscribe();
		}
	);

	it( 'should not save global classes for content-only users', async () => {
		// Arrange.
		const triggerHook = mockRegisterDataHook();

		jest.mocked( isContentOnlyUser ).mockReturnValue( true );

		const unsubscribe = syncWithDocumentSave();

		const styleDefinition = createMockStyleDefinition();

		dispatch( slice.actions.add( styleDefinition ) );

		// Act.
		await triggerHook( 'dependency', 'document/save/save', { status: 'publish' } );

		// Assert.
		expect( apiClient.publish ).not.toHaveBeenCalled();

		expect( selectIsDirty( getState() ) ).toBe( true );
		expect( selectPreviewInitialData( getState() ) ).toEqual( {
			items: {},
			order: [],
		} );
		expect( selectFrontendInitialData( getState() ) ).toEqual( {
			items: {},
			order: [],
		} );

		unsubscribe();
	} );

	it( 'should not save global classes when the user does not have the capability', async () => {
		// Arrange.
		const triggerHook = mockRegisterDataHook();

		jest.mocked( getCurrentUser ).mockReturnValue( {
			capabilities: [],
		} as never );

		const unsubscribe = syncWithDocumentSave();

		const styleDefinition = createMockStyleDefinition();

		dispatch( slice.actions.add( styleDefinition ) );

		// Act.
		await triggerHook( 'dependency', 'document/save/save', { status: 'publish' } );

		// Assert.
		expect( apiClient.publish ).not.toHaveBeenCalled();

		expect( selectIsDirty( getState() ) ).toBe( true );
		expect( selectPreviewInitialData( getState() ) ).toEqual( {
			items: {},
			order: [],
		} );
		expect( selectFrontendInitialData( getState() ) ).toEqual( {
			items: {},
			order: [],
		} );

		unsubscribe();
	} );
} );

type AfterHookCallback = (
	args: Record< string, unknown >,
	result: unknown,
	options: HookOptions
) => unknown | Promise< void >;
type DependencyHookCallback = ( args: Record< string, unknown >, options: HookOptions ) => boolean;

function mockRegisterDataHook() {
	const callbacks = new Map< string, AfterHookCallback | DependencyHookCallback >();

	jest.mocked( registerDataHook ).mockImplementation( ( type, command, callback ) => {
		const key = `${ command }-${ type }`;

		if ( callbacks.get( key ) ) {
			throw new Error( 'Already registered' );
		}

		callbacks.set( key, callback );

		return {} as never;
	} );

	return ( type: string, command: string, args: Record< string, unknown > = {}, result: unknown = undefined ) => {
		const key = `${ command }-${ type }`;

		const callback = callbacks.get( key );

		callbacks.delete( key );

		switch ( type ) {
			case 'after':
				return ( callback as AfterHookCallback )?.( args, result, { commandsCurrentTrace: [] } );
			case 'dependency':
				return ( callback as DependencyHookCallback )?.( args, { commandsCurrentTrace: [] } );
		}
	};
}
