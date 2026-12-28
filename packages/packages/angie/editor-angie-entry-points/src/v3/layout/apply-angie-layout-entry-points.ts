import type { AngieV3LayoutPromptContext } from '../../prompts';
import { shouldShowAngieEntryPoints } from '../is-angie-entry-points-enabled';
import { type BehaviorsMap, getCurrentDocumentType } from '../types';
import { getAngieAddSectionLayoutBehaviorClass } from './create-angie-layout-behavior';

export const ANGIE_LAYOUT_FILTER_PRIORITY = 20;

/**
 * Injects (or replaces) the Build with AI button on the empty canvas add-section area.
 * Does not depend on legacy layout-module registering the behavior first.
 * @param behaviors
 */
export function applyAngieAddSectionBehavior( behaviors: BehaviorsMap ): BehaviorsMap {
	if ( ! shouldShowAngieEntryPoints() ) {
		return behaviors;
	}

	const legacy = ( behaviors.ai as Record< string, unknown > | undefined ) ?? {};
	const legacyContext = legacy.context as { documentType?: string } | undefined;

	behaviors.ai = {
		...legacy,
		behaviorClass: getAngieAddSectionLayoutBehaviorClass(),
		context: {
			documentType: legacyContext?.documentType ?? getCurrentDocumentType(),
		},
		layoutContext: {
			mode: 'new-layout',
			documentType: legacyContext?.documentType ?? getCurrentDocumentType(),
		} satisfies Partial< AngieV3LayoutPromptContext >,
	};

	return behaviors;
}
