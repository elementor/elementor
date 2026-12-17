import {
	createHooksRegistry,
	createMockElement,
	type MockHook,
	setupHooksRegistry,
	type WindowWithHooks,
} from 'test-utils';
import { getAllDescendants, getContainer, type V1Element } from '@elementor/editor-elements';
import { __getState as getState, __getStore as getStore } from '@elementor/store';
import { renderHook } from '@testing-library/react';

import { SLICE_NAME } from '../../../store/store';
import { type OverridableProp, type OverridableProps, type PublishedComponent } from '../../../types';
import { createComponentOverridableProp } from '../../store/actions/create-component-overridable-prop';
import { deleteComponentOverridableProp } from '../../store/actions/delete-component-overridable-prop';
import { CleanupOverridablePropsOnDeleteAndDetach } from '../cleanup-overridable-props-on-delete-and-detach';

jest.mock( '@elementor/store', () => ( {
	...jest.requireActual( '@elementor/store' ),
	__getState: jest.fn(),
	__getStore: jest.fn(),
	__dispatch: jest.fn(),
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getContainer: jest.fn(),
	getAllDescendants: jest.fn(),
} ) );

jest.mock( '../../store/actions/create-component-overridable-prop', () => ( {
	createComponentOverridableProp: jest.fn(),
} ) );

jest.mock( '../../store/actions/delete-component-overridable-prop', () => ( {
	deleteComponentOverridableProp: jest.fn(),
} ) );

jest.mock( '@elementor/editor-canvas', () => ( {
	...jest.requireActual( '@elementor/editor-canvas' ),
	doAfterRender: jest.fn( ( _elementIds: string[], callback: () => void ) => {
		setTimeout( callback, 0 );
	} ),
} ) );

describe( 'initCleanupOverridablePropsOnDeleteAndDetach', () => {
	const MOCK_COMPONENT_ID = 123;
	const ELEMENT_ID_1 = 'element-1';
	const ELEMENT_ID_2 = 'element-2';
	const CHILD_ELEMENT_ID = 'child-element';
	const PROP_KEY_1 = 'prop-1';
	const PROP_KEY_2 = 'prop-2';
	const PROP_KEY_CHILD = 'prop-child';
	const GROUP_ID = 'group-1';

	const CURRENT_HISTORY_ITEM_ID = 999;

	const hooksRegistry = createHooksRegistry();

	const getHookByCommand = ( command: string ): MockHook => {
		const registeredHooks = hooksRegistry.getAll();
		const match = registeredHooks.find( ( hook ) => hook.getCommand() === command );
		if ( ! match ) {
			throw new Error( `No hook registered for command: ${ command }` );
		}
		return match;
	};

	let mockState: { data: PublishedComponent[]; currentComponentId: number | null };

	const createMockOverridableProps = (): OverridableProps => ( {
		props: {
			[ PROP_KEY_1 ]: {
				overrideKey: PROP_KEY_1,
				label: 'Test Prop',
				elementId: ELEMENT_ID_1,
				propKey: 'text',
				elType: 'widget',
				widgetType: 'e-heading',
				originValue: { $$type: 'string', value: 'Hello' },
				groupId: GROUP_ID,
			},
		},
		groups: {
			items: {
				[ GROUP_ID ]: {
					id: GROUP_ID,
					label: 'Test Group',
					props: [ PROP_KEY_1 ],
				},
			},
			order: [ GROUP_ID ],
		},
	} );

	const createMockOverridablePropsWithMultipleElements = (): OverridableProps => ( {
		props: {
			[ PROP_KEY_1 ]: {
				overrideKey: PROP_KEY_1,
				label: 'Test Prop 1',
				elementId: ELEMENT_ID_1,
				propKey: 'text',
				elType: 'widget',
				widgetType: 'e-heading',
				originValue: { $$type: 'string', value: 'Hello 1' },
				groupId: GROUP_ID,
			},
			[ PROP_KEY_2 ]: {
				overrideKey: PROP_KEY_2,
				label: 'Test Prop 2',
				elementId: ELEMENT_ID_2,
				propKey: 'title',
				elType: 'widget',
				widgetType: 'e-button',
				originValue: { $$type: 'string', value: 'Hello 2' },
				groupId: GROUP_ID,
			},
		},
		groups: {
			items: {
				[ GROUP_ID ]: {
					id: GROUP_ID,
					label: 'Test Group',
					props: [ PROP_KEY_1, PROP_KEY_2 ],
				},
			},
			order: [ GROUP_ID ],
		},
	} );

	const createMockOverridablePropsWithChild = (): OverridableProps => ( {
		props: {
			[ PROP_KEY_1 ]: {
				overrideKey: PROP_KEY_1,
				label: 'Test Prop 1',
				elementId: ELEMENT_ID_1,
				propKey: 'text',
				elType: 'widget',
				widgetType: 'e-heading',
				originValue: { $$type: 'string', value: 'Hello 1' },
				groupId: GROUP_ID,
			},
			[ PROP_KEY_CHILD ]: {
				overrideKey: PROP_KEY_CHILD,
				label: 'Child Prop',
				elementId: CHILD_ELEMENT_ID,
				propKey: 'content',
				elType: 'widget',
				widgetType: 'e-text',
				originValue: { $$type: 'string', value: 'Child content' },
				groupId: GROUP_ID,
			},
		},
		groups: {
			items: {
				[ GROUP_ID ]: {
					id: GROUP_ID,
					label: 'Test Group',
					props: [ PROP_KEY_1, PROP_KEY_CHILD ],
				},
			},
			order: [ GROUP_ID ],
		},
	} );

	let originalWindow: WindowWithHooks;

	beforeEach( () => {
		jest.clearAllMocks();
		setupHooksRegistry( hooksRegistry );
		originalWindow = { ...( window as unknown as WindowWithHooks ) };

		mockState = {
			data: [
				{
					id: MOCK_COMPONENT_ID,
					uid: 'comp-uid',
					name: 'Test Component',
					overridableProps: createMockOverridableProps(),
				},
			],
			currentComponentId: MOCK_COMPONENT_ID,
		};

		const stateGetter = () => ( { [ SLICE_NAME ]: mockState } );

		jest.mocked( getState ).mockImplementation( stateGetter );
		jest.mocked( getStore ).mockImplementation( () => ( { getState: stateGetter, dispatch: jest.fn() } ) as never );

		jest.mocked( getAllDescendants ).mockReturnValue( [] );
		jest.mocked( deleteComponentOverridableProp ).mockReturnValue( undefined );
		jest.mocked( createComponentOverridableProp ).mockReturnValue( {} as OverridableProp );
		jest.mocked( getContainer ).mockReturnValue( undefined as unknown as V1Element );

		( window as unknown as WindowWithHooks ).elementor = {
			...( window as unknown as WindowWithHooks ).elementor,
			documents: {
				...( window as unknown as WindowWithHooks ).elementor?.documents,
				getCurrent: () => ( { history: { getCurrentId: () => CURRENT_HISTORY_ITEM_ID } } ),
			},
		};
	} );

	afterEach( () => {
		( window as unknown as WindowWithHooks ) = originalWindow;
	} );

	it( 'should register hooks for delete, attach-preview, undo, and redo commands', () => {
		// Act
		renderHook( CleanupOverridablePropsOnDeleteAndDetach );

		// Assert
		const registeredHooks = hooksRegistry.getAll();
		expect( registeredHooks.length ).toBe( 4 );
		expect( registeredHooks[ 0 ].getCommand() ).toBe( 'document/elements/delete' );
		expect( registeredHooks[ 1 ].getCommand() ).toBe( 'document/history/undo' );
		expect( registeredHooks[ 2 ].getCommand() ).toBe( 'document/history/redo' );
		expect( registeredHooks[ 3 ].getCommand() ).toBe( 'editor/documents/attach-preview' );
	} );

	describe( 'delete', () => {
		it( 'should call deleteComponentOverridableProp with prop removed when element is deleted', () => {
			// Arrange
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const deleteHook = getHookByCommand( 'document/elements/delete' );

			const deletedElement = createMockElement( {
				model: { id: ELEMENT_ID_1 },
			} );

			// Act
			deleteHook.apply( { container: deletedElement }, deletedElement );

			// Assert
			expect( deleteComponentOverridableProp ).toHaveBeenCalledWith( {
				componentId: MOCK_COMPONENT_ID,
				propKey: [ PROP_KEY_1 ],
				executedBy: 'system',
				revertElementOverridable: false,
			} );
		} );

		it( 'should remove multiple props when deleting multiple elements', () => {
			// Arrange
			mockState.data[ 0 ].overridableProps = createMockOverridablePropsWithMultipleElements();
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const deleteHook = getHookByCommand( 'document/elements/delete' );

			const deletedElement1 = createMockElement( { model: { id: ELEMENT_ID_1 } } );
			const deletedElement2 = createMockElement( { model: { id: ELEMENT_ID_2 } } );

			// Act
			deleteHook.apply( { containers: [ deletedElement1, deletedElement2 ] }, [
				deletedElement1,
				deletedElement2,
			] );

			// Assert
			expect( deleteComponentOverridableProp ).toHaveBeenCalledWith( {
				componentId: MOCK_COMPONENT_ID,
				propKey: [ PROP_KEY_1, PROP_KEY_2 ],
				executedBy: 'system',
				revertElementOverridable: false,
			} );
		} );

		it( 'should remove props for parent and descendant elements', () => {
			// Arrange
			mockState.data[ 0 ].overridableProps = createMockOverridablePropsWithChild();
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const deleteHook = getHookByCommand( 'document/elements/delete' );

			const childElement = createMockElement( { model: { id: CHILD_ELEMENT_ID } } );
			const parentElement = createMockElement( {
				model: { id: ELEMENT_ID_1 },
				children: [ childElement ],
			} );

			jest.mocked( getAllDescendants ).mockReturnValue( [ childElement ] as V1Element[] );

			// Act
			deleteHook.apply( { container: parentElement }, parentElement );

			// Assert
			expect( deleteComponentOverridableProp ).toHaveBeenCalledWith( {
				componentId: MOCK_COMPONENT_ID,
				propKey: [ PROP_KEY_1, PROP_KEY_CHILD ],
				executedBy: 'system',
				revertElementOverridable: false,
			} );
		} );

		it( 'should only remove props for matching elements', () => {
			// Arrange
			mockState.data[ 0 ].overridableProps = createMockOverridablePropsWithMultipleElements();
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const deleteHook = getHookByCommand( 'document/elements/delete' );

			const deletedElement1 = createMockElement( { model: { id: ELEMENT_ID_1 } } );

			// Act
			deleteHook.apply( { container: deletedElement1 }, deletedElement1 );

			// Assert
			expect( deleteComponentOverridableProp ).toHaveBeenCalledWith( {
				componentId: MOCK_COMPONENT_ID,
				propKey: [ PROP_KEY_1 ],
				executedBy: 'system',
				revertElementOverridable: false,
			} );
		} );

		it( 'should not call deleteComponentOverridableProp when no matching elements', () => {
			// Arrange
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const deleteHook = getHookByCommand( 'document/elements/delete' );

			const deletedElement = createMockElement( { model: { id: 'non-matching-element' } } );

			// Act
			deleteHook.apply( { container: deletedElement }, deletedElement );

			// Assert
			expect( deleteComponentOverridableProp ).not.toHaveBeenCalled();
		} );

		it( 'should not call deleteComponentOverridableProp when component has no overridable props', () => {
			// Arrange
			mockState.data[ 0 ].overridableProps = { props: {}, groups: { items: {}, order: [] } };
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const deleteHook = getHookByCommand( 'document/elements/delete' );

			const deletedElement = createMockElement( { model: { id: ELEMENT_ID_1 } } );

			// Act
			deleteHook.apply( { container: deletedElement }, deletedElement );

			// Assert
			expect( deleteComponentOverridableProp ).not.toHaveBeenCalled();
		} );

		it( 'should not call deleteComponentOverridableProp when not editing a component', () => {
			// Arrange
			mockState.currentComponentId = null;
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const deleteHook = getHookByCommand( 'document/elements/delete' );

			const deletedElement = createMockElement( { model: { id: ELEMENT_ID_1 } } );

			// Act
			deleteHook.apply( { container: deletedElement }, deletedElement );

			// Assert
			expect( deleteComponentOverridableProp ).not.toHaveBeenCalled();
		} );

		it( 'should not call deleteComponentOverridableProp when container is null', () => {
			// Arrange
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const deleteHook = getHookByCommand( 'document/elements/delete' );

			// Act
			deleteHook.apply( { container: null }, null );

			// Assert
			expect( deleteComponentOverridableProp ).not.toHaveBeenCalled();
		} );

		it( 'should not call deleteComponentOverridableProp when part of move command', () => {
			// Arrange
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const deleteHook = getHookByCommand( 'document/elements/delete' );

			( window as unknown as WindowWithHooks ).$e.commands = {
				currentTrace: [ 'document/elements/move' ],
			};

			const deletedElement = createMockElement( { model: { id: ELEMENT_ID_1 } } );

			// Act
			deleteHook.apply( { container: deletedElement }, { commandsCurrentTrace: [ 'document/elements/move' ] } );

			// Assert
			expect( deleteComponentOverridableProp ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'undo', () => {
		beforeEach( () => {
			jest.useFakeTimers();
		} );

		afterEach( () => {
			jest.useRealTimers();
		} );

		it( 'should restore props when undoing a delete', async () => {
			// Arrange
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const deleteHook = getHookByCommand( 'document/elements/delete' );
			const undoHook = getHookByCommand( 'document/history/undo' );
			const deletedElement = createMockElement( { model: { id: ELEMENT_ID_1 } } );

			// Act
			deleteHook.apply( { container: deletedElement } );
			await undoHook.apply( {}, { originHistoryItemId: 999 } );
			jest.runAllTimers();

			// Assert
			expect( createComponentOverridableProp ).toHaveBeenCalledWith( {
				componentId: MOCK_COMPONENT_ID,
				overrideKey: PROP_KEY_1,
				label: 'Test Prop',
				elementId: ELEMENT_ID_1,
				propKey: 'text',
				elType: 'widget',
				widgetType: 'e-heading',
				originValue: { $$type: 'string', value: 'Hello' },
				groupId: GROUP_ID,
				executedBy: 'system',
			} );
		} );

		it( 'should not restore props when no matching entry in Map', () => {
			// Arrange
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const undoHook = getHookByCommand( 'document/history/undo' );

			// Act
			undoHook.apply( {}, { originHistoryItemId: 12345 } );

			// Assert
			expect( createComponentOverridableProp ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'redo', () => {
		it( 'should re-delete props when redoing a delete', () => {
			// Arrange
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const deleteHook = getHookByCommand( 'document/elements/delete' );
			const redoHook = getHookByCommand( 'document/history/redo' );
			const deletedElement = createMockElement( { model: { id: ELEMENT_ID_1 } } );

			deleteHook.apply( { container: deletedElement } );
			jest.mocked( deleteComponentOverridableProp ).mockClear();

			// Act
			redoHook.apply( {}, { originHistoryItemId: 999 } );

			// Assert
			expect( deleteComponentOverridableProp ).toHaveBeenCalledWith( {
				componentId: MOCK_COMPONENT_ID,
				propKey: [ PROP_KEY_1 ],
				executedBy: 'system',
				revertElementOverridable: false,
			} );
		} );

		it( 'should not delete props when no matching entry in Map', () => {
			// Arrange
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const redoHook = getHookByCommand( 'document/history/redo' );

			// Act
			redoHook.apply( {}, { originHistoryItemId: 12345 } );

			// Assert
			expect( deleteComponentOverridableProp ).not.toHaveBeenCalled();
		} );
	} );

	describe( 'attach-preview', () => {
		it( 'should clear the deleteActionEntries map on document switch, so undo does not restore props on a different component', () => {
			// Arrange
			renderHook( CleanupOverridablePropsOnDeleteAndDetach );
			const deleteHook = getHookByCommand( 'document/elements/delete' );
			const attachPreviewHook = getHookByCommand( 'editor/documents/attach-preview' );
			const undoHook = getHookByCommand( 'document/history/undo' );
			const deletedElement = createMockElement( { model: { id: ELEMENT_ID_1 } } );

			// Act
			deleteHook.apply( { container: deletedElement }, undefined, { currentHistoryItemId: 999 } );
			attachPreviewHook.apply( {} );
			undoHook.apply( {}, { originHistoryItemId: 999 } );

			// Assert
			expect( createComponentOverridableProp ).not.toHaveBeenCalled();
		} );
	} );
} );
