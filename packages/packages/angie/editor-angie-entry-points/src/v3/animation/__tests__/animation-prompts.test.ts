import { buildAngieV3AnimationPrompt } from '../../../prompts';

describe( 'buildAngieV3AnimationPrompt', () => {
	it( 'mentions v3-motion-effects for entrance scope', () => {
		const prompt = buildAngieV3AnimationPrompt( {
			elementId: 'e1',
			controlName: 'ai_animation',
			animationType: 'entrance',
		} );

		expect( prompt ).toContain( 'entrance' );
		expect( prompt ).toContain( 'v3-motion-effects' );
	} );

	it( 'includes the hover scope and the current settings summary', () => {
		const prompt = buildAngieV3AnimationPrompt( {
			elementId: 'e1',
			controlName: '_hover_animation',
			animationType: 'hover',
			motionSettingsSummary: 'hover_animation: "grow"',
		} );

		expect( prompt ).toContain( 'Update hover motion on Classic element "e1"' );
		expect( prompt ).toContain( 'Current motion settings:\nhover_animation: "grow"' );
		expect( prompt ).toContain( 'one undo step' );
	} );

	it( 'marks the settings as unavailable when there is no summary', () => {
		const prompt = buildAngieV3AnimationPrompt( { elementId: 'e1', controlName: 'animation' } );

		expect( prompt ).toContain( 'Current motion settings:\nUnavailable.' );
	} );
} );
