import { sendPromptToAngie } from '@elementor/editor-mcp';
import { isExperimentActive } from '@elementor/editor-v1-adapters';

import { type AngieEditor, type AngieV3LayoutPromptContext, buildAngieV3LayoutPrompt } from '../../prompts';

const ATOMIC_EDITOR_EXPERIMENT = 'e_atomic_elements';

// With the Atomic editor on, new sections are built from Atomic elements.
export const getLayoutEditor = (): AngieEditor =>
	isExperimentActive( ATOMIC_EDITOR_EXPERIMENT ) ? 'atomic' : 'classic';

export function openAngieForV3Layout( context: AngieV3LayoutPromptContext ): void {
	try {
		sendPromptToAngie( buildAngieV3LayoutPrompt( { ...context, editor: context.editor ?? getLayoutEditor() } ) );
	} catch ( error ) {
		// eslint-disable-next-line no-console
		console.error( 'Failed to open Angie for V3 layout:', error );
	}
}
