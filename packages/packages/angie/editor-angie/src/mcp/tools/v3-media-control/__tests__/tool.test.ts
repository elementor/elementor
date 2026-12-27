import { getMCPByDomain } from '@elementor/editor-mcp';

import { initV3MediaControlTool } from '../tool';

const mockAddTool = jest.fn();

jest.mock( '@elementor/editor-mcp', () => ( {
	...jest.requireActual( '@elementor/editor-mcp' ),
	getMCPByDomain: jest.fn( () => ( { addTool: mockAddTool } ) ),
} ) );

describe( 'initV3MediaControlTool', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'registers the v3-media-control tool', () => {
		// Arrange
		const reg = getMCPByDomain( 'ai' );

		// Act
		initV3MediaControlTool( reg );

		// Assert
		expect( mockAddTool ).toHaveBeenCalledWith(
			expect.objectContaining( {
				name: 'v3-media-control',
				isDestructive: true,
				handler: expect.any( Function ),
			} )
		);
	} );
} );
