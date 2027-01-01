export type LibraryWidget = {
	id: string;
	title: string;
	description: string;
	keywords: string[];
	categories: string[];
	added_at: string;
	images: string[];
	required_version: string;
};

export type ImportStatus = 'idle' | 'importing' | 'imported';

export type SortOption = 'newest' | 'name';
