jest.mock( '@elementor/editor-mcp', () => ( {
	sendPromptToAngie: jest.fn(),
} ) );

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	isExperimentActive: jest.fn(),
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	getElementLabel: jest.fn(),
} ) );

import { sendPromptToAngie } from '@elementor/editor-mcp';
import { isExperimentActive } from '@elementor/editor-v1-adapters';

import { openAngieForV3Layout } from '../open-angie-layout';

const sentContext = () => jest.mocked( sendPromptToAngie ).mock.calls[ 0 ][ 0 ] as { agentContext: object };

describe( 'openAngieForV3Layout', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it.each( [
		{ scenario: 'on', active: true, editor: 'atomic' },
		{ scenario: 'off', active: false, editor: 'classic' },
	] )( 'builds the new section in the $editor editor when the Atomic editor is $scenario', ( { active, editor } ) => {
		// Arrange
		jest.mocked( isExperimentActive ).mockReturnValue( active );

		// Act
		openAngieForV3Layout( { mode: 'new-layout', documentType: 'wp-page' } );

		// Assert
		expect( isExperimentActive ).toHaveBeenCalledWith( 'e_atomic_elements' );
		expect( sentContext().agentContext ).toEqual(
			expect.objectContaining( { entryPoint: `${ editor }-new-layout`, editor } )
		);
	} );

	it( 'keeps the editor the caller passes', () => {
		// Arrange
		jest.mocked( isExperimentActive ).mockReturnValue( true );

		// Act
		openAngieForV3Layout( { mode: 'container-variation', editor: 'classic', targetContainerId: 'c1' } );

		// Assert
		expect( sentContext().agentContext ).toEqual(
			expect.objectContaining( { entryPoint: 'classic-container-variation', editor: 'classic' } )
		);
	} );
} );
