import { type LibraryWidget } from '../types';

export function filterWidgets( widgets: LibraryWidget[], query: string ): LibraryWidget[] {
	const term = query.trim().toLowerCase();

	return widgets.filter( ( { title, description, keywords } ) =>
		[ title, description, ...keywords ].some( ( text ) => text.toLowerCase().includes( term ) )
	);
}
