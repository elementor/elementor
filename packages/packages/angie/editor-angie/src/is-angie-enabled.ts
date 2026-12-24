import type { AngieState } from '@elementor/editor-mcp';

export type { AngieState };

const getEditorAngieConfig = () => window.elementorEditorAngie ?? {};

export const getAngieState = (): AngieState => {
	const config = getEditorAngieConfig();

	if ( ! config.isExperimentActive ) {
		return 'hidden';
	}

	if ( config.isUserDisabled || config.isBlockedBySite ) {
		return 'hidden';
	}

	if ( config.hasConsent ) {
		return 'sdk';
	}

	return 'promo';
};

export const isAngieEnabled = (): boolean => {
	return getAngieState() === 'sdk';
};
