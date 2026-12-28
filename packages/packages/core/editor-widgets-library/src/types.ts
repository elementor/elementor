type WidgetSupport = { is_supported: true; required_version: null } | { is_supported: false; required_version: string };

export type LibraryWidget = {
	id: string;
	title: string;
	description: string;
	keywords: string[];
	added_at: string;
	images: string[];
} & WidgetSupport;

export type SortOption = 'newest' | 'name';
