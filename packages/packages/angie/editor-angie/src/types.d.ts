export {};

declare global {
	interface Window {
		elementorEditorAngie?: {
			canSaveSiteConsent?: boolean;
			connectUrl?: string;
			hasConsent?: boolean;
			isBlockedBySite?: boolean;
			isDebug?: boolean;
			isConnected?: boolean;
			isExperimentActive?: boolean;
			isUserDisabled?: boolean;
			showEntryPoints?: boolean;
		};
	}
}
