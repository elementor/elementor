export {};

declare global {
	interface Window {
		elementorEditorAngie?: {
			canSaveSiteConsent?: boolean;
			connectUrl?: string;
			hasConsent?: boolean;
			iframeOrigin?: string | null;
			isAngiePluginActive?: boolean;
			isBlockedBySite?: boolean;
			isDebug?: boolean;
			isConnected?: boolean;
			isExperimentActive?: boolean;
			isPluginInstalled?: boolean;
			isUserDisabled?: boolean;
			showEntryPoints?: boolean;
		};
	}
}
