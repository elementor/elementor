export const FLOW_VARIANT_EXISTING = 'existing';
export const FLOW_VARIANT_CHOICE_AFTER_THEME = 'choice_after_theme';
export const FLOW_VARIANT_CHOICE_AFTER_CONNECT = 'choice_after_connect';

const KNOWN_FLOW_VARIANTS = [
	FLOW_VARIANT_EXISTING,
	FLOW_VARIANT_CHOICE_AFTER_THEME,
	FLOW_VARIANT_CHOICE_AFTER_CONNECT,
];

const DEFAULT_FLOW_CONFIG = {
	variant: FLOW_VARIANT_EXISTING,
	showWebsiteTemplates: true,
	showAgentReady: false,
	isMcpAvailable: false,
};

export function getOnboardingFlowConfig() {
	const flow = globalThis.elementorAppConfig?.onboarding?.flow ?? {};
	const config = { ...DEFAULT_FLOW_CONFIG };

	if ( KNOWN_FLOW_VARIANTS.includes( flow.variant ) ) {
		config.variant = flow.variant;
	}

	if ( 'boolean' === typeof flow.showWebsiteTemplates ) {
		config.showWebsiteTemplates = flow.showWebsiteTemplates;
	}

	if ( 'boolean' === typeof flow.showAgentReady ) {
		config.showAgentReady = flow.showAgentReady;
	}

	if ( 'boolean' === typeof flow.isMcpAvailable ) {
		config.isMcpAvailable = flow.isMcpAvailable;
	}

	return config;
}

export function getFlowVariant() {
	return getOnboardingFlowConfig().variant;
}

export function shouldShowWebsiteTemplates() {
	return getOnboardingFlowConfig().showWebsiteTemplates;
}

export function shouldShowAgentReady() {
	return getOnboardingFlowConfig().showAgentReady;
}

export function isMcpAvailable() {
	return getOnboardingFlowConfig().isMcpAvailable;
}
