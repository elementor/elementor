import { getToggleModuleKey } from './scanner-check-settings';
import { getCommerceFix } from './scanner-commerce-fixes';
import {
	FIX_BY_ALLY,
	FIX_BY_ANGIE,
	FIX_BY_ANGIE_MCP,
	FIX_BY_BUILT_IN,
	FIX_BY_MANUAL,
	FIX_BY_SEO_PLUGIN,
	FIX_DETAILS_NOT_APPLICABLE,
	FIX_WITH_ANGIE,
	FIX_WITH_INFO,
	FIX_WITH_MANUAL,
	FIX_WITH_SEO,
	FIX_WITH_TOGGLE,
	isNeutralCheck,
} from './scanner-constants';

const PROMPT_MARKER = 'prompt:';
const LEADING_QUOTED_TEXT = /^"([^"]*)"/;

const ANGIE_FIX_BY = [ FIX_BY_ANGIE, FIX_BY_ANGIE_MCP ];

const normalizeFix = ( fixText ) => ( 'string' === typeof fixText ? fixText : '' );

const normalizeFixBy = ( fixBy ) => ( 'string' === typeof fixBy ? fixBy.trim().toLowerCase() : '' );

const getMarkedPromptText = ( instructionText ) => {
	const markerAt = instructionText.toLowerCase().indexOf( PROMPT_MARKER );

	if ( markerAt < 0 ) {
		return '';
	}

	const afterMarker = instructionText.slice( markerAt + PROMPT_MARKER.length ).trim();
	const quoted = afterMarker.match( LEADING_QUOTED_TEXT );

	return ( quoted ? quoted[ 1 ] : afterMarker ).trim();
};

const hasPromptMarker = ( instructionText ) => instructionText.toLowerCase().includes( PROMPT_MARKER );

const getInstructionText = ( check ) => {
	const fixDetails = normalizeFix( check?.fixDetails ).trim();

	if ( fixDetails && FIX_DETAILS_NOT_APPLICABLE !== fixDetails.toLowerCase() ) {
		return fixDetails;
	}

	return normalizeFix( check?.fix ).trim();
};

const manualFix = ( howToFix ) => ( {
	fixWith: FIX_WITH_MANUAL,
	fixPrompt: '',
	howToFix,
	resolvedByActivation: false,
} );

const angieFix = ( instructionText ) => {
	const extractedPrompt = getMarkedPromptText( instructionText );
	const prompt = extractedPrompt || instructionText.trim();

	if ( ! prompt ) {
		return manualFix( '' );
	}

	return {
		fixWith: FIX_WITH_ANGIE,
		fixPrompt: prompt,
		howToFix: prompt,
		resolvedByActivation: false,
	};
};

const toggleFix = ( howToFix ) => ( {
	fixWith: FIX_WITH_TOGGLE,
	fixPrompt: '',
	howToFix,
	resolvedByActivation: true,
} );

const seoFix = ( howToFix ) => ( {
	fixWith: FIX_WITH_SEO,
	fixPrompt: '',
	howToFix,
	resolvedByActivation: false,
} );

const infoFix = ( howToFix ) => ( {
	fixWith: FIX_WITH_INFO,
	fixPrompt: '',
	howToFix,
	resolvedByActivation: false,
} );

const COMMERCE_FIX_BUILDERS = {
	[ FIX_WITH_ANGIE ]: angieFix,
	[ FIX_WITH_MANUAL ]: manualFix,
	[ FIX_WITH_INFO ]: infoFix,
};

const classifyWorkerFix = ( check ) => {
	const instructionText = getInstructionText( check );

	if ( getToggleModuleKey( check?.id ) ) {
		return toggleFix( instructionText );
	}

	const fixBy = normalizeFixBy( check?.fixBy );

	if ( FIX_BY_SEO_PLUGIN === fixBy ) {
		return seoFix( instructionText );
	}

	if ( ANGIE_FIX_BY.includes( fixBy ) ) {
		return angieFix( instructionText );
	}

	if ( FIX_BY_MANUAL === fixBy || FIX_BY_BUILT_IN === fixBy || FIX_BY_ALLY === fixBy ) {
		if ( hasPromptMarker( instructionText ) ) {
			return angieFix( instructionText );
		}

		return manualFix( instructionText );
	}

	if ( hasPromptMarker( instructionText ) ) {
		return angieFix( instructionText );
	}

	return manualFix( instructionText );
};

export const classifyCheckFix = ( check ) => {
	const workerFix = classifyWorkerFix( check );
	const commerceFix = getCommerceFix( check?.id );

	if ( ! commerceFix ) {
		return isNeutralCheck( check ) ? infoFix( workerFix.howToFix ) : workerFix;
	}

	if ( FIX_WITH_INFO !== commerceFix.fixWith && workerFix.howToFix ) {
		return workerFix;
	}

	return COMMERCE_FIX_BUILDERS[ commerceFix.fixWith ]( commerceFix.instruction );
};
