import { getMCPByDomain } from '@elementor/editor-mcp';

import { initV3PageSettingsTool } from '../tool';

const mockAddTool = jest.fn();

jest.mock( '@elementor/editor-mcp', () => ( {
	...jest.requireActual( '@elementor/editor-mcp' ),
	getMCPByDomain: jest.fn( () => ( { addTool: mockAddTool } ) ),
} ) );

describe( 'initV3PageSettingsTool', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'registers the v3-page-settings tool', () => {
		// Arrange
		const reg = getMCPByDomain( 'ai' );

		// Act
		initV3PageSettingsTool( reg );

		// Assert
		expect( mockAddTool ).toHaveBeenCalledWith(
			expect.objectContaining( {
				name: 'v3-page-settings',
				isDestructive: true,
				handler: expect.any( Function ),
			} )
		);
	} );
} );
