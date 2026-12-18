import { type AngiePrompt } from '@elementor/editor-mcp';
import { __, sprintf } from '@wordpress/i18n';

import { type AuditViolation } from '../types';

export function buildAngiePrompt( violationText: string ): string {
	return sprintf(
		/* translators: %s: audit violation description. */
		__( 'Help me fix: %s', 'elementor' ),
		violationText
	);
}

/**
 * Pairs the prompt the user sees with hidden agent context: which audit and element it is about.
 *
 * @param violation  - The violation the fix is for.
 * @param userPrompt - The user-facing prompt.
 */
export function buildAngieFixRequest( violation: AuditViolation, userPrompt: string ): AngiePrompt {
	return {
		prompt: userPrompt,
		agentContext: {
			entryPoint: 'audit-fix',
			auditId: violation.auditId,
			elementId: violation.elementId,
			issue: violation.label,
			instructions:
				violation.angieInstructions ??
				'Fix this issue on the current page. Change only what the fix needs, and keep the rest of the content and design.',
		},
	};
}
