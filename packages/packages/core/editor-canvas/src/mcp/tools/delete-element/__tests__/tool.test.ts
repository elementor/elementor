import { getContainer, removeElements } from '@elementor/editor-elements';

import { initDeleteElementTool } from '../tool';

jest.mock( '@elementor/editor-elements', () => ( {
	getContainer: jest.fn(),
	removeElements: jest.fn(),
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

type MockContainer = {
	id: string;
	parent: MockContainer | { id: string; parent?: null } | null;
	model: {
		get: ( key: string ) => unknown;
		toJSON: () => Record< string, unknown >;
	};
};

const createMockContainer = ( {
	id,
	elType,
	widgetType,
	parent = { id: 'document', parent: null },
	isLocked,
}: {
	id: string;
	elType: string;
	widgetType?: string;
	parent?: MockContainer | { id: string; parent?: null } | null;
	isLocked?: boolean;
} ): MockContainer => {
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
		parent,
		model: {
			get: ( key: string ) => ( modelJson as Record< string, unknown > )[ key ],
			toJSON: () => modelJson,
		},
	};
};

describe( 'delete-element tool', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		jest.mocked( removeElements ).mockImplementation( ( { elementIds } ) => ( {
			removedElements: elementIds.map( ( containerId ) => ( { containerId } ) ) as never,
		} ) );
	} );

	it( 'registers the tool with isDestructive set to true', () => {
		// Act & Assert.
		expect( captureTool().isDestructive ).toBe( true );
	} );

	it( 'deletes a single V4 element via removeElements', async () => {
		// Arrange.
		const v4Heading = createMockContainer( {
			id: 'v4-el-1',
			elType: 'widget',
			widgetType: 'e-heading',
		} );
		jest.mocked( getContainer ).mockImplementation(
			( id: string ) => ( id === 'v4-el-1' ? v4Heading : null ) as never
		);

		// Act.
		const result = await captureTool().handler( { elementIds: [ 'v4-el-1' ] } );

		// Assert.
		expect( result ).toEqual( { deletedIds: [ 'v4-el-1' ] } );
		expect( removeElements ).toHaveBeenCalledTimes( 1 );
		expect( removeElements ).toHaveBeenCalledWith( {
			elementIds: [ 'v4-el-1' ],
			title: 'Delete element',
		} );
	} );

	it( 'deletes a single V3 element via removeElements', async () => {
		// Arrange.
		const v3Container = createMockContainer( {
			id: 'v3-section-1',
			elType: 'section',
		} );
		jest.mocked( getContainer ).mockImplementation(
			( id: string ) => ( id === 'v3-section-1' ? v3Container : null ) as never
		);

		// Act.
		const result = await captureTool().handler( { elementIds: [ 'v3-section-1' ] } );

		// Assert.
		expect( result ).toEqual( { deletedIds: [ 'v3-section-1' ] } );
		expect( removeElements ).toHaveBeenCalledWith( {
			elementIds: [ 'v3-section-1' ],
			title: 'Delete element',
		} );
	} );

	it( 'deduplicates and deletes multiple elements in a single removeElements call', async () => {
		// Arrange.
		const first = createMockContainer( { id: 'el-1', elType: 'e-div-block' } );
		const second = createMockContainer( { id: 'el-2', elType: 'widget', widgetType: 'heading' } );
		const containers: Record< string, MockContainer > = {
			'el-1': first,
			'el-2': second,
		};
		jest.mocked( getContainer ).mockImplementation( ( id: string ) => ( containers[ id ] ?? null ) as never );

		// Act.
		const result = await captureTool().handler( { elementIds: [ 'el-1', 'el-2', 'el-1' ] } );

		// Assert.
		expect( result ).toEqual( { deletedIds: [ 'el-1', 'el-2' ] } );
		expect( removeElements ).toHaveBeenCalledTimes( 1 );
		expect( removeElements ).toHaveBeenCalledWith( {
			elementIds: [ 'el-1', 'el-2' ],
			title: 'Delete elements',
		} );
	} );

	it( 'filters out descendants when an ancestor and its descendant are in the same batch', async () => {
		// Arrange.
		const ancestor = createMockContainer( { id: 'ancestor-1', elType: 'e-div-block' } );
		const child = createMockContainer( { id: 'child-1', elType: 'e-div-block', parent: ancestor } );
		const grandchild = createMockContainer( {
			id: 'grandchild-1',
			elType: 'widget',
			widgetType: 'e-heading',
			parent: child,
		} );
		const containers: Record< string, MockContainer > = {
			'ancestor-1': ancestor,
			'child-1': child,
			'grandchild-1': grandchild,
		};
		jest.mocked( getContainer ).mockImplementation( ( id: string ) => ( containers[ id ] ?? null ) as never );

		// Act.
		const result = await captureTool().handler( {
			elementIds: [ 'grandchild-1', 'ancestor-1', 'child-1' ],
		} );

		// Assert.
		expect( result ).toEqual( { deletedIds: [ 'ancestor-1' ] } );
		expect( removeElements ).toHaveBeenCalledWith( {
			elementIds: [ 'ancestor-1' ],
			title: 'Delete element',
		} );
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
		expect( removeElements ).not.toHaveBeenCalled();
	} );

	it( 'rejects deleting the document root by ID without mutating', async () => {
		// Arrange & Act & Assert.
		await expect( captureTool().handler( { elementIds: [ 'document' ] } ) ).rejects.toThrow(
			'Cannot delete the document root element: document'
		);
		expect( removeElements ).not.toHaveBeenCalled();
	} );

	it( 'rejects deleting a container with no parent without mutating', async () => {
		// Arrange.
		const rootContainer = createMockContainer( {
			id: 'root-like',
			elType: 'document',
			parent: null,
		} );
		jest.mocked( getContainer ).mockReturnValue( rootContainer as never );

		// Act & Assert.
		await expect( captureTool().handler( { elementIds: [ 'root-like' ] } ) ).rejects.toThrow(
			'Cannot delete the document root element: root-like'
		);
		expect( removeElements ).not.toHaveBeenCalled();
	} );

	it( 'rejects deleting a locked element without deleting any elements', async () => {
		// Arrange.
		const unlocked = createMockContainer( { id: 'el-1', elType: 'e-div-block' } );
		const locked = createMockContainer( {
			id: 'locked-tab',
			elType: 'e-tab',
			isLocked: true,
		} );
		const containers: Record< string, MockContainer > = {
			'el-1': unlocked,
			'locked-tab': locked,
		};
		jest.mocked( getContainer ).mockImplementation( ( id: string ) => ( containers[ id ] ?? null ) as never );

		// Act & Assert.
		await expect( captureTool().handler( { elementIds: [ 'el-1', 'locked-tab' ] } ) ).rejects.toThrow(
			'Element is locked and cannot be deleted directly: locked-tab. Delete its parent widget instead.'
		);
		expect( removeElements ).not.toHaveBeenCalled();
	} );
} );
