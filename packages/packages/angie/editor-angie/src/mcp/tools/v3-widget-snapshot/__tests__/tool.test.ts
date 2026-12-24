import { getMCPByDomain } from '@elementor/editor-mcp';

import { initV3WidgetSnapshotTool } from '../tool';

const mockAddTool = jest.fn();

jest.mock( '@elementor/editor-mcp', () => ( {
	...jest.requireActual( '@elementor/editor-mcp' ),
	getMCPByDomain: jest.fn( () => ( { addTool: mockAddTool } ) ),
} ) );

describe( 'initV3WidgetSnapshotTool', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'registers the read-only v3-widget-snapshot tool', () => {
		// Arrange
		const reg = getMCPByDomain( 'ai' );

		// Act
		initV3WidgetSnapshotTool( reg );

		// Assert
		expect( mockAddTool ).toHaveBeenCalledWith(
			expect.objectContaining( {
				name: 'v3-widget-snapshot',
				isDestructive: false,
				handler: expect.any( Function ),
			} )
		);
	} );
} );
