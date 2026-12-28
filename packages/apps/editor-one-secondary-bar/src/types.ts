export type SecondaryBarTab = {
	id: string;
	event_id: string;
	label: string;
	tag?: string;
	url: string;
	is_active: boolean;
	opens_in_app?: boolean;
};

export type SecondaryBarLink = {
	id: string;
	event_id: string;
	label: string;
	url: string;
};

export type GuidedToursConfig = {
	ajax: { url: string; action: string; nonce: string };
	items: { id: string; label: string }[];
};

export type SecondaryBarConfig = {
	label: string;
	tabs: SecondaryBarTab[];
	addons: SecondaryBarLink[];
	is_finder_available: boolean;
	guided_tours?: GuidedToursConfig | [];
};

declare global {
	interface Window {
		editorOneSecondaryBarConfig?: SecondaryBarConfig;
	}
}
