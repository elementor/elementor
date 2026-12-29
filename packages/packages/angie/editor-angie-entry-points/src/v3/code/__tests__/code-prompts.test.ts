import { buildAngieV3CodePrompt } from '../../../prompts';

jest.mock( '@elementor/editor-elements', () => ( {
	getElementLabel: jest.fn( () => 'HTML' ),
} ) );

describe( 'buildAngieV3CodePrompt', () => {
	it( 'shows a plain request and keeps the IDs and tool guidance hidden', () => {
		// Act
		const { prompt, agentContext } = buildAngieV3CodePrompt( {
			elementId: 'el-1',
			controlName: 'custom_css',
			controlType: 'code',
			language: 'css',
			currentValue: '.foo { color: red; }',
		} );

		// Assert
		expect( prompt ).toBe( 'Improve the CSS code in this HTML.' );
		expect( agentContext ).toMatchObject( {
			entryPoint: 'classic-code',
			editor: 'classic',
			elementId: 'el-1',
			controlName: 'custom_css',
			language: 'css',
		} );
		expect( agentContext?.instructions ).toContain( 'action "get"' );
		expect( agentContext?.instructions ).toContain( 'Use only v3-code-control' );
		expect( JSON.stringify( { prompt, agentContext } ) ).not.toContain( '.foo' );
	} );

	it( 'asks to write new code when the control is empty', () => {
		// Act
		const { prompt, agentContext } = buildAngieV3CodePrompt( {
			elementId: 'el-1',
			controlName: 'html',
			controlType: 'code',
			currentValue: '   ',
		} );

		// Assert
		expect( prompt ).toBe( 'Write the code for this HTML.' );
		expect( agentContext?.instructions ).toContain( 'The control is empty.' );
		expect( agentContext?.language ).toBe( 'unspecified' );
	} );
} );
