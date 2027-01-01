import { getAngieState } from '@elementor/editor-angie';

export type AngiePanelStep = 'consent' | 'connect' | 'ready' | 'admin-needed' | 'error';

type EditorAngieConfig = {
	canSaveSiteConsent?: boolean;
	connectUrl?: string;
	isConnected?: boolean;
	hasConsent?: boolean;
	hasSiteConsent?: boolean;
};

const getEditorAngieWindow = () => window as unknown as { elementorEditorAngie?: EditorAngieConfig };

export const getEditorAngieConfig = (): EditorAngieConfig => getEditorAngieWindow().elementorEditorAngie ?? {};

export const getHasSiteConsent = (): boolean => getEditorAngieConfig().hasSiteConsent ?? false;

export const markEditorAngieConnected = () => {
	const config = getEditorAngieWindow().elementorEditorAngie;

	if ( config ) {
		config.isConnected = true;
	}
};

export const setHasConsent = () => {
	const config = getEditorAngieWindow().elementorEditorAngie;

	if ( config ) {
		config.hasConsent = true;
	}
};

export const getInitialAngiePanelStep = (): AngiePanelStep => {
	if ( getAngieState() === 'promo' ) {
		return 'consent';
	}

	return getAngiePanelStepAfterConsent();
};

export const getAngiePanelStepAfterConsent = (): AngiePanelStep =>
	getEditorAngieConfig().isConnected === false ? 'connect' : 'ready';
