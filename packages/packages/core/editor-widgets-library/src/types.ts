export type LibraryWidget = {
	id: string;
	title: string;
	description: string;
	keywords: string[];
	added_at: string;
	images: string[];
	is_supported: boolean;
	required_version: string;
};

export type SortOption = 'newest' | 'name';
