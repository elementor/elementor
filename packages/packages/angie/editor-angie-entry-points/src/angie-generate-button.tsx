import * as React from 'react';
import { type AngiePrompt, sendPromptToAngie } from '@elementor/editor-mcp';
import { AIIcon } from '@elementor/icons';
import { IconButton, Tooltip } from '@elementor/ui';

import { getGenerateWithAiLabel } from './labels';
import { shouldShowAngieEntryPoints } from './v3/is-angie-entry-points-enabled';

export const AngieGenerateButton = ( { prompt }: { prompt: AngiePrompt | ( () => AngiePrompt ) } ) => {
	if ( ! shouldShowAngieEntryPoints() ) {
		return null;
	}

	const label = getGenerateWithAiLabel();

	return (
		<Tooltip title={ label } placement="top">
			<IconButton
				aria-label={ label }
				data-testid="angie-generate-button"
				size="tiny"
				onClick={ () => sendPromptToAngie( 'function' === typeof prompt ? prompt() : prompt ) }
			>
				<AIIcon fontSize="tiny" />
			</IconButton>
		</Tooltip>
	);
};
