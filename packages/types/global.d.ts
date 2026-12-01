import type { V4PromotionData, V4PromotionKey } from '@elementor/editor-controls';
import type { DynamicTag, DynamicTags, DynamicTagsManager, InteractionsConfig } from '@elementor/editor-editing-panel';
import type { ControlItem, V1Element } from '@elementor/editor-elements';
import type { PropsSchema, PropValue } from '@elementor/editor-props';
import type { EnqueueFont } from '@elementor/editor-v1-adapters';

interface OnboardingConfig {
	version: string;
	restUrl: string;
	nonce: string;
	progress: {
		current_step_id?: string;
		current_step_index?: number;
		completed_steps?: string[];
		exit_type?: 'user_exit' | 'unexpected' | null;
		last_active_timestamp?: number | null;
		started_at?: number | null;
	};
	choices: {
		building_for?: string | null;
		site_about?: string[];
		experience_level?: string | null;
		theme_selection?: string | null;
		site_features?: string[];
	};
	hadUnexpectedExit: boolean;
	isConnected: boolean;
	shouldShowProInstallScreen?: boolean;
	userName?: string;
	uiTheme?: 'auto' | 'dark' | 'light';
	translations?: Record< string, string >;
	steps: Array< {
		id: string;
		label: string;
		type: 'single' | 'multiple';
	} >;
	urls: {
		dashboard: string;
		editor: string;
		connect: string;
		signUp: string;
		comparePlans?: string;
		createNewPage?: string;
		upgradeUrl: string;
	};
}

declare global {
	interface Window {
		$e?: {
			route?: ( route: string ) => void;
			routes?: {
				getCurrent?: () => Record< string, string > | undefined;
				register?: ( component: string, route: string, callback: () => unknown ) => unknown;
			};
		};
		elementorCommon?: {
			eventsManager?: {
				dispatchEvent?: ( name: string, data: unknown, options?: Record< string, unknown > ) => void;
				canSendEvents?: () => boolean;
				initializeMixpanel?: ( onLoaded: ( mpInstance?: unknown ) => void ) => void;
				enableTracking?: () => void;
				isMixpanelReady?: () => boolean;
				trackingEnabled?: boolean;
				getMixpanelInstance?: () => unknown;
				config?: {
					locations?: Record< string, string >;
					secondaryLocations?: Record< string, string >;
					names?: Record< string, Record< string, string > >;
					triggers?: Record< string, string >;
					elements?: Record< string, string >;
					appTypes?: Record< string, string >;
					targetTypes?: Record< string, string >;
					interactionResults?: Record< string, string >;
					targetNames?: Record< string, Record< string, string > >;
				};
			};
			config?: {
				allowedHTMLWrapperTags?: string[];
				experimentalFeatures?: Record< string, boolean >;
				fontAwesome?: {
					v7?: {
						jsonFiles?: string[];
						jsonBaseUrl?: string;
						filter?: unknown;
						customIconPacks?: unknown;
						customIconLibrariesEnabled?: boolean;
					};
				};
				urls?: {
					assets?: string;
				};
				editor_events?: {
					can_send_events?: boolean;
					token?: string;
					subscription_id?: string | null;
					site_url?: string;
					wp_version?: string;
					elementor_version?: string;
					site_language?: string;
					site_key?: string;
					flags_enabled?: boolean;
				};
				library_connect?: {
					is_connected?: boolean;
					current_access_level?: number;
					current_access_tier?: string;
					plan_type?: string;
					user_id?: string | null;
					user_roles?: string[];
				};
			};
		};
		elementor?: {
			$preview?: [ HTMLIFrameElement ];
			changeEditMode?: ( newMode: string ) => void;
			channels?: {
				dataEditMode?: {
					request: ( key: 'activeMode' ) => string;
				};
				editor?: unknown;
				panelElements?: {
					on: ( event: string, callback: () => void ) => void;
					off: ( event: string, callback: () => void ) => void;
				};
			};
			modules?: {
				elements?: {
					models?: {
						Element?: unknown;
					};
				};
			};
			userCan?: ( capability: string ) => boolean;
			selection?: {
				getElements: () => V1Element[];
			};
			getContainer?: ( id: string ) => V1Element | undefined;
			config?: {
				angie?: {
					autoShow?: boolean;
				};
				creativeCatalog?: {
					ideas?: Array< {
						description: string;
						id: string;
						previewUrl: string;
						prompt: string;
						title: string;
					} >;
					sections?: Array< {
						id: string;
						ideas: Array< {
							description: string;
							id: string;
							previewUrl: string;
							prompt: string;
							title: string;
						} >;
						title: string;
					} >;
				};
				widgetCreation?: {
					canCreateWidget?: boolean;
				};
				controls?: {
					font?: {
						groups?: Record< string, string >;
						options?: Record< string, string >;
					};
				};
				atomicDynamicTags?: {
					tags: DynamicTags;
					groups: Record< DynamicTag[ 'group' ], { title: string } >;
				};
				size_units?: {
					length?: string[];
					angle?: string[];
					time?: string[];
					extended_units?: string[];
				};
				v4Promotions?: Record< V4PromotionKey, V4PromotionData >;
				editingPanelStickyPromotion?: {
					url: string;
					message: string;
					button_text: string;
				} | null;
				proSetupPromotion?: {
					state: 'install' | 'activate' | 'connect';
					banner: {
						title: string;
						description: string;
					};
					popover: {
						title: string;
						description: string;
						ctaLabel: string;
					};
					connectUrl?: string;
				};
				user?: {
					top_bar?: {
						connect_url?: string;
					};
				};
			};
			dynamicTags?: DynamicTagsManager;
			widgetsCache?: Record<
				string,
				{
					atomic_controls?: ControlItem[];
					atomic_props_schema?: PropsSchema;
					base_settings?: Record< string, PropValue >;
					controls: object;
					title: string;
				}
			>;
			getContainer?: ( id: string ) => V1Element;
			helpers?: {
				enqueueFont?: EnqueueFont;
				enqueueIconFonts?: ( iconType: string ) => void;
				hasPro?: () => boolean;
			};
			hooks?: {
				addFilter: (
					filterName: string,
					callback: (
						regionViews: Record< string, unknown >,
						options: { notice: unknown; elements: unknown }
					) => Record< string, unknown >
				) => void;
			};
		};
		Marionette?: {
			CompositeView: {
				extend: ( options: Record< string, unknown > ) => unknown;
			};
		};
		elementorFrontend?: {
			config?: {
				is_rtl?: boolean;
			};
		};
		elementorPro?: {
			config?: {
				version?: string;
				isActive?: boolean;
			};
		};
		elementorAppConfig?: {
			onboarding?: OnboardingConfig;
		};
		ElementorInteractionsConfig?: InteractionsConfig;
		ElementorVariablesQuotaConfig?: Record< string, number >;
		ElementorVariablesQuotaConfigExtended?: Record< string, number >;
		wpApiSettings?: {
			root: string;
			nonce: string;
		};
	}
}

export {};
