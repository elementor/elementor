export declare const ADMIN_PAGES_ANGIE_APP_ID: string;
export declare const SHARED_ANGIE_INSTANCE_ID: string;
export declare const SHARED_SDK_STATE_KEY: string;

export declare function getSharedAngieWidgetConfig(): {
	brandName: string;
	localServers: { skipLoading: boolean };
	promptLibrary: { enabled: boolean };
	modeSwitcher: { default: string; enabled: boolean };
	userProfileMenu: { enabled: boolean };
	feedback: { enabled: boolean };
	closeButton: string;
};
