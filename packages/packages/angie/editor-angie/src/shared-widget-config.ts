export type AngieSharedWidgetConfig = {
	brandName: string;
	localServers: { skipLoading: boolean };
	promptLibrary: { enabled: boolean };
	modeSwitcher: { default: 'agent'; enabled: boolean };
	userProfileMenu: { enabled: boolean };
	feedback: { enabled: boolean };
	closeButton: 'close';
};

// Mirrored by `getSharedAngieWidgetConfig` in modules/ai/assets/js/admin/abilities-reader/shared-admin-angie-sdk.js.
// The admin bundle cannot import this package (it is not a runtime global there), so the two copies
// are tied together by `packages/angie/editor-angie/src/__tests__/angie-shared-config.test.ts` instead of a shared module.
export const getSharedAngieWidgetConfig = (): AngieSharedWidgetConfig => ( {
	brandName: 'AI',
	localServers: { skipLoading: true },
	promptLibrary: { enabled: false },
	modeSwitcher: { default: 'agent', enabled: false },
	userProfileMenu: { enabled: true },
	feedback: { enabled: false },
	closeButton: 'close',
} );
