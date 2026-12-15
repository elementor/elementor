import { sendPromptToAngie } from '@elementor/editor-mcp';

import { type AngieV3LayoutPromptContext, buildAngieV3LayoutPrompt } from '../../prompts';

export function openAngieForV3Layout( context: AngieV3LayoutPromptContext ): void {
	try {
		sendPromptToAngie( buildAngieV3LayoutPrompt( context ) );
	} catch ( error ) {
		// eslint-disable-next-line no-console
		console.error( 'Failed to open Angie for V3 layout:', error );
	}
}
