import { buildAngieV3AnimationPrompt } from '../../../prompts';

jest.mock( '@elementor/editor-elements', () => ( {
	getElementLabel: jest.fn( () => 'Button' ),
} ) );

describe( 'buildAngieV3AnimationPrompt', () => {
	it( 'shows a plain request and keeps the tool guidance hidden for entrance scope', () => {
		// Act
		const { prompt, agentContext } = buildAngieV3AnimationPrompt( {
			elementId: 'e1',
			controlName: 'ai_animation',
			animationType: 'entrance',
		} );

		// Assert
		expect( prompt ).toBe( 'Change the entrance animation of this Button.\n\nI want: ' );
		expect( agentContext ).toMatchObject( {
			entryPoint: 'classic-motion',
			editor: 'classic',
			elementId: 'e1',
			animationType: 'entrance',
			instructions: expect.stringContaining( 'v3-motion-effects' ),
		} );
	} );

	it( 'passes the hover scope and the current settings summary as context', () => {
		// Act
		const { prompt, agentContext } = buildAngieV3AnimationPrompt( {
			elementId: 'e1',
			controlName: '_hover_animation',
			animationType: 'hover',
			motionSettingsSummary: 'hover_animation: "grow"',
		} );

		// Assert
		expect( prompt ).toBe( 'Change the hover animation of this Button.\n\nI want: ' );
		expect( agentContext?.currentMotionSettings ).toBe( 'hover_animation: "grow"' );
		expect( agentContext?.instructions ).toContain( 'one undo step' );
	} );

	it( 'marks the settings as unavailable when there is no summary', () => {
		// Act
		const { agentContext } = buildAngieV3AnimationPrompt( { elementId: 'e1', controlName: 'animation' } );

		// Assert
		expect( agentContext?.currentMotionSettings ).toBe( 'Unavailable.' );
	} );
} );
