import { createElement, deleteElement, getContainer } from '@elementor/editor-elements';
import { undoable } from '@elementor/editor-v1-adapters';

import { initDeleteElementTool } from '../tool';

jest.mock( '@elementor/editor-elements', () => ( {
	createElement: jest.fn(),
	deleteElement: jest.fn(),
	getContainer: jest.fn(),
} ) );

type UndoableActions = {
	do: () => unknown;
	undo: ( payload: undefined, result: unknown ) => void;
	redo: () => unknown;
};

let lastUndoable: { actions: UndoableActions; result: unknown } | null = null;

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	undoable: jest.fn( ( actions: UndoableActions ) => () => {
		const result = actions.do();
		lastUndoable = { actions, result };

		return result;
	} ),
} ) );

type ToolConfig = {
	name: string;
	isDestructive?: boolean;
	handler: ( input: { elementIds: string[] } ) => Promise< { deletedIds: string[] } >;
};

const captureTool = (): ToolConfig => {
	const addTool = jest.fn();
	initDeleteElementTool( { addTool } as never );

	return addTool.mock.calls[ 0 ][ 0 ] as ToolConfig;
};

const createMockContainer = ( {
	id,
	elType,
	widgetType,
	parentId = 'document',
	index = 0,
	isLocked,
}: {
	id: string;
	elType: string;
	widgetType?: string;
	parentId?: string | null;
	index?: number;
	isLocked?: boolean;
} ) => {
	const modelJson = {
		id,
		elType,
		...( widgetType ? { widgetType } : {} ),
		...( isLocked ? { isLocked } : {} ),
		settings: {},
		elements: [],
	};

	return {
		id,
		parent: parentId ? { id: parentId } : null,
		view: { _index: index },
		model: {
			get: ( key: string ) => ( modelJson as Record< string, unknown > )[ key ],
			toJSON: () => modelJson,
		},
	};
};

describe( 'delete-element tool', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		jest.mocked( deleteElement ).mockReset();
		lastUndoable = null;
	} );

	it( 'registers the tool with isDestructive set to true', () => {
		// Act & Assert.
		expect( captureTool().isDestructive ).toBe( true );
	} );

	it( 'deletes a single V4 element and restores it on undo', async () => {
		// Arrange.
		const parentContainer = { id: 'document' };
		const v4Heading = createMockContainer( {
			id: 'v4-el-1',
			elType: 'widget',
			widgetType: 'e-heading',
			parentId: 'document',
			index: 1,
		} );
		const containers: Record< string, unknown > = {
			document: parentContainer,
			'v4-el-1': v4Heading,
		};
		jest.mocked( getContainer ).mockImplementation( ( id: string ) => ( containers[ id ] ?? null ) as never );

		// Act.
		const result = await captureTool().handler( { elementIds: [ 'v4-el-1' ] } );

		// Assert.
		expect( result ).toEqual( { deletedIds: [ 'v4-el-1' ] } );
		expect( deleteElement ).toHaveBeenCalledTimes( 1 );
		expect( deleteElement ).toHaveBeenCalledWith( { container: v4Heading, options: { useHistory: false } } );
		expect( undoable ).toHaveBeenCalledWith( expect.anything(), { title: 'Delete element' } );

		// Act - Undo.
		lastUndoable?.actions.undo( undefined, lastUndoable.result );

		// Assert - Undo restores element at original index.
		expect( createElement ).toHaveBeenCalledWith( {
			container: parentContainer,
			model: v4Heading.model.toJSON(),
			options: { useHistory: false, at: 1 },
		} );
	} );

	it( 'deletes a single V3 element', async () => {
		// Arrange.
		const v3Container = createMockContainer( {
			id: 'v3-section-1',
			elType: 'section',
			parentId: 'document',
			index: 0,
		} );
		jest.mocked( getContainer ).mockImplementation(
			( id: string ) => ( id === 'v3-section-1' ? v3Container : null ) as never
		);

		// Act.
		const result = await captureTool().handler( { elementIds: [ 'v3-section-1' ] } );

		// Assert.
		expect( result ).toEqual( { deletedIds: [ 'v3-section-1' ] } );
		expect( deleteElement ).toHaveBeenCalledTimes( 1 );
		expect( deleteElement ).toHaveBeenCalledWith( { container: v3Container, options: { useHistory: false } } );
	} );

	it( 'deletes multiple elements in a single undoable step and restores them in reverse order with shifted indices', async () => {
		// Arrange.
		const parentContainer = { id: 'parent-1' };
		const first = createMockContainer( {
			id: 'el-1',
			elType: 'e-div-block',
			parentId: 'parent-1',
			index: 0,
		} );
		const second = createMockContainer( {
			id: 'el-2',
			elType: 'widget',
			widgetType: 'heading',
			parentId: 'parent-1',
			index: 2,
		} );
		const siblings = [ first, second ];
		const containers: Record< string, unknown > = {
			'parent-1': parentContainer,
			'el-1': first,
			'el-2': second,
		};
		jest.mocked( getContainer ).mockImplementation( ( id: string ) => ( containers[ id ] ?? null ) as never );
		jest.mocked( deleteElement ).mockImplementation( ( { container } ) => {
			const deletedIndex = container.view?._index ?? 0;

			siblings.forEach( ( sibling ) => {
				if (
					sibling.id !== container.id &&
					sibling.parent?.id === container.parent?.id &&
					sibling.view._index > deletedIndex
				) {
					sibling.view._index -= 1;
				}
			} );

			containers[ container.id ] = undefined;
		} );

		// Act.
		const result = await captureTool().handler( { elementIds: [ 'el-1', 'el-2', 'el-1' ] } );

		// Assert.
		expect( result ).toEqual( { deletedIds: [ 'el-1', 'el-2' ] } );
		expect( undoable ).toHaveBeenCalledTimes( 1 );
		expect( undoable ).toHaveBeenCalledWith( expect.anything(), { title: 'Delete elements' } );
		expect( deleteElement ).toHaveBeenCalledTimes( 2 );
		expect( deleteElement ).toHaveBeenNthCalledWith( 1, { container: first, options: { useHistory: false } } );
		expect( deleteElement ).toHaveBeenNthCalledWith( 2, { container: second, options: { useHistory: false } } );

		// Act - Undo.
		lastUndoable?.actions.undo( undefined, lastUndoable.result );

		// Assert - Undo recreates in reverse order using post-shift indices.
		expect( createElement ).toHaveBeenCalledTimes( 2 );
		expect( createElement ).toHaveBeenNthCalledWith( 1, {
			container: parentContainer,
			model: second.model.toJSON(),
			options: { useHistory: false, at: 1 },
		} );
		expect( createElement ).toHaveBeenNthCalledWith( 2, {
			container: parentContainer,
			model: first.model.toJSON(),
			options: { useHistory: false, at: 0 },
		} );
	} );

	it( 're-deletes elements on redo', async () => {
		// Arrange.
		const parentContainer = { id: 'document' };
		const el = createMockContainer( {
			id: 'el-redo',
			elType: 'e-div-block',
			parentId: 'document',
			index: 0,
		} );
		const containers: Record< string, unknown > = {
			document: parentContainer,
			'el-redo': el,
		};
		jest.mocked( getContainer ).mockImplementation( ( id: string ) => ( containers[ id ] ?? null ) as never );

		await captureTool().handler( { elementIds: [ 'el-redo' ] } );
		lastUndoable?.actions.undo( undefined, lastUndoable.result );
		jest.mocked( deleteElement ).mockClear();

		// Act.
		lastUndoable?.actions.redo();

		// Assert.
		expect( deleteElement ).toHaveBeenCalledTimes( 1 );
		expect( deleteElement ).toHaveBeenCalledWith( { container: el, options: { useHistory: false } } );
	} );

	it( 'returns only actually deleted IDs when an ancestor and its descendant are in the same batch', async () => {
		// Arrange.
		const documentContainer = { id: 'document' };
		const ancestor = createMockContainer( {
			id: 'ancestor-1',
			elType: 'e-div-block',
			parentId: 'document',
			index: 0,
		} );
		const descendant = createMockContainer( {
			id: 'descendant-1',
			elType: 'widget',
			widgetType: 'e-heading',
			parentId: 'ancestor-1',
			index: 0,
		} );
		const containers: Record< string, unknown > = {
			document: documentContainer,
			'ancestor-1': ancestor,
			'descendant-1': descendant,
		};
		jest.mocked( getContainer ).mockImplementation( ( id: string ) => ( containers[ id ] ?? null ) as never );
		jest.mocked( deleteElement ).mockImplementation( ( { container } ) => {
			containers[ container.id ] = undefined;

			if ( container.id === 'ancestor-1' ) {
				containers[ 'descendant-1' ] = undefined;
			}
		} );

		// Act.
		const result = await captureTool().handler( { elementIds: [ 'ancestor-1', 'descendant-1' ] } );

		// Assert.
		expect( result ).toEqual( { deletedIds: [ 'ancestor-1' ] } );
		expect( deleteElement ).toHaveBeenCalledTimes( 1 );
		expect( deleteElement ).toHaveBeenCalledWith( { container: ancestor, options: { useHistory: false } } );
	} );

	it( 'skips restoring an element on undo when its parent no longer exists', async () => {
		// Arrange.
		const parentContainer = { id: 'parent-gone' };
		const el = createMockContainer( {
			id: 'el-orphan',
			elType: 'widget',
			widgetType: 'e-heading',
			parentId: 'parent-gone',
			index: 0,
		} );
		const containers: Record< string, unknown > = {
			'parent-gone': parentContainer,
			'el-orphan': el,
		};
		jest.mocked( getContainer ).mockImplementation( ( id: string ) => ( containers[ id ] ?? null ) as never );

		await captureTool().handler( { elementIds: [ 'el-orphan' ] } );
		delete containers[ 'parent-gone' ];

		// Act.
		lastUndoable?.actions.undo( undefined, lastUndoable.result );

		// Assert.
		expect( createElement ).not.toHaveBeenCalled();
	} );

	it( 'throws an error on missing element ID without deleting any elements', async () => {
		// Arrange.
		const existing = createMockContainer( { id: 'el-1', elType: 'e-div-block' } );
		jest.mocked( getContainer ).mockImplementation(
			( id: string ) => ( id === 'el-1' ? existing : null ) as never
		);

		// Act & Assert.
		await expect( captureTool().handler( { elementIds: [ 'el-1', 'missing-id' ] } ) ).rejects.toThrow(
			'Element not found: missing-id'
		);
		expect( deleteElement ).not.toHaveBeenCalled();
		expect( undoable ).not.toHaveBeenCalled();
	} );

	it( 'rejects deleting the document root by ID without mutating', async () => {
		// Arrange & Act & Assert.
		await expect( captureTool().handler( { elementIds: [ 'document' ] } ) ).rejects.toThrow(
			'Cannot delete the document root element: document'
		);
		expect( deleteElement ).not.toHaveBeenCalled();
		expect( undoable ).not.toHaveBeenCalled();
	} );

	it( 'rejects deleting a container with no parent without mutating', async () => {
		// Arrange.
		const rootContainer = createMockContainer( {
			id: 'root-like',
			elType: 'document',
			parentId: null,
		} );
		jest.mocked( getContainer ).mockReturnValue( rootContainer as never );

		// Act & Assert.
		await expect( captureTool().handler( { elementIds: [ 'root-like' ] } ) ).rejects.toThrow(
			'Cannot delete the document root element: root-like'
		);
		expect( deleteElement ).not.toHaveBeenCalled();
		expect( undoable ).not.toHaveBeenCalled();
	} );

	it( 'rejects deleting a locked element without deleting any elements', async () => {
		// Arrange.
		const unlocked = createMockContainer( { id: 'el-1', elType: 'e-div-block' } );
		const locked = createMockContainer( {
			id: 'locked-tab',
			elType: 'e-tab',
			parentId: 'tabs-menu',
			isLocked: true,
		} );
		const containers: Record< string, unknown > = {
			'el-1': unlocked,
			'locked-tab': locked,
		};
		jest.mocked( getContainer ).mockImplementation( ( id: string ) => ( containers[ id ] ?? null ) as never );

		// Act & Assert.
		await expect( captureTool().handler( { elementIds: [ 'el-1', 'locked-tab' ] } ) ).rejects.toThrow(
			'Element is locked and cannot be deleted directly: locked-tab. Delete its parent widget instead.'
		);
		expect( deleteElement ).not.toHaveBeenCalled();
		expect( undoable ).not.toHaveBeenCalled();
	} );
} );
