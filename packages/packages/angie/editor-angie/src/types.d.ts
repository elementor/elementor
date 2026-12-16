export {};

declare global {
	interface Window {
		elementorEditorAngie?: {
			hasConsent?: boolean;
			isAngiePluginActive?: boolean;
			isBlockedBySite?: boolean;
			isDebug?: boolean;
			isExperimentActive?: boolean;
			isPluginInstalled?: boolean;
			isUserDisabled?: boolean;
			showEntryPoints?: boolean;
			canSaveSiteConsent?: boolean;
		};
	}
}
